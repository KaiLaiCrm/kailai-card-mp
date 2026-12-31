/* ============================================================
 * 统一网关客户端 · utils/mp-live.js（v2）
 * ------------------------------------------------------------
 * 所有数据统一走 mp-gateway.php：
 *   wx.login / wx.getMiniProgramCode -> /auth/session 换短 token
 *   读: GET  /staff/<path>      写: POST|PUT|DELETE /staff/<path>
 *   token 缓存在本机，过期/401 自动重登；失败由页面降级本地快照
 * 无任何长期密钥落在前端。
 * ============================================================ */
var platform = require('./platform.js');

var GATEWAY = 'https://crm.kailaijituan.cn/mp-gateway.php';
var TOKEN_KEY = 'mp_gw_session';
var BIND_KEY = 'mp_gw_bind';
var STUDENT_ID = 468; // 仅离线快照/演示兜底；正式以服务端下发 sid 为准

function getStore(key) { try { return wx.getStorageSync(key) || null; } catch (e) { return null; } }
function setStore(key, v) { try { wx.setStorageSync(key, v); } catch (e) {} }
function removeStore(key) { try { wx.removeStorageSync(key); } catch (e) {} }

function nonce() {
  return (Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2) + Date.now().toString(36)).slice(0, 24);
}

function req(method, path, opt) {
  opt = opt || {};
  return new Promise(function (resolve, reject) {
    var header = { 'Content-Type': 'application/json' };
    if (opt.token) header['Authorization'] = 'MP ' + opt.token;
    if (method !== 'GET') {
      header['X-MP-Nonce'] = nonce();
      header['X-MP-Ts'] = String(Math.floor(Date.now() / 1000));
    }
    wx.request({
      url: GATEWAY + path,
      method: method,
      data: opt.data,
      header: header,
      timeout: opt.timeout || 15000,
      success: function (res) {
        var j = res.data;
        if (j && typeof j === 'object' && typeof j.code !== 'undefined') {
          if (j.code === 1) { resolve(j); return; }
          var err = new Error(j.msg || 'gateway error');
          err.code = j.code;
          err.data = j.data;
          reject(err);
          return;
        }
        var e2 = new Error('bad response');
        e2.code = res.statusCode || 500;
        reject(e2);
      },
      fail: function (e) {
        var err = new Error((e && e.errMsg) || 'network error');
        err.code = -1;
        reject(err);
      }
    });
  });
}

function saveSession(d) {
  var sess = {
    token: d.token,
    exp: Date.now() + (Math.max(Number(d.expires_in) || 7200, 60) - 60) * 1000,
    role: d.role || 'parent',
    roles: d.roles || [],
    student_id: Number(d.student_id) || 0,
    student_ids: d.student_ids || [],
    staff_id: Number(d.staff_id) || 0,
    member_id: Number(d.member_id) || 0
  };
  setStore(TOKEN_KEY, sess);
  return sess;
}

function cachedSession() {
  var s = getStore(TOKEN_KEY);
  return (s && s.token && s.exp > Date.now()) ? s : null;
}

function saveBindToken(d) {
  if (!d || !d.bind_token) return null;
  var b = {
    token: d.bind_token,
    exp: Date.now() + (Math.max(Number(d.expires_in) || 600, 60) - 30) * 1000,
    status: d.status || 'unbound'
  };
  setStore(BIND_KEY, b);
  return b;
}

function loginQuery() {
  return platform.loginCode().then(function (code) {
    var q = '/auth/session?code=' + encodeURIComponent(code);
    var appid = platform.appId();
    if (appid) q += '&appid=' + encodeURIComponent(appid);
    return q;
  });
}

function ensureSession(force) {
  if (!force) {
    var s = cachedSession();
    if (s) return Promise.resolve(s);
  }
  return loginQuery().then(function (q) {
    return req('GET', q, {});
  }).then(function (j) {
    var d = j.data || {};
    if (!d.token) throw new Error('no token from session');
    saveBindToken(null);
    removeStore(BIND_KEY);
    return saveSession(d);
  }).catch(function (e) {
    if (e && e.data && e.data.bind_token) {
      saveBindToken(e.data);
    }
    throw e;
  });
}

function authed(method, path, opt, retried) {
  return ensureSession(false).then(function (sess) {
    var o = {};
    for (var k in (opt || {})) o[k] = opt[k];
    o.token = sess.token;
    return req(method, path, o).catch(function (e) {
      if (e && e.code === 401 && !retried) {
        return ensureSession(true).then(function () { return authed(method, path, opt, true); });
      }
      throw e;
    });
  });
}

/* ---------------- 认证 / 会话 ---------------- */

function me() { return authed('GET', '/auth/me').then(function (j) { return j.data; }); }

function switchRole(role, studentId) {
  return authed('POST', '/auth/switch-role', { data: { role: role, student_id: studentId || 0 } }).then(function (j) {
    var d = j.data || {};
    if (d.token) saveSession(d);
    return d;
  });
}

/* ---------------- 绑定 ---------------- */

function bindToken() {
  var b = getStore(BIND_KEY);
  if (b && b.token && b.exp > Date.now()) return Promise.resolve(b.token);
  return ensureSession(false).then(function (sess) {
    var b2 = getStore(BIND_KEY);
    if (b2 && b2.token && b2.exp > Date.now()) return b2.token;
    throw new Error('bind token unavailable (already bound?)');
  });
}

function bindStatus() {
  return platform.loginCode().then(function (code) {
    var q = '/auth/bind/status?code=' + encodeURIComponent(code);
    var appid = platform.appId();
    if (appid) q += '&appid=' + encodeURIComponent(appid);
    return req('GET', q, {});
  }).then(function (j) { return j.data || {}; });
}

function bindSmsSend(mobile) {
  return req('POST', '/auth/bind/sms/send', { data: { mobile: mobile } }).then(function (j) { return j.data || {}; });
}

function bindMobile(mobile, smsCode, relation) {
  return bindToken().then(function (t) {
    return req('POST', '/auth/bind/mobile', { token: t, data: { mobile: mobile, sms_code: smsCode, relation: relation || '' } });
  }).then(function (j) {
    var d = j.data || {};
    if (d.token) { removeStore(BIND_KEY); return saveSession(d); }
    saveBindToken(d);
    return d;
  });
}

function bindInvite(inviteCode) {
  return bindToken().then(function (t) {
    return req('POST', '/auth/bind/invite', { token: t, data: { invite_code: inviteCode } });
  }).then(function (j) {
    var d = j.data || {};
    if (d.token) { removeStore(BIND_KEY); return saveSession(d); }
    saveBindToken(d);
    return d;
  });
}

/* ---------------- 数据 ---------------- */

function get(path, retried) {
  return authed('GET', '/staff/' + path, {}, retried).then(function (j) { return j.data; });
}

function post(path, data) {
  return authed('POST', '/staff/' + path, { data: data || {} }).then(function (j) { return j.data; });
}

function put(path, data) {
  return authed('PUT', '/staff/' + path, { data: data || {} }).then(function (j) { return j.data; });
}

function del(path) {
  return authed('DELETE', '/staff/' + path, {}).then(function (j) { return j.data; });
}

function parentFeedback(content, contact) {
  return post('parent_feedback', { content: content, contact: contact || '' });
}

function batchTransfer(customerIds, staffId) {
  return post('mp_batch_transfer', { customer_ids: customerIds, staff_id: staffId });
}

function batchRollback(backupId) {
  return post('mp_batch_rollback', { backup_id: backupId });
}

/* ---------------- 家长端档案（沿用旧接口名） ---------------- */

function boundStudentId() {
  var s = cachedSession();
  if (s && s.student_id) return Number(s.student_id) || STUDENT_ID;
  return STUDENT_ID;
}

function getStudent(studentId) {
  var id = studentId || boundStudentId();
  return get('student/' + id).then(function (d) {
    if (!d || !d.name) return null;
    var sex = d.sex === '女' || d.sex === 2 || d.sex === '2' ? '女' : '男';
    return {
      _live: true,
      _updateTime: d.update_time || 0,
      id: d.student_id,
      name: d.name,
      gender: sex,
      examYear: Number(d.exam_year) || 2029,
      school: d.school_name || '',
      grade: d.grade_name || '',
      stageName: d.stage_name || ''
    };
  });
}

function getArchiveRecords(studentId) {
  return get('student_archive_records/' + (studentId || boundStudentId()));
}

function getStudyTree(studentId) {
  return get('study_tree/' + (studentId || boundStudentId()));
}

function clearSession() {
  removeStore(TOKEN_KEY);
  removeStore(BIND_KEY);
}

module.exports = {
  GATEWAY: GATEWAY,
  STUDENT_ID: STUDENT_ID,
  get: get,
  post: post,
  put: put,
  del: del,
  me: me,
  switchRole: switchRole,
  bindStatus: bindStatus,
  bindSmsSend: bindSmsSend,
  bindMobile: bindMobile,
  bindInvite: bindInvite,
  parentFeedback: parentFeedback,
  batchTransfer: batchTransfer,
  batchRollback: batchRollback,
  getStudent: getStudent,
  getArchiveRecords: getArchiveRecords,
  getStudyTree: getStudyTree,
  boundStudentId: boundStudentId,
  ensureSession: ensureSession,
  cachedSession: cachedSession,
  clearSession: clearSession
};

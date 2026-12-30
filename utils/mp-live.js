/* ============================================================
 * 家长端实时数据层 · 服务端签名短 token（客户端无长期密钥）
 * 流程：wx.login() -> /auth/session 换短 token -> 数据请求带 Authorization: MP <token>
 * token 缓存在本机，过期/失效自动重登；失败返回 null 由页面降级本地快照
 * ============================================================ */
var GATEWAY = 'https://crm.kailaijituan.cn/mp-gateway.php';
var TOKEN_KEY = 'mp_gw_session';
var STUDENT_ID = 468; // 过渡演示值；正式绑定后以服务端下发的 student_id 为准

function req(url, header, timeout) {
  return new Promise(function (resolve, reject) {
    wx.request({
      url: url,
      method: 'GET',
      header: header || { 'Content-Type': 'application/json' },
      timeout: timeout || 12000,
      success: function (res) {
        var j = res.data;
        if (j && (j.code === 1 || j.code === 200 || (j.code === 0 && j.data))) {
          resolve(j);
        } else {
          var err = new Error((j && j.msg) || 'gateway error');
          err.code = j && j.code;
          reject(err);
        }
      },
      fail: function (e) { reject(e); }
    });
  });
}

function wxLogin() {
  return new Promise(function (resolve, reject) {
    function fallbackLogin() {
      wx.login({
        success: function (r) {
          if (r && r.code) resolve(r.code);
          else reject(new Error('wx.login no code'));
        },
        fail: function (e) { reject(e); }
      });
    }
    /* 多端应用（App）模式下 wx.login 不可用，需用 wx.getMiniProgramCode；
       其 code 同样可由网关 /auth/session 走 jscode2session 换取 openid。 */
    if (typeof wx.getMiniProgramCode === 'function') {
      wx.getMiniProgramCode({
        success: function (r) {
          if (r && r.code) resolve(r.code);
          else fallbackLogin();
        },
        fail: function () { fallbackLogin(); }
      });
      return;
    }
    fallbackLogin();
  });
}

function boundStudentId() {
  try {
    var s = wx.getStorageSync(TOKEN_KEY);
    if (s && s.student_id) return Number(s.student_id) || STUDENT_ID;
  } catch (e) {}
  return STUDENT_ID;
}

function fetchSession() {
  return wxLogin().then(function (code) {
    return req(GATEWAY + '/auth/session?code=' + encodeURIComponent(code), {}, 12000);
  }).then(function (j) {
    var d = j.data || {};
    if (!d.token) throw new Error('no token from session');
    var sess = {
      token: d.token,
      student_id: Number(d.student_id) || STUDENT_ID,
      exp: Date.now() + (Math.max(Number(d.expires_in) || 7200, 60) - 60) * 1000
    };
    try { wx.setStorageSync(TOKEN_KEY, sess); } catch (e) {}
    return sess;
  });
}

function ensureSession(force) {
  if (!force) {
    try {
      var s = wx.getStorageSync(TOKEN_KEY);
      if (s && s.token && s.exp > Date.now()) return Promise.resolve(s);
    } catch (e) {}
  }
  return fetchSession();
}

function get(path, retried) {
  return ensureSession(false).then(function (sess) {
    return req(GATEWAY + '/staff/' + path, {
      'Authorization': 'MP ' + sess.token,
      'Content-Type': 'application/json'
    }, 12000).then(function (j) { return j.data; });
  }).catch(function (e) {
    if (e && e.code === 401 && !retried) {
      return ensureSession(true).then(function () { return get(path, true); });
    }
    throw e;
  });
}

/* 拉取学员实时档案，映射成小程序字段结构 */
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

/* 拉取档案扩展记录（生涯V7 等） */
function getArchiveRecords(studentId) {
  return get('student_archive_records/' + (studentId || boundStudentId()));
}

/* 拉取知识树 */
function getStudyTree(studentId) {
  return get('study_tree/' + (studentId || boundStudentId()));
}

function clearSession() {
  try { wx.removeStorageSync(TOKEN_KEY); } catch (e) {}
}

module.exports = {
  GATEWAY: GATEWAY,
  STUDENT_ID: STUDENT_ID,
  get: get,
  getStudent: getStudent,
  getArchiveRecords: getArchiveRecords,
  getStudyTree: getStudyTree,
  boundStudentId: boundStudentId,
  ensureSession: ensureSession,
  clearSession: clearSession
};

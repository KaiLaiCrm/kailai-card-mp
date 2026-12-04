/* ============================================================
 * 埋点上报模块 · track.js
 * 对应《电子名片小程序_浏览时长数据采集需求文档 V1.1》的 L2（个体层）+ L3（内容层）
 * ------------------------------------------------------------
 * 五条设计原则（全部按文档 §3.3 / §4.4 落地）：
 *   ① 批量聚合：事件先进内存 pending 数组，不逐条发请求（文档 §8.3：直接决定云开发月调用量）
 *   ② 心跳上报：每 5 秒 flush 一次（2026-09-27 由 15s 缩短：时长数据更实时、异常离场最多丢 5s）
 *   ③ 离场补报：onHide / onUnload 立即 flush
 *   ④ 本地兜底：flush 前**先落 Storage 队列**再尝试发请求
 *      ★ 顺序不可反 —— onHide 之后小程序随时可能被挂起，网络请求不保证送达
 *   ⑤ 口径：有效访问 ≥3s；有效曝光 可见≥50% 且持续≥1s；切后台暂停计时；单次 >30min 记异常
 * ------------------------------------------------------------
 * 测试版：utils/config.js 里 cloudEnv / endpoint 都为空 → 只落 Storage、不发请求
 *        （真机可用「我的 → 埋点数据导出」把本机数据导出发回运营）
 * 正式版：在 utils/config.js 填 cloudEnv（云开发，无需备案）或 endpoint（自有已备案域名）
 *        —— **其余代码零改动**
 * ============================================================ */
var config = require('./config.js');

var KEY_QUEUE = '_tk_queue';      /* 待上报批次队列（本地兜底） */
var KEY_VISITOR = '_tk_visitor';  /* 本机匿名访客标识 */
var KEY_DEBUG = '_tk_debug';      /* 最近一次会话快照，仅供开发自查 */

var CLOUD_ENV = config.cloudEnv || '';   /* 云开发环境 ID（推荐）：走云函数，无需备案 */
var ENDPOINT = config.endpoint || '';    /* 备选：自有 HTTPS 接口（须已备案并加白名单） */
var CLOUD_FN = 'trackApi';               /* 云函数名：cloudfunctions/trackApi */
var HEARTBEAT_MS = 5000;
var VALID_VISIT_SEC = 3;          /* 有效访问阈值（文档 §4.4） */
var EXPOSE_MIN_MS = 1000;         /* 有效曝光最短持续（文档 §4.4） */
var ANOMALY_SEC = 1800;           /* 单次停留 >30 分钟视为异常（文档 §4.4） */
var QUEUE_MAX = 200;              /* 队列上限，超出丢最旧 */

var conf = {
  endpoint: ENDPOINT,
  cloudEnv: CLOUD_ENV,
  appVersion: config.appVersion || '',
  platform: ''
};

/* ---------- 会话状态（模块内单例：同一时刻只有一个名片页在前台） ---------- */
var S = null;         /* 当前 session */
var pending = [];     /* 待上报事件 */
var openExposes = {}; /* 正在停留的曝光：key -> startTs */
var timer = null;
var ios = [];         /* 已创建的 IntersectionObserver，离场时断开 */

function uid(prefix) {
  return (prefix || 'e') + '_' + Date.now().toString(36) + '_' +
    Math.random().toString(36).slice(2, 8);
}

function visitorId() {
  var v = wx.getStorageSync(KEY_VISITOR);
  if (!v) {
    v = uid('v');
    try { wx.setStorageSync(KEY_VISITOR, v); } catch (e) { /* 忽略存储失败 */ }
  }
  return v;
}

function deviceInfo() {
  try {
    var d = wx.getSystemInfoSync() || {};
    return {
      brand: d.brand || '', model: d.model || '', system: d.system || '',
      platform: d.platform || '', wechat: d.version || '',
      screen: (d.screenWidth || 0) + 'x' + (d.screenHeight || 0)
    };
  } catch (e) { return {}; }
}

function queueRead() {
  try { return wx.getStorageSync(KEY_QUEUE) || []; } catch (e) { return []; }
}
function queueWrite(arr) {
  try {
    if (arr.length > QUEUE_MAX) arr = arr.slice(arr.length - QUEUE_MAX);
    wx.setStorageSync(KEY_QUEUE, arr);
  } catch (e) { /* 忽略 */ }
}

/* ============================================================
 * 对外 API
 * ============================================================ */
var track = {

  config: function (opt) {
    opt = opt || {};
    if (opt.endpoint != null) conf.endpoint = opt.endpoint;
    if (opt.cloudEnv != null) conf.cloudEnv = opt.cloudEnv;
    if (opt.appVersion) conf.appVersion = opt.appVersion;
    return conf;
  },

  /* 进入名片页（onLoad）：建立会话 + 解析归因 */
  start: function (opt) {
    opt = opt || {};
    var now = Date.now();
    S = {
      session_id: uid('s'),
      visitor_openid: visitorId(),
      enter_time: new Date(now).toISOString(),
      leave_time: '',
      total_duration_sec: 0,
      /* 归因：分享链接带 ?sid=销售短码 & ?ch=渠道（中性短参，不暴露内部 staff_id） */
      sales_id: opt.sid || '',
      channel: opt.channel || (opt.scene ? 'share' : 'direct'),
      share_level: Number(opt.level) || 0,
      entry_page: opt.page || '',
      entry_material: opt.pid || '',
      device_info: deviceInfo(),
      sections: {},           /* 栏目 -> 累计秒 */
      actions: [],            /* 关键动作名 */
      is_valid: false,
      is_anomaly: false
    };
    pending = [];
    openExposes = {};
    this.show();
    this.drainQueue();        /* 上次没传成功的，进页时补传 */
    return S.session_id;
  },

  /* 前台累计计时开始（onShow） */
  show: function () {
    if (!S) return;
    if (!S._t0) S._t0 = Date.now();   /* onLoad 已开计则不重置，避免重复计入 */
    if (timer) clearInterval(timer);
    timer = setInterval(function () { track.flush('heartbeat'); }, HEARTBEAT_MS);
  },

  /* 切后台/离开：结算时长 + 曝光 + 立即上报（onHide / onUnload） */
  hide: function (reason) {
    if (!S) return;
    if (S._t0) {
      S.total_duration_sec += Math.round((Date.now() - S._t0) / 1000);
      S._t0 = 0;      /* 切后台暂停计时（文档 §4.4） */
    }
    this.settleExposes();
    if (timer) { clearInterval(timer); timer = null; }
    this.flush(reason || 'hide');
  },

  /* 切换栏目/子 tab：结算上一段，累计到 sections */
  section: function (name) {
    if (!S || !name) return;
    var now = Date.now();
    if (S._sec && S._secT0) {
      S.sections[S._sec] = (S.sections[S._sec] || 0) + (now - S._secT0) / 1000;
    }
    S._sec = name;
    S._secT0 = now;
  },

  /* 关键动作（拨号 / 加微信 / 留资 / 点卡片…） */
  action: function (name, extra) {
    if (!S) return;
    var now = Date.now();
    S.actions.push(name);
    pending.push({
      event_id: uid('a'),
      session_id: S.session_id,
      visitor_openid: S.visitor_openid,
      material_id: (extra && extra.id) || name,
      material_name: (extra && extra.name) || name,
      material_type: 'action',
      section: S._sec || '',
      expose_start: new Date(now).toISOString(),
      expose_end: new Date(now).toISOString(),
      duration_sec: 0,
      is_clicked_zoom: true,
      is_valid_exposure: true
    });
  },

  /* ---------- 曝光采集（文档 §3.2 列表内素材 + §4.4 有效曝光口径） ----------
     用法：在页面 onReady 里 track.observe(this, '.prod', { type: '图文', section: 'product' })
     节点上需带 data-tk-id / data-tk-name */
  observe: function (ctx, selector, meta) {
    if (!wx.createIntersectionObserver) return null;
    var self = this;
    /* 防御：onReady 时节点可能尚未渲染（wx:if / wx:for / 组件内异步），
       先确认节点存在再建观察器，否则框架会刷
       「Node not found. Interaction observer will not trigger.」警告 */
    wx.createSelectorQuery().select(selector).boundingClientRect(function (rect) {
      if (!rect) { return; }   /* 节点不存在：跳过，不建观察器 */
      var io = wx.createIntersectionObserver(ctx, { thresholds: [0, 0.5, 1] });
      io.relativeToViewport({ bottom: 0 });
      io.observe(selector, function (res) {
        var ds = res.dataset || {};
        var key = (ds.tkId || res.id || '') + '@' + selector;
        var visible = (res.intersectionRatio || 0) >= 0.5;   /* 文档：可见面积 ≥50% */
        if (visible) {
          if (!openExposes[key]) openExposes[key] = { t0: Date.now(), ds: ds, selector: selector, meta: meta };
        } else if (openExposes[key]) {
          self._settleExpose(key);
        }
      });
      ios.push(io);
    }).exec();
    return null;
  },

  /* 结算单个曝光（离开视口时调用） */
  _settleExpose: function (key) {
    var o = openExposes[key];
    if (!o) return;
    delete openExposes[key];
    var durMs = Date.now() - o.t0;
    var meta = o.meta || {};
    var ds = o.ds || {};
    pending.push({
      event_id: uid('e'),
      session_id: S ? S.session_id : '',
      visitor_openid: S ? S.visitor_openid : '',
      material_id: ds.tkId || key,
      material_name: ds.tkName || '',
      material_type: meta.type || '图文',
      section: ds.tkSec || meta.section || '',
      expose_start: new Date(o.t0).toISOString(),
      expose_end: new Date(Date.now()).toISOString(),
      duration_sec: Number((durMs / 1000).toFixed(1)),
      is_clicked_zoom: false,
      /* 文档 §4.4：可见 ≥50% 且**持续 ≥1 秒** 才算有效曝光；
         「持续」必须自己计时（IntersectionObserver 只给比例） */
      is_valid_exposure: durMs >= EXPOSE_MIN_MS
    });
  },

  /* 把仍停留在视口里的曝光按当前时刻结算（离场时用） */
  settleExposes: function () {
    var keys = Object.keys(openExposes);
    for (var i = 0; i < keys.length; i++) this._settleExpose(keys[i]);
  },

  /* ---------- 上报 ---------- */
  flush: function (reason) {
    if (!S) return;
    /* 结算时长快照 —— 不改动 S._t0，因为还在前台滚动 */
    var elapsed = S._t0 ? Math.round((Date.now() - S._t0) / 1000) : 0;
    var total = S.total_duration_sec + elapsed;
    var secSnap = {};
    for (var k in S.sections) { if (S.sections.hasOwnProperty(k)) secSnap[k] = Math.round(S.sections[k]); }
    if (S._sec && S._secT0) {
      secSnap[S._sec] = Math.round((secSnap[S._sec] || 0) + (Date.now() - S._secT0) / 1000);
    }

    if (!pending.length && reason === 'heartbeat' && !elapsed) return;  /* 心跳空转不发 */

    var payload = {
      reason: reason || '',
      sent_at: new Date().toISOString(),
      app_version: conf.appVersion,
      session: {
        session_id: S.session_id,
        visitor_openid: S.visitor_openid,
        enter_time: S.enter_time,
        leave_time: reason === 'unload' || reason === 'hide' ? new Date().toISOString() : '',
        total_duration_sec: total,
        sales_id: S.sales_id,
        channel: S.channel,
        share_level: S.share_level,
        entry_page: S.entry_page,
        entry_material: S.entry_material,
        sections: secSnap,
        actions: S.actions.slice(),
        device_info: S.device_info,
        /* 口径落库（文档 §4.4） */
        is_valid: total >= VALID_VISIT_SEC,
        is_anomaly: total > ANOMALY_SEC
      },
      events: pending.slice()
    };

    pending = [];
    if (reason !== 'heartbeat') { S.total_duration_sec = total; S._t0 = Date.now(); }

    /* ★ 先落盘再上报：onHide 后的请求不保证送达（文档 §3.3④） */
    var q = queueRead();
    q.push(payload);
    queueWrite(q);
    this._send(payload);
    if (reason !== 'heartbeat') { try { wx.setStorageSync(KEY_DEBUG, payload); } catch (e) {} }
  },

  /* 是否走云开发上报（云开发通道**不需要备案、不需要配域名白名单**） */
  _useCloud: function () {
    return !!(conf.cloudEnv && typeof wx !== 'undefined' && wx.cloud && wx.cloud.callFunction);
  },

  /* 是否配了任意可用上报通道 */
  _hasChannel: function () { return this._useCloud() || !!conf.endpoint; },

  /* 真正发请求；成功则从队列里摘掉，失败则留在队列等下次补传 */
  _send: function (payload) {
    var self = this;
    if (this._useCloud()) {
      wx.cloud.callFunction({
        name: CLOUD_FN,
        data: { action: 'report', payload: payload },
        success: function (res) {
          var r = (res && res.result) || {};
          if (r.ok) self._dequeue(payload);
          /* r.ok 为 false（如云函数内部报错）→ 不摘队列，留给下次 drainQueue 重试 */
        },
        fail: function () { /* 失败：留在队列，下次补传 */ }
      });
      return;
    }

    if (!conf.endpoint) return;   /* 未配通道：不发请求，数据留在本地队列 */
    wx.request({
      url: conf.endpoint,
      method: 'POST',
      header: { 'content-type': 'application/json' },
      data: payload,
      success: function (res) {
        if (res && res.statusCode >= 200 && res.statusCode < 300) self._dequeue(payload);
      },
      fail: function () { /* 失败：留在队列，下次 drainQueue 补传 */ }
    });
  },

  _dequeue: function (payload) {
    var q = queueRead();
    var out = [];
    for (var i = 0; i < q.length; i++) {
      if (q[i].session && q[i].session.session_id === payload.session.session_id &&
        q[i].sent_at === payload.sent_at) continue;
      out.push(q[i]);
    }
    queueWrite(out);
  },

  /* 进页时补传上次没成功的批次 */
  drainQueue: function () {
    if (!this._hasChannel()) return;
    var q = queueRead();
    for (var i = 0; i < q.length; i++) this._send(q[i]);
  },

  /* ---------- 自查（仅开发用；销售端不展示技术视图） ---------- */
  debug: function () {
    var q = queueRead();
    return {
      endpoint: conf.cloudEnv
        ? ('云开发 ' + conf.cloudEnv + ' · 云函数 ' + CLOUD_FN)
        : (conf.endpoint || '(未配置，仅落本地)'),
      appVersion: conf.appVersion,
      visitor_openid: visitorId(),
      session_id: S ? S.session_id : '',
      total_duration_sec: S ? S.total_duration_sec + (S._t0 ? Math.round((Date.now() - S._t0) / 1000) : 0) : 0,
      current_section: S ? (S._sec || '') : '',
      queued_batches: q.length,
      queued_events: q.reduce(function (n, b) { return n + ((b.events || []).length); }, 0),
      last: (function () { try { return wx.getStorageSync(KEY_DEBUG) || null; } catch (e) { return null; } })()
    };
  },

  /* ---------- 导出：把本机队列汇总成「三表」结构，可直接导入数据后台 ----------
     用途：测试版（无 ENDPOINT）时，体验成员在本机产生的埋点数据无法回传服务端，
     可用此方法导出 JSON → 通过微信发回 → 在数据后台「粘贴数据」即可看到真实数据。 */
  dump: function () {
    var q = queueRead();
    var sess = {}, evts = [], seenEv = {};
    q.forEach(function (b) {
      if (b && b.session && b.session.session_id) {
        var prev = sess[b.session.session_id];
        /* 同一会话会有多批（心跳），取 total_duration_sec 最大的那一批做快照 */
        if (!prev || (b.session.total_duration_sec || 0) >= (prev.total_duration_sec || 0)) {
          sess[b.session.session_id] = b.session;
        }
      }
      ((b && b.events) || []).forEach(function (e) {
        if (e.event_id) {
          if (seenEv[e.event_id]) return;
          seenEv[e.event_id] = 1;
        }
        evts.push(e);
      });
    });
    var sessions = Object.keys(sess).map(function (k) {
      var s = sess[k];
      return {
        session_id: s.session_id,
        visitor_openid: s.visitor_openid,
        enter_time: s.enter_time,
        leave_time: s.leave_time,
        total_duration_sec: s.total_duration_sec,
        sales_id: s.sales_id,
        channel: s.channel,
        share_level: s.share_level,
        actions: s.actions || [],
        sections: s.sections || {},
        device_info: s.device_info || {},
        is_valid: s.is_valid,
        is_anomaly: s.is_anomaly
      };
    });
    var seenV = {}, visitors = [];
    sessions.forEach(function (s) {
      if (seenV[s.visitor_openid]) return;
      seenV[s.visitor_openid] = 1;
      visitors.push({ visitor_openid: s.visitor_openid, phone: '', is_authorized: false });
    });
    return { visitors: visitors, sessions: sessions, events: evts };
  },

  /* 清空本地队列（开发用） */
  clearQueue: function () { queueWrite([]); return true; },

  /* 口径常量导出，便于看板与自检对齐 */
  RULES: {
    validVisitSec: VALID_VISIT_SEC,
    exposeMinMs: EXPOSE_MIN_MS,
    anomalySec: ANOMALY_SEC,
    heartbeatMs: HEARTBEAT_MS
  }
};

module.exports = track;

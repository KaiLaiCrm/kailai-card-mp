/* ============================================================
 * 云函数 trackApi · 名片埋点上报与聚合查询
 * ------------------------------------------------------------
 * 为什么用云开发：真机上 wx.request 只能请求「已备案的 HTTPS 域名」，
 * 而云函数调用走微信内部通道，**不需要备案、不需要配域名白名单**，
 * 这是当前（未认证、未备案）唯一能做到全自动回传的合法路径。
 * ------------------------------------------------------------
 * 两个 action：
 *   report —— 小程序上报（由 utils/track.js 调用）
 *     入参 { action:'report', payload:{ session:{...}, events:[...] } }
 *     行为：session 按 session_id upsert（时长取最大、actions/sections 合并）；
 *           events 以 event_id 作 _id 落库 → 天然去重，重复上报不会写重；
 *           visitor 以 visitor_openid 作 _id 落库 → 同样天然去重。
 *   stats  —— 聚合查询（供数据后台「从链接加载」）
 *     入参 { action:'stats', days:30 }
 *     出参 { ok:true, data:{ sessions:[], events:[], visitors:[] } }
 *     字段名与《浏览时长数据采集需求文档 V1.1》§4 完全同名，后台零改动可读。
 * ------------------------------------------------------------
 * 集合：tk_session / tk_event / tk_visitor
 * ⚠️ 需在云开发控制台手动创建这 3 个集合（权限均可设为「仅创建者可读写」，
 *    因为只由云函数读写，小程序端不直接访问）。
 * ============================================================ */
const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();
const _ = db.command;

const C_SESSION = 'tk_session';
const C_EVENT = 'tk_event';
const C_VISITOR = 'tk_visitor';

const MAX_ROWS = 3000;      /* stats 单表返回上限，防止一次拉爆 */
const VISITOR_LIMIT = 2000;

/* ---------- 工具 ---------- */
function nowIso() { return new Date().toISOString(); }

/* 取两组数字对象的逐 key 最大值（sections 合并用） */
function mergeMax(a, b) {
  const out = Object.assign({}, a || {});
  const src = b || {};
  Object.keys(src).forEach(function (k) {
    const x = Number(src[k]) || 0;
    out[k] = Math.max(Number(out[k]) || 0, x);
  });
  return out;
}

/* 数组合并去重 */
function union(a, b) {
  const seen = {};
  const out = [];
  (a || []).concat(b || []).forEach(function (x) {
    if (x == null || seen[x]) return;
    seen[x] = 1;
    out.push(x);
  });
  return out;
}

/* ---------- report：小程序上报 ---------- */
async function report(event, ctx) {
  const p = event.payload || {};
  const s = p.session || {};
  if (!s.session_id) return { ok: false, err: 'missing session_id' };

  const openid = ctx.OPENID || '';
  const col = db.collection(C_SESSION);
  const hit = await col.where({ session_id: s.session_id }).limit(1).get();

  if (hit.data.length) {
    /* 同一会话的心跳批次 → 合并，不做覆盖式替换（否则后到的短批次会把长时长冲掉） */
    const old = hit.data[0];
    const patch = Object.assign({}, s);
    patch.total_duration_sec = Math.max(Number(old.total_duration_sec) || 0, Number(s.total_duration_sec) || 0);
    patch.sections = mergeMax(old.sections, s.sections);
    patch.actions = union(old.actions, s.actions);
    /* is_valid 以小程序端口径为准（track.js 的 VALID_VISIT_SEC）；缺失时才按 3 秒兜底 */
    if (patch.is_valid === undefined) patch.is_valid = (patch.total_duration_sec || 0) >= 3;
    patch.updated_at = new Date();
    if (!s.leave_time) delete patch.leave_time;      /* 别把已记录的离场时间冲掉 */
    await col.doc(old._id).update({ data: patch });
  } else {
    const doc = Object.assign({}, s, {
      _openid: openid,
      created_at: new Date(),
      updated_at: new Date()
    });
    await col.add({ data: doc });

    /* 首次见到该会话 → 落一条访客记录（_id 用 visitor_openid，天然去重） */
    if (s.visitor_openid) {
      try {
        await db.collection(C_VISITOR).add({
          data: {
            _id: s.visitor_openid,
            visitor_openid: s.visitor_openid,
            first_seen: s.enter_time || nowIso(),
            last_seen: s.enter_time || nowIso(),
            sessions: 1,
            phone: '',
            is_authorized: false,
            channel: s.channel || ''
          }
        });
      } catch (e) { /* 已存在，忽略 */ }
    }
  }

  /* 事件：event_id 直接作 _id → 重复上报自动去重（add 撞 _id 会抛错，catch 掉） */
  const evts = p.events || [];
  const results = await Promise.all(evts.map(function (e) {
    if (!e || !e.event_id) return null;
    const doc = Object.assign({}, e, {
      _id: e.event_id,
      _openid: openid,
      created_at: new Date()
    });
    delete doc._id_dup;
    return db.collection(C_EVENT).add({ data: doc })
      .then(function () { return 1; })
      .catch(function () { return 0; });      /* 已存在 → 忽略 */
  }));
  const inserted = results.filter(function (x) { return x === 1; }).length;

  return {
    ok: true,
    session_id: s.session_id,
    merged: hit.data.length > 0,
    events_in: evts.length,
    events_inserted: inserted
  };
}

/* ---------- stats：聚合查询（后台「从链接加载」用） ---------- */
async function stats(event) {
  const days = Math.min(Math.max(Number(event.days) || 30, 1), 365);
  const from = new Date(Date.now() - days * 86400000).toISOString();

  const ss = await db.collection(C_SESSION)
    .where({ enter_time: _.gte(from) })
    .orderBy('enter_time', 'desc')
    .limit(MAX_ROWS)
    .get();

  const ids = ss.data.map(function (x) { return x.session_id; }).filter(Boolean);
  let ee = { data: [] };
  if (ids.length) {
    ee = await db.collection(C_EVENT)
      .where({ session_id: _.in(ids) })
      .limit(MAX_ROWS)
      .get();
  }

  const vv = await db.collection(C_VISITOR).limit(VISITOR_LIMIT).get();

  /* 去掉微信侧标识（我方只需自己的匿名 visitor_openid），减少无关信息外流 */
  const clean = function (rows, drop) {
    return rows.map(function (r) {
      const o = Object.assign({}, r);
      delete o._openid;
      (drop || []).forEach(function (k) { delete o[k]; });
      return o;
    });
  };

  return {
    ok: true,
    data: {
      sessions: clean(ss.data),
      events: clean(ee.data, ['_id']),
      visitors: clean(vv.data, ['_id']),
      meta: {
        days: days,
        from: from,
        generated_at: nowIso(),
        truncated: {
          sessions: ss.data.length >= MAX_ROWS,
          events: ee.data.length >= MAX_ROWS
        }
      }
    }
  };
}

/* ---------- 入口 ---------- */
exports.main = async function (event, context) {
  const ctx = cloud.getWXContext();
  const action = (event && event.action) || 'report';
  try {
    if (action === 'report') return await report(event || {}, ctx);
    if (action === 'stats') return await stats(event || {});
    return { ok: false, err: 'unknown action: ' + action };
  } catch (e) {
    /* 把错误原样回给小程序端，方便真机排查 */
    return { ok: false, err: (e && e.message) || String(e), action: action };
  }
};

/* ============================================================
 * 凯莱教育 zz_crm · 数据适配层
 * ------------------------------------------------------------
 * 模式一 mock（默认）：走本地 DB，但调用链与真实接口完全一致
 * 模式二 live ：直接调 /adminapi/zz_crm/* 与 /api/zz_crm/*
 *
 * 生产建议：token 不落前端，由小程序服务端代理转发，
 * 本文件只需把 baseUrl 换成自己的网关地址即可，调用代码零改动。
 * ============================================================ */

const CRM = {
  mode: 'mock',                 // 'mock' | 'live'
  cfg: {
    adminBase: 'https://crm.kailaijituan.cn/adminapi/zz_crm',
    staffBase: 'https://crm.kailaijituan.cn/api/zz_crm',
    siteId: '100000',
    adminToken: '',             // GET /adminapi/login/site 换取
    staffToken: '',             // 浏览器 Cookie 里的 JWT，有效期仅 20–40 分钟
    proxy: ''                   // 若走服务端代理，填网关前缀，如 https://your-gw/crm
  },
  log: [],                      // API 调用日志
  backup: null,                 // 最近一次批量操作的回滚依据

  /* ---------------- 底层请求 ---------------- */
  async req(scope, path, opt = {}) {
    const { method = 'GET', body, params = {} } = opt;
    const base = this.cfg.proxy
      ? this.cfg.proxy + (scope === 'admin' ? '/admin' : '/staff')
      : (scope === 'admin' ? this.cfg.adminBase : this.cfg.staffBase);

    const qs = Object.entries(params)
      .filter(([, v]) => v !== undefined && v !== '')
      .map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
    const url = `${base}/${path}${qs ? '?' + qs : ''}`;
    const entry = { t: this.now(), scope, method, url, body, status: 'mock' };

    if (this.mode === 'mock') {
      entry.status = '200 (mock)';
      this.log.unshift(entry);
      this.trimLog();
      await this.delay(120);
      return { _mock: true, url };
    }

    /* 生产/体验版禁止前端直连 CRM（token 不落前端）；数据统一走 utils/mp-live.js 网关 */
    try {
      var envVersion = (wx.getAccountInfoSync && wx.getAccountInfoSync().miniProgram.envVersion) || 'release';
      if (envVersion !== 'develop') {
        return Promise.reject(new Error('crm-adapter direct live disabled; use utils/mp-live.js gateway'));
      }
    } catch (e) {}

    try {
      const headers = { 'Content-Type': 'application/json', 'Site-Id': this.cfg.siteId };
      headers[scope === 'admin' ? 'token' : 'Authorization'] =
        scope === 'admin' ? this.cfg.adminToken : this.cfg.staffToken;
      const res = await fetch(url, { method, headers, body: body ? JSON.stringify(body) : undefined });
      entry.status = res.status;
      this.log.unshift(entry);
      this.trimLog();
      return await res.json();
    } catch (e) {
      entry.status = 'ERR ' + e.message;
      this.log.unshift(entry);
      throw e;
    }
  },

  delay(ms) { return new Promise(r => setTimeout(r, ms)); },
  now() { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`; },
  trimLog() { if (this.log.length > 60) this.log.length = 60; },
  chunks(arr, n) { const r = []; for (let i = 0; i < arr.length; i += n) r.push(arr.slice(i, i + n)); return r; },

  /* ---------------- 登录 ---------------- */
  async adminLogin(username, password) {
    // GET /adminapi/login/site?username=&password= → token，长期可用
    const r = await this.req('admin', '../login/site', { params: { username, password } });
    if (r && r.data && r.data.token) this.cfg.adminToken = r.data.token;
    return r;
  },

  /* ---------------- 客户查询 ----------------
   * 坑 11：列表接口默认排除公海客户，问「在不在公海」必须走详情接口
   * 坑 20：limit ≤ 100，全量必须分页
   */
  async getCustomers(q = {}) {
    const { page = 1, limit = 20, is_seas, staff_id, status_id, source_id, school_id, name, mobile } = q;
    const params = { page, limit: Math.min(limit, 100), is_seas, staff_id, status_id, source_id, school_id, name, mobile };
    if (this.mode === 'live') return this.req('admin', 'customer', { params });

    let list = DB.customers.slice();
    if (is_seas !== undefined) list = list.filter(c => c.is_seas === Number(is_seas));
    if (staff_id) list = list.filter(c => c.staff_id === Number(staff_id));
    if (status_id) list = list.filter(c => c.status_id === Number(status_id));
    if (source_id) list = list.filter(c => c.source_id === Number(source_id));
    if (name) list = list.filter(c => (c.name || '').includes(name));
    return { total: list.length, list };
  },

  /* 唯一能确认公私海的入口 */
  async getCustomer(id) {
    if (this.mode === 'live') return this.req('admin', `customer/${id}`);
    return DB.customers.find(c => c.customer_id === Number(id));
  },

  /* 坑 1：PUT 必须剥离只读字段，否则 500 */
  async putCustomer(id, patch) {
    const safe = Object.fromEntries(
      Object.entries(patch).filter(([k]) => !READONLY_FIELDS.includes(k))
    );
    await this.req('admin', `customer/${id}`, { method: 'PUT', body: safe });
    if (this.mode === 'mock') {
      const c = DB.customers.find(x => x.customer_id === Number(id));
      if (c) { Object.assign(c, safe); c.update_time = this.stamp(); }
    }
    return safe;
  },

  stamp() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ` +
      `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
  },

  /* ---------------- 批量操作铁律 ----------------
   * 执行前：逐条 GET 详情 + 导出 backup
   * 执行中：batch_transfer（每块 50）→ 逐条 PUT is_seas=0
   * 执行后：双条件核验 staff_id == 目标 && is_seas == 0
   * 出问题：用 backup 回滚
   */
  async backupCustomers(ids) {
    const rows = [];
    for (const id of ids) {
      const c = await this.getCustomer(id);
      if (c) rows.push({
        customer_id: c.customer_id, name: c.name,
        staff_id_old: c.staff_id, staff_old: c.staff_realname,
        is_seas: c.is_seas, status_id: c.status_id
      });
    }
    this.backup = { t: this.now(), rows };
    return this.backup;
  },

  async verify(ids, staffId) {
    const bad = [];
    for (const id of ids) {
      const c = await this.getCustomer(id);
      // 双条件核验
      if (!c || c.staff_id !== Number(staffId) || c.is_seas !== 0) bad.push(id);
    }
    return { total: ids.length, passed: ids.length - bad.length, bad };
  },

  async rollback() {
    if (!this.backup) return 0;
    for (const r of this.backup.rows) {
      await this.putCustomer(r.customer_id, { staff_id: r.staff_id_old, is_seas: r.is_seas });
    }
    return this.backup.rows.length;
  },

  /* 领取：公海 → 私海 */
  async claimFromSeas(ids, staffId, staffName) {
    await this.backupCustomers(ids);
    for (const chunk of this.chunks(ids, 50)) {
      await this.req('admin', 'customer_batch_transfer', {
        method: 'POST', body: { customer_ids: chunk, staff_id: Number(staffId) }
      });
      if (this.mode === 'mock') {
        chunk.forEach(id => {
          const c = DB.customers.find(x => x.customer_id === Number(id));
          if (c) { c.staff_id = Number(staffId); c.staff_realname = staffName; c.assign_time = this.stamp(); }
        });
      }
    }
    // 坑 2：transfer 只改归属不改公私海，必须逐条 PUT
    for (const id of ids) await this.putCustomer(id, { is_seas: 0 });
    const v = await this.verify(ids, staffId);
    if (v.bad.length) { await this.rollback(); v.rolledBack = true; }
    return v;
  },

  /* 移回公海 */
  async backToSeas(ids) {
    await this.backupCustomers(ids);
    await this.req('admin', 'customer_batch_remove_seas', { method: 'POST', body: { customer_ids: ids } });
    if (this.mode === 'mock') {
      ids.forEach(id => {
        const c = DB.customers.find(x => x.customer_id === Number(id));
        if (c) c.is_seas = 1;
      });
    }
    const bad = [];
    for (const id of ids) {
      const c = await this.getCustomer(id);
      if (!c || c.is_seas !== 1) bad.push(id);
    }
    return { total: ids.length, passed: ids.length - bad.length, bad };
  },

  /* 转移归属（只改 staff_id，不动公私海） */
  async transfer(ids, staffId, staffName) {
    await this.backupCustomers(ids);
    for (const chunk of this.chunks(ids, 50)) {
      await this.req('admin', 'customer_batch_transfer', {
        method: 'POST', body: { customer_ids: chunk, staff_id: Number(staffId) }
      });
      if (this.mode === 'mock') {
        chunk.forEach(id => {
          const c = DB.customers.find(x => x.customer_id === Number(id));
          if (c) { c.staff_id = Number(staffId); c.staff_realname = staffName; }
        });
      }
    }
    const v = await this.verify(ids, staffId);
    if (v.bad.length) { await this.rollback(); v.rolledBack = true; }
    return v;
  },

  /* 加微：38/43 → 45 已添加微信沟通 */
  async addWechat(id, screenshot) {
    await this.putCustomer(id, {
      status_id: 45, wechat_status: 'pending',
      wechat_screenshot: screenshot || ''
    });
    return { ok: true };
  },

  /* 写跟进：POST /record */
  async addRecord(id, { type_id, content, next_time }) {
    await this.req('admin', 'record', {
      method: 'POST',
      body: { target: 'customer', target_id: Number(id), type_id, content, next_time, images: [] }
    });
    if (this.mode === 'mock') {
      const c = DB.customers.find(x => x.customer_id === Number(id));
      if (c) {
        c.follow_record = c.follow_record || [];
        c.follow_record.unshift({ t: this.stamp(), type_id, content, staff: DB.me.staff_realname });
      }
    }
    return { ok: true };
  },

  /* 标记到访：tags_id=23 + visit_count+1 + visit_times 追加时间戳 */
  async markVisit(id) {
    const c = await this.getCustomer(id);
    const times = (c && c.visit_times) ? c.visit_times.slice() : [];
    times.push(Math.floor(Date.now() / 1000));
    await this.putCustomer(id, { tags_id: 23, visit_count: times.length, visit_times: times });
    return { ok: true, visit_count: times.length };
  },

  /* 签约成交：deal_status=1 + 落合同 */
  async closeDeal(id, money) {
    await this.putCustomer(id, { deal_status: 1 });
    const c = await this.getCustomer(id);
    await this.req('admin', 'contract', {
      method: 'POST',
      body: {
        customer_id: Number(id), customer_name: c ? c.name : '',
        staff_id: c ? c.staff_id : 0, money: Number(money),
        order_time: this.stamp()
      }
    });
    if (this.mode === 'mock') DB.stats.today.amount += Number(money);
    return { ok: true };
  },

  /* ---------------- 员工端统计 ---------------- */
  async performance(period = 'day') {
    // /api/zz_crm/staff_today_performance?period=day|week|month
    await this.req('staff', 'staff_today_performance', { params: { period } });
    return DB.perf[period];
  },

  async channelData(range) {
    // /api/zz_crm/channel_data_components?data_rule=5&start_date=&end_date=&personnel=姓名
    await this.req('staff', 'channel_data_components', {
      params: { data_rule: 5, start_date: range.start, end_date: range.end, personnel: DB.me.staff_realname }
    });
    return DB.channel;
  },

  async rankList() {
    // /api/zz_crm/rank_list_components?type=&start_date=&end_date=
    await this.req('staff', 'rank_list_components', { params: { type: 'contract' } });
    return DB.rank;
  },

  async todoMenu() {
    await this.req('staff', 'todo_menu');
    return DB.todo;
  },
  /* ============================================================
   * 以下为 CRM 数字化迭代反哺小程序的新增能力（2026-12-13）
   * 连接原则：调用链与既有方法一致（mock 走本地、live 走真实接口），
   * 生产建议 token 由服务端代理，前端零改动。
   * ============================================================ */

  /** 教材库列表（adminapi/zz_crm/textbook?keyword=&stage=&subject=&page=&limit=） */
  async getTextbooks(q = {}) {
    const { keyword = '', stage = '', subject = '', grade = '', has_pdf = '', page = 1, limit = 20 } = q;
    const params = { keyword, stage, subject, grade, has_pdf, page, limit: Math.min(limit, 100) };
    const r = await this.req('admin', 'textbook', { params });
    if (r && r._mock) return { list: [], count: 0, _mock: true };
    return r && r.data ? r.data : r;
  },

  /** 教材库筛选项（学段/学科/年级/版本/出版社） */
  async getTextbookOptions() {
    const r = await this.req('admin', 'textbook_options');
    if (r && r._mock) return { stage: [], subject: [], grade: [], version: [], publisher: [], _mock: true };
    return r && r.data ? r.data : r;
  },

  /** 教材库统计（总数/PDF数/学科数） */
  async getTextbookStat() {
    const r = await this.req('admin', 'textbook_stat');
    if (r && r._mock) return { total: 0, with_pdf: 0, subjects: 0, _mock: true };
    return r && r.data ? r.data : r;
  },

  /** 教材详情（adminapi/zz_crm/textbook/:id） */
  async getTextbook(id) {
    const r = await this.req('admin', `textbook/${id}`);
    if (r && r._mock) return null;
    return r && r.data ? r.data : r;
  },

  /** 学员档案全量（api/zz_crm/student/:id）—— 小程序家长端/员工端共用 */
  async getStudentArchive(studentId) {
    const r = await this.req('staff', `student/${studentId}`);
    if (r && r._mock) return null;
    return r && r.data ? r.data : r;
  },

  /** 学员档案扩展记录（api/zz_crm/student_archive_records/:student_id）—— 生涯V7/统计V2 */
  async getStudentArchiveRecords(studentId) {
    const r = await this.req('staff', `student_archive_records/${studentId}`);
    if (r && r._mock) return [];
    return r && r.data ? r.data : r;
  },

  /** 知识树（api/zz_crm/study_tree/:student_id） */
  async getStudyTree(studentId) {
    const r = await this.req('staff', `study_tree/${studentId}`);
    if (r && r._mock) return null;
    return r && r.data ? r.data : r;
  },

  /** 掌握度总览（api/zz_crm/study_mastery/overview/:student_id）—— 含错题反向索引 */
  async getMasteryOverview(studentId) {
    const r = await this.req('staff', `study_mastery/overview/${studentId}`);
    if (r && r._mock) return null;
    return r && r.data ? r.data : r;
  },

  /** 标记考点掌握度（api/zz_crm/study_mastery/mark）—— 与错题本双向联动 */
  async markMastery(payload) {
    return this.req('staff', 'study_mastery/mark', { method: 'POST', body: payload });
  }
};

/* ---- 小程序侧导出（正文未做任何修改，靠 utils/fetch.js 兼容层对接 wx.request）---- */
module.exports = { CRM };

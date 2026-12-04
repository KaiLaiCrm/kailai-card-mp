/* ============================================================
 * 我的学员（员工 · 客户视角）
 * ------------------------------------------------------------
 * 场景：咨询师 / 规划师登录后，切到「客户」身份，
 *       看到自己名下服务的学员档案列表，点进去看完整档案与报告。
 *
 * 数据源：utils/students-mock.js（脱敏示例）
 *         正式版：CRM /adminapi/zz_crm/student/list?staff_id=xxx
 *                 （接口契约待技术团队确认，见《小程序项目档案》待办）
 * ============================================================ */

var mock = require('../../../utils/students-mock.js');
var dataMod = require('../../../utils/data.js');
var ui = require('../../../utils/ui.js');

var DB_ME = (dataMod.DB && dataMod.DB.me) || {};

/* 各板块「标准应填项数」，用于计算档案完整度（避免把已填数当分母） */
var STANDARD = {};
(mock.BLOCK_DEF || []).forEach(function (b) { STANDARD[b.key] = b.expect || 0; });

/* 把一条档案压缩成列表需要的摘要 */
function toRow(s) {
  var stage = (s.stages && s.stages[0]) || {};
  var blocks = stage.blocks || [];
  var filled = 0, total = 0;
  for (var i = 0; i < blocks.length; i++) {
    var b = blocks[i];
    var cap = STANDARD[b.key] || (b.items || []).length || 1;
    filled += Math.min(b.filled || 0, cap);   // 已填不超过标准项数
    total += cap;
  }
  var pct = total ? Math.min(100, Math.round(filled / total * 100)) : 0;

  return {
    id: s.id,
    name: s.name,
    initial: (s.name || '').charAt(0),
    gender: s.gender,
    year: s.year,
    school: s.school,
    status: s.status,
    stageName: stage.name || '—',
    blockCount: blocks.length,
    filledCount: filled,
    pct: pct,
    reportCount: (s.reports || []).length,
    consultantName: (s.consultant && s.consultant.name) || ''
  };
}

Page({
  data: {
    identity: 'customer',
    me: {},
    keyword: '',
    all: [],
    list: []
  },

  onLoad: function () {
    var rows = (mock.STUDENTS || []).map(toRow);
    this.setData({
      me: DB_ME,
      all: rows,
      list: rows
    });
  },

  onShow: function () {
    /* 身份若被其他页改过，这里同步（本页固定 customer 视角） */
  },

  /* ---------- 搜索 ---------- */
  onSearch: function (e) {
    var kw = (e.detail.value || '').trim();
    this.setData({ keyword: kw });
    this.filter(kw);
  },

  onClear: function () {
    this.setData({ keyword: '' });
    this.filter('');
  },

  filter: function (kw) {
    var all = this.data.all;
    if (!kw) { this.setData({ list: all }); return; }
    var list = all.filter(function (x) {
      return (x.name.indexOf(kw) > -1) ||
             (x.school && x.school.indexOf(kw) > -1) ||
             (x.year && x.year.indexOf(kw) > -1);
    });
    this.setData({ list: list });
  },

  /* ---------- 下拉刷新 ---------- */
  onPullDownRefresh: function () {
    var self = this;
    setTimeout(function () {
      var rows = (mock.STUDENTS || []).map(toRow);
      self.setData({ all: rows });
      self.filter(self.data.keyword);
      wx.stopPullDownRefresh();
      ui.toast('已刷新');
    }, 400);
  },

  /* ---------- 进档案 ---------- */
  openDetail: function (e) {
    var id = e.currentTarget.dataset.id;
    wx.navigateTo({
      url: '/pages/student/detail/index?mode=staff&id=' + id
    });
  },

  /* ---------- 身份切换 ---------- */
  onIdentityChange: function (e) {
    var key = e.detail.key;
    if (key === 'staff') {
      /* 员工身份 → 电子名片 */
      wx.switchTab({ url: '/pages/card/index' });
    } else if (key === 'parent') {
      /* 家长身份 → 孩子档案 */
      wx.navigateTo({ url: '/pages/parent/home/index' });
    } else {
      /* 已在此身份 */
      this.setData({ identity: 'customer' });
    }
  }
});

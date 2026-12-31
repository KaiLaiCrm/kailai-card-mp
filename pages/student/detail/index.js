/* ============================================================
 * 学员档案详情（双端复用）· 7 页签版
 * ------------------------------------------------------------
 * 页签：基本信息 / 生涯规划 / 学业报告 / 升学报告 / 背景提升 / 测评报告 / 学段时间轴
 *   ↑ 结构对齐 CRM 实测（2026-12-02）；家长端隐藏「沟通记录 / 输出中心 / 数据统计」
 *
 * mode = 'parent'  家长：看自己孩子的档案与报告（基础信息已脱敏）
 * mode = 'staff'   员工：看服务学员（多出「家长填写」入口）
 *
 * 数据：utils/students-mock.js（基础/学段）+ utils/students-extra.js（其余板块）
 * 正式版：CRM student/detail + 各板块接口（契约待确认）
 * ============================================================ */

var mock = require('../../../utils/students-mock.js');
var extraMod = require('../../../utils/students-extra.js');
var ui = require('../../../utils/ui.js');
var config = require('../../../utils/config.js');
var platform = require('../../../utils/platform.js');
var realMod = require('../../../utils/students-real-468.js');
var mpLive = require('../../../utils/mp-live.js');

/* [k,v] → [{k,v}] */
function pairs(arr) {
  return (arr || []).map(function (p) { return { k: p[0], v: p[1] }; });
}

/* 得分率 → 分档色（对齐 CRM：≥75% 绿 / 60~75% 浅绿 / <60% 橙） */
function rateTone(rate) {
  if (rate >= 75) return 'good';
  if (rate >= 60) return 'mid';
  return 'bad';
}

/* 基础 + 学段 → 渲染结构 */
function buildBase(stu) {
  if (!stu) return null;
  var out = {};
  for (var k in stu) { if (stu.hasOwnProperty(k)) out[k] = stu[k]; }
  out.basic = {
    identity: pairs(stu.basic && stu.basic.identity),
    family: pairs(stu.basic && stu.basic.family)
  };
  out.stages = (stu.stages || []).map(function (st) {
    return {
      name: st.name, year: st.year, active: !!st.active,
      blocks: (st.blocks || []).map(function (b) {
        return { key: b.key, name: b.name, filled: b.filled, items: pairs(b.items) };
      })
    };
  });
  return out;
}

var ACAD_TABS = [
  { key: 'score', name: '成绩分析' },
  { key: 'diag',  name: '学科诊断' },
  { key: 'tree',  name: '知识树' },
  { key: 'wrong', name: '错题本' }
];

Page({
  data: {
    mode: 'staff',
    identity: 'customer',
    student: null,
    extra: null,

    tabs: [
      { key: 'basic',      name: '基本信息' },
      { key: 'career',     name: '生涯规划' },
      { key: 'academic',   name: '学业报告' },
      { key: 'admission',  name: '升学报告' },
      { key: 'background', name: '背景提升' },
      { key: 'assessment', name: '测评报告' },
      { key: 'timeline',   name: '学段时间轴' }
    ],
    active: 'basic',

    acadTabs: ACAD_TABS,
    acadTab: 'score',
    bgTabs: [],
    bgTab: 'review',

    openMap: {},

    /* 派生展示数据 */
    subjects: [],
    knSubjects: [],
    wrongTabs: [],
    exam: null,
    bgList: []
  },

  onLoad: function (options) {
    var mode = options.mode === 'parent' ? 'parent' : 'staff';
    var id = Number(options.id || 0);

    var demo = mode === 'parent' && !!config.mockSnapshot && platform.envVersion() === 'develop';
    var that = this;
    if (mode === 'parent' && !demo) {
      mpLive.ensureSession(false).then(function (sess) {
        var sid = Number(sess && sess.student_id);
        if (!sess || sess.role !== 'parent' || !sid || (id && id !== sid)) throw new Error('student binding unavailable');
        return mpLive.getStudent(sid).then(function (live) {
          if (!live || Number(live.id) !== sid) throw new Error('student unavailable');
          that.applyStudent(live, options, false);
        });
      }).catch(function () { that.showUnavailable('parent'); });
      wx.setNavigationBarTitle({ title: '孩子档案' });
      return;
    }
    if (mode === 'staff') {
      var staffPick = id ? (mock.STUDENTS || []).filter(function (x) { return Number(x.id) === id; })[0] : null;
      if (!staffPick) { this.showUnavailable('staff'); return; }
      this.applyStudent(staffPick, options, true);
      return;
    }
    var pick = realMod.getRealStudent(468);
    if (!pick) { this.showUnavailable('parent'); return; }
    this.applyStudent(pick, options, true);
  },

  showUnavailable: function (mode) {
    this.setData({ mode: mode, identity: mode === 'parent' ? 'parent' : 'customer', student: null, extra: null, unavailable: true });
    wx.setNavigationBarTitle({ title: mode === 'parent' ? '孩子档案' : '学员档案' });
  },

  applyStudent: function (pick, options, demo) {
    var mode = options.mode === 'parent' ? 'parent' : 'staff';
    var stu = buildBase(pick);
    var extra = mode === 'staff' || demo ? extraMod.getExtra(pick.id) : {
      career: {}, academic: { subjects: [], diagnoses: [], knowledge: {}, wrongBook: {}, exams: [] },
      admission: { volunteerTable: [], reports: [] }, background: { tabs: [], byTab: {} },
      assessment: { dimensions: [], records: [] }
    };

    /* 各科得分率上色 */
    var subjects = ((extra.academic || {}).subjects || []).map(function (s) {
      return { name: s.name, rate: s.rate, tone: rateTone(s.rate) };
    });

    /* 知识树进度 */
    var knSubjects = (((extra.academic || {}).knowledge || {}).subjects || []).map(function (s) {
      var pct = s.points ? Math.min(100, Math.round((s.evaluated || 0) / s.points * 100)) : 0;
      var started = (s.evaluated || 0) > 0;
      var pctText = pct > 0 ? (pct + '%') : (started ? '不足1%' : '0%');
      return {
        name: s.name, points: s.points, stages: s.stages, modules: s.modules,
        evaluated: s.evaluated, mastery: s.mastery, pct: pct, pctText: pctText,
        started: started
      };
    });

    /* 错题本 chips */
    var wb = (extra.academic || {}).wrongBook || {};
    var wrongTabs = [
      { key: 'all',      name: '全部',   n: wb.all || 0 },
      { key: 'review',   name: '待复习', n: wb.toReview || 0 },
      { key: 'correct',  name: '待订正', n: wb.toCorrect || 0 },
      { key: 'weak',     name: '薄弱',   n: wb.weak || 0 },
      { key: 'mastered', name: '已掌握', n: wb.mastered || 0 }
    ];

    var bg = extra.background || {};
    var bgTab = bg.active || 'review';

    /* 支持从家长端宫格直达某个页签 */
    var VALID = ['basic','career','academic','admission','background','assessment','timeline'];
    var initTab = VALID.indexOf(options.tab) > -1 ? options.tab : 'basic';

    wx.setNavigationBarTitle({ title: mode === 'parent' ? '孩子档案' : '学员档案' });

    this.setData({
      mode: mode,
      identity: mode === 'parent' ? 'parent' : 'customer',
      unavailable: false,
      student: stu,
      extra: extra,
      bgTabs: bg.tabs || [],
      bgTab: bgTab,
      bgList: (bg.byTab || {})[bgTab] || [],
      subjects: subjects,
      knSubjects: knSubjects,
      wrongTabs: wrongTabs,
      exam: ((extra.academic || {}).exams || [])[0] || null,
      active: initTab,
      openMap: { study: true }
    });
  },

  /* ---------- 主页签 ---------- */
  onTab: function (e) {
    this.setData({ active: e.currentTarget.dataset.key });
  },

  /* ---------- 学业子页签 ---------- */
  onAcadTab: function (e) {
    this.setData({ acadTab: e.currentTarget.dataset.key });
  },

  /* ---------- 背景子页签 ---------- */
  onBgTab: function (e) {
    var key = e.currentTarget.dataset.key;
    var bg = (this.data.extra && this.data.extra.background) || {};
    this.setData({
      bgTab: key,
      bgList: (bg.byTab || {})[key] || []
    });
  },

  /* ---------- 学段折叠 ---------- */
  toggleBlock: function (e) {
    var key = e.currentTarget.dataset.key;
    var map = this.data.openMap || {};
    map[key] = !map[key];
    this.setData({ openMap: map });
  },

  /* ---------- 打开文件类报告 ---------- */
  openFile: function (e) {
    var ds = e.currentTarget.dataset;
    wx.navigateTo({
      url: '/pages/student/report/index' +
           '?name=' + encodeURIComponent(ds.name || '') +
           '&ext=' + (ds.ext || 'pdf') +
           '&tag=' + encodeURIComponent(ds.tag || '') +
           '&date=' + (ds.date || '') +
           '&size=' + encodeURIComponent(ds.size || '') +
           '&mode=' + this.data.mode
    });
  },

  /* ---------- 身份切换 ---------- */
  onIdentityChange: function (e) {
    var key = e.detail.key;
    if (key === 'staff') {
      wx.switchTab({ url: '/pages/card/index' });
    } else if (key === 'customer') {
      wx.redirectTo({ url: '/pages/student/list/index' });
    } else {
      this.setData({ identity: 'parent', mode: 'parent' });
      wx.setNavigationBarTitle({ title: '孩子档案' });
    }
  },

  /* ---------- 员工：发起家长填写 ---------- */
  onParentForm: function () {
    ui.toast('家长填写链接已生成，可转发给家长');
  },

  /* ---------- 联系规划师 ---------- */
  onCallConsultant: function () {
    var c = this.data.student && this.data.student.consultant;
    if (c && c.phone && c.phone.indexOf('*') === -1) {
      wx.makePhoneCall({ phoneNumber: c.phone });
    } else {
      ui.toast('演示版电话已脱敏');
    }
  },

  onShareAppMessage: function () {
    var s = this.data.student || {};
    return {
      title: (s.name || '学员') + ' 的学业规划档案',
      path: '/pages/student/detail/index?mode=parent&id=' + (s.id || '')
    };
  }
});

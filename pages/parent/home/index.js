/* ============================================================
 * 家长端首页
 * ------------------------------------------------------------
 * 结构参考：腾讯微卡「产品体验」页（实测长图）
 *   卡面（公司/姓名/部门/头像）→ 电子码折叠条 → 资产条 → 通知条
 *   → 分组宫格（办公服务 / 工卡服务 / 腾讯办公套件）
 * 功能参考：《莱名校 · 高中升学全周期陪跑规划》海报
 *   ① 择校建议 ② 选科决策 ③ 综评档案 ④ 志愿规划
 *
 * 品牌色取自公司 logo 实测：
 *   蓝 #2472BA ｜ 绿 #5AB430 ｜ 深棕黑 #241A12
 * ============================================================ */

var mock = require('../../../utils/students-mock.js');
var realMod = require('../../../utils/students-real-468.js');
var extraMod = require('../../../utils/students-extra.js');
var ui = require('../../../utils/ui.js');
var mpLive = require('../../../utils/mp-live.js');
var config = require('../../../utils/config.js');
var platform = require('../../../utils/platform.js');

var STANDARD = {};
(mock.BLOCK_DEF || []).forEach(function (b) { STANDARD[b.key] = b.expect || 0; });

function pctOf(stu) {
  var st = (stu.stages && stu.stages[0]) || {};
  var blocks = st.blocks || [];
  var f = 0, t = 0;
  for (var i = 0; i < blocks.length; i++) {
    var b = blocks[i];
    var cap = STANDARD[b.key] || (b.items || []).length || 1;
    f += Math.min(b.filled || 0, cap);
    t += cap;
  }
  return t ? Math.min(100, Math.round(f / t * 100)) : 0;
}

/* 分组宫格（对齐微卡的三段式分组） */
var GROUPS = [
  {
    key: 'plan', title: '规划服务',
    items: [
      { key: 'careerPdf',    icon: '🧭', name: '生涯规划', on: true },
      { key: 'subject',      icon: '🧪', name: '选科决策', on: true },
      { key: 'reviewReport', icon: '🏅', name: '综评报告', on: true },
      { key: 'volunteer',    icon: '🎯', name: '志愿规划', on: false }
    ]
  },
  {
    key: 'archive', title: '学业档案',
    items: [
      { key: 'studyPlan',   icon: '📘', name: '学科规划', on: true },
      { key: 'basic',       icon: '📁', name: '学员档案', on: true },
      { key: 'academic',    icon: '📊', name: '学业报告', on: true, badge: '新' },
      { key: 'admission',   icon: '🎓', name: '升学报告', on: true },
      { key: 'assessment',  icon: '🧭', name: '测评报告', on: true }
    ]
  },
  {
    key: 'tools', title: '沟通与工具',
    items: [
      { key: 'parentHandbook',   icon: '📕', name: '家长手册', on: true },
      { key: 'diagnose',         icon: '🔬', name: '学情检测', on: true },
      { key: 'contactConsultant',icon: '💬', name: '联系咨询师', on: true },
      { key: 'contact',          icon: '📞', name: '联系规划师', on: true },
      { key: 'notice',           icon: '🔔', name: '通知公告', on: true }
    ]
  }
];

var TAB_MAP = {
  school: 'career', subject: 'admission', review: 'background', volunteer: 'admission',
  basic: 'basic', academic: 'academic', admission: 'admission', assessment: 'assessment',
  diagnose: 'academic'
};

Page({
  data: {
    view: 'home',
    tabIndex: 0,
    identity: 'parent',
    student: null,
    pct: null,
    reportCount: null,
    noticeCount: null,
    groups: GROUPS,
    codeOpen: false,
    planStage: '',
    planStageLabel: '',
    noticeText: '',
    noticeDate: '',
    liveTag: '',
    demoMode: false,
    loading: true,
    loadError: false,
    empty: false,
    emptyText: '正在加载学员档案…'
  },

  onTabChange: function (e) {
    this.setData({ view: e.detail.key, tabIndex: e.detail.index });
  },
  onSubTab: function (e) {
    var key = e.detail.key;
    var map = { review: 1, volunteer: 2, thinktank: 3, mine: 4, home: 0 };
    if (map[key] !== undefined) this.setData({ view: key, tabIndex: map[key] });
  },
  onGoto: function (e) {
    if (e.detail.url) wx.navigateTo({ url: e.detail.url });
  },

  onLoad: function () {
    var self = this;
    var allowMock = !!config.mockSnapshot && platform.envVersion() === 'develop';
    var sess = mpLive.cachedSession();
    if (sess && (sess.role === 'staff' || sess.role === 'admin')) {
      wx.reLaunch({ url: '/pages/card/index' });
      return;
    }
    if (allowMock) {
      /* 仅 develop + mockSnapshot 开启时展示本地演示快照 */
      this.renderSnapshot();
      this.loadLive();
      return;
    }
    /* 正式形态：先确认会话，再渲染 CRM 数据；未绑定/失败显示空状态 */
    mpLive.ensureSession(false).then(function () {
      self.loadLive();
    }).catch(function (e) {
      self.showEmpty(e);
    });
  },

  renderSnapshot: function () {
    /* ★ 真实数据 student_id=468（CRM 交付文档快照 2026-12-03 22:40） */
    var real = realMod.getRealStudent(468);
    var stu = real || (mock.STUDENTS || [])[0];
    if (!stu) { this.showEmpty(); return; }

    var extra = real ? null : extraMod.getExtra(stu.id);
    var st = (stu.stages && stu.stages[0]) || {};

    /* 真实数据：8 大板块均有数据 = 100%；报告 12 份 */
    var pct = real ? 100 : pctOf(stu);
    var reportN = real ? (stu.reports || []).length
      : (((extra.admission && extra.admission.reports) || []).length +
         ((extra.academic && extra.academic.diagnoses) || []).length +
         Object.keys((extra.background && extra.background.byTab) || {}).reduce(function (a, k) {
           return a + ((extra.background.byTab[k] || []).length);
         }, 0));

    var stageName = real ? (stu.grade || '') : (st.name || '');
    var planStage = '高一', planLabel = '选科决策期';
    if (stageName.indexOf('高二') > -1) { planStage = '高二'; planLabel = '综评积累期'; }
    else if (stageName.indexOf('高三') > -1) { planStage = '高三'; planLabel = '志愿冲刺期'; }

    this.setData({
      loading: false,
      loadError: false,
      empty: false,
      demoMode: true,
      emptyText: '',
      student: {
        id: stu.id,
        name: stu.name,
        initial: (stu.name || '').charAt(0),
        gender: stu.gender,
        year: (real ? stu.examYear + '届' : stu.year),
        school: stu.school,
        stage: stageName,
        stageYear: real ? (stu.enrollYear + '级') : (st.year || '')
      },
      pct: pct,
      reportCount: reportN,
      noticeCount: 1,
      planStage: planStage,
      planStageLabel: planLabel,
      noticeText: '12 月月考后复评学业板块，规划师将同步选科建议',
      noticeDate: '更新于 12/01'
    });
  },

  showEmpty: function (e) {
    var text = '绑定学员后即可查看档案';
    if (e && e.code === 403) text = '尚未绑定学员，请先完成绑定';
    else if (e && e.code && e.code !== 403) text = '暂时无法加载学员数据，请稍后重试';
    var failed = !!(e && e.code && e.code !== 403);
    this.setData({
      loading: false, loadError: failed, empty: true, demoMode: false, emptyText: text, student: null,
      pct: null, reportCount: null, noticeCount: null, noticeText: '', noticeDate: '', liveTag: ''
    });
  },

  onEmptyAction: function () {
    if (this.data.loadError) {
      this.setData({ loading: true, emptyText: '正在加载学员档案…' });
      this.loadLive();
      return;
    }
    this.goBind();
  },

  goBind: function () {
    wx.reLaunch({ url: '/pages/bind/index' });
  },

  loadLive: function () {
    var self = this;
    mpLive.getStudent().then(function (d) {
      if (!d || !d.name) { self.showEmpty(); return; }
      var stageName = d.grade || '';
      var planStage = '高一', planLabel = '选科决策期';
      if (stageName.indexOf('高二') > -1) { planStage = '高二'; planLabel = '综评积累期'; }
      else if (stageName.indexOf('高三') > -1) { planStage = '高三'; planLabel = '志愿冲刺期'; }
      self.setData({
        loading: false,
        loadError: false,
        empty: false,
        emptyText: '',
        student: {
          id: d.id,
          name: d.name,
          initial: (d.name || '').charAt(0),
          gender: d.gender,
          year: (d.examYear || '') + '届',
          school: d.school,
          stage: stageName,
          stageYear: ''
        },
        planStage: planStage,
        planStageLabel: planLabel,
        pct: null,
        reportCount: null,
        noticeCount: null,
        noticeText: '',
        noticeDate: '',
        demoMode: false,
        liveTag: ''
      });
      console.log('[MP-LIVE] 已从 CRM 网关加载学员:', d.name, 'id=', d.id, 'update=', d._updateTime);
    }).catch(function (e) {
      console.warn('[MP-LIVE] 网关不可用:', (e && e.message) || e);
      if (!(!!config.mockSnapshot && platform.envVersion() === 'develop')) self.showEmpty(e);
    });
  },

  /* 档案卡折叠（对应微卡的「电子码」） */
  toggleCode: function () {
    this.setData({ codeOpen: !this.data.codeOpen });
  },

  /* 宫格点击 */
  onService: function (e) {
    var key = e.currentTarget.dataset.key;
    var sid = this.data.student ? this.data.student.id : 0;

    if (key === 'contact' || key === 'contactConsultant') { ui.toast('规划师：夏大勇 138****8000'); return; }
    if (key === 'notice')  { ui.toast(this.data.noticeText); return; }

    /* 报告下载接口尚未接通，不传其他学员的演示文件名。 */
    if (key === 'careerPdf' || key === 'studyPlan' || key === 'parentHandbook' || key === 'reviewReport' || key === 'academic' || key === 'admission') {
      ui.toast('报告内容正在同步，请联系您的规划师');
      return;
    }

    /* 学情检测 → 测评页（独立页面，参考测评类小程序结构） */
    if (key === 'diagnose') {
      wx.navigateTo({ url: '/pages/parent/assess/index' });
      return;
    }

    /* 未开通的服务给出提示（志愿规划） */
    var all = [];
    GROUPS.forEach(function (g) { all = all.concat(g.items); });
    var hit = all.filter(function (x) { return x.key === key; })[0];
    if (hit && !hit.on) { ui.toast('该服务尚未开通，请联系规划师'); return; }

    var tab = TAB_MAP[key] || 'basic';
    wx.navigateTo({
      url: '/pages/student/detail/index?mode=parent&id=' + sid + '&tab=' + tab
    });
  },

  goArchive: function () {
    this.onService({ currentTarget: { dataset: { key: 'basic' } } });
  },

  onIdentityChange: function (e) {
    var key = e.detail.key;
    if (key === 'staff') { wx.switchTab({ url: '/pages/card/index' }); }
    else if (key === 'customer') { wx.redirectTo({ url: '/pages/student/list/index' }); }
    else { this.setData({ identity: 'parent' }); }
  },

  onShareAppMessage: function () {
    var s = this.data.student || {};
    return {
      title: (s.name || '学员') + ' 的学业规划档案',
      path: '/pages/parent/home/index'
    };
  }
});

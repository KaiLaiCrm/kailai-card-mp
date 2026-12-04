/* ============================================================
 * 公开名片页（客户视角 / C 端）· publiccard
 * 用途：咨询师把这一页分享 / 扫码给客户，客户打开即看到
 *       可公开的名片内容 + 预约留资入口。
 * 红线：① 不进 tabBar（客户打开时底部无 tab）
 *       ② 只展示可公开数据：绝不出现 staff_id / 内部业绩 / 编辑入口
 *       ③ 无任何内联「字面 CSS + 绑定」混写（避免 DevTools 误报 semicolon-expected）
 * 数据源：utils/data.js 的 DB.me / DB.brand / DB.flagship
 *                        DB.gradeProducts / DB.news / DB.posters / DB.activities
 * ------------------------------------------------------------
 * 2026-09-19：支持 ?poster=<id> 落地（咨询师在获客页分享活动海报）——
 *   顶部展示该海报内容（封面/标题/时间/地点/期次），底部 CTA 增加
 *   「活动报名」按钮（打开报名表单，选中「预约咨询」以外的报名意图）。
 *   埋点新增：栏目 poster、动作 poster_view / event_signup。
 * ============================================================ */
var dataMod = require('../../utils/data.js');
var ui = require('../../utils/ui.js');
var track = require('../../utils/track.js');
var DB = dataMod.DB;

var GRADES = ['高一', '高二', '高三'];

function todayStr() {
  var d = new Date();
  var p = function (n) { return (n < 10 ? '0' : '') + n; };
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}


/* 海报封面渐变：从 DB.posterThemes 取整串（单一真源，不在页面里手拼色值） */
function themeOf(name) {
  var t = DB.posterThemes || {};
  return t[name] || t.blue || 'linear-gradient(135deg,#2B7FFF,#5B8CFF)';
}

Page({
  data: {
    me: {},
    publicStats: [],
    tabs: [
      { key: 'intro', name: '个人简介' },
      { key: 'product', name: '产品体系' },
      { key: 'news', name: '集团动态' },
      { key: 'activity', name: '近期活动' }
    ],
    tab: 'intro',
    brand: {},
    flagships: [],
    grades: [],
    gradeTab: '高三',
    productList: [],
    /* 从获客页「产品推广」分享进来时带的产品 id（?pid=xxx），用于置顶高亮 */
    hlId: '',
    newsList: [],
    activityList: [],
    /* 从获客页「分享海报」分享进来时带的海报 id（?poster=xxx） */
    poster: null,
    showForm: false,
    formName: '',
    formPhone: '',
    /* 报名弹层（与预约咨询弹层区分：标题/按钮文案/埋点动作不同） */
    formMode: 'book'    /* 'book' = 预约咨询；'signup' = 活动报名 */
  },

  onLoad: function (options) {
    var me = DB.me || {};
    /* 从获客页「产品推广」分享进来会带 ?pid=产品id */
    var pid = (options && options.pid) || '';
    /* 从获客页「分享海报」分享进来会带 ?poster=海报id */
    var posterId = (options && options.poster) || '';

    /* ---------- 埋点：建立会话 + 解析归因（文档 §3.4） ----------
       sid = 销售短码（中性参数，不暴露内部 staff_id）；ch = 渠道；lvl = 转发层级 */
    track.start({
      sid: (options && options.sid) || '',
      channel: (options && options.ch) || '',
      level: (options && options.lvl) || 0,
      scene: (options && options.scene) || '',
      pid: posterId || pid,
      page: 'publiccard'
    });
    track.section(posterId ? 'poster' : 'intro');

    /* ---------- 海报落地：只挑可公开字段（不含内部 lead 数、staff_id） ---------- */
    var poster = null;
    if (posterId) {
      (DB.posters || []).forEach(function (p) { if (p.id === posterId) poster = p; });
      if (poster) {
        poster = {
          id: poster.id,
          title: poster.title,
          sub: poster.sub,
          cover: poster.cover,
          date: poster.date,
          timeText: poster.timeText,
          place: poster.place,
          period: poster.period,
          tag: poster.tag,
          host: poster.host,
          signup: !!poster.signup,
          coverStyle: 'background:' + themeOf(poster.theme)
        };
      }
    }

    /* 只挑可公开字段组装视图，明确不带 staff_id / stats 等内部信息 */
    var pubMe = {
      avatarText: me.staff_realname ? me.staff_realname.charAt(0) : '莱',
      staff_realname: me.staff_realname,
      post: me.post,
      dept: me.dept,
      company: me.company,
      logo: me.logo,
      phone: me.phone,
      phoneRaw: String(me.phone || '').replace(/\s/g, ''),
      wechat: me.wechat,
      slogan: me.slogan,
      tags: me.tags || [],
      schoolPreview: (me.schools || []).slice(0, 2).join('、'),
      intro: me.intro || [],
      /* 技能条宽度预拼成整串，避免 wxml 内联「字面 + 绑定」混写 */
      skills: (me.skills || []).map(function (s) {
        return { name: s.name, level: s.level, levelStyle: 'width:' + s.level + '%' };
      }),
      honors: me.honors || []
    };

    /* 公开信任数字（不引用内部业绩统计） */
    var publicStats = [
      { l: '从业年限', v: '8 年' },
      { l: '服务家庭', v: '400+' },
      { l: '熟悉重点校', v: (me.schools || []).length + ' 所' },
      { l: '家长转介绍', v: '43%' }
    ];

    var grades = GRADES.map(function (g) {
      return { g: g, count: (DB.gradeProducts[g] || []).length };
    });

    this.setData({
      me: pubMe,
      publicStats: publicStats,
      grades: grades,
      poster: poster,
      brand: {
        name: DB.brand.name,
        sub: DB.brand.sub,
        en: DB.brand.en,
        facts: (DB.brand.facts || []).slice(0, 3)
      },
      flagships: (DB.flagship || []).map(function (f) {
        var mods = f.modules || [];
        return {
          id: f.id, name: f.name, star: f.star, period: f.period,
          target: f.target, desc: f.desc, modules3: mods.slice(0, 3),
          moreCount: Math.max(0, mods.length - 3)
        };
      }),
      newsList: DB.news || [],
      activityList: (DB.activities || []).map(function (a) {
        var up = a.date >= todayStr();
        return { id: a.id, name: a.name, date: a.date, lead: a.lead, visit: a.visit, deal: a.deal,
          state: up ? 'upcoming' : 'ended', stateText: up ? '即将开始' : '已结束' };
      })
    });

    this.setData({ hlId: pid });
    this.applyGrade(this.gradeOfPid(pid) || '高三');
    /* 带产品进来 → 直接落到「产品体系」子 tab，客户第一眼就看到被推荐的产品 */
    if (pid) { this.setData({ tab: 'product' }); }
    /* 带海报进来 → 保留默认「个人简介」tab：先看人、再看活动（信任前置） */
    if (poster) {
      track.action('poster_view', { id: poster.id, name: poster.title });
    }
  },

  /* 由产品 id 反查所属年级（g1- ⇒ 高一，g2- ⇒ 高二，g3- ⇒ 高三） */
  gradeOfPid: function (pid) {
    if (!pid) return '';
    for (var i = 0; i < GRADES.length; i++) {
      var arr = DB.gradeProducts[GRADES[i]] || [];
      for (var j = 0; j < arr.length; j++) {
        if (arr[j].id === pid) return GRADES[i];
      }
    }
    return '';
  },

  applyGrade: function (g) {
    var hlId = this.data.hlId;
    var list = (DB.gradeProducts[g] || []).map(function (p) {
      return {
        id: p.id, name: p.name, cat: p.cat, desc: p.desc,
        price: p.price ? '¥' + Number(p.price).toLocaleString() : '',
        time: p.time, persona: p.persona,
        hotLine: '🔥 热度 ' + p.hot + (p.star ? ' · ' + p.star : ''),
        isHl: !!hlId && p.id === hlId
      };
    });
    /* 被推荐的产品置顶（sort 稳定，其余顺序不变） */
    if (hlId) {
      list.sort(function (a, b) { return (b.isHl ? 1 : 0) - (a.isHl ? 1 : 0); });
    }
    this.setData({ gradeTab: g, productList: list });
  },

  /* ---------- 生命周期埋点（停留时长 / 曝光 / 补报） ---------- */
  onReady: function () {
    /* 列表内卡片曝光：可见 ≥50% 且持续 ≥1 秒才计有效曝光（track 内部已按口径判定） */
    track.observe(this, '.fcard', { type: '图文', section: 'product' });
    track.observe(this, '.prod', { type: '图文', section: 'product' });
    track.observe(this, '.news-item', { type: '图文', section: 'news' });
    /* 海报落地：海报卡本身的曝光（客户看了多久海报，是最有价值的素材数据）
       —— 海报是单张、id 取海报 id，section 固定 poster */
    if (this.data.poster) {
      track.observe(this, '.po-hero', { type: '海报', section: 'poster' });
    }
  },
  onShow: function () { track.show(); },
  onHide: function () { track.hide('hide'); },
  onUnload: function () { track.hide('unload'); },

  onTab: function (e) {
    var key = e.currentTarget.dataset.key;
    track.section(key);          /* 栏目级停留（L2） */
    this.setData({ tab: key });
  },

  onGradeTab: function (e) {
    this.applyGrade(e.currentTarget.dataset.g);
  },

  onNews: function (e) {
    track.action('click_news', { id: e.currentTarget.dataset.id });
    wx.navigateTo({ url: '/pages/news/index?id=' + e.currentTarget.dataset.id });
  },

  /* 打电话 */
  onCall: function () {
    var raw = this.data.me.phoneRaw;
    if (!raw) { ui.toast('暂未提供电话'); return; }
    track.action('call');
    wx.makePhoneCall({
      phoneNumber: raw,
      fail: function () { /* 用户取消拨号，无需提示 */ }
    });
  },

  /* 加微信：复制微信号（小程序内不能直接跳转微信） */
  onWechat: function () {
    var wxid = this.data.me.wechat;
    if (!wxid) { ui.toast('暂未提供微信号'); return; }
    track.action('copy_wechat');
    wx.setClipboardData({
      data: wxid,
      success: function () { ui.toast('微信号已复制：' + wxid); }
    });
  },

  /* 预约留资 / 活动报名 —— 同一个弹层，两种模式
     （formMode：'book' 预约咨询；'signup' 活动报名，埋点动作与文案不同） */
  onBook: function () {
    track.action('book_open', { id: 'book', name: '预约咨询' });
    this.setData({ showForm: true, formMode: 'book' });
  },

  /* 活动报名：仅当本次是海报落地且该海报开放报名时才可用 */
  onSignup: function () {
    if (!this.data.poster || !this.data.poster.signup) { ui.toast('该活动暂未开放在线报名'); return; }
    track.action('signup_open', { id: this.data.poster.id, name: this.data.poster.title });
    this.setData({ showForm: true, formMode: 'signup' });
  },

  onFormClose: function () { this.setData({ showForm: false }); },
  noop: function () {},
  onInputName: function (e) { this.setData({ formName: e.detail.value }); },
  onInputPhone: function (e) { this.setData({ formPhone: e.detail.value }); },
  onSubmit: function () {
    var name = String(this.data.formName || '').trim();
    var phone = String(this.data.formPhone || '').trim();
    var mode = this.data.formMode || 'book';
    if (!name) { ui.toast('请填写您的称呼'); return; }
    if (!/^1\d{10}$/.test(phone)) { ui.toast('请填写 11 位手机号'); return; }

    if (mode === 'signup') {
      var po = this.data.poster || {};
      /* ★ 报名埋点：区分「看了海报」与「真的报名」——转化漏斗的关键一跳 */
      track.action('event_signup', { id: po.id, name: po.title });
      this.setData({ showForm: false, formName: '', formPhone: '' });
      ui.toast('报名成功！' + (this.data.me.staff_realname || '咨询师') + ' 会提前提醒您活动安排');
      return;
    }

    /* 测试版：本地提示；正式版在此接 CRM 留资接口 */
    track.action('lead_submit', { id: 'lead', name: '预约留资' });
    this.setData({ showForm: false, formName: '', formPhone: '' });
    ui.toast('预约已提交，' + (this.data.me.staff_realname || '咨询师') + ' 会尽快与您联系');
  },

  onShareAppMessage: function () {
    /* 从海报落地页再转发出去时，把海报参数一起带上（裂变顺着原活动走） */
    var po = this.data.poster;
    var attr = 'ch=share&lvl=1';
    if (po && po.id) {
      return {
        title: po.title + '｜' + (this.data.me.staff_realname || '凯莱咨询师') + ' 邀您参加',
        path: '/pages/publiccard/index?poster=' + po.id + '&' + attr
      };
    }
    return {
      title: (this.data.me.staff_realname || '凯莱教育') + ' · 黑龙江升学规划咨询',
      path: '/pages/publiccard/index'
    };
  }
});

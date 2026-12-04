/* ============================================================
 * 名片页（对应原型 pageCard）
 * 数据源：utils/data.js 的 DB.me / DB.brand / DB.flagship
 *                        DB.gradeProducts / DB.news / DB.activities
 * ============================================================ */
var dataMod = require('../../utils/data.js');
var ui = require('../../utils/ui.js');
var DB = dataMod.DB;

var GRADES = ['高一', '高二', '高三'];

function todayStr() {
  var d = new Date();
  var p = function (n) { return (n < 10 ? '0' : '') + n; };
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}

Page({
  data: {
    identity: 'staff',
    me: {},
    stats: [],
    tabs: [
      { key: 'intro', name: '个人简介' },
      { key: 'product', name: '产品体系' },
      { key: 'news', name: '集团动态' },
      { key: 'activity', name: '近期活动' }
    ],
    cardTab: 'intro',
    gradeTab: '高三',
    grades: [],
    productList: [],
    brand: {},
    flagships: [],
    newsList: [],
    activityList: []
  },

  onLoad: function () {
    var me = DB.me;
    var cardMe = Object.assign({}, me, {
      avatarText: me.staff_realname ? me.staff_realname.charAt(0) : '莱',
      schoolPreview: (me.schools || []).slice(0, 2).join('、'),
      /* 技能条宽度在 js 预拼，wxml 只做纯绑定（规避 IDE css(semicolon-expected) 误报） */
      skills: (me.skills || []).map(function (s) {
        return { name: s.name, level: s.level, barStyle: 'width:' + s.level + '%;' };
      })
    });

    var stats = [
      ['名片浏览', me.stats.view],
      ['带来客资', me.stats.lead],
      ['名片加微', me.stats.wechat],
      ['到访', me.stats.visit],
      ['成交', me.stats.deal]
    ].map(function (p) { return { l: p[0], v: String(p[1]) }; });

    var grades = GRADES.map(function (g) {
      return { g: g, count: (DB.gradeProducts[g] || []).length };
    });

    this.setData({
      me: cardMe,
      stats: stats,
      grades: grades,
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
          moreCount: Math.max(0, mods.length - 3),
          hot: f.hot, view: String(f.view)
        };
      }),
      newsList: DB.news || [],
      activityList: (DB.activities || []).map(function (a) {
        var up = a.date >= todayStr();
        return { id: a.id, name: a.name, date: a.date, lead: a.lead, visit: a.visit, deal: a.deal,
          state: up ? 'upcoming' : 'ended', stateText: up ? '即将开始' : '已结束' };
      })
    });
    this.applyGrade('高三');
  },

  applyGrade: function (g) {
    var list = (DB.gradeProducts[g] || []).map(function (p) {
      return {
        id: p.id, name: p.name, cat: p.cat, desc: p.desc,
        price: p.price ? '¥' + Number(p.price).toLocaleString() : '',
        time: p.time, persona: p.persona, hot: p.hot, star: p.star || '',
        deriveStr: (p.derive && p.derive.length) ? p.derive.slice(0, 2).join('、') : ''
      };
    });
    this.setData({ gradeTab: g, productList: list });
  },

  onCardTab: function (e) {
    this.setData({ cardTab: e.currentTarget.dataset.key });
  },

  onGradeTab: function (e) {
    this.applyGrade(e.currentTarget.dataset.g);
  },

  onDetail: function (e) {
    var page = e.currentTarget.dataset.page;
    var id = e.currentTarget.dataset.id;
    if (page === 'product') {
      wx.navigateTo({ url: '/pages/product/index?id=' + id });
    } else if (page === 'flagship') {
      wx.navigateTo({ url: '/pages/flagship/index?id=' + id });
    } else if (page === 'news') {
      wx.navigateTo({ url: '/pages/news/index?id=' + id });
    } else if (page === 'activity') {
      ui.toast('活动详情：测试版占位（管理后台上线后可查看完整活动页）');
    } else {
      /* brand 暂无独立详情页（品牌介绍已在名片页内呈现） */
      var map = { brand: '品牌介绍' };
      ui.toast((map[page] || '详情') + '已在名片页内呈现');
    }
  },

  onShare: function () {
    ui.toast('分享给客户：请点右上角「···」转发，客户看到的是「客户视角」公开名片页');
  },

  /* 预览客户视角（公开名片页） */
  onPreview: function () {
    wx.navigateTo({ url: '/pages/publiccard/index' });
  },

  /* 身份切换（BOSS 直聘式）：员工 ⇄ 客户 ⇄ 家长 */
  onIdentityChange: function (e) {
    var key = e.detail.key;
    if (key === 'customer') {
      wx.navigateTo({ url: '/pages/student/list/index' });
    } else if (key === 'parent') {
      wx.navigateTo({ url: '/pages/parent/home/index' });
    } else {
      this.setData({ identity: 'staff' });
    }
  },

  onEdit: function () {
    ui.toast('名片编辑：测试版占位');
  },

  onToast: function (e) {
    ui.toast(e.currentTarget.dataset.msg || '');
  },

  onShareAppMessage: function () {
    /* 归因参数（文档 §3.4）：sid 用中性短码，不把内部 staff_id 拼进客户可见的 url */
    var sid = (DB.me && DB.me.sid) || '';
    return {
      title: this.data.me.staff_realname + '的咨询师名片 · 凯莱教育',
      /* 客户点开分享 → 进「公开名片页（客户视角）」，不再落到带 tabBar 的员工端 */
      path: '/pages/publiccard/index?ch=share' + (sid ? '&sid=' + sid + '&lvl=1' : '')
    };
  }
});

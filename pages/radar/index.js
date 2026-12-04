/* ============================================================
 * 雷达页（对应原型 pageRadar）· 数据雷达
 * 数据源：utils/data.js 的 DB.stats / DB.trend / DB.visitors
 *                        DB.rank / DB.alerts / DB.me
 * ------------------------------------------------------------
 * 两处对原型的修正：
 *   1) 「近 7 天趋势」含周一，与公司作息（周一休息）不符 → 排除周一，改 6 个工作日；
 *   2) 原型的 lineChart() 返回 SVG 字符串，小程序 wxml 不支持 <svg>
 *      → 用 view + 百分比高度的分组柱状图重画。
 * ============================================================ */
var dataMod = require('../../utils/data.js');
var util = require('../../utils/util.js');
var ui = require('../../utils/ui.js');

var DB = dataMod.DB;

var SERIES = [
  { key: 'customer', label: '客资', color: '#2B7FFF' },
  { key: 'wechat', label: '加微', color: '#00B578' },
  { key: 'visit', label: '到访', color: '#FF7D00' }
];

/* 公司周一休息，趋势里不出现周一 */
var REST_DAYS = ['周一'];

function scoreColor(s) {
  if (s >= 85) return '#FF5B5B';
  if (s >= 70) return '#FF7D00';
  return '#2B7FFF';
}

Page({
  data: {
    meName: '',
    today: [],
    trendDays: [],
    legend: [],
    visitors: [],
    rank: [],
    alerts: [],
    trendNote: ''
  },

  onLoad: function () {
    this.setData({
      meName: (DB.me && DB.me.staff_realname) || '我',
      today: this.buildToday(),
      legend: SERIES.map(function (s) {
        return { label: s.label, color: s.color, dotStyle: 'background:' + s.color + ';' };
      }),
      trendDays: this.buildTrend(),
      visitors: this.buildVisitors(),
      rank: this.buildRank(),
      alerts: this.buildAlerts()
    });
  },

  /* 今日战报 5 个指标（金额单独转「万」） */
  buildToday: function () {
    var t = (DB.stats && DB.stats.today) || {};
    return [
      { n: String(t.customer || 0), l: '客资', small: false },
      { n: String(t.wechat || 0), l: '加微', small: false },
      { n: String(t.visit || 0), l: '到访', small: false },
      { n: String(t.deal || 0), l: '成交', small: false },
      { n: '¥' + ((t.amount || 0) / 10000).toFixed(2) + '万', l: '金额', small: true }
    ].map(function (o) {
      /* 金额位数多，字号小一档；样式在 js 预拼，wxml 纯绑定 */
      o.nStyle = o.small ? 'font-size:16px;' : '';
      return o;
    });
  },

  /* 分组柱状图：三条序列共用同一个最大值，保证柱高可比 */
  buildTrend: function () {
    var raw = (DB.trend || []).filter(function (d) {
      return REST_DAYS.indexOf(d.day) === -1;
    });
    var gmax = 1;
    raw.forEach(function (d) {
      SERIES.forEach(function (s) { if (Number(d[s.key]) > gmax) gmax = Number(d[s.key]); });
    });
    return raw.map(function (d) {
      return {
        label: d.day,
        bars: SERIES.map(function (s) {
          var v = Number(d[s.key]) || 0;
          var h = Math.max(Math.round(v / gmax * 100), 3);
          return {
            k: s.key, color: s.color, v: v, h: h,
            barStyle: 'height:' + h + '%;background:' + s.color + ';'
          };
        })
      };
    });
  },

  buildVisitors: function () {
    return (DB.visitors || []).map(function (v) {
      var s = Number(v.score) || 0;
      var sc = scoreColor(s);
      return {
        id: v.id, name: v.name, flag: v.flag, company: v.company, from: v.from,
        times: String(v.times), dur: v.dur, score: String(s),
        flagType: v.flag === '高意向' ? 'r' : (v.flag === '待识别' ? 'gray' : 'o'),
        scoreColor: sc,
        /* 评分圈：文字色 + 边框色同源，预拼成整串避免内联样式混写 */
        scoreStyle: 'color:' + sc + ';border-color:' + sc + ';',
        avatarCls: util.avatarCls(v.name),
        initial: (v.name || '?').charAt(0)
      };
    });
  },

  buildRank: function () {
    return (DB.rank || []).map(function (x) {
      return {
        rank: x.rank, name: x.name, me: !!x.me, dept: x.dept, deal: x.deal,
        amountText: util.yuan(x.amount),
        badgeCls: 'rank-badge' + (x.rank <= 3 ? ' r' + x.rank : ''),
        avatarCls: util.avatarCls(x.name),
        initial: (x.name || '?').charAt(0)
      };
    });
  },

  buildAlerts: function () {
    return (DB.alerts || []).map(function (a) {
      return { id: a.id, level: a.level, icon: a.icon, title: a.title, desc: a.desc, todo: a.todo };
    });
  },

  onVisitor: function (e) {
    wx.navigateTo({ url: '/pages/visitor/index?id=' + e.currentTarget.dataset.id });
  },

  onAlert: function (e) {
    wx.navigateTo({ url: '/pages/alert/index?id=' + e.currentTarget.dataset.id });
  }
});

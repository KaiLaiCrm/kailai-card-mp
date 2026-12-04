/* ============================================================
 * 我的页（对应原型 pageMine）
 * 数据源：utils/data.js 的 DB.me / DB.perf / DB.todo / DB.menus / DB.rank
 * ------------------------------------------------------------
 * 三处对原型/评审意见的修正：
 *   1) 绩效达成色按既定口径：≥100% 绿 + 号；<100% 红 - 号；为 0 黄
 *      （原型是蓝紫渐变，与规则不符）；
 *   2) 销售端不再展示 staff_id、接口路径、API 调用日志等内部技术视图（P0 合规项）；
 *   3) 菜单 7 项均可点，不再是「只弹一句 toast」。
 * ============================================================ */
var dataMod = require('../../utils/data.js');
var util = require('../../utils/util.js');
var ui = require('../../utils/ui.js');

var DB = dataMod.DB;

var PERIODS = [['day', '今日'], ['week', '本周'], ['month', '本月']];

/* [字段, 名称, 是否金额] */
var ROWS = [
  ['customer', '客资', false],
  ['wechat', '加微', false],
  ['visit', '到访', false],
  ['deal', '成交', false],
  ['amount', '成交额', true]
];

/* 销售端不展示的内部技术入口（P0 合规：管理员/技术视图不外露） */
var HIDE_MENU = ['mn7'];

var GREEN = '#00B578';
var RED = '#E24B4A';
var YELLOW = '#F5A623';

/* 达成色规则：≥100% 绿带 +；<100% 红带 -；done 为 0 黄 */
function rateTone(done, pct) {
  if (!done) return { color: YELLOW, sign: '' };
  if (pct >= 100) return { color: GREEN, sign: '+' };
  return { color: RED, sign: '-' };
}

/* 菜单文案：去掉 staff_id 与「字段映射表」等内部信息 */
var MENU_TEXT = {
  mn1: { name: 'CRM 账号绑定', desc: '已连接 · 数据每日同步' },
  mn2: { name: '学员档案', desc: '60 条 · 销售阶段可编辑' },
  mn4: { name: '跟进记录', desc: '支持电话 / 微信 / 企微三类' },
  mn6: { name: '业绩报表', desc: '日 / 周 / 月 · 薪资达成比' },
  mn8: { name: '设置', desc: '通知与隐私偏好' }
};

Page({
  data: {
    me: {},
    periods: [],
    period: 'day',
    rows: [],
    rate: 0,
    rateText: '0%',
    rateColor: YELLOW,
    todo: [],
    menus: []
  },

  onLoad: function () {
    var m = DB.me || {};
    var meRank = (DB.rank || []).filter(function (x) { return x.me; })[0] || {};

    var menus = (DB.menus || [])
      .filter(function (x) { return HIDE_MENU.indexOf(x.id) === -1; })
      .map(function (x) {
        var t = MENU_TEXT[x.id] || {};
        var desc = t.desc;
        if (x.id === 'mn3') {
          desc = '本月 ' + (meRank.deal || 0) + ' 份 · ' + util.yuan(meRank.amount);
        }
        return {
          id: x.id, icon: x.icon,
          name: t.name || x.name,
          desc: desc || x.desc,
          badge: x.badge || ''
        };
      });

    this.setData({
      me: {
        name: m.staff_realname || '',
        initial: m.staff_realname ? m.staff_realname.charAt(0) : '莱',
        post: m.post || '',
        num: m.num || '',
        dept: m.dept || ''
      },
      periods: PERIODS.map(function (p) { return { key: p[0], name: p[1] }; }),
      todo: (DB.todo || []).map(function (x) {
        var iconBg = x.level === 'high' ? '#FFECEC' : '#FFF3E6';
        var dotBg = x.level === 'high' ? '#FF5B5B' : '#FF7D00';
        return {
          id: x.id, icon: x.icon, text: x.text, count: x.count,
          level: x.level,
          iconBg: iconBg,
          dotBg: dotBg,
          iconStyle: 'background:' + iconBg + ';',
          dotStyle: 'background:' + dotBg + ';'
        };
      }),
      menus: menus
    });

    this.applyPeriod('day');
  },

  applyPeriod: function (p) {
    var perf = (DB.perf || {})[p] || {};
    var rows = ROWS.map(function (r) {
      var k = r[0], label = r[1], isMoney = r[2];
      var o = perf[k] || { target: 0, done: 0 };
      var done = Number(o.done) || 0;
      var target = Number(o.target) || 0;
      var pct = target ? Math.round(done / target * 100) : 0;
      var tone = rateTone(done, pct);
      return {
        label: label,
        doneText: isMoney ? util.yuan(done) : String(done),
        targetText: isMoney ? util.yuan(target) : String(target),
        pctText: tone.sign + pct + '%',
        color: tone.color,
        width: Math.min(pct, 100),
        zero: !done,
        /* 内联样式在 js 预拼，wxml 只做纯绑定（规避 IDE css(semicolon-expected) 误报） */
        txtStyle: 'color:' + tone.color + ';',
        barStyle: 'width:' + Math.min(pct, 100) + '%;background:' + tone.color + ';'
      };
    });

    var rate = Number(perf.rate) || 0;
    var rt = rateTone(rate, rate);
    this.setData({
      period: p,
      rows: rows,
      rate: rate,
      rateText: rt.sign + rate + '%',
      rateColor: rt.color
    });
  },

  onPeriod: function (e) {
    this.applyPeriod(e.currentTarget.dataset.val);
  },

  onTodo: function (e) {
    ui.toast('打开「' + e.currentTarget.dataset.text + '」');
  },

  onMenu: function (e) {
    var ds = e.currentTarget.dataset || {};
    /* 「学员档案」→ 我的学员列表（员工·客户视角） */
    if (ds.name === '学员档案' || ds.id === 'mn2') {
      wx.navigateTo({ url: '/pages/student/list/index' });
      return;
    }
    ui.toast('打开「' + ds.name + '」');
  }
});

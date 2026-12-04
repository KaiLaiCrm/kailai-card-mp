/* ============================================================
 * 客户页（对应原型 pageCrm）
 * 数据源：utils/data.js 的 DB.customers / DB.funnel（mock）
 * ============================================================ */
var dict = require('../../utils/dict.js');
var dataMod = require('../../utils/data.js');
var ui = require('../../utils/ui.js');

var DB = dataMod.DB;
var DICT = dict.DICT;

/* 状态筛选 chips，与原型保持一致（0 = 全部状态） */
var CHIP_IDS = [0, 38, 43, 45, 67, 64, 89, 48, 56, 3, 13];

function copyWith(o, extra) {
  var r = {};
  for (var k in o) { if (o.hasOwnProperty(k)) r[k] = o[k]; }
  for (var j in extra) { if (extra.hasOwnProperty(j)) r[j] = extra[j]; }
  return r;
}

Page({
  data: {
    funnel: [],
    views: [],
    chips: [],
    list: [],
    seaView: 'private',
    statusFilter: 0,
    selectMode: false,
    selected: [],
    selectedCount: 0,
    sheetVisible: false,
    sheetTitle: '',
    sheetSub: '',
    sheetItems: [],
    modalVisible: false,
    modalTitle: '',
    modalBody: '',
    modalOk: '确认'
  },

  onLoad: function () {
    var chips = CHIP_IDS.map(function (id) {
      return { id: id, label: id === 0 ? '全部状态' : (DICT.status[id] || '未知') };
    });
    this.setData({ chips: chips, funnel: this.buildFunnel() });
    this.refresh();
  },

  buildFunnel: function () {
    var max = 1;
    DB.funnel.forEach(function (f) { if (f.value > max) max = f.value; });
    return DB.funnel.map(function (f, i) {
      var prev = i > 0 ? DB.funnel[i - 1].value : 0;
      var w = Math.max(Math.round(f.value / max * 100), 3);
      return {
        label: f.label,
        value: f.value,
        color: f.color,
        width: w,
        /* 内联样式统一在 js 预拼成整串，wxml 只做纯绑定
           （规避 IDE css(semicolon-expected) 误报，见 09-17 踩坑记录） */
        valStyle: 'font-size:14px;font-weight:700;color:' + f.color + ';margin-top:1px;',
        barStyle: 'width:' + w + '%;background:' + f.color + ';',
        conv: prev ? '转化 ' + Math.round(f.value / prev * 100) + '%' : '入口'
      };
    });
  },

  refresh: function () {
    var seaView = this.data.seaView;
    var statusFilter = this.data.statusFilter;
    var selected = this.data.selected;

    var list = DB.customers.filter(function (c) {
      if (seaView === 'private' && c.is_seas !== 0) return false;
      if (seaView === 'public' && c.is_seas !== 1) return false;
      if (statusFilter && c.status_id !== statusFilter) return false;
      return true;
    }).sort(function (a, b) {
      return String(b.update_time).localeCompare(String(a.update_time));
    }).map(function (c) {
      return copyWith(c, { _sel: selected.indexOf(c.customer_id) > -1 });
    });

    var priv = 0, pub = 0;
    DB.customers.forEach(function (c) { if (c.is_seas === 0) priv++; else pub++; });

    this.setData({
      list: list,
      selectedCount: selected.length,
      views: [
        { key: 'private', name: '私海', count: priv },
        { key: 'public', name: '公海', count: pub },
        { key: 'all', name: '全部', count: DB.customers.length }
      ]
    });
  },

  onSeaView: function (e) {
    this.setData({ seaView: e.currentTarget.dataset.key, selected: [], selectMode: false });
    this.refresh();
  },

  onChip: function (e) {
    this.setData({ statusFilter: Number(e.currentTarget.dataset.id) });
    this.refresh();
  },

  toggleSelectMode: function () {
    var on = !this.data.selectMode;
    this.setData({ selectMode: on, selected: [] });
    this.refresh();
  },

  onRow: function (e) {
    if (this.data.selectMode) { this.onToggle(e); return; }
    wx.navigateTo({ url: '/pages/customer/index?id=' + e.detail.id });
  },

  onToggle: function (e) {
    var id = e.detail.id;
    var sel = this.data.selected.slice();
    var i = sel.indexOf(id);
    if (i > -1) sel.splice(i, 1); else sel.push(id);
    this.setData({ selected: sel });
    this.refresh();
  },

  onSelectAll: function () {
    var ids = this.data.list.map(function (c) { return c.customer_id; });
    var allOn = ids.length > 0 && this.data.selected.length === ids.length;
    this.setData({ selected: allOn ? [] : ids });
    this.refresh();
  },

  onBatch: function () {
    var isPublic = this.data.seaView === 'public';
    this.setData({
      sheetVisible: true,
      sheetTitle: isPublic ? '批量领取' : '批量移回公海',
      sheetSub: '已选 ' + this.data.selected.length + ' 个客户',
      sheetItems: isPublic
        ? [{ key: 'claim', label: '确认领取到私海' }]
        : [{ key: 'tosea', label: '确认移回公海', colorStyle: 'color:#E24B4A;' }]
    });
  },

  onSheetSelect: function (e) {
    this.setData({ sheetVisible: false });
    if (e.detail.key === '__cancel') return;
    this.setData({
      modalVisible: true,
      modalTitle: '二次确认',
      modalBody: '将对 ' + this.data.selected.length + ' 个客户执行批量操作，操作会先做影响范围核查。',
      modalOk: '确认执行'
    });
  },

  onSheetCancel: function () { this.setData({ sheetVisible: false }); },

  onModalConfirm: function () {
    this.setData({ modalVisible: false });
    /* 测试版走 mock，不会真的写 CRM。真实批量必须走 crm-adapter 并遵守批量操作铁律。 */
    ui.toast('测试版：批量操作未真实调用 CRM');
  },

  onModalCancel: function () { this.setData({ modalVisible: false }); }
});

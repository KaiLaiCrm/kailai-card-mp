/* ============================================================
 * 数据质量 / 业务告警详情
 * 数据源：utils/data.js 的 DB.alerts（mock，均为 9/2 核验真实待办）
 * 真实环境：crm-adapter.getAlert(id)
 * ============================================================ */
var dataMod = require('../../utils/data.js');
var ui = require('../../utils/ui.js');
var DB = dataMod.DB;

var LEVEL = {
  high: { cls: 'r', label: '高危', border: '#FF5B5B' },
  mid: { cls: 'o', label: '中危', border: '#FF7D00' },
  low: { cls: 'gray', label: '提示', border: '#FFB300' }
};

Page({
  data: { notFound: false, vm: {} },

  onLoad: function (options) {
    var a = null;
    DB.alerts.forEach(function (x) { if (x.id === options.id) a = x; });
    if (!a) { this.setData({ notFound: true }); return; }
    var lv = LEVEL[a.level] || LEVEL.low;
    this.setData({
      notFound: false,
      vm: {
        id: a.id, icon: a.icon, title: a.title, desc: a.desc,
        action: a.action, todo: a.todo || '',
        levelCls: lv.cls, levelLabel: lv.label, levelBorder: lv.border,
        /* 左侧等级色条在 js 预拼，wxml 只做纯绑定（规避 IDE css(semicolon-expected) 误报） */
        borderStyle: 'border-left:4px solid ' + lv.border + ';'
      }
    });
  },

  onAction: function () { ui.toast('测试版：' + this.data.vm.action + ' 未真实发起'); }
});

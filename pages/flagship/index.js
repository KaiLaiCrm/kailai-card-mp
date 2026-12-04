/* ============================================================
 * 旗舰班型详情（莱名校四大服务班型）
 * 数据源：utils/data.js 的 DB.flagship（mock）
 * 真实环境：crm-adapter.getClass(id)
 * ============================================================ */
var dataMod = require('../../utils/data.js');
var ui = require('../../utils/ui.js');
var DB = dataMod.DB;

Page({
  data: { notFound: false, vm: {} },

  onLoad: function (options) {
    var f = null;
    DB.flagship.forEach(function (x) { if (x.id === options.id) f = x; });
    if (!f) { this.setData({ notFound: true }); return; }
    this.setData({
      notFound: false,
      vm: {
        id: f.id, name: f.name, period: f.period, star: f.star,
        target: f.target, price: f.price, desc: f.desc,
        modules: f.modules || [], deliver: f.deliver || [],
        hot: f.hot || 0, view: f.view || 0
      }
    });
  },

  onBook: function () { ui.toast('测试版：预约未真实发起'); },
  onDetail: function () { ui.toast('测试版：未真实发起'); }
});

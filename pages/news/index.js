/* ============================================================
 * 集团动态 / 品牌动态详情
 * 数据源：utils/data.js 的 DB.news（mock）
 * 真实环境：CMS / 公众号文章接口
 * ============================================================ */
var dataMod = require('../../utils/data.js');
var ui = require('../../utils/ui.js');
var DB = dataMod.DB;

Page({
  data: { notFound: false, vm: {} },

  onLoad: function (options) {
    var n = null;
    DB.news.forEach(function (x) { if (x.id === options.id) n = x; });
    if (!n) { this.setData({ notFound: true }); return; }
    this.setData({
      notFound: false,
      vm: {
        id: n.id, date: n.date, tag: n.tag, source: n.source,
        title: n.title, summary: n.summary, url: n.url || '',
        note: n.note || ''
      }
    });
  },

  onCopy: function () {
    if (!this.data.vm.url) { ui.toast('原文链接为空'); return; }
    wx.setClipboardData({ data: this.data.vm.url, success: function () { ui.toast('链接已复制'); } });
  },
  onShare: function () { ui.toast('测试版：转发未真实发起'); }
});

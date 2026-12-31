/* 家长端 · 综评档案（与 H5 renderReview 同源） */
var pv = require('../../../utils/parent-view-data.js');
Page({
  data: { tabs: [], byTab: {}, cur: 'review', files: [], progress: [], available: false },
  onLoad: function () {
    var that = this;
    pv.buildAll().then(function (x) {
      that.setData({
        tabs: x.review.tabs,
        byTab: x.review.byTab,
        cur: 'review',
        files: x.review.byTab.review || [],
        progress: x.review.progress,
        available: x.available,
        demo: x.source === 'demo'
      });
    });
  },
  onTab: function (e) {
    var k = e.currentTarget.dataset.k;
    this.setData({ cur: k, files: this.data.byTab[k] || [] });
  },
  openReport: function (e) {
    var d = e.currentTarget.dataset;
    if (!this.data.demo) { wx.showToast({ title: '报告详情暂不可用', icon: 'none' }); return; }
    wx.navigateTo({
      url: '/pages/student/report/index?mode=parent&name=' + encodeURIComponent(d.n) +
        '&tag=' + encodeURIComponent('综评报告') + '&ext=' + (d.ext || 'docx')
    });
  },
  goDetail: function () {
    if (!this.data.available && !this.data.demo) { wx.showToast({ title: '档案暂不可用', icon: 'none' }); return; }
    wx.navigateTo({ url: '/pages/student/detail/index?mode=parent&tab=background' });
  }
});

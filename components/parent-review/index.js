var pv = require('../../utils/parent-view-data.js');
Component({
  data: { tabs: [], byTab: {}, cur: 'review', files: [], progress: [], available: false, demo: false },
  attached: function () {
    var that = this;
    pv.buildAll().then(function (x) {
      that.setData({ tabs: x.review.tabs, byTab: x.review.byTab, cur: 'review',
        files: x.review.byTab.review || [], progress: x.review.progress,
        available: x.available, demo: x.source === 'demo' });
    });
  },
  methods: {
    onTab: function (e) { var k = e.currentTarget.dataset.k; this.setData({ cur: k, files: this.data.byTab[k] || [] }); },
    openReport: function (e) { var d = e.currentTarget.dataset;
      if (!this.data.demo) { wx.showToast({ title: '报告详情暂不可用', icon: 'none' }); return; }
      wx.navigateTo({ url: '/pages/student/report/index?mode=parent&name=' + encodeURIComponent(d.n) + '&tag=' + encodeURIComponent('综评报告') + '&ext=' + (d.ext || 'docx') }); },
    goDetail: function () {
      if (!this.data.available) { wx.showToast({ title: '档案暂不可用', icon: 'none' }); return; }
      wx.navigateTo({ url: '/pages/student/detail/index?mode=parent&tab=background' });
    }
  }
});

var pv = require('../../utils/parent-view-data.js');
Component({
  data: { tabs: [], byTab: {}, cur: 'review', files: [], progress: [] },
  attached: function () {
    var x = pv.buildAll();
    this.setData({ tabs: x.review.tabs, byTab: x.review.byTab, cur: 'review',
      files: x.review.byTab.review || [], progress: x.review.progress });
  },
  methods: {
    onTab: function (e) { var k = e.currentTarget.dataset.k; this.setData({ cur: k, files: this.data.byTab[k] || [] }); },
    openReport: function (e) { var d = e.currentTarget.dataset;
      wx.navigateTo({ url: '/pages/student/report/index?mode=parent&name=' + encodeURIComponent(d.n) + '&tag=' + encodeURIComponent('综评报告') + '&ext=' + (d.ext || 'docx') }); },
    goDetail: function () { wx.navigateTo({ url: '/pages/student/detail/index?mode=parent&id=468&tab=background' }); }
  }
});

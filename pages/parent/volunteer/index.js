/* 家长端 · 志愿填报（与 H5 renderVolunteer 同源） */
var pv = require('../../../utils/parent-view-data.js');
Page({
  data: { reports: [], paths: [], scores: {}, year: '', entries: [], available: false, demo: false },
  onLoad: function () {
    var that = this;
    pv.buildAll().then(function (x) {
    var r0 = x.volunteer.reports[0] || {};
    that.setData({
      reports: x.volunteer.reports,
      paths: x.volunteer.paths,
      scores: x.volunteer.scores,
      year: x.volunteer.year,
      entries: [
        { ic: '📊', t: '选科分析', k: 'report', bg: '#E8F3FF' },
        { ic: '🏫', t: '院校库', k: 'thinktank', bg: '#EAF7EE' },
        { ic: '📈', t: '录取难度', k: 'edu', bg: '#FFF3E6' },
        { ic: '📋', t: '志愿方案', k: 'plan', bg: '#F3EEFB' }
      ],
      firstReport: { name: r0.name || '', ext: r0.ext || '', tag: r0.tag || '' },
      available: x.available,
      demo: x.source === 'demo'
    });
    });
  },
  onEntry: function (e) {
    var k = e.currentTarget.dataset.k;
    var that = this;
    if (k === 'report') {
      var r = this.data.firstReport;
      if (!this.data.demo) { wx.showToast({ title: '报告详情暂不可用', icon: 'none' }); return; }
      if (!r.name) { wx.showToast({ title: '暂无选科报告', icon: 'none' }); return; }
      wx.navigateTo({ url: '/pages/student/report/index?mode=parent&name=' + encodeURIComponent(r.name) + '&tag=' + encodeURIComponent(r.tag) + '&ext=' + (r.ext || 'docx') });
    } else if (k === 'thinktank') {
      wx.redirectTo({ url: '/pages/parent/thinktank/index' });
    } else if (k === 'edu') {
      wx.showModal({ title: '易度录取难度榜', content: '易度排名提供各省高考录取难度排名与实时报考热度排名，更贴近「多少分能上」的家长视角。本预览以软科榜单展示真实数据；易度榜单需接入其官方数据源后呈现，避免编造分数。', showCancel: false });
    } else {
      wx.showModal({ title: '志愿方案', content: '当前阶段：' + this.data.year + ' · 尚未填报。志愿表由规划师在高三阶段一对一填报；当前已上传的选科/升学报告可在下方查看。', showCancel: false });
    }
  },
  openReport: function (e) {
    if (!this.data.demo) { wx.showToast({ title: '报告详情暂不可用', icon: 'none' }); return; }
    var d = e.currentTarget.dataset;
    wx.navigateTo({ url: '/pages/student/report/index?mode=parent&name=' + encodeURIComponent(d.n) + '&tag=' + encodeURIComponent(d.t) + '&ext=' + (d.ext || 'docx') });
  },
  onPath: function (e) {
    var i = Number(e.currentTarget.dataset.i);
    var p = this.data.paths[i];
    if (!p) return;
    wx.showModal({ title: p.name, content: p.desc + '\n\n薪资参考：' + p.sub, showCancel: false });
  }
});

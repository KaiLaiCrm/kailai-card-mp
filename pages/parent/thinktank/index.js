/* 家长端 · 智库（与 H5 renderThinktank 同源） */
var pv = require('../../../utils/parent-view-data.js');
Page({
  data: { ranks: [], news: [], src: 'shr', prov: '', kw: '',
    provs: ['北京','上海','浙江','黑龙江','江苏','广东'], shown: [] },
  onLoad: function () {
    var x = pv.buildAll();
    this.setData({ ranks: x.thinktank.ranks, news: x.thinktank.news, shown: x.thinktank.ranks.slice(0, 15) });
  },
  applyFilter: function () {
    var that = this;
    var list = this.data.ranks.filter(function (u) {
      if (that.data.prov && u.prov !== that.data.prov) return false;
      if (that.data.kw && u.name.indexOf(that.data.kw) === -1) return false;
      return true;
    }).slice(0, 15);
    this.setData({ shown: list });
  },
  onSrc: function (e) { this.setData({ src: e.currentTarget.dataset.k }); },
  onProv: function (e) {
    var p = e.currentTarget.dataset.p;
    this.setData({ prov: this.data.prov === p ? '' : p }, this.applyFilter.bind(this));
  },
  onKw: function (e) { this.setData({ kw: e.detail.value }, this.applyFilter.bind(this)); },
  onNews: function (e) {
    var k = e.currentTarget.dataset.k;
    var news = this.data.news.map(function (n) { n.open = (n.key === k) ? !n.open : n.open; return n; });
    this.setData({ news: news });
  },
  onCollege: function (e) {
    var d = e.currentTarget.dataset;
    wx.showModal({ title: d.n + ' · ' + d.s, content: '软科中国大学排名 2026：第 ' + d.r + ' 名，得分 ' + d.s +
      '。\n标签：' + d.t + '。\n\n排名仅供择校参考，2029 高考须以当年官方数据为准。', showCancel: false });
  },
  onEdu: function () {
    wx.showModal({ title: '易度录取难度榜', content: '易度排名提供各省高考录取难度排名与实时报考热度排名，更贴近「多少分能上」的家长视角。本预览暂以软科榜单展示真实数据；易度榜单需接入其官方数据源后呈现，避免编造分数。', showCancel: false });
  },
  onAssess: function () { wx.navigateTo({ url: '/pages/parent/assess/index' }); }
});

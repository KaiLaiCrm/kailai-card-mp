var pv = require('../../utils/parent-view-data.js');
Component({
  data: { reports: [], paths: [], scores: {}, year: '', entries: [], firstReport: {} },
  attached: function () {
    var x = pv.buildAll(); var r0 = x.volunteer.reports[0] || {};
    this.setData({ reports: x.volunteer.reports, paths: x.volunteer.paths,
      scores: x.volunteer.scores, year: x.volunteer.year,
      entries: [ { ic:'📊',t:'选科分析',k:'report',bg:'#E8F3FF' }, { ic:'🏫',t:'院校库',k:'thinktank',bg:'#EAF7EE' },
                 { ic:'📈',t:'录取难度',k:'edu',bg:'#FFF3E6' }, { ic:'📋',t:'志愿方案',k:'plan',bg:'#F3EEFB' } ],
      firstReport: { name: r0.name||'', ext: r0.ext||'', tag: r0.tag||'' } });
  },
  methods: {
    onEntry: function (e) {
      var k = e.currentTarget.dataset.k;
      if (k === 'report') {
        var r = this.data.firstReport;
        if (!r.name) { wx.showToast({title:'暂无选科报告',icon:'none'}); return; }
        wx.navigateTo({ url: '/pages/student/report/index?mode=parent&name=' + encodeURIComponent(r.name) + '&tag=' + encodeURIComponent(r.tag) + '&ext=' + (r.ext||'docx') });
      } else if (k === 'thinktank') {
        this.triggerEvent('gotab', { key: 'thinktank' });
      } else if (k === 'edu') {
        wx.showModal({ title:'易度录取难度榜', content:'易度排名提供各省高考录取难度排名与实时报考热度排名，更贴近「多少分能上」的家长视角。本预览暂以软科榜单展示真实数据；易度榜单需接入其官方数据源后呈现，避免编造分数。', showCancel:false });
      } else {
        wx.showModal({ title:'志愿方案', content:'当前阶段：'+this.data.year+' · 尚未填报。志愿表由规划师在高三阶段一对一填报；当前已上传的选科/升学报告可在下方查看。', showCancel:false });
      }
    },
    openReport: function (e) { var d=e.currentTarget.dataset;
      wx.navigateTo({ url: '/pages/student/report/index?mode=parent&name=' + encodeURIComponent(d.n) + '&tag=' + encodeURIComponent(d.t) + '&ext=' + (d.ext||'docx') }); },
    onPath: function (e) { var p=this.data.paths[Number(e.currentTarget.dataset.i)]; if(!p)return;
      wx.showModal({ title:p.name, content:p.desc+'\n\n薪资参考：'+p.sub, showCancel:false }); }
  }
});

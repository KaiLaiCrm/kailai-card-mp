/* 家长端 · 我的（与 H5 renderMine 同源） */
var pv = require('../../../utils/parent-view-data.js');
Page({
  data: { name: '', initial: '', relation: '', student: '', rows: [] },
  onLoad: function () {
    var x = pv.buildAll();
    this.setData({ name: x.mine.name, initial: x.mine.initial,
      relation: x.mine.relation, student: x.mine.student, rows: x.mine.rows });
  },
  onRow: function (e) {
    var d = e.currentTarget.dataset;
    if (d.k === 'basic' || d.k === 'assessment') {
      wx.navigateTo({ url: '/pages/student/detail/index?mode=parent&id=468&tab=' + d.k });
    } else if (d.k === 'contact') {
      wx.showModal({ title: '联系规划师', content: '规划师：夏大勇\n电话：138****8000\n\n如需修改档案信息、核对报告或预约沟通，请直接联系规划师。', showCancel: false });
    } else if (d.k === 'notice') {
      wx.showModal({ title: d.t, content: '2026-12 月考后复评学业板块\n2027-01 寒假：企业参观 + 研究性学习启动\n2027-03 选科确认会（家长+学生+规划师）', showCancel: false });
    }
  }
});

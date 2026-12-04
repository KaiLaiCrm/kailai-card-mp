/* ============================================================
 * 产品详情（年级产品线 / 莱名校产品）
 * 数据源：utils/data.js 的 DB.gradeProducts（mock）
 * 真实环境：crm-adapter.getProduct(id)
 * ============================================================ */
var dataMod = require('../../utils/data.js');
var ui = require('../../utils/ui.js');
var DB = dataMod.DB;

var GRADES = ['高一', '高二', '高三'];

function findProduct(id) {
  for (var i = 0; i < GRADES.length; i++) {
    var arr = DB.gradeProducts[GRADES[i]] || [];
    for (var j = 0; j < arr.length; j++) {
      if (arr[j].id === id) return { grade: GRADES[i], p: arr[j] };
    }
  }
  return null;
}

/* 按产品名查找 id（用于衍生关联跳转） */
function findIdByName(name) {
  for (var i = 0; i < GRADES.length; i++) {
    var arr = DB.gradeProducts[GRADES[i]] || [];
    for (var j = 0; j < arr.length; j++) {
      if (arr[j].name === name) return arr[j].id;
    }
  }
  return '';
}

Page({
  data: { notFound: false, vm: {}, derives: [] },

  onLoad: function (options) {
    var r = findProduct(options.id);
    if (!r) { this.setData({ notFound: true }); return; }
    var p = r.p;
    var vm = {
      id: p.id,
      grade: r.grade,
      name: p.name,
      cat: p.cat || '',
      star: p.star || '',
      price: p.price || '面议',
      hot: p.hot || 0,
      persona: p.persona || '',
      time: p.time || '',
      desc: p.desc || '',
      values: p.value || []
    };
    var derives = (p.derive || []).map(function (d) {
      var did = findIdByName(d);
      return {
        name: d, id: did,
        /* 有独立详情页的关联产品高亮成可点态；样式在 js 预拼，wxml 纯绑定 */
        linkStyle: did
          ? 'margin:0 8px 8px 0;background:#EAF2FF;color:#2B7FFF;'
          : 'margin:0 8px 8px 0;'
      };
    });
    this.setData({ notFound: false, vm: vm, derives: derives });
  },

  onPush: function () { ui.toast('测试版：未真实推送给客户'); },
  onPlan: function () { ui.toast('测试版：未真实加入方案'); },
  onDerive: function (e) {
    var id = e.currentTarget.dataset.id;
    if (!id) { ui.toast('该关联产品暂无独立详情'); return; }
    wx.navigateTo({ url: '/pages/product/index?id=' + id });
  }
});

/* ============================================================
 * 趋势图（柱状）
 * ------------------------------------------------------------
 * 原型的 lineChart() 返回 SVG 字符串，而小程序 wxml 不支持 <svg> 标签，
 * 这里用 view + 百分比高度重画。节后可换 canvas 2d 版还原折线。
 * 同时修正原型的「周一」问题：公司周一休息，调用方应传入已排除周一的点。
 * ------------------------------------------------------------
 * 2026-09-18：柱体样式（高 + 底色）改在 observers 里预拼成整串，
 * wxml 只做纯绑定，规避 IDE css(semicolon-expected) 误报。
 * ============================================================ */
Component({
  properties: {
    /* [{ label: '09-10', value: 12 }] */
    points: { type: Array, value: [] },
    color: { type: String, value: '#2B7FFF' },
    unit: { type: String, value: '' }
  },
  data: { bars: [] },
  observers: {
    'points, color': function (pts, color) {
      pts = pts || [];
      var base = color || '#2B7FFF';
      var max = 1;
      pts.forEach(function (p) { if (Number(p.value) > max) max = Number(p.value); });
      this.setData({
        bars: pts.map(function (p) {
          var v = Number(p.value) || 0;
          var h = Math.max(Math.round(v / max * 100), 4);
          return {
            label: p.label, value: v, h: h,
            barStyle: 'height:' + h + '%;background:' + base + ';'
          };
        })
      });
    }
  }
});

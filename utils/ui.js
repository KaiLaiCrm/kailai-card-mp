/* ============================================================
 * 轻提示封装
 * 原型的 toast 是自定义居中气泡；小程序统一走原生 wx.showToast，
 * 视觉接近且不会出现层级 / 定位问题。
 * ============================================================ */

function toast(msg, ms) {
  wx.showToast({ title: String(msg || ''), icon: 'none', duration: ms || 2200 });
}

module.exports = { toast: toast };

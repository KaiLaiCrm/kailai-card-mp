/* ============================================================
 * fetch 兼容层（小程序）
 * ------------------------------------------------------------
 * 目的：crm-adapter.js 里用的是浏览器 fetch + res.json()，
 *      这里用 wx.request 实现同名接口，使适配层正文零改动。
 * 用法：在 app.js 顶部 require 一次即可（挂到 globalThis）。
 * 注意：小程序无 Cookie，staffToken 需由自有服务端下发。
 * ============================================================ */

function fetchPolyfill(url, opt) {
  opt = opt || {};
  return new Promise(function (resolve, reject) {
    wx.request({
      url: url,
      method: (opt.method || 'GET').toUpperCase(),
      data: opt.body ? JSON.parse(opt.body) : undefined,
      header: opt.headers || {},
      timeout: 15000,
      success: function (res) {
        resolve({
          status: res.statusCode,
          ok: res.statusCode >= 200 && res.statusCode < 300,
          json: function () { return Promise.resolve(res.data); },
          text: function () { return Promise.resolve(typeof res.data === 'string' ? res.data : JSON.stringify(res.data)); }
        });
      },
      fail: function (err) {
        reject(new Error((err && err.errMsg) || 'wx.request fail'));
      }
    });
  });
}

module.exports = { fetchPolyfill: fetchPolyfill };

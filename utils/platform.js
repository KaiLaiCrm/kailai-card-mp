/* ============================================================
 * 多端运行态探测 · utils/platform.js
 * ------------------------------------------------------------
 * 同一套原生代码运行在「微信小程序」与「微信多端应用（iOS/Android App）」时，
 * 统一在此判断差异能力并给出降级策略，页面不直接判断运行环境。
 * ============================================================ */

function accountInfo() {
  try { return wx.getAccountInfoSync() || {}; } catch (e) { return {}; }
}

function appBase() {
  try { return (wx.getAppBaseInfo && wx.getAppBaseInfo()) || {}; } catch (e) { return {}; }
}

function deviceInfo() {
  try { return (wx.getDeviceInfo && wx.getDeviceInfo()) || {}; } catch (e) { return {}; }
}

function systemInfo() {
  try { return wx.getSystemInfoSync() || {}; } catch (e) { return {}; }
}

/* 多端应用（App）模式下提供 wx.getMiniProgramCode 且 wx.login 不可用 */
function hasMiniProgramCode() { return typeof wx.getMiniProgramCode === 'function'; }

function isApp() { return hasMiniProgramCode(); }

function isMp() { return !isApp(); }

function envVersion() {
  var a = accountInfo();
  return (a.miniProgram && a.miniProgram.envVersion) || 'develop';
}

function appId() {
  var a = accountInfo();
  return (a.miniProgram && a.miniProgram.appId) || '';
}

function safeBottom() {
  var s = systemInfo();
  var sa = s.safeArea;
  if (!sa || !s.screenHeight) return 0;
  return Math.max(0, s.screenHeight - sa.bottom);
}

/* 统一登录 code 获取：App 用 getMiniProgramCode，失败再回退 wx.login */
function loginCode() {
  return new Promise(function (resolve, reject) {
    function fallback() {
      wx.login({
        success: function (r) { r && r.code ? resolve(r.code) : reject(new Error('wx.login no code')); },
        fail: function (e) { reject(e); }
      });
    }
    if (hasMiniProgramCode()) {
      wx.getMiniProgramCode({
        success: function (r) { r && r.code ? resolve(r.code) : fallback(); },
        fail: function () { fallback(); }
      });
      return;
    }
    fallback();
  });
}

/* 能力表：true 可直接使用，false 需降级 */
function caps() {
  var s = systemInfo();
  return {
    isApp: isApp(),
    isMp: isMp(),
    login: typeof wx.login === 'function',
    miniProgramCode: hasMiniProgramCode(),
    cloud: !!wx.cloud,
    share: typeof wx.showShareMenu === 'function',
    subscribe: typeof wx.requestSubscribeMessage === 'function',
    scan: typeof wx.scanCode === 'function',
    payment: typeof wx.requestPayment === 'function',
    location: typeof wx.getLocation === 'function',
    document: typeof wx.openDocument === 'function',
    safeBottom: safeBottom(),
    platform: s.platform || '',
    sdkVersion: s.SDKVersion || ''
  };
}

/* 统一的文件预览（PDF/docx/xlsx 由系统能力决定是否可打开） */
function previewDocument(filePath, fileType) {
  if (typeof wx.openDocument !== 'function') {
    return Promise.reject(new Error('openDocument unsupported'));
  }
  return new Promise(function (resolve, reject) {
    wx.openDocument({
      filePath: filePath,
      fileType: fileType || 'pdf',
      success: resolve,
      fail: reject
    });
  });
}

/* 统一下载 */
function download(url) {
  return new Promise(function (resolve, reject) {
    wx.downloadFile({
      url: url,
      success: function (r) {
        if (r && r.statusCode === 200 && r.tempFilePath) resolve(r.tempFilePath);
        else reject(new Error('download fail: ' + (r && r.statusCode)));
      },
      fail: reject
    });
  });
}

module.exports = {
  isApp: isApp,
  isMp: isMp,
  appId: appId,
  envVersion: envVersion,
  safeBottom: safeBottom,
  loginCode: loginCode,
  caps: caps,
  previewDocument: previewDocument,
  download: download
};

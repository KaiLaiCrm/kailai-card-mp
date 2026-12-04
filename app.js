/* 凯莱销售名片 · 原生小程序（测试版） */
var fetchMod = require('./utils/fetch.js');
var config = require('./utils/config.js');

/* 挂载 fetch 兼容层，使 utils/crm-adapter.js 的 fetch 调用可直接工作 */
if (typeof globalThis !== 'undefined' && !globalThis.fetch) {
  globalThis.fetch = fetchMod.fetchPolyfill;
}

App({
  globalData: {
    /* 当前咨询师身份：测试版使用 mock 数据，联调期由服务端下发 */
    staff: { id: 27, name: '李衍晨', role: 'consultant' },
    /* 角色：consultant | admin —— 测试版只开放 consultant，管理员操作不出现在销售端 */
    role: 'consultant',
    crmMode: 'mock'
  },

  onLaunch: function () {
    var adapter = require('./utils/crm-adapter.js');
    adapter.CRM.mode = this.globalData.crmMode;

    /* 云开发：只有 utils/config.js 里填了 cloudEnv 才初始化。
       未开通云开发时这段是惰性的，不影响任何现有功能。 */
    if (config.cloudEnv && wx.cloud) {
      try {
        wx.cloud.init({ env: config.cloudEnv, traceUser: true });
      } catch (e) {
        /* 云环境不可用 → 埋点自动降级为「只落本机」，不阻断页面 */
      }
    }
  }
});

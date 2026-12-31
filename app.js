/* 凯莱销售名片 · 原生小程序（测试版） */
var fetchMod = require('./utils/fetch.js');
var config = require('./utils/config.js');
var platform = require('./utils/platform.js');
var mpLive = require('./utils/mp-live.js');

/* 挂载 fetch 兼容层，使 utils/crm-adapter.js 的 fetch 调用可直接工作（仅开发期 mock 使用） */
if (typeof globalThis !== 'undefined' && !globalThis.fetch) {
  globalThis.fetch = fetchMod.fetchPolyfill;
}

App({
  globalData: {
    /* 当前咨询师身份：登录后由网关 /auth/me 下发 */
    staff: { id: 0, name: '', role: 'consultant' },
    /* 角色：guest | parent | staff | admin */
    role: 'guest',
    session: null,
    writeEnabled: false,
    multiEnd: false,
    /* 开发期 mock 数据；生产数据统一走 utils/mp-live.js 网关 */
    crmMode: 'mock'
  },

  onLaunch: function () {
    var adapter = require('./utils/crm-adapter.js');
    adapter.CRM.mode = this.globalData.crmMode;
    this.globalData.multiEnd = platform.isApp();
    console.log('[MP] env=' + platform.envVersion() + ' isApp=' + platform.isApp() + ' appid=' + platform.appId() + ' version=' + config.appVersion);

    /* 云开发：只有 utils/config.js 里填了 cloudEnv 才初始化。
       多端应用模式必须显式传云环境所属的小程序 AppID（不是多端应用 AppID），
       否则报 -601002；小程序模式下传同 AppID 亦兼容。 */
    if (config.cloudEnv && wx.cloud) {
      try {
        wx.cloud.init({
          appid: 'wx1ea0362b9f684a76',
          env: config.cloudEnv,
          envid: config.cloudEnv,
          traceUser: true
        });
      } catch (e) {
        /* 云环境不可用 → 埋点自动降级为「只落本机」，不阻断页面 */
      }
    }

    this.bootstrap();
  },

  /* 角色化启动：读本地会话 → 校验 /auth/me；未绑定且正式环境才跳绑定页 */
  bootstrap: function () {
    var self = this;
    mpLive.ensureSession(false).then(function (sess) {
      self.globalData.session = sess;
      self.globalData.role = sess.role || 'parent';
      return mpLive.me().then(function (me) {
        self.globalData.role = me.role || self.globalData.role;
        self.globalData.writeEnabled = !!me.write_enabled;
        if (me.staff_id) {
          self.globalData.staff = { id: me.staff_id, name: me.staff_name || '', role: me.role || 'staff' };
        }
        self.globalData.session = sess;
      });
    }).catch(function (e) {
      self.globalData.role = 'guest';
      var status = (e && e.data && e.data.status) || 'unbound';
      /* 未绑定/待审核：所有环境都引导到绑定页（避免停留在旧快照页）；已在绑定页则跳过 */
      if (e && e.code === 403) {
        setTimeout(function () {
          var pages = getCurrentPages();
          var cur = pages.length ? pages[pages.length - 1].route : '';
          if (cur.indexOf('pages/bind/index') === -1) {
            wx.reLaunch({ url: '/pages/bind/index?status=' + encodeURIComponent(status) });
          }
        }, 0);
      } else {
        console.warn('[MP] 会话不可用（非绑定问题）:', (e && e.message) || e, ' isApp=' + platform.isApp());
      }
    });
  }
});

/* ============================================================
 * 埋点数据导出（调试页）
 * ------------------------------------------------------------
 * ⚠️ 仅测试版使用：正式发布前必须删除本页，并从 mine 页去掉入口。
 *    （销售端 P0 红线：不向业务端暴露技术视图）
 *
 * 为什么需要这一页：
 *   测试版没有配置上报接口（utils/track.js 的 ENDPOINT 为空），
 *   浏览数据只落在**本机 Storage**，回不到服务端。
 *   所以让体验成员在这里把本机数据导出成 JSON，用微信发回来，
 *   再在「数据后台 → 粘贴数据」里贴进去，就能看到这次真机的真实数据。
 * ============================================================ */
var track = require('../../utils/track.js');
var ui = require('../../utils/ui.js');

Page({
  data: {
    endpoint: '',
    visitor: '',
    queuedBatches: 0,
    queuedEvents: 0,
    sessionCount: 0,
    eventCount: 0,
    durationText: '',
    preview: ''
  },

  onLoad: function () { this.refresh(); },

  onShow: function () { this.refresh(); },

  refresh: function () {
    var d = track.debug();
    var dump = track.dump();
    var total = 0;
    dump.sessions.forEach(function (s) { total += Number(s.total_duration_sec) || 0; });
    this._dump = dump;
    this.setData({
      endpoint: d.endpoint,
      visitor: d.visitor_openid,
      queuedBatches: d.queued_batches,
      queuedEvents: d.queued_events,
      sessionCount: dump.sessions.length,
      eventCount: dump.events.length,
      durationText: total + ' 秒',
      preview: JSON.stringify(dump).slice(0, 420)
    });
  },

  /* 复制完整 JSON → 发到微信里交回给运营 */
  onCopy: function () {
    var dump = this._dump || track.dump();
    var txt = JSON.stringify(dump);
    wx.setClipboardData({
      data: txt,
      success: function () {
        ui.toast('已复制 ' + txt.length + ' 字符，粘到微信发回来即可');
      }
    });
  },

  /* 清空本机埋点数据（换人测试或重测时用） */
  onClear: function () {
    var self = this;
    wx.showModal({
      title: '清空本机埋点数据',
      content: '将删除本机暂存的浏览记录（不影响服务端）。确定吗？',
      success: function (r) {
        if (!r.confirm) return;
        track.clearQueue();
        self.refresh();
        ui.toast('已清空本机埋点数据');
      }
    });
  },

  onBack: function () { wx.navigateBack(); }
});

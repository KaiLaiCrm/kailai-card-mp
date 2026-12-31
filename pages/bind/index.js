var mpLive = require('../../utils/mp-live.js');
var platform = require('../../utils/platform.js');

Page({
  data: {
    tab: 'invite',       // invite | mobile
    inviteCode: '',
    mobile: '',
    smsCode: '',
    smsSent: false,
    smsSending: false,
    smsCountdown: 0,
    relation: '母亲',
    submitting: false,
    routing: true,
    routeError: false,
    status: '',          // pending | rejected | unbound
    statusText: ''
  },

  onLoad: function (options) {
    var status = (options && options.status) || '';
    if (status === 'pending') this.setData({ status: 'pending', statusText: '已提交绑定申请，等待咨询师审核。审核通过后重新进入小程序即可。' });
    if (status === 'rejected') this.setData({ status: 'rejected', statusText: '上次绑定申请未通过，请核对信息后重新提交，或联系您的咨询师。' });
    this.routeBySession();
  },

  /* 作为默认首屏：已有会话则按角色分流，未绑定才停留在本页 */
  routeBySession: function () {
    var self = this;
    if (this._routing) return;
    this._routing = true;
    this.setData({ routing: true, routeError: false });
    mpLive.ensureSession(false).then(function () {
      return mpLive.me();
    }).then(function (me) {
      var role = (me && me.role) || 'parent';
      if (role === 'staff' || role === 'admin') {
        wx.reLaunch({ url: '/pages/card/index' });
      } else {
        wx.reLaunch({ url: '/pages/parent/home/index' });
      }
    }).catch(function (e) {
      self._routing = false;
      self.setData({ routing: false, routeError: !(e && e.code === 403) });
      if (e && e.code === 403) {
        var st = (e.data && e.data.status) || '';
        if (st === 'pending') self.setData({ status: 'pending', statusText: '已提交绑定申请，等待咨询师审核。审核通过后重新进入小程序即可。' });
        else if (st === 'rejected') self.setData({ status: 'rejected', statusText: '上次绑定申请未通过，请核对信息后重新提交，或联系您的咨询师。' });
      } else if (e && e.code !== 403 && platform.envVersion() !== 'develop') {
        wx.showToast({ title: '登录失败，请检查网络后重试', icon: 'none' });
      }
      self.refreshStatus();
    });
  },

  clearSmsTimer: function () {
    if (this._timer) {
      clearInterval(this._timer);
      this._timer = null;
    }
  },

  updateSmsCountdown: function () {
    if (!this._smsUntil) return;
    var remaining = Math.max(0, Math.ceil((this._smsUntil - Date.now()) / 1000));
    this.setData({ smsCountdown: remaining });
    if (remaining <= 0) {
      this.clearSmsTimer();
      this._smsUntil = 0;
    }
  },

  startSmsTimer: function () {
    var self = this;
    this.clearSmsTimer();
    this.updateSmsCountdown();
    if (this.data.smsCountdown > 0) {
      this._timer = setInterval(function () { self.updateSmsCountdown(); }, 1000);
    }
  },

  onShow: function () { this.startSmsTimer(); },
  onHide: function () { this.clearSmsTimer(); },
  onUnload: function () { this.clearSmsTimer(); },

  onTab: function (e) { this.setData({ tab: e.currentTarget.dataset.tab }); },
  onInviteInput: function (e) { this.setData({ inviteCode: e.detail.value }); },
  onMobileInput: function (e) { this.setData({ mobile: e.detail.value }); },
  onSmsInput: function (e) { this.setData({ smsCode: e.detail.value }); },
  onRelation: function (e) { this.setData({ relation: e.currentTarget.dataset.v }); },

  refreshStatus: function () {
    var self = this;
    return mpLive.bindStatus().then(function (d) {
      if (!d) return;
      if (d.status === 'approved') {
        wx.reLaunch({ url: '/pages/parent/home/index' });
        return;
      }
      if (d.status === 'pending') {
        self.setData({ status: 'pending', statusText: '已提交绑定申请，等待咨询师审核。审核通过后重新进入小程序即可。' });
      } else if (d.status === 'rejected') {
        self.setData({ status: 'rejected', statusText: '绑定申请未通过，请核对信息后重新提交，或联系您的咨询师。' });
      } else {
        self.setData({ status: '', statusText: '' });
      }
    }).catch(function () { /* 未登录/离线时忽略 */ });
  },

  onSendSms: function () {
    var self = this;
    var mobile = (this.data.mobile || '').trim();
    if (!/^1[3-9]\d{9}$/.test(mobile)) { wx.showToast({ title: '请输入正确的手机号', icon: 'none' }); return; }
    if (this.data.smsSending || this.data.smsCountdown > 0) return;
    this.setData({ smsSending: true });
    mpLive.bindSmsSend(mobile).then(function () {
      wx.showToast({ title: '验证码已发送', icon: 'success' });
      self.setData({ smsSent: true, smsSending: false });
      self._smsUntil = Date.now() + 60000;
      self.startSmsTimer();
    }).catch(function (e) {
      self.setData({ smsSending: false });
      var msg = '发送失败，请稍后重试';
      if (e && e.code === 503 && e.message === 'SMS_NOT_OPEN') msg = '短信服务暂未开通，请改用邀请码绑定或联系咨询师';
      else if (e && e.code === 429) msg = '发送过于频繁，请稍后再试';
      wx.showToast({ title: msg, icon: 'none' });
    });
  },

  submitInvite: function () {
    var self = this;
    var code = (this.data.inviteCode || '').trim().toUpperCase();
    if (!/^[A-Z0-9]{6,16}$/.test(code)) { wx.showToast({ title: '请输入正确的邀请码', icon: 'none' }); return; }
    if (this.data.submitting) return;
    this.setData({ submitting: true });
    mpLive.bindInvite(code).then(function (d) {
      if (d && d.token) {
        self.setData({ submitting: false });
        wx.showToast({ title: '绑定成功', icon: 'success' });
        setTimeout(function () { wx.reLaunch({ url: '/pages/parent/home/index' }); }, 600);
      } else if (d && d.status === 'pending') {
        self.setData({ submitting: false, status: 'pending', statusText: '已提交绑定申请，等待咨询师审核。' });
      } else {
        return mpLive.bindStatus().then(function (status) {
          self.setData({ submitting: false });
          if (status && status.status === 'approved') wx.reLaunch({ url: '/pages/parent/home/index' });
          else if (status && status.status === 'pending') self.setData({ status: 'pending', statusText: '已提交绑定申请，等待咨询师审核。' });
          else self.setData({ status: '', statusText: '' });
        });
      }
    }).catch(function (e) {
      self.setData({ submitting: false });
      var msg = '绑定失败，请核对邀请码';
      if (e && e.code === 410) msg = '邀请码已过期，请联系咨询师重新生成';
      else if (e && e.code === 404) msg = '邀请码无效或已使用';
      wx.showToast({ title: msg, icon: 'none' });
    });
  },

  submitMobile: function () {
    var self = this;
    var mobile = (this.data.mobile || '').trim();
    var smsCode = (this.data.smsCode || '').trim();
    if (!/^1[3-9]\d{9}$/.test(mobile)) { wx.showToast({ title: '请输入正确的手机号', icon: 'none' }); return; }
    if (!/^\d{6}$/.test(smsCode)) { wx.showToast({ title: '请输入 6 位验证码', icon: 'none' }); return; }
    if (this.data.submitting) return;
    this.setData({ submitting: true });
    mpLive.bindMobile(mobile, smsCode, this.data.relation).then(function (d) {
      if (d && d.token) {
        self.setData({ submitting: false });
        wx.showToast({ title: '绑定成功', icon: 'success' });
        setTimeout(function () { wx.reLaunch({ url: '/pages/parent/home/index' }); }, 600);
      } else if (d && d.status === 'pending') {
        self.setData({ submitting: false, status: 'pending', statusText: '已提交绑定申请，等待咨询师审核。' });
      } else {
        return mpLive.bindStatus().then(function (status) {
          self.setData({ submitting: false });
          if (status && status.status === 'approved') wx.reLaunch({ url: '/pages/parent/home/index' });
          else if (status && status.status === 'pending') self.setData({ status: 'pending', statusText: '已提交绑定申请，等待咨询师审核。' });
          else self.setData({ status: '', statusText: '' });
        });
      }
    }).catch(function (e) {
      self.setData({ submitting: false });
      var msg = '绑定失败，请稍后重试';
      if (e && e.code === 404) msg = '未找到匹配的学员档案，请联系咨询师获取邀请码';
      else if (e && e.code === 403 && e.message === 'sms_code_invalid') msg = '验证码错误或已过期';
      wx.showToast({ title: msg, icon: 'none' });
    });
  }
});

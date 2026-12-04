/* ============================================================
 * 客户详情（对应 zz_crm customer 表单条记录视图）
 * 数据源：utils/data.js 的 DB.customers（mock）
 * 真实环境：crm-adapter.getCustomer(id)
 * ============================================================ */
var dict = require('../../utils/dict.js');
var dataMod = require('../../utils/data.js');
var ui = require('../../utils/ui.js');

var DB = dataMod.DB;
var DICT = dict.DICT;

Page({
  data: {
    notFound: false,
    header: {},
    kvs: [],
    follows: [],
    logs: []
  },

  onLoad: function (options) {
    var id = Number(options.id);
    var c = null;
    DB.customers.forEach(function (x) { if (x.customer_id === id) c = x; });
    if (!c) { this.setData({ notFound: true }); return; }

    var statusId = c.status_id;
    var statusStyle = dict.STATUS_STYLE[statusId] || 'gray';

    var header = {
      initial: (c.name || '?').charAt(0),
      name: c.name || '—',
      grade: DICT.grade[c.grade_id] || '',
      school: c.school_name || '未填学校',
      statusText: DICT.status[statusId] || '未知',
      statusStyle: statusStyle,
      isA: c.ab_class_id === 74,
      isPublic: c.is_seas === 1,
      isDeal: c.deal_status === 1
    };

    var kvs = [
      { k: '手机号', v: c.mobile || '—' },
      { k: '微信号', v: c.wechat || '未添加' },
      { k: '加微状态', v: DICT.wechatStatus[c.wechat_status] || '—' },
      { k: '客户来源', v: DICT.source[c.source_id] || '—' },
      { k: '归属咨询师', v: c.staff_realname || '未分配' },
      { k: '成交状态', v: DICT.deal[c.deal_status] || '—' },
      { k: '到访次数', v: (c.visit_count || 0) + ' 次' },
      { k: '客户分级', v: DICT.abClass[c.ab_class_id] || '—' },
      { k: '邀约到访', v: DICT.tags[c.tags_id] || '—' },
      { k: '推广归属', v: c.promotion_detail || '—' },
      { k: '创建时间', v: c.create_time || '—' },
      { k: '更新时间', v: c.update_time || '—' }
    ];

    var follows = (c.follow_record || []).map(function (f) {
      return {
        t: f.t || '',
        typeLabel: DICT.recordType[f.type_id] || '跟进',
        content: f.content || '',
        staff: f.staff || ''
      };
    });

    var logs = (c.operlog || []).map(function (o) {
      return { t: o.t || '', label: DICT.operlog[o.type] || o.type || '操作' };
    });

    this.setData({
      notFound: false,
      header: header,
      kvs: kvs,
      follows: follows,
      logs: logs
    });
  },

  onCall: function () { ui.toast('测试版：拨号未真实发起'); },
  onWechat: function () { ui.toast('测试版：加微未真实发起'); },
  onFollow: function () { ui.toast('测试版：跟进记录未真实写入 CRM'); }
});

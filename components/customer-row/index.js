var dict = require('../../utils/dict.js');
var util = require('../../utils/util.js');

var DICT = dict.DICT;

/* 把 zz_crm 原始字段转成模板可直接渲染的视图模型，避免在 wxml 里做逻辑 */
function buildVM(c) {
  c = c || {};
  return {
    id: c.customer_id,
    initial: (c.name || '?').charAt(0),
    avatarCls: util.avatarCls(c.name),
    name: c.name || '—',
    grade: DICT.grade[c.grade_id] || '',
    phone: util.maskMobile(c.mobile),
    school: c.school_name || '未填学校',
    statusText: DICT.status[c.status_id] || '未知',
    statusStyle: dict.STATUS_STYLE[c.status_id] || 'gray',
    isPublic: c.is_seas === 1,
    isDeal: c.deal_status === 1,
    visitCount: c.visit_count > 0 ? c.visit_count : 0,
    source: DICT.source[c.source_id] || '',
    staff: c.staff_realname || '未分配',
    isA: c.ab_class_id === 74,
    updateTime: String(c.update_time || '').slice(5, 16)
  };
}

Component({
  properties: {
    item: { type: Object, value: {}, observer: function (v) { this.setData({ vm: buildVM(v) }); } },
    selectMode: { type: Boolean, value: false },
    selected: { type: Boolean, value: false },
    last: { type: Boolean, value: false }
  },
  data: { vm: {} },
  methods: {
    onRow: function () { this.triggerEvent('row', { id: this.data.vm.id }); },
    onToggle: function () { this.triggerEvent('toggleselect', { id: this.data.vm.id }); }
  }
});

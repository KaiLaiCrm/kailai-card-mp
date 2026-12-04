/* ============================================================
 * 身份切换组件（BOSS 直聘式）
 * ------------------------------------------------------------
 * 三种身份：
 *   staff    → 员工：电子名片（对外展示自己）
 *   customer → 员工：客户视角（我服务的学员档案）
 *   parent   → 家长：查看自己孩子的档案与报告
 *
 * 用法：
 *   <identity-switch current="{{identity}}" bind:change="onIdentityChange" />
 *
 * 触发事件 change → e.detail = { key, name }
 * 切换逻辑由页面处理（跳 tab / 跳页），组件只负责 UI 与选择。
 * ============================================================ */

var ROLES = [
  { key: 'staff',    name: '员工', desc: '电子名片 · 对外展示', icon: '💼' },
  { key: 'customer', name: '客户', desc: '我服务的学员档案',   icon: '🎒' },
  { key: 'parent',   name: '家长', desc: '孩子的档案与报告',   icon: '👨‍👩‍👦' }
];

Component({
  properties: {
    /* 当前身份 key */
    current: { type: String, value: 'staff' },
    /* 是否显示为深色底栏（名片页顶部为深色时用） */
    light: { type: Boolean, value: false }
  },

  data: {
    roles: ROLES,
    open: false,
    currentName: '员工'
  },

  observers: {
    current: function (v) {
      var r = ROLES.filter(function (x) { return x.key === v; })[0];
      this.setData({ currentName: r ? r.name : '员工' });
    }
  },

  methods: {
    toggle: function () {
      this.setData({ open: !this.data.open });
    },
    close: function () {
      this.setData({ open: false });
    },
    /* 阻止浮层内部点击冒泡到遮罩 */
    noop: function () {},

    pick: function (e) {
      var key = e.currentTarget.dataset.key;
      if (key === this.data.current) {
        this.setData({ open: false });
        return;
      }
      var role = ROLES.filter(function (x) { return x.key === key; })[0] || {};
      this.setData({ open: false, currentName: role.name || '' });
      this.triggerEvent('change', { key: key, name: role.name });
    }
  }
});

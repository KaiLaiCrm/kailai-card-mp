Component({
  properties: {
    visible: { type: Boolean, value: false },
    title: { type: String, value: '' },
    sub: { type: String, value: '' },
    /* [{ key: 'claim', label: '确认领取', color: '#E24B4A' }] */
    items: { type: Array, value: [] }
  },
  methods: {
    noop: function () {},
    onMaskTap: function () { this.triggerEvent('cancel'); },
    onCancelTap: function () { this.triggerEvent('cancel'); },
    onItemTap: function (e) {
      this.triggerEvent('select', { key: e.currentTarget.dataset.key });
    }
  }
});

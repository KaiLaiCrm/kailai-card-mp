Component({
  properties: {
    visible: { type: Boolean, value: false },
    title: { type: String, value: '' },
    body: { type: String, value: '' },
    okText: { type: String, value: '确定' }
  },
  methods: {
    noop: function () {},
    onMaskTap: function () { this.triggerEvent('cancel'); },
    onCancel: function () { this.triggerEvent('cancel'); },
    onConfirm: function () { this.triggerEvent('confirm'); }
  }
});

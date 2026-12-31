Component({
  properties: {
    title: { type: String, value: '暂无内容' },
    description: { type: String, value: '' },
    actionText: { type: String, value: '' },
    loading: { type: Boolean, value: false },
    mode: { type: String, value: 'empty' }
  },
  methods: {
    onAction: function () { this.triggerEvent('action'); }
  }
});
/* 家长端自绘 tabBar：只发事件，不跳页（与 H5 同构）*/
Component({
  properties: { selected: { type: Number, value: 0 } },
  data: {
    list: [
      { key:'home', text:'首页', path:'/pages/parent/home/index' },
      { key:'review', text:'综评', path:'/pages/parent/review/index' },
      { key:'volunteer', text:'志愿填报', path:'/pages/parent/volunteer/index' },
      { key:'thinktank', text:'智库', path:'/pages/parent/thinktank/index' },
      { key:'mine', text:'我的', path:'/pages/parent/mine/index' }
    ]
  },
  methods: {
    onTap: function(e){
      var i = Number(e.currentTarget.dataset.i);
      if (isNaN(i)) return;
      var item = this.data.list[i];
      if (!item) return;
      if (i === Number(this.data.selected)) return;
      this.triggerEvent('change', { index: i, key: item.key, path: item.path });
    }
  }
});

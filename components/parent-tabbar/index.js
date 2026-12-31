/* 家长端自绘 tabBar：只发事件，不跳页（与 H5 同构）*/
Component({
  properties: { selected: { type: Number, value: 0 } },
  data: {
    list: [
      { key:'home', text:'首页', path:'/pages/parent/home/index', normal:'/images/tabbar/p_home_n.png', active:'/images/tabbar/p_home_s.png' },
      { key:'review', text:'综评', path:'/pages/parent/review/index', normal:'/images/tabbar/p_review_n.png', active:'/images/tabbar/p_review_s.png' },
      { key:'volunteer', text:'志愿填报', path:'/pages/parent/volunteer/index', normal:'/images/tabbar/p_volunteer_n.png', active:'/images/tabbar/p_volunteer_s.png' },
      { key:'thinktank', text:'智库', path:'/pages/parent/thinktank/index', normal:'/images/tabbar/p_think_n.png', active:'/images/tabbar/p_think_s.png' },
      { key:'mine', text:'我的', path:'/pages/parent/mine/index', normal:'/images/tabbar/p_mine_n.png', active:'/images/tabbar/p_mine_s.png' }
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

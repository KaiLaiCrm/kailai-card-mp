/* ============================================================
 * 测评页（结构参考：高考测评类小程序）
 * ------------------------------------------------------------
 * 布局：搜索条 + 我的报告 → 主推 Banner → 分类 chips → 分组卡片列表
 * 卡片：左图（渐变底 + 图标 + 已测人数）+ 右侧标题/副标题
 * 品牌色：蓝 #2472BA / 绿 #5AB430
 * ============================================================ */

var ui = require('../../../utils/ui.js');

/* 测评项（结构对齐参考页：title / desc / count / tone / icon） */
var ALL = [
  /* 专业定位测评 */
  { key:'interest',    group:'专业定位测评', title:'兴趣测评',       desc:'探索你的兴趣宝藏，点亮未来的无限可能！', count:'137.54w', tone:'violet', icon:'🎨' },
  { key:'personality', group:'专业定位测评', title:'性格测评',       desc:'解锁自我，拥抱独特！快来了解独一无二的你吧！', count:'92.27w', tone:'rose', icon:'🧩' },
  { key:'ability',     group:'专业定位测评', title:'能力测评',       desc:'你是什么类型的天才呢？快来挖掘你的天赋', count:'70.03w', tone:'orange', icon:'💡' },
  { key:'value',       group:'专业定位测评', title:'职业价值观测评', desc:'未来是什么样的职场达人？解锁你的职场超能力', count:'69.62w', tone:'blue', icon:'🎯' },
  { key:'subjectadv',  group:'专业定位测评', title:'学科优势测评',   desc:'解锁隐藏模式！看看你是不是下一个学霸', count:'68.77w', tone:'teal', icon:'📚' },

  /* 心理健康 */
  { key:'health',   group:'心理健康', title:'感知身体健康测评',   desc:'身体失控，可能是你的心理问题在作祟！', count:'10.2w', tone:'green', icon:'🌱' },
  { key:'netaddict',group:'心理健康', title:'青少年网络成瘾测评', desc:'快来测测你的网瘾程度！', count:'3334', tone:'indigo', icon:'📱' },
  { key:'psych',    group:'心理健康', title:'心理症状自我评估',   desc:'每年都做体检，你有做过心理检查吗？', count:'12.4w', tone:'sky', icon:'🫧' }
];

var CHIPS = [
  { key:'all', name:'全部' },
  { key:'专业定位测评', name:'专业定位测评' },
  { key:'心理健康', name:'心理健康' }
];

Page({
  data: {
    keyword: '',
    chips: CHIPS,
    chip: 'all',
    banner: { title: '专业定位测评', sub: '5 步帮你定位「好」专业', count: '411.78w' },
    groups: []
  },

  onLoad: function () {
    this.build();
  },

  /* 组装分组（过滤 + 按 group 聚合） */
  build: function () {
    var kw = (this.data.keyword || '').trim();
    var chip = this.data.chip;

    var list = ALL.filter(function (x) {
      if (chip !== 'all' && x.group !== chip) return false;
      if (kw && x.title.indexOf(kw) === -1 && x.desc.indexOf(kw) === -1) return false;
      return true;
    });

    var order = [];
    var map = {};
    list.forEach(function (x) {
      if (!map[x.group]) { map[x.group] = { title: x.group, items: [] }; order.push(x.group); }
      map[x.group].items.push(x);
    });

    this.setData({ groups: order.map(function (g) { return map[g]; }) });
  },

  onSearch: function (e) {
    this.setData({ keyword: e.detail.value });
    this.build();
  },

  onClear: function () {
    this.setData({ keyword: '' });
    this.build();
  },

  onChip: function (e) {
    this.setData({ chip: e.currentTarget.dataset.key });
    this.build();
  },

  /* 开始测评 / 点卡片 */
  onStart: function () {
    ui.toast('开始专业定位测评（演示）');
  },

  onItem: function (e) {
    var name = e.currentTarget.dataset.name;
    ui.toast('开始「' + name + '」');
  },

  /* 我的报告 → 档案的测评报告页签 */
  onMyReport: function () {
    wx.navigateTo({ url: '/pages/student/detail/index?mode=parent&tab=assessment' });
  }
});

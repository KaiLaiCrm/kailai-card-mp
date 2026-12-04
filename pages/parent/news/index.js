/* ============================================================
 * 信息页（结构参考：院校信息类小程序）
 * ------------------------------------------------------------
 * 布局：搜索 → 10 宫格入口 → 我关注的院校 → 最新信息列表
 * 列表卡：标签 + 标题 + 元信息两列（学校/时间）
 * 品牌色：#2472BA / #5AB430
 * ============================================================ */

var ui = require('../../../utils/ui.js');

/* 宫格入口（2 行 × 5 列） */
var ENTRIES = [
  { key:'notice',   name:'招生通知',   icon:'📢', tone:'red'    },
  { key:'open',     name:'开放日',     icon:'🏫', tone:'orange' },
  { key:'policy',   name:'政策解读',   icon:'📘', tone:'blue'   },
  { key:'admit',    name:'录取公示',   icon:'📋', tone:'green'  },
  { key:'subject',  name:'选科动态',   icon:'🧪', tone:'violet' },
  { key:'plan',     name:'志愿资料',   icon:'🎯', tone:'rose'   },
  { key:'school',   name:'院校库',     icon:'🎓', tone:'teal'   },
  { key:'major',    name:'专业库',     icon:'📚', tone:'blue'   },
  { key:'score',    name:'分数线',     icon:'📈', tone:'orange' },
  { key:'teacher',  name:'师资力量',   icon:'👩‍🏫', tone:'green'  }
];

/* 最新信息（示例，脱敏：学校为公开院校名，无学员信息） */
var NEWS = [
  {
    id: 'n1', tag: '录取公示', tagTone: 'green',
    title: '黑龙江大学 2027 年本科招生专业选科要求公示',
    school: '黑龙江大学', college: '招生办',
    publishAt: '2026-11-30', deadline: '暂无', urgent: ''
  },
  {
    id: 'n2', tag: '冬令营报名', tagTone: 'orange',
    title: '哈尔滨工业大学 2027 年优秀中学生冬令营启动',
    school: '哈尔滨工业大学', college: '本科生院',
    publishAt: '2026-11-25', deadline: '2026-12-31', urgent: '28天后截止'
  },
  {
    id: 'n3', tag: '选科动态', tagTone: 'blue',
    title: '黑龙江省 2029 届新高考选科指引（试行）发布',
    school: '黑龙江省招生考试院', college: '—',
    publishAt: '2026-11-25', deadline: '暂无', urgent: ''
  },
  {
    id: 'n4', tag: '政策解读', tagTone: 'violet',
    title: '关于强基计划与综合评价招生衔接的说明',
    school: '凯莱教育 · 学业规划中心', college: '教研组',
    publishAt: '2026-11-20', deadline: '暂无', urgent: ''
  }
];

Page({
  data: {
    keyword: '',
    entries: ENTRIES,
    follows: [],
    news: [],
    onlyFollow: false
  },

  onLoad: function () {
    this.setData({ news: NEWS });
  },

  onSearch: function (e) {
    var kw = (e.detail.value || '').trim();
    this.setData({ keyword: kw });
    this.filter(kw, this.data.onlyFollow);
  },

  onClear: function () {
    this.setData({ keyword: '' });
    this.filter('', this.data.onlyFollow);
  },

  filter: function (kw, onlyFollow) {
    var list = NEWS.filter(function (x) {
      if (kw && x.title.indexOf(kw) === -1 && x.school.indexOf(kw) === -1) return false;
      if (onlyFollow && !x.followed) return false;
      return true;
    });
    this.setData({ news: list });
  },

  /* 只看关注 */
  onToggleFollow: function () {
    var v = !this.data.onlyFollow;
    this.setData({ onlyFollow: v });
    this.filter(this.data.keyword, v);
  },

  onEntry: function (e) {
    ui.toast('打开「' + e.currentTarget.dataset.name + '」');
  },

  onGoFollow: function () {
    ui.toast('院校库已就绪，可搜索后点击关注');
  },

  onNews: function (e) {
    ui.toast('查看：' + e.currentTarget.dataset.title);
  }
});

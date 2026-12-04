/* ============================================================
 * 名片访客（AI 雷达）详情
 * 数据源：utils/data.js 的 DB.visitors（mock）
 * 真实环境：crm-adapter.getVisitor(id)
 * 注：当前为结果指标；行为级实时追踪见 M8 埋点
 * ============================================================ */
var dataMod = require('../../utils/data.js');
var ui = require('../../utils/ui.js');
var DB = dataMod.DB;

function scoreColor(s) {
  if (s >= 85) return '#FF5B5B';
  if (s >= 70) return '#FF7D00';
  return '#2B7FFF';
}

Page({
  data: { notFound: false, vm: {}, track: [] },

  onLoad: function (options) {
    var v = null;
    DB.visitors.forEach(function (x) { if (x.id === options.id) v = x; });
    if (!v) { this.setData({ notFound: true }); return; }
    var flagCls = v.flag === '高意向' ? 'r' : (v.flag === '待识别' ? 'o' : 'gray');
    var sc = scoreColor(v.score);
    this.setData({
      notFound: false,
      vm: {
        id: v.id, name: v.name, company: v.company, score: v.score,
        times: v.times, dur: v.dur, last: v.last, flag: v.flag, from: v.from,
        scoreColor: sc, flagCls: flagCls,
        /* 评分圈样式在 js 预拼，wxml 只做纯绑定（规避 IDE css(semicolon-expected) 误报） */
        scoreStyle: 'border-color:' + sc + ';color:' + sc + ';'
      },
      track: [
        { t: '最近访问', d: v.last },
        { t: '访问次数', d: v.times + ' 次' },
        { t: '累计停留', d: v.dur },
        { t: '来源渠道', d: v.from }
      ]
    });
  },

  onMark: function () { ui.toast('测试版：标记未真实写入'); },
  onAdd: function () { ui.toast('测试版：未真实加入客户库'); }
});

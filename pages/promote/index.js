/* ============================================================
 * 获客页（对应原型 pagePromote）· 推广工具箱
 * 数据源：utils/data.js 的 DB.toolbox / DB.groupRadar / DB.materials
 *                        DB.channel / DB.activities / DB.flagship / DB.gradeProducts
 *                        DB.posters / DB.posterThemes（2026-09-19 新增）
 * ------------------------------------------------------------
 * 2026-09-18：产品推广由「提示去名片页选班型」改为
 *   点「产品推广」→ 弹出产品选择抽屉 → 点某个产品即唤起微信会话列表转发。
 *   实现要点：抽屉里每条产品是一个 <button open-type="share">，
 *   点它 = 选定 + 直接拉起微信「选择一个聊天」面板（会话列表），
 *   分享内容在 onShareAppMessage 里按 data-* 组装，落地页为公开名片页 publiccard。
 * ------------------------------------------------------------
 * 2026-09-19：①「分享图片」升级为「分享海报」
 *   → 点「分享海报」弹出「近期活动海报」选择抽屉，每条海报是 <button open-type="share">，
 *     分享落地 /pages/publiccard/index?poster=<id>（客户视角展示海报 + 活动报名按钮）。
 *   ② 全页接入埋点（utils/track.js）：
 *     页面会话（enter/leave/时长）、工具入口点击、素材卡曝光+点击、各区块栏目时长。
 * ============================================================ */
var dataMod = require('../../utils/data.js');
var ui = require('../../utils/ui.js');
var track = require('../../utils/track.js');

var DB = dataMod.DB;

var GRADES = ['高一', '高二', '高三'];

/* 价格展示：'3980'→'¥3,980'；'1680-18600'→'¥1,680-18,600'；'0'→'免费'；空→'面议' */
function fmtPrice(raw) {
  var s = String(raw == null ? '' : raw).trim();
  if (!s) return '面议';
  if (s === '0') return '免费';
  var nums = s.match(/\d[\d,]*/g);
  if (!nums) return s;
  return '¥' + nums.map(function (x) {
    return Number(x.replace(/,/g, '')).toLocaleString();
  }).join('-');
}

/* 用于「多学段取最低价」的数值化价格；取不到数字返回 0 */
function priceNum(raw) {
  var m = String(raw == null ? '' : raw).match(/\d[\d,]*/);
  return m ? Number(m[0].replace(/,/g, '')) : 0;
}

/* 海报封面渐变：从 DB.posterThemes 取整串（不在这里拼字符串，保持单一真源） */
function themeOf(name) {
  var t = DB.posterThemes || {};
  return t[name] || t.blue || 'linear-gradient(135deg,#2B7FFF,#5B8CFF)';
}

/* 工具箱各入口的动作提示（product / poster / make 已改为打开对应抽屉）。 */
var TOOL_TIP = {
  article: '文章推荐：从「集团动态」选一篇推给家长',
  file: '文件进群：从集团网盘选资料，一键推送到群',
  image: '素材直发：从素材库选图，直接发到家长群',
  event: '活动报名：家长在海报页报名后，名单自动回流到「雷达」页查看（销售端报名名单功能正式版开放）',
  case: '客户案例：案例详情页在第 4 步补充'
};

Page({
  data: {
    tools: [],
    groupRadar: { metrics: [] },
    materials: [],
    channels: [],
    activities: [],
    /* 产品推广抽屉 */
    pkOpen: false,
    pkGrade: '全部',
    pkGrades: ['全部', '高一', '高二', '高三'],
    pkFlagships: [],
    pkProducts: [],
    /* 多学段产品的「选年级」二级层：{ name, grades:[{g,id,price}] } */
    pkPick: null,
    /* 分享海报抽屉（转发现成通用物料，2026-09-19） */
    poOpen: false,
    posters: [],
    /* 生成海报抽屉（现场合成专属图，2026-09-19 新增，与分享海报是两件事） */
    mkOpen: false,
    mkTpls: []
  },

  onLoad: function () {
    /* 埋点：获客页也是一个可被分享/进入的页面，建会话 + 解析归因 */
    track.start({
      sid: '',
      channel: '',
      level: 0,
      page: 'promote'
    });
    track.section('toolbox');

    this.setData({
      tools: this.buildTools(),
      groupRadar: this.buildRadar(),
      materials: this.buildMaterials(),
      channels: this.buildChannels(),
      activities: this.buildActivities(),
      posters: this.buildPosters(),
      mkTpls: this.buildMakeTpls()
    });
  },

  /* ---------- 生命周期埋点（停留时长 / 曝光 / 补报） ---------- */
  onReady: function () {
    /* 工具入口曝光：看得见才算（口径：可见 ≥50% 且持续 ≥1 秒） */
    track.observe(this, '.tool', { type: '图文', section: 'toolbox' });
    /* 素材卡曝光 */
    track.observe(this, '.mat', { type: '图文', section: 'material' });
    /* 客资渠道 / 进行中活动 / 群雷达 区块曝光 */
    track.observe(this, '.radar-card', { type: '卡片', section: 'radar' });
    track.observe(this, '.src-item', { type: '图文', section: 'channel' });
    track.observe(this, '.act-row', { type: '图文', section: 'activity' });
  },
  onShow: function () { track.show(); },
  onHide: function () { track.hide('hide'); },
  onUnload: function () { track.hide('unload'); },

  buildTools: function () {
    return (DB.toolbox || []).map(function (t) {
      return {
        key: t.key, icon: t.icon, name: t.name, desc: t.desc, color: t.color,
        /* 图标底色：预拼成整串内联样式，避免 wxml 里「字面 CSS + 绑定」混写被 CSS 校验器误报 */
        iconStyle: 'background:' + t.color
      };
    });
  },

  buildRadar: function () {
    var g = DB.groupRadar || {};
    return {
      title: g.title || '',
      subtitle: g.subtitle || '',
      interaction: g.interaction,
      interactionLabel: g.interactionLabel || '',
      metrics: (g.metrics || []).map(function (m) {
        return { value: Number(m.value).toLocaleString(), label: m.label };
      })
    };
  },

  buildMaterials: function () {
    return (DB.materials || []).map(function (mt) {
      return {
        id: mt.id, cover: mt.cover, title: mt.title, type: mt.type, time: mt.time,
        view: String(mt.view), forward: String(mt.forward), interact: String(mt.interact)
      };
    });
  },

  /* 渠道按客资降序，条形宽度按最大值归一（与原型一致） */
  buildChannels: function () {
    var ch = (DB.channel || []).slice().sort(function (a, b) { return b.customer - a.customer; });
    var maxC = ch.length ? (ch[0].customer || 1) : 1;
    return ch.map(function (c) {
      var v = Number(c.customer) || 0;
      var w = v ? Math.max(Math.round(v / maxC * 100), 4) : 0;
      var color = c.warn ? '#DDE3EA' : '#2B7FFF';
      return {
        source_id: c.source_id, name: c.name, customer: c.customer, wechat: c.wechat,
        warn: !!c.warn,
        width: w,
        color: color,
        /* 条形宽度 + 颜色：预拼成整串内联样式（同上，规避 CSS 校验器误报） */
        barStyle: 'width:' + w + '%;background:' + color
      };
    });
  },

  buildActivities: function () {
    return (DB.activities || []).map(function (a) {
      return { id: a.id, name: a.name, date: a.date, lead: a.lead, visit: a.visit, deal: a.deal };
    });
  },

  /* 近期活动海报（供「分享海报」抽屉使用）
     ⚠️ 只取 kind='act' 的：分享海报是「转发现成物料」，通用名片模板没有活动内容，
        转发它没意义（它只用于「生成海报」合成专属图）。 */
  buildPosters: function () {
    return (DB.posters || []).filter(function (p) {
      return p.kind !== 'card';
    }).map(function (p) {
      return {
        id: p.id, actId: p.act_id, name: p.name,
        title: p.title, sub: p.sub, cover: p.cover,
        date: p.date, timeText: p.timeText, place: p.place,
        period: p.period, tag: p.tag, host: p.host,
        lead: p.lead,
        /* 封面渐变预拼成整串内联样式 */
        coverStyle: 'background:' + themeOf(p.theme)
      };
    });
  },

  /* 生成海报的模板（活动模板 + 通用名片模板，两类都要）
     与 buildPosters 的差别：这里**包含** kind='card' 的通用名片模板。 */
  buildMakeTpls: function () {
    return (DB.posters || []).map(function (p) {
      var isCard = p.kind === 'card';
      return {
        id: p.id,
        kind: p.kind || 'act',
        name: p.name,
        title: p.title,
        sub: p.sub,
        cover: p.cover,
        /* 活动模板显示"日期 · 期次"，通用模板显示"个人名片" */
        meta: isCard ? '个人专属名片 · 长期有效'
          : ((p.date || '') + ' · ' + (p.period || '')),
        kindLabel: isCard ? '通用' : '活动',
        coverStyle: 'background:' + themeOf(p.theme)
      };
    });
  },

  onTool: function (e) {
    var key = e.currentTarget.dataset.key;
    /* 埋点：工具箱入口点击（每个功能的点击都能被抓到） */
    track.action('tool_click', { id: key, name: (e.currentTarget.dataset.name || key) });
    /* 产品推广：直接弹产品选择抽屉（选完即转发），不再让用户绕回名片页 */
    if (key === 'product') { this.openPicker(); return; }
    /* 分享海报：转发现成通用物料（弹海报抽屉 → 分享小程序卡片） */
    if (key === 'poster') { this.openPosters(); return; }
    /* 生成海报：现场合成带自己二维码的专属图（弹模板抽屉 → 跳海报合成页） */
    if (key === 'make') { this.openMake(); return; }
    ui.toast(TOOL_TIP[key] || '该功能在第 4 步补充');
  },

  /* ---------- 生成海报：选模板 → 跳海报合成页（canvas 现场画专属图） ----------
     与「分享海报」的区别：本路径产出的是**一张图片**，不是转发消息。 */
  openMake: function () {
    track.section('make');
    this.setData({ mkOpen: true });
  },

  closeMake: function () {
    track.section('toolbox');
    this.setData({ mkOpen: false });
  },

  /* 选模板 → 跳合成页。活动模板带活动信息，通用模板纯推"我这个人"。 */
  onPickTpl: function (e) {
    var ds = e.currentTarget.dataset || {};
    var attr = 'ch=make' + ((DB.me && DB.me.sid) ? '&sid=' + DB.me.sid : '');
    track.action('make_tpl_pick', { id: ds.tid, name: ds.tname });
    this.setData({ mkOpen: false });
    wx.navigateTo({
      url: '/pages/poster/index?tpl=' + ds.tid + '&' + attr
    });
  },

  /* ---------- 分享海报：选近期活动海报 → 唤起微信会话列表 ----------
     客户打开落地页 = /pages/publiccard/index?poster=<id>
     publiccard 会展示该海报内容 + 「活动报名」按钮。 */
  openPosters: function () {
    track.section('poster');
    this.setData({ poOpen: true });
  },

  closePosters: function () {
    track.section('toolbox');
    this.setData({ poOpen: false });
  },

  /* 海报卡点击（是 <button open-type="share">，点它即唤起转发，这里只记录所选） */
  onPickPoster: function (e) {
    var ds = e.currentTarget.dataset || {};
    this._pick = { kind: 'poster', id: ds.poid, name: ds.poname };
  },

  /* ---------- 产品推广：选产品 → 唤起微信会话列表 ---------- */
  openPicker: function () {
    track.section('product');
    this.buildPicker(this.data.pkGrade || '全部');
    this.setData({ pkOpen: true });
  },

  closePicker: function () {
    track.section('toolbox');
    this.setData({ pkOpen: false, pkPick: null });
  },

  onPkGrade: function (e) { this.buildPicker(e.currentTarget.dataset.g); },

  /* 产品推广抽屉
     ------------------------------------------------------------
     ① 双列卡片；
     ② 「同名 = 同一产品」跨学段合并：衡水单词营在高一/高二/高三都有 → 只出一张卡，
        卡上标「高一·高二·高三」，点开二级层选年级，选完直接唤起微信转发；
     ③ 顶部 chip 选具体年级时：只列该学段的（主推品）产品，并收起旗舰班型。 */
  buildPicker: function (g) {
    /* ---- 1) 年级产品线：主推品按名称归并 ---- */
    var byName = {};
    var order = [];
    GRADES.forEach(function (gr) {
      (DB.gradeProducts[gr] || []).forEach(function (p) {
        if (p.cat !== '主推品') return;   /* 引流品不进推广抽屉，避免列表过长 */
        var k = p.name;
        if (!byName[k]) {
          byName[k] = { name: k, grades: [], hot: 0, persona: '' };
          order.push(k);
        }
        byName[k].grades.push({ g: gr, id: p.id, price: fmtPrice(p.price), num: priceNum(p.price) });
        if ((Number(p.hot) || 0) > byName[k].hot) byName[k].hot = Number(p.hot) || 0;
        if (!byName[k].persona && p.persona) byName[k].persona = p.persona;
      });
    });

    var cards = order.map(function (k) {
      var it = byName[k];
      var nums = it.grades.map(function (x) { return x.num; });
      var allNum = nums.every(function (n) { return n > 0; });
      var same = allNum && nums.every(function (n) { return n === nums[0]; });
      var single = it.grades.length === 1;
      return {
        name: it.name,
        multi: !single,
        /* 单学段卡可直接分享 → 绑该产品 id；多学段卡 pid 留空，走「选年级」 */
        pid: single ? it.grades[0].id : '',
        gradeText: it.grades.map(function (x) { return x.g; }).join('·'),
        price: same ? it.grades[0].price
          : (allNum ? '¥' + Math.min.apply(null, nums).toLocaleString() + ' 起' : '面议'),
        note: it.persona || '',
        hot: it.hot,
        grades: single ? [] : it.grades
      };
    });
    cards.sort(function (a, b) { return b.hot - a.hot; });

    /* ---- 2) 指定年级：只留该学段，并显示该学段的价格 ---- */
    var list;
    if (g === '全部') {
      list = cards;
    } else {
      list = [];
      cards.forEach(function (c) {
        if (c.grades.length) {
          /* 多学段卡：取当前选中学段那一档 */
          var hit = null;
          c.grades.forEach(function (x) { if (x.g === g) hit = x; });
          if (!hit) return;
          list.push({
            name: c.name, multi: false, pid: hit.id, gradeText: g,
            price: hit.price, note: c.note, hot: c.hot, grades: []
          });
        } else {
          /* 单学段卡：年级相符才留下 */
          if (c.gradeText !== g) return;
          list.push({
            name: c.name, multi: false, pid: c.pid, gradeText: g,
            price: c.price, note: c.note, hot: c.hot, grades: []
          });
        }
      });
    }

    /* ---- 3) 旗舰班型：只在「全部」下展示（选了具体年级只看该学段产品线） ---- */
    var flagships = [];
    if (g === '全部') {
      flagships = (DB.flagship || []).map(function (f) {
        return {
          id: f.id, name: f.name,
          note: (f.period || '') + (f.target ? ' · ' + f.target : ''),
          price: f.price || '按需定制'
        };
      });
    }

    this.setData({ pkGrade: g, pkFlagships: flagships, pkProducts: list });
  },

  /* 卡片点击：
     - 单学段卡是 <button open-type="share">，点它就唤起转发，这里只记录所选；
     - 多学段卡是普通 view，点它打开「选年级」二级层。 */
  onPick: function (e) {
    var ds = e.currentTarget.dataset || {};
    if (ds.multi) {
      var card = null;
      this.data.pkProducts.forEach(function (c) { if (c.name === ds.pname) card = c; });
      if (card && card.grades.length) {
        this.setData({ pkPick: { name: card.name, grades: card.grades } });
      }
      return;
    }
    this._pick = { id: ds.pid, name: ds.pname };
  },

  /* 二级层：选中学段 → 立即唤起微信转发 */
  closeGrade: function () { this.setData({ pkPick: null }); },

  onGradePick: function (e) {
    var ds = e.currentTarget.dataset || {};
    this._pick = { kind: 'product', id: ds.pid, name: ds.pname, grade: ds.pgrade };
    this.setData({ pkPick: null, pkOpen: false });
  },

  noop: function () {},

  onShareAppMessage: function (e) {
    var ds = (e && e.target && e.target.dataset) || {};
    var picked = this._pick || {};

    /* 归因参数（文档 §3.4）：sid = 销售短码、ch = 渠道、lvl = 转发层级。
       用中性短参，不把内部 staff_id 拼进分享链接（客户可见 url）。 */
    var attr = 'ch=share' + ((DB.me && DB.me.sid) ? '&sid=' + DB.me.sid : '') + '&lvl=1';

    /* ---------- 分支 A：分享海报（近期活动海报） ----------
       客户点开 → 公开名片页并带 ?poster=<id> → 客户视角展示海报 + 活动报名按钮 */
    var poId = ds.poid || (picked.kind === 'poster' ? picked.id : '');
    if (poId) {
      var po = null;
      (DB.posters || []).forEach(function (x) { if (x.id === poId) po = x; });
      track.action('share_poster', { id: poId, name: (po && po.name) || poId });
      this.setData({ poOpen: false });
      this._pick = null;
      return {
        title: ((po && po.title) || '近期活动') +
          '｜' + ((DB.me && DB.me.staff_realname) || '凯莱咨询师') + ' 邀您参加',
        path: '/pages/publiccard/index?poster=' + poId + '&' + attr
      };
    }

    /* ---------- 分支 B：产品推广 ---------- */
    var name = ds.pname || picked.name;
    var pid = ds.pid || picked.id;

    this.setData({ pkOpen: false, pkPick: null, poOpen: false });

    if (!name) {
      /* 顶部「···」转发（未选任何内容）：分享公开名片页本身 */
      return {
        title: ((DB.me && DB.me.staff_realname) || '凯莱教育') + ' · 黑龙江升学规划咨询',
        path: '/pages/publiccard/index?' + attr
      };
    }
    track.action('share_product', { id: pid, name: name });
    /* 多学段产品：标题带上具体学段，家长一眼知道推的是哪一档 */
    var gradeTag = ds.pgrade || picked.grade || '';
    return {
      title: (gradeTag ? name + '（' + gradeTag + '）' : name) +
        '｜' + ((DB.me && DB.me.staff_realname) || '凯莱咨询师') + ' 推荐',
      /* 客户点开 → 公开名片页（客户视角），并直接定位到该产品 */
      path: '/pages/publiccard/index?pid=' + pid + '&' + attr
    };
  },

  onNew: function () {
    track.action('tool_click', { id: 'new', name: '新建推广' });
    ui.toast('新建推广：选产品 / 文章 / 海报 / 文件，生成带名片的推广任务');
  },

  onMat: function (e) {
    track.action('click_material', { id: e.currentTarget.dataset.id, name: e.currentTarget.dataset.title });
    ui.toast('已打开「' + e.currentTarget.dataset.title + '」');
  },

  onPush: function (e) {
    track.action('push_group', { id: e.currentTarget.dataset.id, name: e.currentTarget.dataset.title });
    ui.toast('已推送到 3 个家长群，「' + e.currentTarget.dataset.title + '」的浏览数据将回流雷达');
  },

  onActivity: function (e) {
    var ds = e.currentTarget.dataset || {};
    track.action('click_activity', { id: ds.id, name: ds.name });
    /* 活动行 → 直接打开「分享海报」抽屉，选该活动海报即可转发（报名回流到客户视角） */
    this.openPosters();
  },

  onToast: function (e) {
    ui.toast(e.currentTarget.dataset.msg || '');
  }
});

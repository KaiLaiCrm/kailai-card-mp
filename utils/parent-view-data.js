/* ============================================================
 * 家长端 5 Tab · 视图数据适配层
 * ------------------------------------------------------------
 * 与 H5 预览页 F:\_tmp\h5\index.html 的适配层逻辑完全一致：
 * 仅开发环境且显式开启 mockSnapshot 时提供本地演示快照；
 * 正常家长会话只读取网关返回的绑定学生基础信息。
 * ============================================================ */
var mpLive = require('./mp-live.js');
var config = require('./config.js');
var platform = require('./platform.js');
var realMod = require('./students-real-468.js');
var hl = require('./heilongjiang-local.js');
var rankMod = require('./shr-rank.js');

function demoAllowed() {
  return !!config.mockSnapshot && platform.envVersion() === 'develop';
}

function loadParentStudent() {
  return mpLive.ensureSession(false).then(function (sess) {
    var sid = Number(sess && sess.student_id);
    if (!sess || sess.role !== 'parent' || !sid) return null;
    return mpLive.getStudent(sid).then(function (stu) {
      return stu && Number(stu.id) === sid ? stu : null;
    });
  }).catch(function () { return null; });
}

function toneOf(ext) { return ext === 'docx' ? 'fe-docx' : ext === 'xlsx' ? 'fe-xlsx' : 'fe-pdf'; }
function extLabel(ext) { return (ext || '').toUpperCase(); }

/* 综评报告（来自真实 reports 的「综评报告」类） */
function bgByTab(STU) {
  var review = (STU.reports || []).filter(function (r) { return r.cat === '综评报告'; }).map(function (r) {
    return { name: r.name, ext: r.ext, date: r.date, size: r.size || '1.6 MB', tone: toneOf(r.ext), label: extLabel(r.ext) };
  });
  return {
    white: [], research: [], review: review, practice: [], summary: []
  };
}

/* 综评子页签 */
function bgTabs() {
  return [
    { key: 'white', name: '白名单赛事' }, { key: 'research', name: '研学证书' },
    { key: 'review', name: '综评报告' }, { key: 'practice', name: '实践活动' },
    { key: 'summary', name: '综合报告' }
  ];
}

/* 综评规划进展：从生涯规划 principles 映射（真实档案无 bg 板块时用反向内容） */
function bgProgress(STU) {
  var cp = STU.careerPlan || {};
  return [
    { k: '规划口径', v: cp.method || '就业倒推规划法' },
    { k: '核心原则', v: (cp.principles || []).join(' · ') },
    { k: '版本', v: (cp.version || '') + ' / ' + (cp.date || '') },
    { k: '综评提示', v: '综评档案 ≠ 综合评价招生，不等于降分通道' }
  ];
}

/* 志愿填报 · 升学报告文件 */
function admissionReports(STU) {
  return (STU.reports || []).filter(function (r) {
    return r.cat === '升学方案' || r.cat === '志愿表' || r.cat === '选科报告';
  }).map(function (r) {
    return {
      name: r.name, ext: r.ext, date: r.date, size: r.size || '—', tag: r.cat,
      tone: toneOf(r.ext), label: extLabel(r.ext)
    };
  });
}

/* 志愿填报 · 规划路径（来自生涯 exits） */
function careerPaths(STU) {
  var exits = (STU.careerPlan || {}).exits || [];
  return exits.map(function (e, i) {
    return {
      name: String(e.name || '').replace(/^[ABC] /, ''),
      sub: String(e.name || '').split(' ')[0] + ' 出口',
      icon: ['游', '剧', '体'][i] || '◆',
      tone: ['sc-blue', 'sc-orange', 'sc-green', 'sc-cyan'][i % 4],
      desc: e.desc + ' 薪资：' + (e.salary || '')
    };
  });
}

/* 志愿填报 · 分数带 */
function scores(STU) {
  return (STU.careerPlan || {}).scores || { current: 380, gap: 120, target: 500, label: '当前六科' };
}

/* 智库 · 真实资讯（来自黑龙江本地知识库） */
function thinktankNews() {
  return [
    {
      key: 'policy', tag: '政策解读', tone: '#2472BA',
      title: '黑龙江省 2026 年普通高校招生工作规定 · 家长必读 8 条',
      src: '黑龙江省招生考试院 · 2026 招生工作规定',
      body: (hl.HLJ_POLICY || []).map(function (p) { return { k: p.t, v: p.d }; })
    },
    {
      key: 'teacher', tag: '录取数据', tone: '#5AB430',
      title: '哈尔滨公费师范 2024 录取参考 · 想留哈尔滨当老师看这里',
      src: '24免医、免师.xlsx（2024 历史类实录）',
      table: (hl.HARBIN_TEACHER_2024 || []).slice(0, 6).map(function (t) {
        return {
          school: String(t.school).replace('哈尔滨师范', '哈师大').replace('哈尔滨学院', '哈学院'),
          major: String(t.major).replace(/（定向[^）]*）/g, ''),
          score: t.score, rank: t.rank
        };
      }),
      note: '以上为 2024 年公费师范历史类实录数据，2029 高考须以当年官方为准。'
    },
    {
      key: 'colleges', tag: '院校名单', tone: '#F0923C',
      title: '哈尔滨本科院校一览 · 15 所公办本科（含 985/211/双一流）',
      src: '全国普通高等学校名单（截至 2025-06-20）',
      body: (hl.HARBIN_COLLEGES || []).slice(0, 8).map(function (c) {
        return { k: c.name, v: (c.tags || []).join(' / ') };
      }),
      note: '另有省内其他地市本科（齐大/牡医/佳大/东北石油等）与民办本科，详情见规划师。'
    }
  ];
}

/* 我的页 · 家长信息 */
function guardian(STU) {
  var g = STU.guardian || {};
  return {
    name: g.name || '家长',
    initial: (g.name || '家').charAt(0),
    relation: g.relation || '家长',
    student: STU.name || '',
    rows: [
      { ic: '👤', t: '孩子档案', key: 'basic' },
      { ic: '📋', t: '我的报告', key: 'assessment' },
      { ic: '🔔', t: '消息中心', key: 'notice' },
      { ic: '📞', t: '联系规划师', key: 'contact' },
      { ic: '🛡', t: '隐私与授权', key: 'notice' },
      { ic: 'ⓘ', t: '关于凯莱家长服务', key: 'notice' }
    ]
  };
}

function buildAll() {
  var studentPromise = loadParentStudent();
  if (demoAllowed()) {
    var demo = realMod.getRealStudent(468);
    studentPromise = Promise.resolve(demo || null);
  }
  return studentPromise.then(function (STU) {
    if (STU && !demoAllowed()) {
      STU = { id: STU.id, name: STU.name, examYear: STU.examYear, guardian: {}, reports: [], careerPlan: {} };
    }
    return {
      STU: STU,
      review: {
        tabs: bgTabs(),
        byTab: demoAllowed() && STU ? bgByTab(STU) : { white: [], research: [], review: [], practice: [], summary: [] },
        progress: demoAllowed() && STU ? bgProgress(STU) : []
      },
      volunteer: {
        reports: demoAllowed() && STU ? admissionReports(STU) : [],
        paths: demoAllowed() && STU ? careerPaths(STU) : [],
        scores: demoAllowed() && STU ? scores(STU) : {},
        year: STU && STU.examYear ? String(STU.examYear) + '届' : ''
      },
      thinktank: {
        ranks: rankMod.SHR_RANK,
        news: thinktankNews()
      },
      mine: STU ? guardian(STU) : guardian({ guardian: {}, name: '' }),
      available: !!STU,
      source: demoAllowed() && STU ? 'demo' : (STU ? 'live' : 'unavailable')
    };
  });
}

module.exports = {
  buildAll: buildAll,
  toneOf: toneOf,
  extLabel: extLabel
};

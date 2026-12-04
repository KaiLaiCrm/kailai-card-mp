/* ============================================================
 * 学员档案 · 扩展板块数据（career / academic / admission / background / assessment）
 * ------------------------------------------------------------
 * 结构严格对齐 CRM 2026-12-02 实测（详见 _CRM档案模块结构_20261202.md）：
 *   career     ← 生涯规划（简明方案 v7 · 就业倒推规划法 · 鱼骨图×时间轴）
 *   academic   ← 学业报告 4 子页签（成绩分析 / 学科诊断 / 知识树 / 错题本）
 *   admission  ← 升学报告（志愿表 + 已上传报告，如选科分析报告）
 *   background ← 背景提升报告 5 子页签（白名单赛事/研学证书/综评报告/实践活动/综合报告）
 *   assessment ← 测评报告（五大维度完成情况 + 测评记录表）
 *
 * ★ 全部脱敏示例，不涉及真实证件号/手机号
 * ★ 与 students-mock.js 按 id 关联，互不影响
 * ============================================================ */

function emptyExtra() {
  return {
    career: {
      title: '—', version: '', method: '', desc: '', org: '', compileDate: '', examYear: '',
      scores: { current: 0, gap: 0, target: 0, label: '当前六科' },
      tags: [], paths: []
    },
    academic: {
      exams: [], subjects: [],
      diagnoses: [],
      knowledge: { totalPoints: 0, totalSubjects: 0, evaluated: 0, masteryRate: 0, weakCount: 0, subjects: [] },
      wrongBook: { all: 0, toReview: 0, toCorrect: 0, weak: 0, mastered: 0 }
    },
    admission: { volunteerTable: [], reports: [] },
    background: { tabs: [], active: 'review', byTab: {} },
    assessment: { dimensions: [], records: [] }
  };
}

/* ---------------- 819 索承希（最全，主样本） ---------------- */
var E819 = {
  /* ---------- 生涯规划 ---------- */
  career: {
    title: '索承希 生涯规划简明方案',
    version: 'v7',
    method: '就业倒推规划法',
    desc: '就业倒推版｜从岗位出发，倒推 专业 → 院校 → 选科 → 分数，落回今天',
    org: '凯莱集团 · 学业规划中心',
    compileDate: '2026-11-25',
    examYear: '2029',
    scores: { current: 380, gap: 120, target: 500, label: '当前六科' },
    tags: ['选科 历史/政治/地理', '先试再定', '地域不锁死', '风险提示', '普通类保底'],
    paths: [
      { key: 'system', name: '体制内', sub: '体制内稳定线', icon: '体', tone: 'blue',
        desc: '不靠作品集，靠学历、院校层次和考试。稳定，但竞争逐年升温。' },
      { key: 'game', name: '游戏动画', sub: '游戏与动画线', icon: '游', tone: 'green',
        desc: '需作品集 + 专业课两手抓；院校层次差距大，高二前要完成技能验证。' },
      { key: 'film', name: '表导类', sub: '表（导）演类', icon: '表', tone: 'orange',
        desc: '专业课占比高，文化课要求相对低；需提前锁定培训与校考节奏。' }
    ]
  },

  /* ---------- 学业报告 ---------- */
  academic: {
    exams: [
      { name: '高一期中考试', stage: '高中-高一—2026级', total: 487, subjectCount: 9, avgRate: 47.8 }
    ],
    subjects: [
      { name: '语文', rate: 52 }, { name: '数学', rate: 41 }, { name: '外语', rate: 38 },
      { name: '物理', rate: 55 }, { name: '化学', rate: 48 }, { name: '生物', rate: 44 },
      { name: '政治', rate: 61 }, { name: '历史', rate: 78 }, { name: '地理', rate: 72 }
    ],
    diagnoses: [
      { name: '20261128数学学科检测_数学测试卷', ext: 'pdf', date: '2026-11-28' },
      { name: '202611月高一上期中考试', ext: 'pdf', date: '2026-11-15' },
      { name: '校端-数学_X001IUZ_高一期中考试测评_学科网', ext: 'pdf', date: '2026-11-12' }
    ],
    knowledge: {
      totalPoints: 1438, totalSubjects: 7, evaluated: 1, masteryRate: 50, weakCount: 0,
      subjects: [
        { name: '数学', points: 409, stages: 6, modules: 42, evaluated: 1, mastery: 50 },
        { name: '政治', points: 266, stages: 5, modules: 16, evaluated: 0, mastery: 0 },
        { name: '地理', points: 134, stages: 6, modules: 0, evaluated: 0, mastery: 0 }
      ]
    },
    wrongBook: { all: 0, toReview: 0, toCorrect: 0, weak: 0, mastered: 0 }
  },

  /* ---------- 升学报告 ---------- */
  admission: {
    volunteerTable: [],   /* CRM 中为表格，样本为空 */
    reports: [
      { name: '索承希_选科分析报告_20261126', ext: 'docx', date: '2026-11-26', size: '1.2 MB', tag: '选科分析' },
      { name: '索_黑龙江_艺术类本科批_500分_史地政_美术动画类_20261125', ext: 'xlsx', date: '2026-11-25', size: '386 KB', tag: '升学方案' },
      { name: '索_黑龙江_艺术类本科批_500分_史地政_导演类_20261125', ext: 'xlsx', date: '2026-11-25', size: '402 KB', tag: '升学方案' }
    ]
  },

  /* ---------- 背景提升报告 ---------- */
  background: {
    tabs: [
      { key: 'white',    name: '白名单赛事' },
      { key: 'research', name: '研学证书' },
      { key: 'review',   name: '综评报告' },
      { key: 'practice', name: '实践活动' },
      { key: 'summary',  name: '综合报告' }
    ],
    active: 'review',
    byTab: {
      white: [],
      research: [],
      review: [
        { name: '索承希_高中三年综评规划报告20261126', ext: 'docx', date: '2026-11-26', size: '1.6 MB' }
      ],
      practice: [],
      summary: []
    }
  },

  /* ---------- 测评报告 ---------- */
  assessment: {
    dimensions: [
      { key: 'interest',     name: '兴趣测评', result: 'SCA',          sub: '社会型、事务型、艺术型',       tone: 'blue' },
      { key: 'personality',  name: '性格测评', result: 'ISFP 探险家',   sub: '内向 + 感觉 + 情感 + 知觉',    tone: 'green' },
      { key: 'ability',      name: '能力测评', result: '—',            sub: '待测评',                      tone: 'gray' },
      { key: 'multiple',     name: '多元智能', result: '人际/自然/地理', sub: '人际智能、自然观察、地理空间',   tone: 'blue' },
      { key: 'learning',     name: '学习风格', result: '—',            sub: '待测评',                      tone: 'gray' }
    ],
    records: [
      { no: 1, type: '专业定位测评', result: 'SCA ｜ ISFP 探险家 ｜ 人际智能 / 自然观察 / 地理', date: '2026-11-20' }
    ]
  }
};

/* ---------------- 820 陈昕昊（精简：部分板块为空，验证空态） ---------------- */
var E820 = {
  career: {
    title: '陈昕昊 生涯规划简明方案',
    version: 'v3', method: '就业倒推规划法',
    desc: '就业倒推版｜从岗位出发，倒推 专业 → 院校 → 选科 → 分数，落回今天',
    org: '凯莱集团 · 学业规划中心', compileDate: '2026-10-28', examYear: '2028',
    scores: { current: 512, gap: 88, target: 600, label: '当前六科' },
    tags: ['选科 物化生', '医学方向', '院校优先'],
    paths: [
      { key: 'med', name: '临床医学', sub: '医学类主线', icon: '医', tone: 'blue',
        desc: '需高分段 + 强基/综评加持；物理是短板，必须补齐电磁学。' }
    ]
  },
  academic: {
    exams: [
      { name: '高二期中考试', stage: '高中-高二—2025级', total: 523, subjectCount: 9, avgRate: 58.1 }
    ],
    subjects: [
      { name: '语文', rate: 61 }, { name: '数学', rate: 57 }, { name: '外语', rate: 63 },
      { name: '物理', rate: 42 }, { name: '化学', rate: 72 }, { name: '生物', rate: 76 }
    ],
    diagnoses: [
      { name: '202610物理电磁学专题检测_高二', ext: 'pdf', date: '2026-10-20' }
    ],
    knowledge: {
      totalPoints: 1438, totalSubjects: 7, evaluated: 186, masteryRate: 62, weakCount: 12,
      subjects: [
        { name: '物理', points: 380, stages: 6, modules: 38, evaluated: 96, mastery: 45 },
        { name: '化学', points: 301, stages: 5, modules: 28, evaluated: 90, mastery: 71 }
      ]
    },
    wrongBook: { all: 14, toReview: 6, toCorrect: 5, weak: 3, mastered: 0 }
  },
  admission: {
    volunteerTable: [],
    reports: [
      { name: '陈昕昊_高二学业规划书_20261028', ext: 'pdf', date: '2026-10-28', size: '2.1 MB', tag: '学业规划' },
      { name: '陈_黑龙江_本科_550分_物化生_医学类_20261028', ext: 'xlsx', date: '2026-10-28', size: '508 KB', tag: '升学方案' }
    ]
  },
  background: {
    tabs: [
      { key: 'white', name: '白名单赛事' }, { key: 'research', name: '研学证书' },
      { key: 'review', name: '综评报告' }, { key: 'practice', name: '实践活动' },
      { key: 'summary', name: '综合报告' }
    ],
    active: 'white',
    byTab: {
      white: [{ name: '生物竞赛省二证书', ext: 'pdf', date: '2026-09-18', size: '820 KB' }],
      research: [], review: [], practice: [], summary: []
    }
  },
  assessment: {
    dimensions: [
      { key: 'interest',    name: '兴趣测评', result: 'ISR',        sub: '研究型、社会型、实干型',      tone: 'blue' },
      { key: 'personality', name: '性格测评', result: 'INTJ 建筑师', sub: '内向 + 直觉 + 思考 + 判断',   tone: 'green' },
      { key: 'ability',     name: '能力测评', result: '—',          sub: '待测评',                    tone: 'gray' }
    ],
    records: [
      { no: 1, type: '专业定位测评', result: 'ISR ｜ INTJ 建筑师 ｜ 逻辑数理 / 自然观察', date: '2026-10-26' }
    ]
  }
};

var EXTRA = { 819: E819, 820: E820 };

function getExtra(id) {
  var e = EXTRA[id];
  return e || emptyExtra();
}

module.exports = {
  EXTRA: EXTRA,
  getExtra: getExtra,
  emptyExtra: emptyExtra
};

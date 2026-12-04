/* ============================================================
 * 智库 · 黑龙江/哈尔滨本地信息源（真实数据）
 * ------------------------------------------------------------
 * 数据来源：ima 知识检索命中「凯莱微盘内部知识库」(ima_kb_09KiF2dZ)
 *   - 全国普通高等学校名单（截至 2025-06-20）
 *   - 黑龙江省2026年普通高等学校招生工作规定
 *   - 黑龙江新高考基础知识.pptx
 *   - 24免医、免师.xlsx / 24物理组分数.xlsx（2024 录取数据）
 *   - 黑龙江选调生及提前批就业解析.docx
 *
 * ★ 只提取事实性数据（院校/分数/位次/政策），标注来源与时效
 * ★ 2024 分数/位次为历史数据，2029 高考须以当年官方为准
 * ★ 内部会议录音/培训话术等敏感内容不纳入家长端
 * ============================================================ */

var HLJ_SOURCE = {
  province: '黑龙江省',
  cityPriority: '哈尔滨市',
  updated: '2026-12-03',
  disclaimer: '数据来自 2024 年录取统计及 2026 年招生政策，仅供择校参考；2029 年高考须以当年官方招生简章为准，不作录取承诺。'
};

/* 哈尔滨本科院校（来源：全国普通高等学校名单 2025-06-20） */
var HARBIN_COLLEGES = [
  { name: '哈尔滨工业大学', code: '10213', level: '本科', nature: '公办', tags: ['985','211','双一流','C9'], city: '哈尔滨市' },
  { name: '哈尔滨工程大学', code: '10217', level: '本科', nature: '公办', tags: ['211','双一流'], city: '哈尔滨市' },
  { name: '东北林业大学', code: '10225', level: '本科', nature: '教育部', tags: ['211','双一流'], city: '哈尔滨市' },
  { name: '东北农业大学', code: '10224', level: '本科', nature: '公办', tags: ['211','双一流'], city: '哈尔滨市' },
  { name: '黑龙江大学', code: '10212', level: '本科', nature: '公办', tags: ['省重点'], city: '哈尔滨市' },
  { name: '哈尔滨医科大学', code: '10226', level: '本科', nature: '公办', tags: ['省重点'], city: '哈尔滨市' },
  { name: '黑龙江中医药大学', code: '10228', level: '本科', nature: '公办', tags: ['省重点'], city: '哈尔滨市' },
  { name: '哈尔滨师范大学', code: '10231', level: '本科', nature: '公办', tags: ['师范','省重点'], city: '哈尔滨市' },
  { name: '哈尔滨商业大学', code: '10240', level: '本科', nature: '公办', tags: ['财经'], city: '哈尔滨市' },
  { name: '黑龙江科技大学', code: '10219', level: '本科', nature: '公办', tags: ['理工'], city: '哈尔滨市' },
  { name: '黑龙江工程学院', code: '11645', level: '本科', nature: '公办', tags: ['理工'], city: '哈尔滨市' },
  { name: '哈尔滨学院', code: '10234', level: '本科', nature: '公办', tags: ['综合'], city: '哈尔滨市' },
  { name: '哈尔滨金融学院', code: '10245', level: '本科', nature: '公办', tags: ['财经'], city: '哈尔滨市' },
  { name: '哈尔滨体育学院', code: '10242', level: '本科', nature: '公办', tags: ['体育'], city: '哈尔滨市' },
  { name: '哈尔滨音乐学院', code: '14560', level: '本科', nature: '公办', tags: ['艺术'], city: '哈尔滨市' }
];

/* 省内其他地市本科（同来源，作次级展示） */
var HLJ_OTHER_CITIES = [
  { name: '齐齐哈尔大学', city: '齐齐哈尔市', level: '本科' },
  { name: '牡丹江医科大学', city: '牡丹江市', level: '本科' },
  { name: '佳木斯大学', city: '佳木斯市', level: '本科' },
  { name: '东北石油大学', city: '大庆市', level: '本科' },
  { name: '黑龙江八一农垦大学', city: '大庆市', level: '本科' },
  { name: '牡丹江师范学院', city: '牡丹江市', level: '本科' },
  { name: '黑河学院', city: '黑河市', level: '本科' },
  { name: '绥化学院', city: '绥化市', level: '本科' }
];

/* 2024 历史类公费师范录取参考（来源：24免医、免师.xlsx）
 * 用途：给"想留哈尔滨当老师"的家长看真实门槛；仅历史类样本 */
var HARBIN_TEACHER_2024 = [
  { school: '哈尔滨师范大学', major: '汉语言文学（定向哈尔滨阿城）', group: '第002组', score: 588, rank: 1696, subject: '不限' },
  { school: '哈尔滨师范大学', major: '英语（定向哈尔滨阿城）', group: '第003组', score: 591, rank: 1981, subject: '不限' },
  { school: '哈尔滨师范大学', major: '学前教育（定向哈尔滨宾县）', group: '第005组', score: 558, rank: 3465, subject: '不限' },
  { school: '哈尔滨师范大学', major: '思想政治教育（定向哈尔滨宾县）', group: '第027组', score: 552, rank: 4090, subject: '政治' },
  { school: '哈尔滨师范大学', major: '汉语言文学（定向哈尔滨宾县）', group: '第024组', score: 549, rank: 4182, subject: '不限' },
  { school: '哈尔滨师范大学', major: '历史学（定向哈尔滨木兰）', group: '第013组', score: 548, rank: 4276, subject: '不限' },
  { school: '哈尔滨学院', major: '汉语言文学（定向哈尔滨宾县）', group: '第003组', score: 533, rank: 5644, subject: '不限' },
  { school: '哈尔滨学院', major: '小学教育（定向哈尔滨宾县）', group: '第002组', score: 516, rank: 7408, subject: '不限' },
  { school: '哈尔滨学院', major: '学前教育（定向哈尔滨巴彦）', group: '第001组', score: 508, rank: 8254, subject: '不限' }
];

/* 黑龙江高考政策要点（来源：2026招生工作规定 + 新高考基础知识） */
var HLJ_POLICY = [
  { t: '批次设置', d: '普通类：本科提前批、本科批、高职（专科）提前批、高职（专科）批；本科一批二批已合并。' },
  { t: '志愿模式', d: '普通本科批设 40 个院校专业组平行志愿；特殊类型招生为梯度志愿。' },
  { t: '填报次数', d: '高考成绩公布后分两次：第一次填本科提前批/艺术类提前批；第二次填本科批、艺术类本科批、体育类本科批及专科批。' },
  { t: '跨类限制', d: '物理类与历史类、艺术类与体育类之间不允许跨类兼报；艺术/体育考生可兼报普通类。' },
  { t: '投档规则', d: '平行志愿一次投档、分数优先；投出即锁定。院校专业组内调剂是最大风险点。' },
  { t: '同分排序', d: '依次比较：语数之和 → 语文或数学单科最高 → 外语 → 首选科目 → 再选科目最高/次高。' },
  { t: '征集志愿', d: '未完成的计划在黑龙江省招生考试院官网（hljea.org.cn）与招生考试信息港（lzk.hl.cn）公布。' },
  { t: '加分政策', d: '加分不累加，多项符合仅取最高一项；最高投档加分 20 分，须公示。' }
];

/* 官方查询渠道（来源：2026 招生工作规定） */
var HLJ_OFFICIAL = [
  { name: '黑龙江省招生考试院', url: 'https://www.hljea.org.cn', use: '政策/征集志愿/官方通知' },
  { name: '黑龙江省招生考试信息港', url: 'https://www.lzk.hl.cn', use: '招生计划/成绩查询' }
];

module.exports = {
  HLJ_SOURCE: HLJ_SOURCE,
  HARBIN_COLLEGES: HARBIN_COLLEGES,
  HLJ_OTHER_CITIES: HLJ_OTHER_CITIES,
  HARBIN_TEACHER_2024: HARBIN_TEACHER_2024,
  HLJ_POLICY: HLJ_POLICY,
  HLJ_OFFICIAL: HLJ_OFFICIAL
};

/* ============================================================
 * 凯莱教育 CRM（zz_crm）字典与字段映射
 * 数据来源：GET /adminapi/zz_crm/dict（total=183，9/2 实测）
 * 本文件所有枚举值与线上完全一致，可直接用于下拉筛选与写入
 * ============================================================ */

const DICT = {
  /* 客户跟进状态 customer_status（10 种）*/
  status: {
    3: '未接/关机', 13: '挂断', 38: '未跟进', 43: '已通话',
    45: '已添加微信沟通', 48: '无意向', 56: '无效客资',
    64: '已建企微群', 67: '加微审核', 89: '过往加微'
  },

  /* 客户来源 customer_source（14 种，注意 241/253 重名）*/
  source: {
    2: '活动获客', 9: 'AI外呼', 12: '全员推广/员工介绍', 39: '矩阵获客',
    42: '人工电销-咨询师', 57: '志愿者活动', 62: '品牌电话', 72: '人工电销-外呼',
    241: '群运营', 242: '公众号', 243: '小红书', 244: '视频号', 245: '抖音号', 253: '群运营'
  },

  /* 销售阶段 sales_stage（6 种）*/
  stage: {
    229: '到访咨询', 230: '意向确认', 231: '异议处理',
    232: '方案报价', 233: '签约成交', 234: '交付复购'
  },

  /* 邀约到访标签 customer_tags（4 种）*/
  tags: { 4: '已邀约', 17: '未邀约', 23: '已到访', 70: '未到访' },

  /* 学段 customer_industry（4 种）*/
  industry: { 191: '小学', 198: '初中', 203: '高中', 207: '大学' },

  /* 年级 grade（17 种）*/
  grade: {
    192: '一年级', 193: '二年级', 194: '三年级', 195: '四年级', 196: '五年级', 197: '六年级',
    199: '初一', 200: '初二', 201: '初三', 202: '初四',
    204: '高一', 205: '高二', 206: '高三',
    208: '大一', 209: '大二', 210: '大三', 211: '大四'
  },

  /* 客户分级 customer_ab_class */
  abClass: { 74: 'A类', 75: 'B类' },

  /* 加微审核状态 wechat_status */
  wechatStatus: {
    not_added: '未加微', pending: '待审核', added: '已加微', customer_deleted: '已删除'
  },

  /* 跟进方式 record_type */
  recordType: { 6: '电话', 20: '微信', 41: '企业微信' },

  /* 公私海 is_seas */
  seas: { 0: '私海', 1: '公海' },

  /* 成交状态 deal_status */
  deal: { 1: '已成交', 2: '未成交' },

  /* 操作日志 operlog.type（英文，仅 type/target_id/target 三个参数有效）*/
  operlog: {
    add: '新建客资', edit: '编辑', receive: '领取', removeseas: '移入公海',
    transfer: '转移归属', delete: '删除'
  }
};

/* 状态 → 展示色（用于列表标签） */
const STATUS_STYLE = {
  38: 'r',   // 未跟进：红（需处理）
  67: 'o',   // 加微审核：橙
  43: '',    // 已通话：蓝
  45: 'g',   // 已添加微信沟通：绿
  64: 'p',   // 已建企微群：紫
  48: 'gray', 56: 'gray', 3: 'gray', 13: 'gray', 89: 'gray'
};

/* 来源分组：小程序名片带来的客资归属这三类 */
const CARD_SOURCES = [12, 39, 2];

/* 学校字典（真实抽取，共 97 所，此处列出常用部分） */
const SCHOOLS = [
  { id: 172, name: '哈尔滨市第三中学校' },
  { id: 173, name: '哈尔滨市第六中学校' },
  { id: 174, name: '哈尔滨市第九中学校' },
  { id: 175, name: '哈尔滨市第十四中学校' },
  { id: 176, name: '哈尔滨德强高级中学' },
  { id: 177, name: '哈尔滨市中实学校' },
  { id: 178, name: '哈尔滨市万邦学校' },
  { id: 179, name: '尚志市尚志中学' },
  { id: 180, name: '五常市雅臣中学校' },
  { id: 181, name: '宾县第一中学' },
  { id: 182, name: '哈尔滨市呼兰区第六中学校' },
  { id: 183, name: '哈尔滨精诚高级中学' },
  { id: 184, name: '凯莱教育集团顺迈高级中学' }
];

/* ============================================================
 * 字段映射：zz_crm 原始字段 → 小程序展示字段
 * PUT 时必须剥离右侧标 ★ 的只读字段，否则接口报错
 * ============================================================ */
const FIELD_MAP = {
  customer_id: '客户ID',
  name: '姓名',
  mobile: '手机号',
  telephone: '固话',
  wechat: '微信号',
  wx_openid: '微信openid（小程序授权写入）',
  external_userid: '企微外部联系人ID',
  wechat_status: '加微审核状态',
  wechat_screenshot: '加微截图',
  wechat_deleted_time: '删好友时间',
  status_id: '跟进状态',
  is_seas: '公私海（0私/1公）',
  staff_id: '归属咨询师ID',
  staff_realname: '归属咨询师',
  delivery_staff_id: '交付师',
  planning_staff_id: '规划师',
  live_code_staff_id: '活码承接人',
  source_id: '来源',
  grade_id: '年级',
  industry_id: '学段',
  school_id: '学校',
  tags_id: '邀约到访标签',
  deal_status: '成交状态（1已成交/2未成交）',
  visit_count: '到访次数',
  visit_times: '到访时间戳数组',
  activity_id: '活动ID',
  activity_name: '活动名称',
  group_name: '企微群',
  can_group_invite: '可拉群',
  promotion_staff_name: '推广归属（名片归因）',
  promotion_detail: '推广明细（活动-姓名）',
  scan_time: '扫码时间',
  is_new_customer: '是否新客',
  province_id: '省',
  city_id: '市',
  district_id: '区',
  address: '详细地址',
  full_address: '完整地址',
  remark: '备注',
  create_time: '创建时间',
  assign_time: '分配时间',
  update_time: '更新时间',
  create_people_name: '创建人',
  ab_class_id: '客户分级',
  intention_product_ids: '意向产品',
  questionnaire_submits: '问卷提交',
  form_data: '表单数据'
};

/* 只读字段：PUT /customer/{id} 前必须剥离 */
const READONLY_FIELDS = [
  'staff', 'deliveryStaff', 'planningStaff', 'school', 'industry', 'grade',
  'status', 'tag', 'live_code_staff', 'operlog', 'follow_record', 'tags'
];

/* ---- 小程序侧导出（源文件正文未做任何修改） ---- */
module.exports = { DICT, STATUS_STYLE, CARD_SOURCES, SCHOOLS, FIELD_MAP, READONLY_FIELDS };

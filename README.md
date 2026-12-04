# 凯莱咨询师名片 · 原生小程序（测试版）

> 生成时间：2026-09-16 ｜ **第 1–2 步已完成**（工程骨架 + 数据/逻辑层 + 6 个公共组件 + 客户页） ｜ 其余 10 个页面为占位骨架
> AppID 已写入 `project.config.json`：`wx1ea0362b9f684a76`

---

## 一、怎么打开（3 步）

1. 打开 **微信开发者工具**（未安装先装：https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html ，选 **Windows 稳定版**）
2. 点 **「+」新建 / 导入项目** → 目录选择本文件夹：
   ```
   F:\WorkBuddyData\销售名片_小程序工程_20260916
   ```
3. 后端服务选 **「不使用云服务」**（AppID 已写入 `project.config.json`，不用再填）

> `project.config.json` 里已设 `"urlCheck": false`——**开发期免域名校验**，这样没备案的 `crm.changyiwangluo.asia` 也能直接联调。

---

## 二、已完成内容（第 1 步）

| 类别 | 文件 | 状态 |
|---|---|---|
| 工程配置 | `app.json`（11 个页面 + 原生 tabBar）、`project.config.json`、`sitemap.json` | ✅ |
| 入口逻辑 | `app.js`（globalData：身份 / 角色 / mock 模式） | ✅ |
| **数据字典** | `utils/dict.js` | ✅ 12 个子字典，status 10 / STATUS_STYLE 10 / FIELD_MAP 47 / READONLY_FIELDS 12 |
| **业务数据** | `utils/data.js` | ✅ 22 个数据域，产品 59（高一17/高二15/高三27）、客户 18、渠道 13、动态 5、访客 4、告警 4 |
| **CRM 适配层** | `utils/crm-adapter.js` | ✅ **原文零改动**（23 个方法），靠下面的 fetch 兼容层对接 |
| **fetch 兼容层** | `utils/fetch.js` | ✅ 用 `wx.request` 实现 `fetch` + `res.json()` 同名接口 |
| 工具函数 | `utils/util.js` | ✅ avatarCls / maskMobile / yuan / mmdd / chunks（已去掉 DOM 依赖） |
| 全局样式 | `app.wxss` | ✅ 31.9 KB，由 `styles.css` 自动迁移（含 `:root→page` 修正，见下） |
| **公共组件** | `components/`（6 个） | ✅ `tag` / `sheet` / `modal` / `customer-row` / `funnel` / `mini-chart` |
| **客户页** | `pages/crm/` | ✅ **首个真实页面**，漏斗 + 私海/公海/全部 + 10 状态筛选 + 多选批量 + Sheet/Modal |
| 其余页面 | `pages/*/`（10 个） | ⬜ 占位页，待第 3–4 步填充 |

**第 2 步验证结果（全部通过）**
```
JS 语法        24 / 24 通过
JSON 合法性    20 / 20 合法
WXML 标签配平  17 / 17 通过
组件引用       6 个组件的 js/json/wxml/wxss 四件套齐全，usingComponents 路径可解析
客户页过滤逻辑  私海 13 / 公海 5 / 全部 18  ← 与原型完全一致
状态筛选       10 个状态均有命中，无"库内出现但 chips 未覆盖"的状态
app.wxss       :root 已移除、CSS 变量已挂到 page、花括号配平
```

> ⚠️ **一个必须记住的坑**：原 `styles.css` 把全部 CSS 变量（`--brand`/`--t1`/`--t2`/`--t3` 等）定义在 `:root` 里，而**小程序不支持 `:root`**——照搬过去会让整套主题色失效。已改为挂在 `page` 根节点上，构建脚本里也加了这条转换规则。

**样式迁移规则**（`app.wxss` 头部有注释说明）：
- 桌面外框 `.phone` / `.screen` / 假状态栏 `.statusbar` / 说明栏 `.tip` → 重命名为 `.x-disabled-*`，规则保留但不会被引用（便于回溯原样式）
- 标签选择器转换：`body→page`、`div→view`、`span/b/p/h1-h3→text`、`i→view`（原实现中 `<i>` 全部是进度条填充）
- 底部 tabbar 与顶部导航改用小程序**原生** `tabBar` / `navigationBar`，原固定定位规则不再生效

---

## 三、关键工程决策：fetch 兼容层

原 `crm-adapter.js` 用的是浏览器 `fetch` + `res.json()`，小程序里没有 `fetch`。两种做法：

- ❌ 改写适配层内部 → 23 个方法全要动，回归风险高
- ✅ **加一层 `wx.request` 实现的 fetch 同名接口** → 适配层正文一字不改

已实测确认可行：`crm-adapter.js` 里 **只有 1 处 `fetch(` 调用**，且**不含 `document` / `window` / `localStorage`** —— 兼容层能完整覆盖。

在 `app.js` 里已挂到 `globalThis.fetch`，全工程直接可用。

> 注意：小程序没有 Cookie，原适配层注释里的「staffToken 取浏览器 Cookie 中的 JWT」在正式联调时需要改为**由自有服务端下发**。测试版走 mock 数据，不受影响。

---

## 四、第 1 步验证结果（已跑通）

```
JS 语法检查      17 / 17 通过
数据层导出       dict 6 个键、data 1 个键，均完整
产品数量         高一17 + 高二15 + 高三27 = 59  ✔ 与基线一致
app.wxss         残留 div/span/body 选择器 = 0，花括号配平 PASS
适配层           无 DOM 依赖，仅 1 处 fetch，末行 module.exports 正常
```

---

## 五、下一步（第 2–5 步）

| 步 | 内容 | 预估 | 状态 |
|---|---|---|---|
| 1 | 工程骨架 + 数据/逻辑层 | 0.7 人日 | ✅ 完成 |
| 2 | 公共组件（Sheet / Modal / tag / 客户行 / 漏斗 / 图表） | 1.6 人日 | ✅ 完成 |
| 3 | 5 个 tab 首页（名片 / 获客 / 客户 / 雷达 / 我的）—— 名片页 + 客户页已完成，余 3 个 | 3.0 人日 | 🟡 进行中 |
| 4 | 6 个二级页（客户详情 / 产品 / 集团动态 / 旗舰班型 / 访客 / 告警） | 2.05 人日 | ⬜ 待办 |
| 5 | 真机预览、回归、上传体验版、生成体验二维码 | 0.8 人日 | ⬜ 待办 |

---

## 六、已知待处理项

- **学校字典口径**：`dict.js` 注释写「真实抽取共 97 所，此处列出常用部分」，**代码里实际只内置 13 所**（哈三中、哈六中、哈九中、德强、顺迈等）。「服务学校」页测试版只能展示这 13 所，其余 84 所需要从 CRM 拉取或补录。
- **雷达趋势图**：原 `lineChart()` 返回 SVG 字符串，而**小程序 wxml 不支持 `<svg>` 标签**，第 2 步用 view + 百分比条替代（canvas 版放节后）。
- **P0 合规项**：`staff_id` 硬编码、学员实名、绝对化用语等整改，在第 3–4 步填充页面时一并落地（数据层已就位，不用重复改两遍）。
- **tabBar 图标**：当前用纯文字（`iconPath` 省略）。要图标的话需准备 81×81 的 PNG，放到 `images/` 再补进 `app.json`。

---

## 七、WXSS 兼容修复记录（2026-09-16 首次导入报错后修复）

首次用开发者工具导入时，控制台报：

```
[wxss 文件编译错误] ./app.wxss(34:1) unexpected token `*`
```

**根因**：原 `styles.css` 第 1 行是全局 reset `* { margin:0; padding:0; box-sizing:border-box }`，
而 **WXSS 不支持通配选择器 `*`**。一条语法错误即导致**整份 `app.wxss` 编译失败**——
所有 `class` 样式全部不生效，页面表现为「只有原生 tabBar 的白屏裸文本」。

已修复 **5 类**小程序不兼容/不适配语法：

| # | 原写法 | 问题 | 处理 |
|---|---|---|---|
| 1 | `* { margin:0; … }` | **编译失败**，整份 wxss 失效 | 展开为 33 个组件标签分组选择器 |
| 2 | `:root { --brand: … }` | 小程序不支持，CSS 变量全部失效 | 挂到 `page` 根节点 |
| 3 | `body { display:flex; justify-content:center; align-items:center; background:#141A24; padding:24px 0 }` | 这是**桌面模拟器的居中容器**，照搬会导致整页内容垂直居中偏移 + 背景发黑 | 还原为 `page { background: var(--bg) }`，去掉 flex 居中与留白 |
| 4 | `inset: 0` | 老内核不支持简写；这是弹层遮罩，不生效会铺不满屏 | 展开为 `top/right/bottom/left: 0` |
| 5 | `backdrop-filter: blur(4px)` | iOS WKWebView 需前缀 | 补 `-webkit-backdrop-filter` |

另移除 `@media (max-width: 900px)` 块（其中只有已废弃的桌面说明栏规则）。

**校验结果**（`_patch_wxss.py`，全工程 19 份 wxss）：
```
wildcard=0  page-darkbox=0  media=0  :root=0  inset=0  bdf=0
花括号配平            PASS
problems = 0
```

> 🔁 重新生成样式后若再次出现同类问题，执行 `python F:\WorkBuddyData\_patch_wxss.py` 即可（**幂等、不删文件、只改注释外的样式代码**；加 `--check` 只检查不修改）。
> ⚠️ 不要直接重跑 `_build_mp.py` —— 它会 rmtree 整个工程目录，把第 2–4 步的页面与组件全部清掉。


# 实施计划：task-002-user-operation-guide - 用户操作指引

## Agent 启动方式

- 方式：**主控创建并调度**（先经"用户手动创建"工作树，2026-11-15 14:52 用户改令"用 task-002-front agent 进行开发，你做主控，完成全流程的开发和自动化测试"，切换为主控派发；两种方式的 Agent 均由用户在 Orca 中创建，主控仅派发与收集）
- Agent 甲：`task-002-front`（分支 `xubin/task-002-front`，Qoder CLI CN 终端 `term_8f332356`），写入角色，DEV-01～DEV-04；派发 `ctx_d635216a74be` / Task `task_9fda2ffa1775` / Run `run_5e336c9c6552`；模型与推理强度未指定，使用其会话自身配置（Orca 默认）
- Agent 乙：`task-002-backend`（分支 `xubin/task-002-backend`，Qoder CLI CN 终端 `term_c074ec9d`），只读复核与测试设计，环节 3 转交叉审查；派发 `ctx_dc70ab1fbde7` / Task `task_4628f9126bb1`；因本任务无后端改动，故不承担后端编码
- 确认人和时间：用户 2026-11-15 14:35 确认计划；14:52 授权主控调度并授权完成自动化测试
- 权限偏差记录：两个工作树终端由用户以 `--dangerously-skip-permissions` 启动，与本规范"智能体权限默认人工确认"不一致。缓解：写入范围由任务单限定在甲的独立工作树、明确禁止 commit/push/DB/E2E，主控在环节 3 逐行核对 `git diff` 越界；该偏差需人工知悉。
- 任务单：[`task-brief-A-front.md`](./task-brief-A-front.md)、[`task-brief-B-review.md`](./task-brief-B-review.md)；因治理文档尚未提交，两份任务单自包含，其中 6 步**标题与说明文案以 `task-brief-A-front.md` 的表格为唯一事实源**，本文件只固定 target/API/键名/层级等结构契约

## 1. 现状证据与复用资产

| 结论/资产 | 路径证据 | 使用方式 |
|---|---|---|
| 框架页为登录后唯一承载页，默认左侧导航风格 | `SysIndexController.java:71-88`、`sql/ry_20260319.sql:549`（`sys.index.menuStyle='default'`） | 引导只挂 `templates/index.html` |
| 已有登录后条件提示范式（改密/过期） | `index.html:385,398` + `SysIndexController.java:159-180` | 参照其"页面就绪后判断标记再弹出"的时序，不新增后端标记 |
| 顶层可高亮目标元素齐备 | `index.html:52` 首页项、`35` `#side-menu`、`207` `#noticeDropdown`、`220` `.user-menu`、`531` `#csChatEntry`、`248` `.content-tabs` | 6 步 target 选择器 |
| 全站脚本与本地缓存封装 | `static/ruoyi/js/common.js:438`（`storage` 无 try/catch）、`static/ruoyi/js/ry-ui.js`（`$.modal`/`$.table`） | 只借用命名空间习惯（挂 `$.userGuide`），不改这两个文件 |
| 弹层层级现状：layer 19891017、客服悬浮 19891099 | `index.html:531,558` | 引导层取 19900000 段，确保覆盖 |
| 无引导类第三方库 | `find static -iname "*tour*"/"*intro*"/"*step*"/"*guide*"` 空 | 自研，零新增依赖 |
| 无测试栈与前端构建链 | 地图第 1、7 节；`find *Test.java` 空、无 `package.json` | 验证靠 `node --check` + 一次性 Node 断言脚本 + 浏览器 E2E |

## 2. 方案设计

- 总体方案：在框架页顶层文档新增一个零依赖的分步引导组件（蒙层挖孔 + 气泡），6 步 target 全部落在顶层文档元素；结束状态写 `localStorage`；顶部栏加入口按钮供随时重播。
- 备选方案与取舍：
  - 后端按用户存状态（需 `sys_user_guide` 表 + 2 接口 + 菜单权限）：跨设备一致，但用户已选纯前端，且本次为纯展示型功能，收益不足 → 否。
  - 引入 intro.js/shepherd：能力完整但需新增静态依赖与许可证评估，且现有代码为 ES5 手写风格 → 否。
  - 居中模态向导：实现更省，但无法高亮指向按钮，与用户所选形态不符 → 否。
- 前端影响（唯一契约，其他文档只引用本节；CR-1 修订已并入，修订记录见 `contract-amendments-CR1.md` 与 `07` REV 表）：
  - 新文件 1 `static/ruoyi/js/user-guide.js`，全局暴露 `$.userGuide`，公开方法：`init()`（注册入口与快捷键）、`auto()`（按标记决定是否自动播放）、`play(index?)`（从第 1 步或指定步播放）、`finish(mode)`（`mode` ∈ `done|skip|mute`）、`close()`、`state()`；步骤定义放在同文件内常量 `UG_STEPS`（6 项，字段 `target/title/text/placement`）。
  - 新文件 2 `static/ruoyi/css/user-guide.css`，类前缀 `ug-`；运行时节点统一挂在 wrapper `#ugLayer` 下，其内为 `#ugMask`（蒙层，z-index 19900000）、`#ugHole`（高亮框，19900001）、`#ugTip`（气泡，19900002）；z-index 只由 JS 落地、CSS 不写（避免数值漂移，由 checker 断言）；居中降级态类 `.ug-tip--center`，其余类名走 BEM（`.ug-tip__title`、`.ug-btn--primary`、`.ug-btn--disabled`、`.ug-mask--dim`）。
  - 存储键：`ruoyi.userGuide.state`，取值 `done|skip|mute`；空值视为未完成。**不复用全局 `storage`（`common.js:438` 无 try/catch）**，引导内自建私有读写并 try/catch；异常时降级为"本次会话不再自动弹出"的内存标记，只输出 `[user-guide]` 前缀告警；`finish` 收到非枚举值时不写存储、仅 `console.error` 并关闭。
  - 交互：气泡内按钮固定为"上一步/下一步或完成/跳过/不再提示"，进度 `n/6`；第 1 步"上一步"**禁用而非隐藏**；点击蒙层不前进不关闭（防误触）；`Esc` 等同"跳过"；`keydown` 绑 `document` 且命名空间 `.userGuide`，`close()` 中 `off`，不得 `return false`/stopPropagation（既有 `index.js:571-576` 的全局 Esc 处理不受干扰）。
  - **target 可见性判定**（CR-04）：`$(t).is(':visible')` 且 `getBoundingClientRect()` 宽高均 > 0；仅判 `length` 不合格（jQuery 3.7.1 对隐藏元素 `offset()` 静默返回 `{top:0,left:0}`，会画出看不见的洞）。必须覆盖的降级场景：宽度 ≤1000px 时步骤 3/4（`.welcome-message` 媒体查询隐藏）、`tagsView=false` 或宽度 ≤768px 时步骤 6（`.content-tabs` display:none）、客服面板打开时步骤 5（`#csChatEntry` 被 hide）、侧栏折叠动画中间态。
  - **自动播放门禁**（CR-03/CR-04）：`$(window).width() < 769` 或移动 UA 时不自动播放（既有隐藏逻辑绑在 `window.load/resize`，晚于 ready）；触发前检测 `$('.layui-layer').length > 0`，存在则每 500ms 重试、最多 12 次后放弃本次自动播放且不写任何标记（`sys.account.initPasswordModify='1'` 时 `index.html:385-395` 必弹 layer.confirm，其层级低于引导遮罩会被压住）。
  - 6 步 target：① `a.menuItem[href$="/system/main"]` 首页与工作台 ② **`nav.navbar-static-side`**（CR-01，取代 `#side-menu`：后者高度超出侧栏可视区且被 slimScroll 裁切，洞会溢出）③ `#noticeDropdown` 消息通知 ④ `.navbar-right .user-menu` 个人中心 ⑤ `#csChatEntry` 在线客服 ⑥ `.content-tabs` 页签与刷新。步骤 3 文案为悬停表述（`data-hover` 无脚本处理器，实际由 `.nav>li:hover .dropdown-menu` 生效）。
  - 手动重播入口 `#userGuideEntry`（CR-02）：**不放 `ul.welcome-message`**（`@media(max-width:1000px)` 会连同步骤 3/4 target 一起隐藏），改放 `.navbar-header`（`index.html:195-199`，始终可见）作为第二个 `<a>`；样式写入 `.ug-entry`，不用内联 style；播放时无视 `done|skip|mute`。
  - 语言约束：ES5 语法（`var`/函数表达式，不用箭头函数、`let/const`、模板字符串、`Object.assign`、`Promise`、扩展运算符），与 `common.js`/`ry-ui.js` 风格一致；**门禁不可依赖 `node --check`**（实测对 ES6 语法同样返回 0），改由 checker 正则断言零命中（TC-25）。
  - 数据边界（CR-12）：文案不含真实账号、域名、密钥；不读取任何后端用户数据；`/ruoyi/**` 已在 Shiro anon 列表（`ShiroConfig.java:293`），diff 出现 `ShiroConfig.java`、任何 `.java` 或 SQL 即为越界。
- 后端/服务影响：无 Java 变更；`include.html` 的 `footer` 片段与全站脚本顺序不改；引导脚本在 `index.html` 内以独立 `<script>` 引入并带 `?v=4.8.3`；**禁止写入 `static/ruoyi/index.js`**（该文件与 `index-topnav.html` 物理共用且两页 query 版本不同 `?v=20261113` / `?v=20201208`，写入即越界且缓存不刷新）。
- 接口或事件契约：无 HTTP 接口。
- 数据模型、迁移和回滚：无表变更、无脚本、无数据迁移。回滚 = 删除 2 个新文件并还原 `index.html` 新增片段（`git revert` 本次提交即可，无残留）。
- 鉴权、权限和敏感数据：入口对所有登录用户可见，不加 `@RequiresPermissions`；`localStorage` 只存枚举状态字符串，不含账号、凭据或业务数据（AC-07 断言项）。
- 兼容性、可观测性和降级：门禁与降级场景见上一条"target 可见性判定"和"自动播放门禁"，不重复展开；iframe 内元素不支持高亮（范围外）；异常统一 try/catch 后以 `[user-guide]` 前缀输出，不产生未捕获错误；已知残余——侧栏 slimScroll 内部滚动不触发 `window scroll`，该场景不高亮重算（`07` 未验证内容）。书面已知限制（环节 3 补写，`07` §4）：① topnav 风格既无自动播放也无重播入口（A-01/REV-12），且用户若已在左侧风格点"不再提示"，切到顶部风格后无处解除，需人工清 `localStorage` 键 `ruoyi.userGuide.state`；② 移动端 UA 或窄视口下不提供自动播放，顶部入口在 topnav 模板中同样不存在；③ **手动重播不避让模态弹窗**——模态打开时 layer 的 `shade`（`z-index:(zIndex-1)` 满屏可命中遮罩、`shadeClose` 默认 false）本身已挡住顶部入口的点击路径，故不存在"手动重播压住初始密码 confirm"的鼠标可达场景，唯一可达变体是无遮罩的 `shade:false` toast（如 `ry-ui.js:434` 的 loading），后果仅为该提示被蒙层暂时盖住数秒，属建议级不改码。

## 3. 任务拆分与依赖

| DEV | 目标 | 前置依赖 | 关联 AC | 独占写入范围 | 负责人/工作树 | 集成顺序 |
|---|---|---|---|---|---|---|
| DEV-01 | 引导引擎 + 6 步定义 + 状态存储 | 无 | AC-01～AC-06 | `static/ruoyi/js/user-guide.js`（新建） | 甲（写入） | 1 |
| DEV-02 | 蒙层/高亮/气泡样式 | DEV-01 的 id/class 契约（本文件第 2 节已固定） | AC-01、AC-02、AC-06 | `static/ruoyi/css/user-guide.css`（新建） | 甲（同一写入者，无跨 Agent 依赖） | 1 |
| DEV-03 | 框架页接入：引入 css/js、顶部"操作指引"入口、`$(function){$.userGuide.auto()}` | DEV-01 | AC-01、AC-05、AC-07 | `templates/index.html`（仅此文件的 4 处新增） | 甲 | 2 |

单一写入者理由：`index.html` 为地图标注的高冲突单写入文件，且 DEV-02/03 依赖 DEV-01 契约；按 `efficiency.md` 第 2 节不构成真实并行，故不拆甲乙写作者。

## 4. 验证策略

| 层级 | 范围 | 命令/方式 | 通过标准 |
|---|---|---|---|
| 单元 | 语法与步骤数据结构（不新增任何依赖） | `node --check ruoyi-admin/src/main/resources/static/ruoyi/js/user-guide.js`；`node docs/ai/runs/task-002-user-operation-guide/evidence/check-user-guide.mjs`（以 stub 装载 `UG_STEPS` 断言 6 项、字段齐全、键名与 z-index 常量、ES5 粗检） | 两命令 exit 0，断言全通过 |
| 接口/集成 | 无 Java 变更，确认工程仍可编译 | `mvn -B -DskipTests compile` | BUILD SUCCESS，exit 0 |
| E2E/验收 | AC-01～AC-06 全量浏览器行为 | 主控在验收阶段启动应用（`java -jar` 或 IDE，非 80 端口）+ 外部 MySQL `ry` 库登录，逐步截图取证 | 逐 TC 有截图/DOM 断言证据；环境缺失记阻塞 |
| 回归/冒烟 | AC-07 既有交互 | 手工冒烟：侧边菜单折叠展开、公告面板与全部已读、客服侧滑、页签切换与刷新、主题切换、移动端 UA | 与基线行为一致，控制台无新增错误 |

不新增 `src/test`、不引入前端测试框架（保持 G1 授权范围，避免构建配置变更）。

## 5. 风险与人工门禁

| 风险/操作 | 影响 | 预防或回滚 | 是否需人工确认 |
|---|---|---|---|
| 修改 `templates/index.html`（地图标注的高冲突区域，含 task-001 已合并的客服/公告代码） | 可能破坏既有交互 | 只做 4 处纯新增、不移动不改写现有行；DEV-03 提交前 `git diff` 逐行核对；AC-07 冒烟回归 | 是（G1） |
| 蒙层 z-index 覆盖客服悬浮与 layer 弹层 | 引导期间客服入口不可点（预期行为，但需确认不残留） | 取 19900000 段并在 `close()` 中统一移除节点；TC-11 验证结束后无残留遮罩 | 是（G1） |
| 顶部导航风格（`menuStyle=topnav`）与移动端无自动引导 | 部分用户看不到引导 | 列入非目标 + A-01；如需覆盖另开 DEV-04 | 是（G1） |
| E2E 依赖外部 MySQL 与可用端口，历史基线中本机 80 被占用 | AC-01～AC-06 自动化验证可能阻塞 | 环境不可用即记为阻塞并保留手工步骤，不在开发阶段搭建探测 | 否 |
| `localStorage` 被禁用或隐私模式 | 状态无法持久 | try/catch 降级 + 会话内不重复弹出（AC-06） | 否 |
| 提交/推送/合并/执行 SQL | 越界操作 | 本任务不做；全部留待 G4 人工决定 | 是（G4） |

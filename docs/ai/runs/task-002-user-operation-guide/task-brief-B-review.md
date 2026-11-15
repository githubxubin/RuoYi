# 任务简报（乙·只读）：task-002-user-operation-guide 独立复核与测试设计

- 工作树：`/Users/xubin/orca/workspaces/RuoYi/task-002-backend`，分支 `xubin/task-002-backend`（基线 `cd4264a0`）
- 角色说明：本任务已确认**无后端改动**（纯前端 localStorage 方案，G1 由人工选定），因此该工作树本次不承担后端编码，改为承担独立只读复核。这是主控指派，不是任务范围变更。

## 目标

在甲实现的同时，独立产出两份只读结论：① 针对"用户操作指引"契约的可证伪风险清单与补充测试用例；② 环节 3 审查甲差异时可直接套用的核查清单。你的价值在于**不读甲的代码**、只从需求与契约推导期望。

## 非目标

不修改任何文件、不创建文件（结论以消息正文返回主控，由主控唯一落盘）；不写代码补丁、不做重构建议式的大改方案；不运行 Maven 构建、不启动应用、不连数据库、不做浏览器 E2E、不跑全量回归；不提交、不推送、不合并。

## 需求与已确认契约（你的推导输入）

功能：登录进入 `/index`（若依 4.8.3，Thymeleaf + jQuery 3.7.1 + Bootstrap 3.4.1 + layer，无前端构建链，`index.html` 为登录后默认左侧导航框架页）后自动播放 6 步蒙层高亮引导；上一步/下一步/跳过/完成/不再提示；进度 `n/6`；`Esc` = 跳过；状态键 `ruoyi.userGuide.state` ∈ `done|skip|mute`，空值才自动播放；顶部 `#userGuideEntry` 入口可无视标记从第 1 步重播；节点 id `#ugMask`/`#ugHole`/`#ugTip`，z-index 19900000/19900001/19900002；ES5 语法、零第三方依赖；6 步 target 依次是 `a.menuItem[href$="/system/main"]`、`#side-menu`、`#noticeDropdown`、`.navbar-right .user-menu`、`#csChatEntry`、`.content-tabs`；target 缺失或不可见 → 隐藏高亮、气泡居中降级；`close()` 必须移除全部引导节点。

已确认验收标准 AC-01～AC-07（首次自动播放、6 步内容与顺序、前进后退与按钮态、三种结束路径写标记且后续不打扰、手动重播、异常与环境降级、无回归与构建通过）与已有用例 TC-01～TC-14 的覆盖意图，均按上面契约推导，不需要你读实现。

## 允许读取范围（只读）

`ruoyi-admin/src/main/resources/templates/index.html`、`templates/include.html`、`templates/index-topnav.html`、`static/ruoyi/js/{common.js,ry-ui.js,cs-chat.js}`、`static/ruoyi/index.js`、`static/ruoyi/css/`、`SysIndexController.java`、`ShiroConfig.java`、`sql/ry_20260319.sql` 中与菜单/配置相关的行。

## 请重点证伪的方向（不要照抄，逐条给结论与路径证据）

1. **层级与共存**：现有 layer 默认层级、客服悬浮球 `z-index:19891099`、公告面板 `#noticeDropdown` 的 dropdown 行为——19900000 段是否真能覆盖，引导结束后是否可能残留监听器或节点导致后续点击失效。
2. **target 可见性时序**：`index.html` 就绪时 `#csChatEntry`、`.content-tabs`、`#noticeDropdown` 是否一定存在于 DOM；`#side-menu` 二级菜单默认 `collapse` 隐藏是否影响步骤 2 的高亮语义；metisMenu/slimScroll 是否在滚动容器里改变元素坐标（`offset()` 与滚动容器的相对性）。
3. **iframe 边界**：内容区是 iframe（`#content-main`、`.RuoYi_iframe`），引导只在顶层文档，是否存在"看起来该高亮却取不到元素"的步骤；页签在 `tagsView=false` 配置下 `.content-tabs` 会加 `hide` 类（见 `index.html:248` 区域与 `SysIndexController.java:60`），步骤 6 是否必然降级。
4. **ES5 与浏览器基线**：仓库现有脚本的语法基线是否确为 ES5，`node --check` 能否发现 ES6 语法混入（以及它的局限），`placement` 计算是否用到兼容性存疑的 API（如 `getBoundingClientRect` 之外的新特性）。
5. **存储边界**：`common.js:438` 的 `storage` 无 try/catch，引导自带降级是否会与既有 `skin`/`historyPath` 键冲突；无痕模式与 `localStorage` 抛异常时的真实浏览器行为。
6. **范围越界面**：`index-topnav.html`（`menuStyle=topnav`）与 `isMobile` 场景不在本次范围，是否会因为只改 `index.html` 产生"顶部入口在某个风格下消失"这类不一致体验。
7. **安全与数据**：新增前端代码是否可能把账号名、URL 参数或业务数据写入 `localStorage`；文案是否需要避免出现真实账号（如 `admin`）。
8. **测试可执行性**：TC-01～TC-14 中哪些在没有浏览器框架时其实无法留下客观证据，应该怎么改成可复核的手工断言。

## 交付内容（返回主控，勿自行落盘）

1. 风险清单：每条含 严重级别（阻断/严重/一般）、结论、`文件:行` 路径证据、建议边界；
2. 补充/修正测试用例：只给契约中未被 TC-01～TC-14 覆盖的部分，编号从 TC-15 起，字段与现有用例一致；
3. 环节 3 审查核查清单：可直接逐条打勾的项（契约一致性、AC 映射、越界检查、异常路径、无回归面）；
4. 你未验证的内容与原因。

## 人工门禁

结论仅作为 G2/G3 输入，由主控汇总落盘并交人工判定；不得因你的判断直接改代码或改已确认的 AC。

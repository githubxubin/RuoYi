# 编码计划：task-002-user-operation-guide - 用户操作指引

| DEV | 关联 AC | 修改目标 | 允许文件/目录 | 禁止范围 | 验证命令 | 负责人 | 状态 | 实际变更 |
|---|---|---|---|---|---|---|---|---|
| DEV-01 | AC-01、AC-02、AC-03、AC-04、AC-05、AC-06 | 零依赖分步引导引擎：`UG_STEPS` 6 步定义、蒙层/高亮/气泡渲染、上一步/下一步/跳过/完成/不再提示、`Esc`、进度 `n/6`、resize 重算、`localStorage` 读写与 try/catch 降级、`$.userGuide` API | `ruoyi-admin/src/main/resources/static/ruoyi/js/user-guide.js`（新建） | 不改 `common.js`、`ry-ui.js`、`cs-chat.js`、`index.js`；不加第三方依赖；不用 ES6 语法 | `node --check .../user-guide.js`；`node docs/ai/runs/task-002-user-operation-guide/evidence/check-user-guide.mjs` | 甲 | 已验证 | 首轮完成（`ctx_d635216a74be`）：`node --check` exit 0、checker 71/71、另跑一次性 vm 探针 34/34（定位夹取、窄屏与移动 UA 门禁、三态写入、存储异常、play 边界）；CR-01/03/04/05/06/07/08/12 二轮（`ctx_ceb6a545acba`）已交付 12 条全部并入、无一拒绝；集成复跑：`node --check` exit 0、checker 138/138、ES5 正则独立零命中、`mvn -B -DskipTests compile` BUILD SUCCESS、jar 含新资源、两个静态文件运行态 200 且 md5 与源码一致。**第三轮（`ctx_3fd009d32e35`）**：R3-01 折叠委托（js:195-199）、R3-05 `ugCancelLayerRetry`（js:353，调用点 :361/:379）、R3-06 删 `layer` 死键（js:160）、R3-07 改用 `$.common.isMobile()`（js:123，保留 769 宽度闸门 :127-128）；文件 386 → 394 行；主控集成树复跑 229/229，并自注 5 处变异（删委托 / 删取消重试 / 改层级常量 / 去首步禁用 / `overflow:hidden`）全部被捕获，其中改层级常量一项甲未测而主控实测命中 3 条 |
| DEV-02 | AC-01、AC-02、AC-06 | 蒙层挖孔高亮与气泡样式、按钮态（禁用/悬停）、居中降级态、层级 19900000 段 | `ruoyi-admin/src/main/resources/static/ruoyi/css/user-guide.css`（新建） | 不改 `ry-ui.css`、`style.min.css`、`skins.css`；不写内联 style 到既有元素 | `node evidence/check-user-guide.mjs`（含 id/z-index 契约断言） | 甲 | 已验证 | 首轮完成：`ug-` 前缀，挖孔用 2px 描边 + 9999px 外扩阴影，含按钮禁用态与 `.ug-tip--center`；z-index 不在 CSS 写（改由 JS 落地 + checker 断言）；CR-02 的 `.ug-entry`（css:8-10）与 CR-09 的蒙层不放行指针（css:12-13）已在二轮落地，`.ug-tip--center` 保持 position fixed + translate 居中；集成后 CSS 无 z-index 断言通过；第三轮 R3-04 落地：css:8 改 transparent + #fff、css:10 :hover/:focus 用 rgba(0,0,0,0.1) + #f6f6f6，与 skins.css:30-38 顶栏口径同构，断言由"不含实色"改为声明值精确比较（mjs:196-201），变异改回实色命中 1 条 |
| DEV-03 | AC-01、AC-05、AC-07 | 框架页接入：`<link>` 引入 css、`<script>` 引入 js、顶部栏新增"操作指引"入口 `#userGuideEntry`、页面就绪后调用 `$.userGuide.init()` + `$.userGuide.auto()` | `ruoyi-admin/src/main/resources/templates/index.html`（仅 4 处纯新增） | 禁止移动/改写既有行（含 task-001 的公告面板与客服入口）；禁止改 `include.html` 的 `footer` 片段；禁止改 `index-topnav.html` | `git diff --stat` 仅 1 文件 + `mvn -B -DskipTests compile` | 甲 | 已验证 | 首轮完成：`git diff --stat` 显示 index.html 9 行插入、0 删除、4 个 hunk 全新增；入口按首轮简报放在顶部栏（容器归属以二轮回报的 文件:行 为准，CR-02 要求落在 `.navbar-header` 而非 `.welcome-message`），第 4 处 init/auto 调用落在 cs-chat script 块之后（理由：既有 `$(function)` 位于更大 script 块内部，就地插入会截断）；mvn 编译与打包由主控执行：`compile` 与 `package` 均 BUILD SUCCESS，jar 内含 2 个新静态文件；集成后 `index.html` 仍为 4 hunk、9 行纯新增 0 删除，且第 2 个 hunk 实测入口是 `.navbar-header` 内第二个 `<a class="ug-entry">`（CR-02 达成）、`ul.welcome-message` 内已无入口 |
| DEV-04 | AC-02、AC-06 | 一次性验证脚本（非业务代码、不进入构建路径） | `docs/ai/runs/task-002-user-operation-guide/evidence/check-user-guide.mjs`（新建） | 不放 `src/`，不加 `package.json` | `node ...` exit 0 | 甲 | 已验证 | 首轮 71 项断言全通过（甲声明其中额外含 title/text 逐字校验、CSS 必需类与描边阴影交叉校验、CSS 无 z-index 断言）；二轮已同步：断言由 71 扩到 138（静态契约之外新增 mini jQuery 行为探针），CR-01 的 target 期望值与 CR-10 的主控给定正则均已落地；主控在集成树复跑得 138/138、exit 0，并独立复跑 ES5 正则确认零命中；第三轮断言 138 → 229（+91）：探针改迷你 DOM 并删除 `box.ugGo` 替换，补渲染层 28 条（append 创建、四按钮落盘、进度与禁用、降级分支）与 `ugTipXY` 五向四夹 13 条，off 改按 jQuery 的 ns token 精确匹配并自证反例；主控另核删改：2 条恒真项已删、1 条误命名已改、CR-12 域名正则收紧为 `\.com\b` 以免命中 `8common` |

状态：待办 / 进行中 / 阻塞 / 已实现 / 已验证 / 退回修复。

负责人映射（G1 后确定）：甲 = 工作树 `task-002-front`（分支 `xubin/task-002-front`，写入）；乙 = 工作树 `task-002-backend`（分支 `xubin/task-002-backend`，只读复核，环节 3 交叉审查）。DEV-04 的脚本文件由甲在其工作树同路径新建，但 `00`～`08` 治理文档仍由主控唯一写入；甲返回后由主控把脚本与结果并入集成工作树。任务单：甲见 [`task-brief-A-front.md`](./task-brief-A-front.md)，乙见 [`task-brief-B-review.md`](./task-brief-B-review.md)。

## 共享契约

契约全文只在 `02-implementation-plan.md` 第 2 节定义，本表只记录归属。

| 契约 | 已确认内容 | 唯一修改负责人 | 消费方 |
|---|---|---|---|
| `$.userGuide` API 与 `UG_STEPS` 字段 | `02` 第 2 节（`init/auto/play/finish/close/state`） | 甲（DEV-01） | DEV-03 框架页调用 |
| DOM id 与 z-index 段 | `02` 第 2 节（`#ugMask`/`#ugHole`/`#ugTip`，19900000 段） | 甲（DEV-01/DEV-02 同一人） | DEV-02 样式、DEV-03 入口 |
| 存储键 `ruoyi.userGuide.state` 取值 | `02` 第 2 节（`done/skip/mute`） | 甲（DEV-01） | DEV-03 入口显示、TC-05/06 断言 |
| 6 步 target 选择器 | `02` 第 2 节 target 清单 | 甲（DEV-01） | DEV-02 placement、TC-03/04 断言 |

## 编码过程决定

| 时间 | DEV | 问题或偏差 | 决定 | 影响的 AC/TC |
|---|---|---|---|---|
| 14:12（原记 15:20，按 mtime 校正） | DEV-01 | 甲主动偏离 a：z-index 只由 JS 用 `css()` 落地，CSS 不写，避免两处数值漂移 | 采纳，属契约改进且单一事实源更严；checker 已加断言保证 CSS 无 z-index | AC-01、TC-02 |
| 14:12（原记 15:20，按 mtime 校正） | DEV-01 | 甲主动偏离 e：`finish` 传非枚举值时不写存储、只 `console.error` 并关闭 | 采纳，正是 AC-07 需要的约束 | AC-04、AC-07、TC-02 |
| 14:12（原记 15:20，按 mtime 校正） | DEV-01 | 甲主动偏离 c/g：高亮 rect 用 max/min 夹进视口；第 4 处新增放在 cs-chat script 块之后（紧贴 `</body>`），因既有 `$(function)` 在更大 script 块内部 | 均采纳；c 需在窄屏与侧栏贴边场景实测，g 需集成时逐 hunk 核对 | AC-06、AC-07、TC-10 |
| 14:12（原记 15:25，按 mtime 校正） | DEV-01～04 | 乙独立复核发现 4 条严重（初始密码 confirm 被压、≤1000px 入口与 target 同时消失、隐藏元素 `offset()` 静默零矩形、无痕验证方式本身无效）与 12 条一般 | 全部转成 CR-01～CR-12 下发甲（`ctx_ceb6a545acba`）；契约正文已按修订更新，首轮 71/71 证据只作修订前基线，不得作为修订后通过凭据 | AC-01～AC-07、TC-15～TC-25 |
| 14:26 | DEV-01～04 | 集成方式待定：甲的 3 个新文件未跟踪、`index.html` 为未提交改动，无法 cherry-pick | 主控以 `git diff` 生成 patch 后 `git apply` 迁移 `index.html`（快照 `evidence/index-html.patch`），其余 3 文件直接复制；集成树复跑 `node --check`/checker/ES5 正则/`mvn compile`/`package` 全绿，越界核对无违例 → G2 判定达标 | AC-01～AC-07 |
| 14:31 | DEV-03、TC-03～TC-25 | 浏览器验收需应用与登录态；本机无 MySQL，仓库 `application-druid.yml` 指向共享远程实例（3307 可达），且 `shiro.user.captchaEnabled=true` 会拦住无人值守登录 | 沿用 task-001 纪律：8099 隔离实例 + 仓库外 logback 与 `override.yml`（仅该项含 `captchaEnabled: false`），凭据只由环境变量 `UG_TEST_USER/UG_TEST_PASS` 注入、不入代码与文档；仓库文件零改动。登录凭据当前不可得，故登录后 TC 暂记阻塞 | AC-01～AC-06、TC-03～TC-11、TC-15～TC-24 |
| 14:33 | TC-23 | 前置要求把 `sys.index.tagsView` 置 false，属共享库 UPDATE，智能体不得自动执行 | 验收脚本以客户端 `$('.content-tabs').hide()` 等效复现降级路径并在报告中标明替代关系；真正的参数切换脚本交人工执行后复测 | AC-06、TC-23 |

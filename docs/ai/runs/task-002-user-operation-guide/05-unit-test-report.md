# 单元测试报告：task-002-user-operation-guide - 用户操作指引

- 基线/版本：`cd4264a0` + 甲在 `task-002-front`（分支 `xubin/task-002-front`）的差异，已并入集成工作树 `task-001-integration-3`
- 环境和工具版本：macOS 25.2.0 / arm64；Node v26.3.0；JDK 21.0.11；Maven 3.6.3
- 执行时间：首轮 2026-11-15 15:20（甲，dispatch `ctx_d635216a74be`）；二轮 15:55（甲，dispatch `ctx_ceb6a545acba`）；集成复跑 14:26（主控，本报告）
- 关联 DEV/AC：DEV-01～DEV-04 / AC-01、AC-02、AC-07

说明：本仓库不存在 `src/test` 与测试依赖，本次按 G1 决定不新增测试栈，因此"单元测试"层由 Node 定向断言（语法 + 契约结构 + stub 行为探针）构成，浏览器行为层留到 `06`。

## 1. 集成后复跑（主控在集成工作树实跑，为 G2 判定依据）

| 命令 | 退出码 | 通过 | 失败 | 跳过 | 证据路径 |
|---|---:|---:|---:|---:|---|
| `node --check .../static/ruoyi/js/user-guide.js` | 0 | 1 | 0 | 0 | 本报告（主控实跑，无输出） |
| `node docs/ai/runs/task-002-user-operation-guide/evidence/check-user-guide.mjs` | 0 | 138 | 0 | 0 | 本报告 §3 尾行摘录 |
| ES5 正则门禁（REV-14 给定式，主控独立复跑，不入 checker） | 1（零命中即通过） | 2 文件 | 0 | 0 | 本报告 §3 |
| `git diff --stat`（相对 `cd4264a0`） | 0 | — | — | — | `index.html 9 +++++++++`，1 file changed，9 insertions(+)，**0 删除** |
| `git status --short`（越界核对） | 0 | — | — | — | 仅 `M index.html` + 3 个新增未跟踪文件（js/css/docs），无 `.java`、无 `pom.xml`、无 `sql/` |
| `mvn -B -DskipTests compile` | 0 | BUILD SUCCESS（7 模块） | 0 | 0 | `evidence/mvn-compile-integrated.log` |
| `mvn -B -DskipTests package` | 0 | BUILD SUCCESS，jar 含 2 个新静态文件 | 0 | 0 | `evidence/package-integrated.log` |

集成方式与可复核凭据：`index.html` 的差异以 patch 快照迁移（`evidence/index-html.patch`），由 `git apply` 落到集成树；另外 3 个新文件为直接复制，未由主控改写任何一行。

## 2. 首轮证据（CR-1 修订前基线，仅作对照，不得作为修订后通过凭据）

| 命令 | 退出码 | 通过 | 失败 | 证据路径 |
|---|---:|---:|---:|---|
| `node --check .../user-guide.js`（甲工作树） | 0 | 1 | 0 | `evidence/worker-A-report.txt` |
| `node .../check-user-guide.mjs`（甲工作树） | 0 | 71 | 0 | `evidence/worker-A-report.txt` |
| `node /tmp/ug-probe.mjs`（甲一次性探针，不进交付物） | 0 | 34 | 0 | `evidence/worker-A-report.txt` |

## 3. 二轮证据（CR-01～CR-12 落实后，甲工作树自报）

| CR | 甲给出的落实位置 | 主控在集成树内的独立核对结果 |
|---|---|---|
| CR-01 | 步骤 2 target `nav.navbar-static-side`（J:43），checker J:70 专项断言 | `user-guide.js:43` 实测一致；全文无 `#side-menu` |
| CR-02 | 入口移入 `.navbar-header`（H:200），CSS `.ug-entry`（C:8/C:10） | `index.html` diff 第 2 个 hunk 实测：入口为 `.navbar-header` 内第二个 `<a>`，`ul.welcome-message` 内无入口 |
| CR-03 | 让位常量与一次性闸门（J:30-32、J:325-347），放弃仅 warn 不写标记 | `user-guide.js:30-32`、`ugAuto`/`ugAutoAttempt`（J:325-348）实测一致 |
| CR-04 | `ugTargetRect` 同过 `is(':visible')` 与 rect 宽高（J:230-245），阈值 769（J:27/J:132） | `user-guide.js:230-246`、`:27`、`:131-132` 实测一致；降级由 `ugLocate`（J:256-261）分支覆盖 |
| CR-05/06/07/08/09 | 悬停文案；私有读写 try/catch；`document` 命名空间绑定与解绑；`#ugLayer` 统一挂载与定点摘除；蒙层不放行指针 | J:49-52、J:92-119、J:192-203 与 J:374-375、J:136-165 与 J:376、C:12-13 实测一致；J 全文无 `pointer-events`、无 `return false`、无 `stopPropagation` |
| CR-10 | checker 内主控给定正则断言零命中 | 主控另用独立 `grep -nE` 复跑，`user-guide.js` 与 `user-guide.css` 均零命中 |
| CR-11 | 两个引用带 `?v=4.8.3`（H:18/H:533），独立 ready 块（H:581-585），共用 `static/ruoyi/index.js` 零改动 | `index.html` 4 个 hunk 实测：link/script 均带版本；`index.js` 无差异 |
| CR-12 | 无真实账号、无外链域名与密钥、无 ajax，`setItem` 只写枚举 | 文案常量仅 J:35-72；两个新文件内无 `http`、无 `admin`/`ry` 账号字样 |

checker 尾行（集成树）：`合计 138 项，通过 138，失败 0`。
ES5 独立复跑命令与结果：`grep -nE '(^|[^A-Za-z_$.])(const|let|class)[ (]|=>|`|\.\.\.|\bObject\.assign\b|\bPromise\b' user-guide.js user-guide.css` → 零命中（exit 1）。

甲的自查修正披露（原文 `evidence/worker-A-report-CR1.txt`）：上一轮 3 条 FAIL 中 2 条为甲自己的正则写坏、1 条为把禁用词写进注释触发自检；处理为改注释措辞与改正则，未删除或放宽任何断言，138 项与修订前同源可比。主控核对：断言条目数由 71 增至 138，无移除记录，接受该说明。

## 4. 运行态可达（不依赖登录的部分，主控已实跑；**本节数字属 CR-1 轮，R3 轮见 §6.3**）

| 检查 | 结果 | 说明 |
|---|---|---|
| `GET /ruoyi/js/user-guide.js?v=4.8.3` | 200，11532 字节，md5 与源码一致（`a4ccef41…`） | 隔离实例 `127.0.0.1:8099`，仓库外 logback + `override.yml`，未改仓库文件 |
| `GET /ruoyi/css/user-guide.css?v=4.8.3` | 200，3136 字节，md5 与源码一致（`5e9e1f1d…`） | 同上 |
| `GET /index`（未登录） | 302 → `/login` | 未新增鉴权面，`/ruoyi/**` 沿用 anon，ShiroConfig 零改动 |
| `GET /login` | 200 | 应用启动正常：`Started RuoYiApplication in 64.913 seconds` |
| jar 内容 | `BOOT-INF/classes/static/ruoyi/{js/user-guide.js,css/user-guide.css}` 与 `templates/index.html` 均在包内 | 构建产物包含新资源 |

## 6. 第三轮（R3-01～R3-07）集成后复跑（主控 15:06～15:12 实跑，为 G3 判定依据）

三条必跑命令在集成树的结果：

| 命令 | 结果 |
|---|---|
| `node --check …/user-guide.js` | exit 0 |
| `node …/check-user-guide.mjs` | **合计 229 项，通过 229，失败 0**，exit 0（138 → 229，+91） |
| `git diff --stat` / `--numstat cd4264a0 -- index.html` | `1 file changed, 9 insertions(+)` / `9 0`——第三轮未新增任何既有行改动 |
| `grep -nE '(const\|let\|class)[\s(]\|=>\|`\|\.\.\.\|Object\.assign\|Promise'`（ES5 独立口径） | 零命中（exit 1） |
| `git status --short` 越界核对 | 仅 `index.html`(M) + `user-guide.{js,css}` + 治理目录；无 `.java`/`.sql`/`.yml`/`pom.xml` |
| `mvn -B -DskipTests package` | BUILD SUCCESS（`evidence/package-r3.log`，增量 2.131s；已按字节复核，见下） |

R3 逐条在集成树核到行号（不信回报文本，逐条 grep）：

| 项 | 集成树实证 |
|---|---|
| R3-01 | `user-guide.js:195-199` `$(document).off("click.userGuide").on("click.userGuide", ".navbar-minimalize", …)`，回调体只有 `if (ugStep > -1) { ugLocate(); }`；注释引 `index.js:20-27、:110-116` 为依据 |
| R3-02 | `check-user-guide.mjs:188` 禁止列表已含 `overflow\|contain\|isolation\|perspective\|mix-blend-mode\|clip` 与 `position:(fixed\|relative\|sticky\|absolute)` |
| R3-03 | 探针改为迷你 DOM（`mjs:205-373`）：真实走 append 创建分支、四按钮 click 驱动落盘、`ugLocate` 降级分支、`ugTipXY` 五向与四向夹取；原 `box.ugGo` 整体替换已删除 |
| R3-04 | `user-guide.css:8` `background: transparent; color: #fff`；`:10` `:hover/:focus → rgba(0,0,0,0.1)` + `#f6f6f6`，与 `skins.css:30-38` 顶栏口径同构 |
| R3-05 | `user-guide.js:353` `ugCancelLayerRetry()`，调用点 `:361`（`ugPlay` 首行）与 `:379`（`ugClose` 首行） |
| R3-06 | `user-guide.js:160` `return { mask, hole, tip };`，`layer: $layer` 全文零命中 |
| R3-07 | `user-guide.js:123` `typeof $.common != "undefined" && $.common.isMobile ? $.common.isMobile() : false`；自建 `UG_MOBILE_UA` 与 `navigator.userAgent` 读取已全部删除 |

### 6.1 断言鉴别力独立复核（主控自注变异，未采用甲的自报数字）

| 变异（注入集成树） | 甲自报 | 主控实测 | 失败条目 |
|---|---|---|---|
| `#ugLayer` 加 `overflow:hidden` | 1 | **1** | `[CR-08/R3-02] #ugLayer 不建层叠上下文、不裁切、不锚定` |
| 删 `js:194-199` 折叠委托 | 7 | **7** | `[R3-01]` 6 条 + `[CR-07] 重复播放不产生重复绑定` |
| 删 `js:379` `close` 内取消重试 | 3 | **3** | `[R3-05]` 3 条（含"让位期间点跳过同样取消"） |
| 首步不再写 `disabled` 属性 | 1 | **1** | `[AC-03] 第 1 步上一步禁用（disabled 属性 + 禁用类）` |
| `UG_TIP_Z_INDEX` 改 19899999（甲未测） | — | **3** | 常量等值 + 递增关系 + `[R3-03] 三节点内联层级落地` |

五次注入全部被捕获，失败计数与甲自报一致（第 5 项为甲未做的对照，证明 R3-03 新增的渲染层断言不是装饰）。每次注入后按 md5 还原源文件并复跑，末态仍 229/229。

> 过程留痕：M-B/M-C 第一次用 `perl -0pi` 注入时正则失配（`Unmatched ( in regex` / 未匹配），当时"229 全过"是**没有注入成功**而非"断言漏检"。改按行号 `sed -i '' 'Nd'` 重做，并在跑断言前先 grep 落地计数（`click.userGuide` 2→1、`ugCancelLayerRetry` 4→2）才采信。首轮失败若不记录，就会把一次无效实验读成一次负面证据。

### 6.2 恒真与删改自查的独立核对

`mjs` 中：`摘除后入口绑定仍在` 0 命中（已删）、`取消后不会有第二次渲染` 0 命中（已删）、`play(1.5)`/`1.5` 0 命中（用例已删）、`close 不摘入口绑定` 与 `幽灵点击不会复活包裹层` 各 1 命中（替代断言已建）、`check(... , true, ...)` 形式的恒真写法 0 命中。CR-12 域名正则已收紧为 `\.com\b\|\.cn\b\|\.vip\b`（否则 R3-07 引入的 `$.common` 会假阳性）。

### 6.3 R3 后的运行态可达（替换 §4 的 CR-1 轮数字）

| 检查 | 结果 |
|---|---|
| jar 内 `user-guide.js` / `user-guide.css` / `templates/index.html` | md5 与源码逐一 MATCH（`d25f7f38…` / `4596939c…` / `83540cbf…`）；jar 内 js 含 `ugCancelLayerRetry`、`.navbar-minimalize` 共 4 处 R3 标志 |
| `GET /ruoyi/js/user-guide.js` | 200，md5 与源码一致（§4 的 `a4ccef41…` 是 CR-1 轮旧值，已作废） |
| `GET /ruoyi/css/user-guide.css` | 200，md5 与源码一致（§4 的 `5e9e1f1d…` 同上作废） |
| `GET /index`（未登录） | 仍 302 → `/login`，鉴权面未变 |
| 实例 | 15:11 用 R3 jar 重启，`Started RuoYiApplication in 34.566 seconds`，仓库文件零改动 |

## 5. 模块覆盖说明

| 模块/文件 | 覆盖说明 | 未覆盖行为 | 风险 |
|---|---|---|---|
| `user-guide.js` | 229 项断言：静态契约 + 让位重试 + 可见性三判定 + Esc/resize/折叠委托的绑解 + 单 wrapper 定点摘除 + 存储异常降级 + **渲染层（append 创建、四按钮落盘、进度与禁用、降级分支）+ `ugTipXY` 纯函数五向夹取** | 真实浏览器层叠与绘制顺序、与 layer/客服面板的层级竞争、真实 jQuery 的命名空间整段匹配、`fadeIn(500)` 动画中间态观感 | 结构正确不等于渲染正确，转 `06` |
| `user-guide.css` | 必需类、描边阴影、CSS 无 z-index、`#ugLayer` 不建上下文不裁切（含 overflow 等 11 关键词）、`.ug-entry` 声明值精确比较 | 挖孔与居中降级实际观感、五种皮肤下的入口观感、`.fa-compass` 字形是否真的打进字体文件 | 需 `06` 截图与人工观感判断 |
| `index.html` | 4 hunk 纯新增核对 + 编译 + jar 与静态可达实跑 | Thymeleaf 渲染后的入口位置与脚本顺序（读的是模板源文本） | 需登录后浏览器验证 |

- 结论：**G2 达标并延续**（三轮均满足；R3 未新增越界、未破坏任何既有断言）；R3-01～R3-07 的单元级证据已在集成树独立复核，变异鉴别力 5/5 复现
- 未验证项：AC-01～AC-06 的浏览器行为（转 `06`，需登录凭据）；`.ug-entry` 五种皮肤观感；真实 jQuery 下的绑定去重；折叠瞬间的居中降级是否可接受（见 `07` §5 R3 残留）
- 剩余风险：ES5 门禁为正则式而非 `es-check`，理论盲区是正则未列举的 ES6 语法（全文已人工通读两遍）；resize/scroll 重算无节流（N-06，先看真机）
- 待人工：G4（提交/合并/推送）。G3 判定见 `07` §5

> 本报告只在收到真实命令输出后填写；无证据不得标记为通过。

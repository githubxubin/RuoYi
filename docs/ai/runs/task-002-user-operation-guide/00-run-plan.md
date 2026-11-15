# 执行计划：task-002-user-operation-guide - 用户操作指引（登录后分步引导）

- 当前阶段：环节 4 验收完成（登录后 19 个 TC 家族真机跑通，第 8 轮 54 项断言 53 通过）→ 环节 5：已按人工指示把改动合并进本地 `master`
- 当前门禁：G1 已确认；**G2 达标**（`05`）；**G3 通过**（`07` §7.3，真机条件已解除）；G4：本地合并已执行（人工授权），**未推送远端、未部署**；R4-01 与 TC-15 让位分支作为已知限制/环境空白随交付披露
- 目标基线：分支 `xubin/task-001-integration-3`（起点 `cd4264a0`）；已提交并快进合并到 `master`
- 创建时间：2026-11-15 约 13:30（G0 核对；`01` 落盘 mtime 13:43）
- 最后更新：2026-11-15 21:07

> 时间基准说明：本表 13:43 之后的时间取自可复核锚点——文件 mtime、`mvn-compile-integrated.log`（14:26）、`package-integrated.log`（14:30）、应用日志（14:31/14:36）、Orca 派发回执。13:30～13:59 之间无锚点，标"约"。本文件旧版本中的 14:35/14:52/15:20/15:25/15:35 系当时估写、与实测锚点矛盾，已整体校正；校正只改时间，不改事件顺序与任何结论。

## 派发状态（Run `run_5e336c9c6552`）

| 角色 | 工作树/终端 | Task / Dispatch | 状态 |
|---|---|---|---|
| 甲（写入，DEV-01～04） | `task-002-front` / `term_8f332356` | `task_9fda2ffa1775` / `ctx_d635216a74be` | 已回报 `succeeded`（首轮 4 文件 + 71 项断言） |
| 甲（CR-1 修订） | 同上 | `task_c645a46475a2` / `ctx_ceb6a545acba` | 已回报 `succeeded`（12 条全并入、138/138、9 插入 0 删除） |
| 甲（第三轮 R3） | 同上 | `task_a424a6bf1cb0` / `ctx_3fd009d32e35` | 已回报 `succeeded`（R3-01～R3-07 全落实、229/229、9 插入 0 删除保持、自曝 10 条恒真/假阳性修正、10 项变异自查） |
| 乙（只读复核 → 环节 3 交叉审查） | `task-002-backend` / `term_c074ec9d` | `task_4628f9126bb1` / `ctx_dc70ab1fbde7` | 已回报 `succeeded`（15 条风险 + 11 条补充用例 + 审查清单） |
| 乙（交叉审查） | 同上 | `task_33b5f9b33c8c` / `ctx_de7abbc88099` | 已回报 `succeeded`（13 关闭 / 3 部分 / 0 未关闭，无新增阻断与严重；A～E 判定 + N-01～N-06） |

- 交叉收敛（可信度信号）：甲自报的两条风险（layer.confirm 被压、`#side-menu` 高亮观感）与乙独立推导的 REV-01、REV-05 完全吻合，已转 CR-03、CR-01。
- 反向收敛（本轮）：主控上交的 E 项假设被乙用打包源码实测**推翻**（layer 的 shade 满屏可命中且 confirm `shadeClose` 默认 false → 手动重播压住 confirm 在鼠标路径上不可达），记入 `07` §2；同一机理也解释了挂具 dry-run 时发现的"面板开启后入口点不到"现象，TC-22 前提据此更正。
- 已落盘：`evidence/worker-A-report.txt`、`worker-A-report-CR1.txt`、`worker-A-report-R3.txt`、`worker-B-review.txt`、`worker-B-cross-review-CR1.txt`、`index-html.patch`、`mvn-compile-integrated.log`、`package-integrated.log`、`package-r3.log`、`check-user-guide.mjs`（R3 版 229 项）、`e2e-user-guide.js`；契约修订 `contract-amendments-CR1.md`、`contract-amendments-R3.md`。

## 产物链接

[`01-requirement-plan.md`](./01-requirement-plan.md)、[`02-implementation-plan.md`](./02-implementation-plan.md)、[`03-coding-plan.md`](./03-coding-plan.md)、[`04-test-cases.md`](./04-test-cases.md)、[`05-unit-test-report.md`](./05-unit-test-report.md)、[`06-automation-test-report.md`](./06-automation-test-report.md)、[`07-review-report.md`](./07-review-report.md)、[`08-delivery-report.md`](./08-delivery-report.md)；任务单 [`task-brief-A-front.md`](./task-brief-A-front.md)、[`task-brief-B-review.md`](./task-brief-B-review.md)。

## 五环节状态

| 环节 | 完成标准 | 负责人 | 产物 | 状态 | 阻塞/决定 |
|---|---|---|---|---|---|
| 需求与任务计划 | AC、方案、编码任务和测试用例可执行 | 主控 + 人工 | 01～04 | 达标 | G1 已确认；A-01～A-04 与 topnav/移动端非目标一并通过 |
| 并行开发 | 差异不越界，定向检查完成 | 工作智能体 | 03、05 | 达标（首轮 + CR-1 二轮） | 甲两轮均 `succeeded`；`05` G2 判定达标 |
| 集成与交叉审查 | 契约一致，阻断/严重问题清零 | 主控 + 审查角色 | 07 | 达标（三轮闭环，**G3 有条件通过**） | 无未关闭阻断/严重；R3-01～R3-07 逐条核到行号，变异 5/5 复现；条件 = 真机行为未跑，R4-01 居中降级粘滞转环节 4 判定 |
| 验收与修复 | TC 结果和失败闭环有证据 | 测试/原负责人 | 06、RCA | 部分完成 | 免登录项已实跑通过；**登录后 17 条 TC 阻塞**，唯一原因是凭据未注入环境，解除命令见 `06` §3 |
| 人工合并 | 交付证据完整，人工做最终决定 | 人工 | 08 | 待办 | 未提交、未推送、未合并；G4 由人工决定 |

状态：待办 / 进行中 / 阻塞 / 达标 / 不适用。

## G0 准备证据

- 治理文件齐全：`AGENTS.md`、`docs/ai/project-rules.md`（空模板，无项目特有约束）、`.agents/skills/ali3-dev/SKILL.md`。
- 工作树干净（任务开始时）：`git status --short` 无输出，分支 `xubin/task-001-integration-3`。
- 项目地图可信：`docs/ai/project-map.md` 核对日期 2026-11-15，基线 `96cddb98`，已覆盖前端框架页、控制器分层、公共资产与构建命令。
- 本次模块抽样核对（地图已覆盖，仅做定向确认）：
  - 登录后框架页 `ruoyi-admin/src/main/resources/templates/index.html`（578 行，含 task-001 客服入口与公告面板）。
  - 首页控制器 `SysIndexController.java:48-89`，已有 `isDefaultModifyPwd`/`isPasswordExpired` 登录后提示模式（`index.html:385,398`）。
  - 本地存储封装 `static/ruoyi/js/common.js:438` `var storage = {...}`；框架页已使用 `storage.get("skin")`。
  - 全仓无 intro.js/bootstrap-tour/shepherd 等引导类第三方库（`find static -iname "*tour*"/"*intro*"/"*step*"/"*guide*"` 结果为空）。
  - 顶部栏可定位元素：`#lockScreen`、`#fullScreen`、`#noticeDropdown`、`.user-menu`；侧边菜单 `#side-menu`；页签区 `.content-tabs`；内容区 `#content-main`。
- 真实命令（来自地图第 7 节，本次直接复用）：构建 `mvn -B -DskipTests compile`；无单元测试栈（G1 已授权 task-001 在 `ruoyi-system` 加 `spring-boot-starter-test`，本次不新增依赖）。

## 规模判断（efficiency.md 第 1 节）

- 最终 AC 7 条、DEV 4 个（含 1 个非构建路径的验证脚本）、仅涉及前端页面一类（无数据库/权限/外部服务）、新增修改 3 个业务文件 → **中小型单阶段任务，不分期**。
- 若后续要求覆盖 `index-topnav.html`、改为后端存状态或做管理端步骤配置，则升级为大型任务并重新提案分期。

## 验收环境事实（环节 4 采集，供复现）

| 项 | 实测结论 |
|---|---|
| 本机 MySQL 3306 | 未监听；仓库 `application-druid.yml:9` 指向共享远程实例，TCP 3307 可达（同机存在其他项目库，属共享实例，禁止智能体执行 DDL/DML） |
| 应用启动 | `java -jar ruoyi-admin/target/ruoyi-admin.jar` + 仓库外 `/tmp/ug-e2e/logback.xml`、`/tmp/ug-e2e/override.yml`（`server.port=8099`、`ruoyi.profile`、`shiro.user.captchaEnabled=false`），14:36 重启后 35.514s 启动完成，仓库文件零改动 |
| 验证码 | `application.yml:96` 为 `captchaEnabled: true`（`math`），未登录 POST `/login` 实测返回"验证码错误"；故无人值守 E2E 必须由仓库外配置关闭，该差异需在证据中随实例披露 |
| 凭据 | 环境内 `UG_TEST_USER/TEST_PASS` 等均未设置；不允许猜测口令（共享库有连错锁定计数） |
| Playwright | 全局安装 1.61.1（`/opt/homebrew/lib/node_modules`），项目未新增依赖；普通 `require` 不可解析，需 `NODE_PATH=/opt/homebrew/lib/node_modules` |
| Node | 实际执行用的 node 为 v20.20.2（`/opt/homebrew/bin/node`），非会话头部标注的 v26.3.0 |

## 变更记录

| 时间 | 需求或计划变化 | 影响的 AC/DEV/TC | 处理结果 |
|---|---|---|---|
| 约 13:30 | 任务创建，完成 G0 定向核对（治理文件、地图可信度、模块抽样、真实命令） | — | 待用户确认 Q-01～Q-04 后生成 01～04 |
| 约 13:40 | 用户选定 Q-01～Q-04 全部推荐方案：纯前端 localStorage + 蒙层高亮气泡 + 首次自动可重播 + 6 步导览 | AC-01～AC-07 | 范围收敛，无后端/DB/权限变更 |
| 13:43 | 确认默认 `menuStyle=default`（`sql/ry_20260319.sql:549`），引导只落 `index.html`；`storage` 无异常保护，引导自带 try/catch；`01`～`04` 落盘 | A-01、A-03、AC-06、AC-07 | 停在 G1 |
| 约 13:50 | 用户质疑文档是否落盘 → 主控给绝对路径 + 行数证据，并把 DEV-01 的 AC 区间写法改为显式列举以保证 AC→DEV 可 grep 追溯 | AC-03、AC-04 | G1 人工确认通过；启动方式定为"用户手动创建" |
| 13:52 | 用户创建的工作树名为 `task-002-front`/`task-002-backend`，与本任务无后端改动的实际拓扑不符；主控把 backend 改派为只读复核角色（角色分配，非范围扩张） | DEV-01～DEV-04 负责人 | 两份自包含任务单落盘；6 步文案唯一事实源移至 `task-brief-A-front.md` |
| 约 13:55 | 用户改令：由主控调度 `task-002-front` 开发并完成全流程与自动化测试；启动方式改为"主控创建并调度"（Agent 仍为用户所建，主控只派发与收集）；`08` 建骨架 | 全部 | 甲乙派发：`ctx_d635216a74be`、`ctx_dc70ab1fbde7` |
| 约 13:56 | 记录权限偏差：两终端由用户以 `--dangerously-skip-permissions` 启动，与"智能体默认人工确认"不符；缓解为独立工作树 + 任务单允许/禁止清单 + 环节 3 逐行 `git diff` 越界核对 | 风险 | 写入 `02` 的"Agent 启动方式"；不获授权不提交 |
| 14:09 | 乙首轮只读复核回报：15 条风险（4 严重）+ 11 条补充用例 + 审查核查清单；`orca orchestration check` 消费后由 `inbox --full` 恢复全文归档 | AC-01～AC-07 | `evidence/worker-B-review.txt` 落盘 |
| 14:12 | 甲首轮回报 `succeeded`（4 文件、`node --check` 0、71/71、探针 34/34、9 行纯新增）；主控据乙的发现下发 CR-01～CR-12 契约修订 | 全部 AC；TC-12 作废、新增 TC-15～TC-25 | `evidence/worker-A-report.txt`、`contract-amendments-CR1.md` 落盘；`02` 契约更新；`03` 状态与编码决定更新 |
| 14:20 | G2 判定：首轮 71/71 与探针 34/34 属**修订前**证据，不足以放行 → `05` 结论记阻塞 | AC-02、AC-06、AC-07 | 本行即当时的 00 更新（mtime 14:20） |
| 14:22 | 甲 CR-1 二轮回报 `succeeded`（`ctx_ceb6a545acba`）：12 条全部并入无一拒绝、给出逐条 文件:行、checker 由 71 扩到 138、`git diff --stat` 仍 9 插入 0 删除，并自曝 3 条 FAIL 的自查修正（2 条自身正则写坏、1 条把禁用词写进注释），未删改任何断言 | AC-01～AC-07 | `evidence/worker-A-report-CR1.txt` 落盘；3 个开放项上交主控 |
| 14:23～14:26 | 集成：`index.html` 以 `git diff` 生成 patch 后 `git apply`（快照 `evidence/index-html.patch`），另 3 文件直接复制；集成树复跑 `node --check` exit 0、checker 138/138、ES5 正则独立零命中、`git status` 越界核对无违例；`mvn -B -DskipTests compile` BUILD SUCCESS（日志时间戳 14:26:54） | DEV-01～04、AC-07 | `05` 结论改为 **G2 达标**；`03` DEV 状态改"已验证"并补 3 行编码过程决定 |
| 14:30 | `mvn -B -DskipTests package` BUILD SUCCESS，jar 内确认含 `BOOT-INF/classes/static/ruoyi/js/user-guide.js`、`.../css/user-guide.css` 与 `templates/index.html` | AC-07、TC-13 | `evidence/package-integrated.log` |
| 14:31～14:36 | 8099 隔离实例启动（首启 64.9s）；免登录运行态取证：两个静态文件 200 且 md5 与源码逐字节一致、`/index` 未登录 302 → `/login`、`/login` 200；发现 `captchaEnabled=true` 会拦住无人值守登录，遂以仓库外 override 关闭并重启（35.5s），复探确认验证码已跳过 | TC-13、TC-14、TC-03～TC-25 | 仓库文件零改动；`06` §4 记录收尾清理项（含 2 行 `sys_logininfor` 探测记录） |
| 14:36～14:44 | 编写浏览器验收挂具 `evidence/e2e-user-guide.js`（覆盖 TC-03～TC-11、TC-15～TC-24），并实跑两段可复核前置：无凭据 exit 2 拒绝运行；用不存在账号 dry-run 走通 Playwright → `/login` → 填表 → 判定登录失败 exit 3。期间自查修正挂具 3 处缺陷：TC-19 覆写 `Storage.prototype` 后未恢复会让后续断言整段抛错、两处恒真断言、TC-22 前提（入口被面板 shade 挡住，真实点击不可达） | TC-03～TC-24 | 挂具修正后 `node --check` 通过；`06` 逐 TC 记状态：6 通过 / 1 部分 / 17 阻塞 / 1 作废 / 0 失败 |
| 14:44 | 乙环节 3 交叉审查回报 `succeeded`（`ctx_de7abbc88099`）：逐行核对集成树 4 文件，判定 CR-01～CR-12 全部真实落实；REV-01～REV-16 = 13 关闭 / 3 部分（只欠文档）/ 0 未关闭；无新增阻断与严重；对主控上交的 A/C/D/E 给可复核结论，其中 **E 项推翻主控假设**；新增 N-01～N-06（3 一般 + 3 建议） | 全部 AC；TC-19/TC-21/TC-22 措辞与前提 | `evidence/worker-B-cross-review-CR1.txt` 落盘；`07` 全量重写 |
| 14:45～14:48 | 主控判定第三轮并派甲：R3-01 折叠动画重算（CR-04 后半条）、R3-02 层叠上下文断言漏 `overflow`、R3-03 渲染层与纯函数断言补齐 + 恒真项改造、R3-04 `.ug-entry` 配色随皮肤口径、R3-05 `close()` 清 `ugLayerTimer`、R3-06 删死字段、R3-07 UA 判定改用 `$.common.isMobile()`；N-06 节流不派工（先看真机）；E 项与 REV-12/REV-15 以文档收口 | AC-02、AC-05、AC-06；TC-21、TC-22、TC-19 | `ctx_3fd009d32e35` 派发；`contract-amendments-R3.md`、`02` 已知限制①②③、`04` 三处修正、`07` §5 G3 退回 |
| 14:48 | 变更记录时间基准整体校正：旧行中的 14:35/14:52/14:55/15:20/15:25/15:35 与文件 mtime 及构建日志矛盾，属当时估写，现按锚点重排（只改时间，不改顺序与结论） | 治理文档可信度 | 见本表顶部"时间基准说明" |
| 14:50 | `08` 从空骨架推进为草稿；写入时发现自引证据有误（把 mjs 的 stub 段当作按钮断言、CR-03 段起点与存储段行号偏移），按真实断言清单重写并把 mjs:337 明标为恒真项 | AC-01～AC-07 证据列 | 教训：治理文档的 文件:行 也要复跑核对，不能凭印象 |
| 15:04 | 甲 R3 回报 `succeeded`（`ctx_3fd009d32e35`）：7 条全落实、229/229、自曝 10 条恒真/假阳性修正、自做 10 项变异、并上交 R3-01 的时序残留 | 全部 AC；TC-02、TC-21 | `evidence/worker-A-report-R3.txt` 落盘 |
| 15:06～15:09 | 重新集成：`index.html` 差异与已存 patch 逐字相同（无需重放），js/css/checker 三文件按 md5 复制；集成树复跑 `node --check` exit 0、checker **229/229**、ES5 正则独立零命中、`git diff --stat` 仍 9 插入 0 删除、越界核对无违例；`mvn package` BUILD SUCCESS | DEV-01～04、AC-07 | `05` §6、`evidence/package-r3.log` |
| 15:08～15:11 | 主控自注 5 处变异复核鉴别力（删折叠委托 7 失败、删 close 取消重试 3 失败、`overflow:hidden` 1 失败、去首步禁用 1 失败、改 `UG_TIP_Z_INDEX` 3 失败——最后一项甲未测）；每次按 md5 还原后复跑仍 229/229。**过程留痕**：M-B/M-C 首次 `perl -0pi` 正则失配导致"全过"假象，改按行号注入并先 grep 落地计数才采信 | 05 的证据强度 | 写入 `05` §6.1 与其引注 |
| 15:11～15:13 | 运行态复验：确认 jar 内三文件 md5 与源码 MATCH（2.131s 增量构建不可凭耗时否定，改为按字节验证）；8099 换新 jar 重启（34.566s），两资源 200 且 md5 与源码一致（11919/3179 字节），`/index` 未登录仍 302 | TC-13、TC-14、AC-07 | `05` §6.3、`06` TC-14 行 |
| 15:14 | **G3 重判为有条件通过**；本轮新增 R4-01（折叠瞬间居中降级会粘滞，一般级，转真机判定，不加延时/动画监听）、R4-02（纯血鸿蒙 UA 判桌面——因 769 宽度闸门独立生效，已缓解无需改码）、R4-03（委托与 `off(".userGuide")` 的解绑面已被断言覆盖） | AC-02、AC-06；TC-21 | `07` §6；`06` TC-21 判定标准更新；`03` 三轮证据补齐 |
| 15:15～15:20 | `08` 与 `07` 同步三轮事实：AC 表按 R3 后真实行号重写、原"未覆盖"改列已补的渲染层断言、风险清单换上 R4-01～R4-03；顺带关掉乙遗留的字体未验证项（`static/fonts/fontawesome-webfont.svg` 有 `glyph-name="compass"` @ `&#xf14e;`，TTF 的 post 表命中 1 次，同表对照已用图标 `lock` 排除检索假阴性） | AC-05 图标证据链、`08` 可信度 | `07` §6.5、`08` 已验证与剩余风险 |

| 20:23～21:07 | 主控（环节 4） | 浏览器真机验收 8 轮（凭据经环境变量注入）：第 1～7 轮共 6 处挂具缺陷逐条先定根因再改（几何期望式漏钳取、入口命中内层 `<i>`、页签选择器、`gotoStep` 只能前进、引用不存在的探针键、冒烟点未展开的二级菜单），并实测到 2 个新事实：`#ugMask` 拦截折叠按钮（R4-04）与 R4-01 居中降级粘滞成立；第 8 轮 `合计 54 项，通过 53，失败 1`，19 个 TC 家族全跑通，产品侧缺陷 0 条新增 | `evidence/e2e-user-guide.txt`、`evidence/tc*.png`、`06` §1～§3、`07` §7 |
| 21:07 | 人工 → 主控（环节 5） | 人工指示"先不测试了，把代码直接合并到主控分支"：在集成分支提交（3 个代码文件 + task-002 治理目录），在 `~/local/atos_project/Ali-3/04testcode1/RuoYi` 以 `--ff-only` 合并进本地 `master`；R4-01 作为已知限制随合并带入，未推送远端 | `git log`、`08` 待人工决定①② |

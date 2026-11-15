# 执行计划：task-001-deepseek-cs-chat - 基于 DeepSeek 的客服对话框与留痕审计

- 当前阶段：环节 4 完成（单元 + 静态 + **运行态**全部执行），环节 5 的本轮修复已按人工令提交，停在 G3/G4 人工门禁
- 当前门禁：G1 已通过；G2 差异与库执行记录已复核材料就绪；G3 仅主控自审；G4 待人工决定（本轮修复已提交，待决定的是是否合入 `master` 与安全项处置）
- 目标基线：`xubin/task-001-integration-2` @ `96cddb98`；当前工作树 = `63f766ec` + `b29e2124`（5 处运行态修复，4 文件）+ 本笔治理文档与证据提交，工作树 clean
- 创建时间：2026-11-15 09:35
- 最后更新：2026-11-15 12:30（运行态修复与治理文档按人工令提交到主控分支）

## 任务开始状态

- 工作树干净（`git status --short` 无输出），无用户未提交改动需要隔离。
- 硬门禁三项文件齐全：`AGENTS.md`、`docs/ai/project-rules.md`、`.agents/skills/ali3-dev/SKILL.md`。
- `docs/ai/project-rules.md` 为空模板（技术栈、命令、共享资产均未填写），不能作为规则来源，已改用代码实证。
- 本仓库首次接入，`docs/ai/project-map.md` 不存在 → 触发老项目结构识别。

## 老项目结构识别范围

- 识别目标：为“DeepSeek 客服对话 + 留痕审计”确认模块边界、前端挂载点、鉴权与权限模型、数据访问约定、真实构建命令和可复用资产。
- 精读范围：`pom.xml` 及各模块 pom、`application.yml`、`application-druid.yml`（仅确认配置键名，凭据不外传）、`ShiroConfig`、`include.html`、`index.html`、`SysNoticeController`、`ISysNoticeService`、`SysNotice`、`SysNoticeMapper.xml`、`notice.html`、`BaseEntity`、`RuoYiConfig`、`sql/ry_20260319.sql`、`ruoyi-common/annotation`。
- 排除范围：`.git`、`target/`、`.github`、`ruoyi-generator` 模板细节、`static/ajax` 第三方库源码。
- 启动方式：**主控独立识别**（未创建任何只读/写入 Agent，符合硬门禁 3 与“老项目识别默认由主控独立完成”）。

## 运行验证结论（详情见 `docs/ai/project-map.md` 第 7 节）

| 层级 | 命令/方式 | 结果 | 证据 |
|---|---|---|---|
| R1 配置与依赖 | 读取 `pom.xml`、`application*.yml`；`mvn`/`java` 版本 | 达标（Maven 3.6.3 + JDK 21，依赖已本地缓存） | `evidence/baseline-compile.txt` |
| R2 构建 | `mvn -B -DskipTests compile` | 通过，exit 0，BUILD SUCCESS，2.210s | `evidence/baseline-compile.txt` |
| R3 端口/进程 | `nc -z -G 5 <外部 MySQL 主机> <外部端口>`（凭据不落盘） | 达标：远端实例可达；本机 `127.0.0.1:3306` 无实例（不使用） | 会话内命令输出 |
| R4 页面/接口 | 隔离实例 `127.0.0.1:8099`（仓库外 logback + 配置覆盖 + `--ruoyi.profile`），Playwright 无头 Chromium | **达标**（12:07）：`Started RuoYiApplication in 34.769s`，登录、框架页、面板、历史 Tab、审计列表与明细全部实跑；35 项 E2E 断言 + 17 项 harness 断言全绿；期间发现并修复 5 个仅运行态可见的缺陷（RT-1～RT-5） | `evidence/e2e-runtime.txt`、`evidence/harness-cs-chat.txt`、`evidence/0*.png` |
| R5 登录链路 | 远端 `ry` 既有 `admin` 账号 + Shiro 会话（口令不入库不入文档） | **达标**：登录 → 框架页 → 会话保持 → 权限注解生效；未登录直连接口被拦到登录页 | `evidence/e2e-runtime.txt`（E2E-01/15/15b） |

### 数据库环境决定（Q-03，G1 人工确认）

- 环境形态：远端**共享 MySQL 实例**，同机存在 `diomis_*`、`dify_gateway`、`hive`、`xxl_job`、`retail_dw_exam` 等 18 个其他库；目标库 `ry` 为 RuoYi 基线库。
- 人工决定：**授权在既有 `ry` 库执行本次增量脚本**（2026-11-15 09:52）。
- 执行纪律（主控自我约束）：
  1. 只执行 `CREATE TABLE cs_chat_session` / `CREATE TABLE cs_chat_message` 与 `sys_menu`/`sys_role_menu` 的 `INSERT`；执行前用 `information_schema` 复核目标表不存在、`menu_id` 未被占用。
  2. 禁止 `DROP`/`ALTER` 任何既有表，禁止对 `sys_menu`/`sys_role_menu` 之外的基线表做写入或删除，禁止 `DELETE` 既有行。
  3. 每条执行语句与影响行数记入 `evidence/ddl-exec.txt`，同时交付等价脚本与回滚段。
  4. 主机、端口、账号、口令一律不写入本目录、任何源码/配置、日志或报告；连接信息只放仓库外临时文件（`/tmp`，600 权限），验证结束删除。
- 剩余风险：该实例非本次任务专用，误操作爆炸半径超出本工作树；因此上述 1、2 条由人工在 G2 差异走查时复核执行记录。

### 测试依赖决定（Q-04，G1 人工确认）

- 人工决定：**允许**在 `ruoyi-system/pom.xml` 新增 `spring-boot-starter-test`（scope test），用于覆盖 401/超时/解析失败、越权分支、上下文裁剪、空与超长输入。
- 约束：仅 test scope，不进运行期与打包产物；不修改其他运行期依赖版本。

## 五环节状态

| 环节 | 完成标准 | 负责人 | 产物 | 状态 | 阻塞/决定 |
|---|---|---|---|---|---|
| 需求与任务计划 | AC、方案、编码任务和测试用例可执行 | 主控 + 人工 | project-map、01～04 | 达标 | G1 已确认（2026-11-15 09:52）：Agent=主控创建并调度；Q-01=非流式；Q-03=授权改 `ry`；Q-04=允许 test 依赖 |
| 并行开发 | 差异不越界，定向检查完成 | 工作智能体甲 + 乙 | 03、05 | 达标 | 甲 12 文件 + 乙 17 文件全部集成；`git status` 与 `git diff --numstat` 核实差异恰为 29 新增 + 3 修改（`pom.xml`/`application.yml`/`index.html`，后两者 0 删除），禁改清单 0 命中 |
| 集成与交叉审查 | 契约一致，阻断/严重问题清零 | 主控 + 审查角色 | 07 | 部分达标（缺独立审查） | 契约逐条比对一致；集成中关闭 2 严重 + 3 测试缺陷；运行态轮再关闭 1 阻断（RT-1，用户报障）+ 1 严重（RT-18 审计明细跨会话）+ 3 一般（RT-2/3/4）；**用户要求不再创建 Agent，故 G3 仍为自审** |
| 验收与修复 | TC 结果和失败闭环有证据 | 测试/原负责人 | 06、RCA | 达标（16/18 通过，2 部分） | 单元 14/14；静态 TC-10/15/17；**运行态 35 项 E2E + 17 项 harness 全绿**，TC-01/02/04/05/08/12/13/15/16/18 由未执行/阻塞改为通过；仍缺 TC-06 降级文案、TC-14 删除后续问、TC-13 导出文件内容、TC-12 反向账号 4 个子项 |
| 人工合并 | 交付证据完整，人工做最终决定 | 人工 | 08 | 待人工 | 代码已由用户合入 `master`（`0789ab92`）；本轮 5 处运行态修复已提交为 `b29e2124`，治理文档与证据随本笔提交；G4 待决定的是合入 `master` 与安全项处置；主检出已同步同一份文件（Java/模板改动需重启应用）；库内已落地 2 表 + 6 菜单 + 6 个测试会话（`session_id` 100～105） |

状态：待办 / 进行中 / 阻塞 / 达标 / 不适用。

## 人工门禁待办

- [x] G1：确认 `01`～`04` 与项目地图，选择 Agent 启动方式、验证降级方式、测试依赖授权。
- [x] G2 之差异越界复核材料已就绪：`git diff --numstat`（`index.html` +45/-0、`application.yml` +11/-0）、禁改文件 0 命中，见 `evidence/static-checks.txt`。
- [x] G2 之库执行记录已就绪：`evidence/ddl-exec.txt` 仅含 2 条 `create table if not exists` 与 6 条 `insert ignore into sys_menu`；执行前后计数与 `sys_role_menu` 零变更已记录；**尚未执行过一次重复脚本，也不会再执行**。
- [x] 人工提供：`DEEPSEEK_API_KEY` —— 已以环境变量注入隔离实例，未写入任何文件/报告/日志；TC-04、TC-08 已实跑通过（真实回复 + token/耗时落库）
- [x] 人工决定：解除应用启动阻塞 —— 主控按方式 2（仓库外 logback + `--logging.config` + `-Dlogback.configurationFile` + `spring.config.additional-location` + `--ruoyi.profile`）在 8099 起隔离实例，未改仓库文件；TC-01/02/12/13/15/16/18 与 R4/R5 已全部执行
- [ ] G3：确认是否接受当前**主控自审**结论，或另行授权一次独立审查（用户本轮禁止创建 Agent，故未做）。
- [x] **G4 新增**：人工令“提交到主控”——本轮 5 处运行态修复（RT-1～RT-5，4 个文件：`cs-chat.js`、`templates/index.html`、`monitor/csaudit/detail.html`、`CsChatAuditController.java`）已提交为 `b29e2124`，治理文档与运行态证据随下一笔提交；**未推送、未合入 `master`**，合入由人工决定。主检出工作区已被同步成同一份文件（Java/模板改动需重启应用才生效），回退/重启由人工决定。
- [ ] G4：人工决定是否接受 R-05（`send` 无事务的留痕窗口）、R-06（业务失败时 `data` 带 `sessionUuid`）、R-07（导出不记 `@Log`）、R-21（留痕以服务端 XssFilter 过滤后文本为准）四处有意偏离或补修。
- [ ] 安全（优先级最高）：R-19 —— **主检出 `application.yml:160` 有一份把真实 DeepSeek 密钥写成默认值的未提交改动**（`${DEEPSEEK_API_KEY:sk-…}`），一次 `git add -A` 即入库；建议改回空默认值、密钥只走环境变量，若已提交过则轮换密钥。R-11 —— 基线 `application-druid.yml` 仍把库凭据明文写入版本库（`560b9db6` 疑似已轮换口令，形态未变）；`admin` 账号仍是公开默认口令。
- [ ] 数据清理（人工执行，智能体不自动删留痕）：`delete from cs_chat_message where session_id between 100 and 105; delete from cs_chat_session where session_id between 100 and 105;` —— 本次 E2E 写入的 6 个会话、44 条消息（`evidence/06-audit.png` 审计列表可见 `session_id` 100～105，消息条数 4 + 8×5）。
- [ ] 收尾清理：停止 8099 隔离实例；删除仓库外 `/tmp/ruoyi-e2e.cnf`、`/tmp/ruoyi-e2e-cfg/*`（含 600 权限的密钥 env 文件）、`/tmp/ruoyi-e2e-app.out`、`/tmp/ruoyi-e2e-profile`、`/tmp/ruoyi-verify-*`、`/tmp/cstest/*`。

## 变更记录

| 时间 | 需求或计划变化 | 影响的 AC/DEV/TC | 处理结果 |
|---|---|---|---|
| 2026-11-15 09:36 | 任务创建，完成老项目结构识别并落盘项目地图 | 全部 | 计划文档生成，停在 G1 |
| 2026-11-15 09:40 | 审计入口由「系统管理 + `system:csaudit:*`」改为「系统监控 + `monitor:csaudit:*`」，控制器落在 `web/controller/monitor`，模板落在 `templates/monitor/csaudit` | AC-10、DEV-05、TC-13 | 已同步 `01`～`04` |
| 2026-11-15 09:40 | `DeepSeekProperties` 落在 `com.ruoyi.system.config`（依赖方向决定），出站改用 JDK `java.net.http.HttpClient` | AC-05、AC-06、DEV-02、TC-07 | 记入 `03` 编码过程决定 |
| 2026-11-15 09:45 | G1 答复：Q-01 采用非流式 + loading；Agent 方式 = 主控创建并调度甲乙 | AC-03、全部 DEV | 写入 `01`、`02` |
| 2026-11-15 09:52 | G1 答复：Q-03 = 授权在共享实例既有 `ry` 库执行增量脚本；Q-04 = 允许新增 test 依赖 | AC-07、AC-09、AC-11、AC-14、DEV-06、TC-01/02/04/08/12/13/14/16 | 写入 `00`、`01`、`02`、`04`；R4/R5 由阻塞改为可执行 |
| 2026-11-15 09:52 | 安全处理：用户在会话中粘贴真实库主机与口令，主控仅用仓库外 `/tmp` 临时配置文件连接，凭据不写入任何交付物；已提示人工在验证后轮换口令 | 全部 | 正文只称“外部 MySQL 实例”，不记录主机与口令 |
| 2026-11-15 10:17 | 甲差异集成进主控工作树；发现 Maven 3.6.3 默认 surefire 2.12.4 会静默跳过 JUnit 5 测试并报 BUILD SUCCESS，主控在 `ruoyi-system/pom.xml` 固定 surefire 3.5.4（未动根 pom） | DEV-06、TC-03、TC-07 | 定向执行 `mvn -B -pl ruoyi-system -am test` → `Tests run: 6, Failures: 0`，全工程 `compile` exit 0；证据 `evidence/jia-integrated-test.txt`、`evidence/jia-integrated-compile.txt`，报告见 `05-unit-test-report.md` |
| 2026-11-15 10:21 | 按 G1 Q-03 授权在共享实例既有 `ry` 库执行本次增量脚本（仅 `create table if not exists` ×2 与 `insert ignore into sys_menu` ×6；执行前预检 `cs_chat%`=0 张、`sys_menu` 16 列、`menu_id 2200-2299` 空闲、父节点 1/2 存在；回滚段保持注释未执行） | AC-10、AC-11、DEV-01、TC-12/13/14 | 执行成功：库内表 32→34，`menu_id 2200-2299` 恰 6 行，`sys_role_menu` 0 行变更；逐条记录见 `evidence/ddl-exec.txt`，待人工在 G2 复核 |
| 2026-11-15 10:19 | 乙的首个子 Agent 因主会话压缩而中止，其 worktree 为空（`git status` 无输出、无 `CsChat*` 文件）；按 G1 已授权的“主控创建并调度”重新派发同一任务单 | DEV-03、DEV-04、DEV-05、DEV-06 | 已重新创建乙（独立 worktree），任务单不变，附加了甲的实际契约与 surefire 已修复说明 |
| 2026-11-15 10:24 | 证据文件命名约定：仓库 `.gitignore:40` 忽略 `*.log`，`evidence/` 内日志无法进入版本库、证据链断裂 | 全部 TC 与交付证据 | 不改 `.gitignore`（超出任务范围），证据统一改用 `.txt` 后缀；已重命名既有 4 个证据文件并同步全部文档引用 |
| 2026-11-15 10:41 | 用户要求切换**快速收尾模式**（9 条约束）：不再创建任何 Agent；只定位修复当前单测失败并判定“断言问题 vs 实现顺序问题”；定向通过后只各跑一次模块测试与全工程编译；不重复执行已通过的库脚本；需真实 `DEEPSEEK_API_KEY` 的用例标阻塞；浏览器手工 E2E 列入人工验收清单；更新 05/06/07 后停止等人工；不提交、不推送、不合并 | 全部环节与门禁 | 已按约束执行：3 个单测缺陷定位为测试/契约问题并最小修复（`03` 10:37~10:40、`05` UT-1~4），随后模块测试与全工程编译各跑一次且全绿；库脚本未重复执行；`08-delivery-report.md` 暂不生成，停在 G3/G4 等人工 |
| 2026-11-15 10:55 | 用户反馈当前模式创建 Agent 有问题，已在 `task-001-integration` 下自建两个子 Agent（对应分支 `xubin/task-001-backend`、`xubin/task-001-front`），要求把代码移到这两个分支并删除此前创建的分支 | 全部 DEV 的文件归属、G4 | 见 11:05~11:12 三行记录 |
| 2026-11-15 11:05 | 人工三项决定：切分方式=按层次（后端 Java/XML/SQL/pom/yml，前端模板/JS/CSS/index）；与用户自建 `agent-yi` 后到文件冲突时=采用主控已验证版本；提交方式=各分支本地提交、不推送不合并。`agent-yi` 随后因达 150 轮上限失败，其相对最终态的实际差异只有 `cs-chat.js` 与 `CsChatServiceImplTest.java` 两个文件，已连同被否的 `del_flag` 下推变体一起归档到 `evidence/late-variants-not-adopted/`（含不采纳理由），未静默丢弃 | DEV-04、DEV-06、G4 | 归档与逐条理由见 `evidence/late-variants-not-adopted/README.txt`；`05`/`07` 补记 |
| 2026-11-15 11:08 | 分层提交与旧分支清理：后端 22 文件提交为 `3de1b372`，前端 8 文件提交为 `ff5e7319`，逐文件与主控工作树字节比对 30/30 一致、无漏搬无越界，两工作树 `git status` clean；`git worktree remove --force` + `git branch -D` 删除 `worktree-agent-general-purpose-724df705` 与 `-7bf8939b`（两者 HEAD 均为基线 `96cddb98`，无独有提交）；`/Users/xubin/orca/workspaces/.orca-preparing/` 下的锁定 detached 工作树非本次创建，保持不动 | 全部 DEV | 证据 `evidence/branch-split.txt`；主控工作树仍保留同一份未提交代码，是否清理由人工决定 |
| 2026-11-15 11:12 | 自纠：两笔提交的信息里 DEV 编号写错（前端引用了不存在的 DEV-07~09，后端把甲乙任务归属写反），已 `git commit --amend` 仅改信息，tree 哈希前后不变（`f9f3dc69`/`71aa1215`），提交号由 `ddda2fed`/`1abea23b` 变为 `3de1b372`/`ff5e7319` | DEV-01~06 追踪关系 | 记录在 `evidence/branch-split.txt` 头部修订说明 |
| 2026-11-15 11:20 | 人工改令：代码与文档**全部提交到主控分支**，随后清除无用分支（推翻此前“各分支本地提交、按层次分叉”的形态） | 全部 DEV、G4 | 主控分支 `xubin/task-001-integration-2` 上两笔提交：`ba12b0d7`（30 个代码/SQL/配置文件）、`8aea767d`（`docs/ai/**` 治理文档与证据），工作树 clean；逐 blob 比对确认两笔已完整包含后端 22 + 前端 8 个文件（30/30 与已删分支一致） |
| 2026-11-15 11:22 | 无用分支清理：`xubin/task-001-backend`（`3de1b372`）与 `xubin/task-001-front`（`ff5e7319`）内容已被主控分支完全覆盖，先确认两工作树 `git status` 为空再 `worktree remove --force` + `git branch -D`；至此本任务只剩 `master` 与主控分支 | 全部 DEV 归属 | 证据见 `evidence/branch-split.txt` 追加段；分支切分方案本身作废，`03` 11:05 行保留为历史决定记录 |
| 2026-11-15 11:25 | 发现 `master` 在本轮期间新增两笔提交：`d591df91`（AI 规范文档）、`560b9db6 配置`（改 `logback.xml` 与 `application-druid.yml`）。与本任务 30 个文件**零交集**，合并不冲突 | R-04、R-11、G4 | `560b9db6` 把 `logback.xml` 的 `log.path` 从 `/home/ruoyi/logs` 改为**个人机器绝对路径**，本机启动阻塞因此可解除（R-04 待复测），但该路径进了受版本管理的文件；同时 `application-druid.yml` 的 url 与 password 均已改动（口令疑似已轮换，缓解 R-11 的泄露面），**但仍是明文写入版本库而非环境变量占位**，R-11 未关闭 |
| 2026-11-15 11:31 | 用户报障“点击发送没有反应”并附截图；判定为运行态缺陷，要求完整测试。先做浏览器层复现：控制台 `Uncaught Error: Syntax error, unrecognized expression: #`、`#csChatSend` 无 click 事件、计数停在 `0/2000`、零出站 | AC-02、AC-04、TC-02、TC-05 | 根因 = `csAppendMsg` 无 id 时拼出 `$("#")`，jQuery 3.7.1 抛异常使 `$(function(){})` 体内后续语句（含事件绑定）全部中断（RT-1/R-14）；单元层 14/14 抓不到 —— 项目无 JS 测试且运行态一直被 R-04 阻塞 |
| 2026-11-15 11:38 | 解除 R-04：以仓库外 logback + 配置覆盖在 8099 起隔离实例（`Started in 34.769s`），密钥仅进程环境变量注入；同时把修复后的 `cs-chat.js` 同步进主检出 `src` 与 `target/classes` 并用 curl 验证 80 端口已提供新文件 | R-04、R4/R5、TC-01/02/04/08/12/13/15/16/18 | 运行态阻塞解除，全部运行态 TC 可执行；主检出的 Java/模板改动需重启应用才生效 |
| 2026-11-15 11:52 | 真实浏览器跑通后继续暴露 3 处仅运行态可见缺陷：入口图标压在面板输入区（RT-2）、`top.$.modal.openTab` 因顶层 `window.frameElement` 为 null 抛异常退化成新窗口（RT-3）、成功回调无条件清空输入框（RT-4） | AC-01/02/04、TC-01/02/05 | 三处最小修复：`layer.open` 的 `success/end` 隐藏恢复入口、改用面板自身 `$.modal.openTab`、仅内容未变时清空；E2E-04/12a/19 复测通过 |
| 2026-11-15 12:02 | 审计明细截图显示“点开一个会话却列出全库 28 条消息、顶部会话信息全空”；定位为 `mmap.put("session", ...)` 与 Thymeleaf 隐式 `session`（HttpSession）同名冲突，导致前端未带 `sessionUuid`、Mapper 的 `<if>` 过滤整段跳过（RT-5/R-18） | AC-08、AC-10、TC-10/13 | 键名改 `csSession`（模板 9 处同步）+ `/messages` 空标识返回空集 + 删除 `detail()` 未被模板使用的全表查询；E2E-22/23/24/25 复测通过 |
| 2026-11-15 12:10 | 最终一轮全量复测：E2E 35 项断言、组件级 harness 17 项、`mvn -B -pl ruoyi-system -am test` 14/14、`package` exit 0 全部通过；`03`/`05`/`06`/`07` 与证据（`e2e-runtime.txt`、`harness-cs-chat.txt`、`post-fix-unit-test.txt`、7 张截图、两份可复现脚本）同步更新 | 全部 AC/DEV/TC | 18 个 TC：16 通过、2 部分通过（TC-06 降级文案、TC-14 删除后续问）、0 失败 0 阻塞；停在 G3/G4 等人工 |
| 2026-11-15 12:30 | 人工令“提交到主控”：4 个代码文件提交为 `b29e2124`（fix(cs-chat)），治理文档与 13 个运行态证据文件随后落盘提交；提交前把 E2E/探针脚本里的登录凭据改为环境变量注入并加缺失即拒跑的守卫，凭据形态扫描（外部主机、连接串、密钥、口令字面量）0 命中；同时按 `evidence/06-audit.png` 校正测试数据口径 5 会话/约 40 条 → 6 会话（`session_id` 100～105）/44 条 | AC-01/02/04/08/10、DEV-04/05、TC-01~05/08/12/13/15~18、G4 | 工作树 clean；未推送未合并 |
| 2026-11-15 12:12 | 新发现两项人工必须处置的安全项：R-19 主检出 `application.yml` 把真实 DeepSeek 密钥写成默认值（未提交，一次 `git add -A` 即入库）；R-20 `master` 的 `logback.xml` 个人绝对路径。另发现 R-21 服务端 `XssFilter` 会改写入库原文（留痕非用户原文） | AC-13、TC-17、G4 | 主控未代改（属用户已有改动 + 超本次范围），已写入 `07` 与待办；E2E 在共享 `ry` 库留下 5 个测试会话约 40 条消息，清理 SQL 交人工执行 |

# 执行计划：task-001-deepseek-cs-chat - 基于 DeepSeek 的客服对话框与留痕审计

- 当前阶段：环节 4 结束（自动化与静态部分完成），停在 G3/G4 人工门禁
- 当前门禁：G1 已通过；G2 差异与库执行记录待复核；G3 仅主控自审；G4 待人工决定
- 目标基线：`xubin/task-001-integration-2` @ `96cddb98`
- 创建时间：2026-11-15 09:35
- 最后更新：2026-11-15 10:46（用户要求切换快速收尾模式）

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
| R4 页面/接口 | 应用启动后访问 `/login`、`/system/cschat/panel` | **阻塞**：`java -jar ruoyi-admin.jar`（外部覆盖数据源 + `--server.port=8099`）在 logback 初始化阶段退出，`logback.xml` 硬编码 Linux 路径 `/home/ruoyi/logs` 本机不可创建；端口未绑定。库侧前置已就绪（34 张表，含 `cs_chat_session`/`cs_chat_message` 与 6 行菜单） | `evidence/package.txt`、`06-automation-test-report.md` 的阻塞根因节（含 3 种人工解除方式） |
| R5 登录链路 | 远端 `ry` 既有账号 + Shiro 会话 | **阻塞**：同 R4，应用未起来无法验证 | 同上 |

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
| 集成与交叉审查 | 契约一致，阻断/严重问题清零 | 主控 + 审查角色 | 07 | 部分达标（缺独立审查） | 契约逐条比对一致；集成中发现并关闭 2 严重（`del_flag='2'` 可续写、`CsChatSession` 无 `@Excel` 导致导出空表头）+ 3 测试缺陷；**用户要求不再创建 Agent，故 G3 为自审** |
| 验收与修复 | TC 结果和失败闭环有证据 | 测试/原负责人 | 06、RCA | 部分达标（运行态阻塞） | 单元 14/14 通过；静态 TC-10/15/17 通过；TC-04/08 因缺 `DEEPSEEK_API_KEY` **阻塞**；TC-01/02/12/14/16 因应用启动受阻**未执行**（logback `/home/ruoyi/logs` 硬编码，非本次代码引入） |
| 人工合并 | 交付证据完整，人工做最终决定 | 人工 | 08 | 待人工 | 代码已按人工决定分层落到 `xubin/task-001-backend`（`3de1b372`，22 文件）与 `xubin/task-001-front`（`ff5e7319`，8 文件）各一笔本地提交；**未推送、未合并**；两笔需一起进主干（只进后端缺页面，只进前端缺控制器与表）；08 交付报告按用户要求暂未生成；库内已落地的 2 表 + 6 菜单若决定不合并需人工执行注释回滚段 |

状态：待办 / 进行中 / 阻塞 / 达标 / 不适用。

## 人工门禁待办

- [x] G1：确认 `01`～`04` 与项目地图，选择 Agent 启动方式、验证降级方式、测试依赖授权。
- [x] G2 之差异越界复核材料已就绪：`git diff --numstat`（`index.html` +45/-0、`application.yml` +11/-0）、禁改文件 0 命中，见 `evidence/static-checks.txt`。
- [x] G2 之库执行记录已就绪：`evidence/ddl-exec.txt` 仅含 2 条 `create table if not exists` 与 6 条 `insert ignore into sys_menu`；执行前后计数与 `sys_role_menu` 零变更已记录；**尚未执行过一次重复脚本，也不会再执行**。
- [ ] 人工提供：`DEEPSEEK_API_KEY`（仅以环境变量注入启动进程，不写入任何文件/报告/日志）；缺失时成功对话类 TC（TC-04、TC-08）保持阻塞。
- [ ] 人工决定：如何解除应用启动阻塞（`06` 报告三选一：Linux/容器运行、`--logging.config` + `-Druoyi.profile` 仓库外覆盖、或建 `/home/ruoyi/logs`），随后才能跑 TC-01/02/12/13/14/16/18 与 R4/R5。
- [ ] G3：确认是否接受当前**主控自审**结论，或另行授权一次独立审查（用户本轮禁止创建 Agent，故未做）。
- [ ] G4：人工决定是否合并 `xubin/task-001-backend`（`3de1b372`）与 `xubin/task-001-front`（`ff5e7319`），两笔须一起进（单独进后端缺页面，单独进前端缺控制器/表/脚本）；同时决定是否接受 R-05（`send` 无事务的留痕窗口）与 R-07（导出不记 `@Log`）两处有意偏离。
- [ ] G4 附带决定：主控工作树 `task-001-integration-2` 仍保留同一份未提交的已验证代码（内容与两分支逐字节一致），是否清理由人工决定；治理文档 `docs/ai/**` 只存在于该工作树，未随代码进分支。
- [ ] 安全（优先级最高，非本次引入）：R-11 —— 基线 `application-druid.yml` 内含共享实例明文凭据，且本次会话中出现过真实口令；建议轮换口令并把凭据改为环境变量占位。
- [ ] 收尾清理：删除仓库外 `/tmp/ruoyi-verify-my.cnf`、`/tmp/ruoyi-verify-override.yml`、`/tmp/ruoyi-verify-app.out`。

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

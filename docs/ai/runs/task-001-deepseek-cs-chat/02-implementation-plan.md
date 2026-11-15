# 实施计划：task-001-deepseek-cs-chat - 基于 DeepSeek 的客服对话框与留痕审计

## Agent 启动方式

- 方式：**主控创建并调度**（用户 2026-11-15 09:45 G1 确认）
- 执行器：**主控内置子 Agent（写入型，`isolation: worktree`）各一个**，主控创建并监督。理由：用户未指定 Orca agent id，而本主控自身不是 Orca agent id 候选（`claude/codex/cursor/antigravity/muse/zcode/opencode/opencode2`）；改用内置子 Agent 可避免引入外部订阅与 `agent_readiness` 超时风险，仍满足“主控创建并调度甲乙”。如需换成 Orca worker（例如让 codex 承担甲），人工在 G2 前说明即可重排。
- Agent 甲：内置子 Agent（模型/推理强度 = 主控当前默认，未另行指定）；范围为 DEV-01、DEV-02、DEV-06 的客户端单测与 `ruoyi-system/pom.xml` test 依赖
- Agent 乙：内置子 Agent（同上）；范围为 DEV-03、DEV-04、DEV-05 与 DEV-06 的服务层单测
- 任务单：`docs/ai/runs/task-001-deepseek-cs-chat/task-brief-jia.md`、`task-brief-yi.md`（自包含，含跨边界签名）
- 编排与并行说明：两轨通过把 `DeepSeekMessage` 定义为客户端自有类型而彼此零编译依赖；乙的服务层按 `03-coding-plan.md` 的签名消费甲的类型，因此在各自 worktree 内不能独立编译通过——编译与单测统一在环节 3 主控集成后执行，报错清单由主控回派给对应写入方修复。
- 确认人和时间：用户，2026-11-15 09:45（G1 答复，同时确认 Q-01 采用非流式 + loading）

主控建议：本任务 6 个 DEV 的写入文件互不重叠，但整体规模中等（约 15～20 个新文件 + 2 个既有文件小改），且环节 2 的强依赖是“契约先于并行”。**建议由主控独立实现**（选项 3），把并行收益让给环节 3 的独立审查（届时再按需询问是否创建只读审查 Agent）。理由：老项目识别已由主控独立完成且证据齐全；拆分甲乙只会在同一批 ruoyi-system 文件上引入协调成本。

## 1. 现状证据与复用资产

| 结论/资产 | 路径证据 | 使用方式 |
|---|---|---|
| 控制器/服务/Mapper/模板/SQL 五层样板可照搬 | `ruoyi-admin/.../system/SysNoticeController.java`、`ruoyi-system/.../service/ISysNoticeService.java`、`ruoyi-system/src/main/resources/mapper/system/SysNoticeMapper.xml`、`templates/system/notice/*` | 新实体 `CsChatSession`/`CsChatMessage` 按同一命名、同一动态 SQL 风格实现 |
| 统一响应与分页 | `ruoyi-common/.../core/controller/BaseController.java`（`startPage()`/`getDataTable()`/`success`/`error`/`toAjax`） | 列表接口返回 `TableDataInfo`，对话接口返回 `AjaxResult` |
| 审计字段基类 | `ruoyi-common/.../core/domain/BaseEntity.java`（`createBy/createTime/updateBy/updateTime/remark/params`） | 新 domain 继承；时间范围筛选走 `params.beginTime/endTime` |
| 操作留痕切面 | `ruoyi-framework/.../aspectj/LogAspect.java`、`ruoyi-common/.../annotation/Log.java` | 会话逻辑删除、导出加 `@Log`；对话 `send` 不加 `@Log`（避免请求参数与返回内容二次进入 `sys_oper_log.oper_param/json_result`，正文只留在专用留痕表） |
| 身份与来源 IP | `ruoyi-common/.../utils/ShiroUtils.java`（`getUserId/getLoginName/getIp/getSessionId`） | 写入留痕字段，并在 service 侧做归属校验 |
| XSS 过滤范围 | `ruoyi-common/.../xss/XssHttpServletRequestWrapper.java:23-33`（仅 `getParameterValues`）、`application.yml` `xss.urlPatterns: /system/*,...` | 对话提交使用表单参数命中既有过滤；渲染侧再做一次前端转义 |
| 侧滑面板范式 | `templates/index.html` 公告面板 `top.layer.open({type:2,offset:'r',area:['600px','100%']})` + `end` 清理 | 客服面板复用同一交互形态与关闭按钮样式 |
| 列表页范式 | `static/ruoyi/js/ry-ui.js` `$.table.init`、`templates/system/notice/notice.html` | 审计页与我的历史页用 bootstrap-table |
| JSON 序列化 | `pom.xml:28`（fastjson2 2.0.66） | 构造出站请求体、解析响应，无需新增依赖 |
| 出站 HTTP | 现有 `HttpUtils` 基于 `HttpURLConnection`，读超时控制不便（`ruoyi-common/.../utils/http/HttpUtils.java:128-206`） | 改用 JDK `java.net.http.HttpClient`（JDK 17 内置，支持 `timeout`），**不新增第三方依赖** |
| 配置绑定范式 | `ruoyi-common/.../config/RuoYiConfig.java`（`@Component + @ConfigurationProperties(prefix="ruoyi")`） | 新增 `@ConfigurationProperties(prefix="deepseek")` |
| 菜单/权限数据范式 | `sql/ry_20260319.sql:157-228`（`sys_menu` 三级：目录/菜单/按钮） | 新增菜单脚本按同列序插入，父节点挂“系统监控” |

## 2. 方案设计

- 总体方案：
  1. 框架页 `index.html` 注入客服头像悬浮按钮与一个 `layer` iframe 侧滑面板，面板页 `system/cschat/chat.html` 负责消息渲染、发送与本地会话 id。
  2. 后端新增 `CsChatController`（对话、本人历史）与 `CsChatAuditController`（管理员审计），服务层 `ICsChatService/CsChatServiceImpl` 负责会话归属、上下文裁剪、落库；`DeepSeekClient` 负责一次出站调用与响应解析。
  3. 留痕采用两张表：`cs_chat_session`（会话维度，支持逻辑删除与统计）+ `cs_chat_message`（消息维度，只追加，含成功与失败记录）。
- 备选方案与取舍：
  - **单表 `cs_chat_message` + group by 派生会话**：更少的表与代码，但审计列表要按会话聚合分页、逻辑删除与标题摘要都要靠派生，SQL 复杂度与越权风险更高 → 不采纳。
  - **SSE 流式回复**：体验最好，但需要新增异步 servlet/`SseEmitter` 接口、绕过既有 `XssFilter` 的表单参数路径（改为 JSON 体后过滤失效）、并改变留痕写入时机（需先落 user 行再累积 assistant 行）→ 本期不采纳，列为 Q-01 供人工决定；若采纳将追加 DEV 与 TC。
  - **`sys_config` 存密钥**：管理员可在 UI 明文看到、参数修改会把密钥写进 `sys_oper_log.oper_param` → 不采纳，密钥只走 yml/环境变量。
- 前端/客户端影响：
  - `templates/index.html`：新增悬浮按钮 DOM、一个 `csChatOpenPanel()` 函数与 CSS 引用（追加在文件末尾脚本区，不动公告逻辑）。
  - `templates/system/cschat/chat.html`：新增，`include :: header/footer` 复用全站脚本；`sessionStorage`/`localStorage` 保存当前 `sessionUuid` 实现“重开面板继续上一轮”。
  - `static/ruoyi/css/ruoyi.css` 不改，新增独立 `static/ruoyi/css/cs-chat.css`（悬浮按钮 + 气泡样式）。
  - `static/ruoyi/js/cs-chat.js` 新增：`escapeHtml()`、气泡渲染、发送与 loading、错误重试、历史会话切换。渲染统一用 `$('<div>').text(...)` 或显式转义，禁止把消息内容直接 `html()` 拼接。
  - `templates/system/cschat/session.html`（我的历史列表）、`templates/system/cschat/detail.html`（消息明细，只读）新增。
  - `templates/monitor/csaudit/audit.html`、`templates/monitor/csaudit/detail.html` 新增。
- 后端/服务影响：
  - `ruoyi-system` 新增：`domain/CsChatSession`、`domain/CsChatMessage`、`mapper/CsChatSessionMapper`、`mapper/CsChatMessageMapper`、`service/ICsChatService`、`service/ICsChatQueryService`（本人历史与审计查询）、`service/impl/CsChatServiceImpl`、`service/impl/CsChatQueryServiceImpl`、`service/client/DeepSeekClient`、`service/client/DeepSeekResult`、`config/DeepSeekProperties`。
    - `DeepSeekProperties` 放在 `ruoyi-system`（而非 framework 的 `config/properties`）：`ruoyi-framework` 依赖 `ruoyi-system`，配置类必须在 system 才能被客户端读取，属对既有分层的有意偏离，已在 `00` 变更记录说明。
  - `ruoyi-admin` 新增：`web/controller/system/CsChatController`、`web/controller/monitor/CsChatAuditController`。
  - `ruoyi-admin/src/main/resources/application.yml` 新增 `deepseek` 配置块（密钥为环境变量占位符）。
  - 不改 `ruoyi-framework`、`ruoyi-common`、`ruoyi-quartz`、`ruoyi-generator`。
- 接口或事件契约（全部经 Shiro `user` 过滤器，表单参数编码）：

  | 方法 | 路径 | 权限 | 入参 | 返回 | 说明 |
  |---|---|---|---|---|---|
  | GET | `/system/cschat/panel` | 仅登录 | `sessionUuid`（可选） | 模板 `system/cschat/chat` | 对话面板页 |
  | POST | `/system/cschat/send` | 仅登录 | `sessionUuid`（空则服务端新建）、`content` | `AjaxResult{code,msg,data:{sessionUuid,replyMessageId,replyContent,model,costTime,promptTokens,completionTokens}}` | 校验顺序：enabled/apiKey → 非空 → 长度 → 归属；失败即 `error(msg)` 且仍落 user 行（长度/配置类失败不落 assistant 行，见 TC-05/TC-06 期望） |
  | POST | `/system/cschat/messages` | 仅登录 | `sessionUuid` | `AjaxResult{code,msg,data:[{role,content,createTime,status}]}` | 只允许返回 `session.user_id == ShiroUtils.getUserId()` 的数据，否则 `error("无权访问该会话")` |
  | POST | `/system/cschat/mySessions` | 仅登录 | 分页 + `params[beginTime]/[endTime]` | `TableDataInfo` | 服务端强制注入 `user_id`，不接受前端传 `userId` |
  | GET | `/system/cschat/history` | `system:cschat:view`（菜单） | — | 模板 `system/cschat/session` | 我的历史页 |
  | GET | `/system/cschat/detail` | 仅登录 | `sessionUuid` | 模板 `system/cschat/detail` | 本人明细，越权同规则 |
  | GET | `/monitor/csaudit` | `monitor:csaudit:view` | — | 模板 `monitor/csaudit/audit` | 审计列表页 |
  | POST | `/monitor/csaudit/list` | `monitor:csaudit:list` | `userName`、`params[beginTime]`、`params[endTime]`、`isDel` | `TableDataInfo` | 全部用户会话 |
  | POST | `/monitor/csaudit/messages` | `monitor:csaudit:list` | `sessionUuid` | `TableDataInfo` | 会话消息明细（含 `status`、`error_msg`、token、IP） |
  | POST | `/monitor/csaudit/export` | `monitor:csaudit:export` | 同 list | `AjaxResult`（`ExcelUtil` 异步下载） | 与 `SysOperlogController#export` 同模式 |
  | POST | `/monitor/csaudit/remove` | `monitor:csaudit:remove` | `ids` | `AjaxResult` | `@Log(businessType=DELETE)`；仅置 `del_flag='2'` |

  审计侧挂“系统监控”并使用 `monitor:` 权限前缀，与既有“操作日志/登录日志”同级同风格（证据：`ruoyi-admin/.../monitor/SysOperlogController.java:54-62`、`sql/ry_20260319.sql` 监控菜单段）。

- 数据模型、迁移和回滚：
  - `cs_chat_session`：`session_id` bigint AI PK、`session_uuid` varchar(64) NOT NULL UNIQUE、`user_id` bigint NOT NULL、`user_name` varchar(50) NOT NULL、`dept_name` varchar(50)、`title` varchar(200)（首条提问前 50 字）、`status` char(1) `0` 进行中/`1` 已结束、`msg_count` int default 0、`last_message_time` datetime、`del_flag` char(1) `0`/`2`、`create_by/create_time/update_by/update_time/remark`；索引 `idx_cs_session_user(user_id,last_message_time)`、`uk_cs_session_uuid(session_uuid)`。
  - `cs_chat_message`：`message_id` bigint AI PK、`session_id` bigint NOT NULL、`session_uuid` varchar(64) NOT NULL、`user_id` bigint NOT NULL、`user_name` varchar(50)、`role` varchar(16)（`user`/`assistant`）、`content` text、`status` char(1) `0` 成功/`1` 失败、`error_msg` varchar(500)、`model` varchar(64)、`prompt_tokens` int、`completion_tokens` int、`cost_time` bigint、`ip_addr` varchar(128)、`create_by`、`create_time`；索引 `idx_cs_msg_session(session_id,message_id)`、`idx_cs_msg_user_time(user_id,create_time)`。**无 `update_time/update_by/del_flag` 列，不提供 update/delete 语句（AC-08）。**
  - 迁移：新增增量脚本 `sql/20261115_cs_chat.sql`，含两张表 DDL 与 `sys_menu` 目录/菜单/按钮插入（`menu_id` 使用 2200+ 段；实测该库 `max(menu_id)=1061`、`menu_id>=2200` 为 0 行）。**默认不插 `sys_role_menu`**：该库 `超级管理员(role_id=1)` 无 `sys_role_menu` 行且代码对 admin 直接放行 `*:*:*` 与全部菜单（证据：`UserRealm.java:66-69`、`SysMenuServiceImpl.java:54-60`），非管理员角色由人工在“角色管理”勾选授权，脚本内提供注释示例。执行前先 `information_schema` 复核目标表不存在。执行由人工授权（G1 Q-03），主控只执行 `CREATE TABLE` 与 `sys_menu` INSERT，不执行任何 `DROP`/`ALTER`/`DELETE`；回滚段（`drop table` + `delete from sys_menu where menu_id between 2200 and 2299`）交付但不由主控执行。
  - `application.yml` 配置块：`deepseek.enabled`（默认 true）、`base-url`（默认 `https://api.deepseek.com`）、`api-key: ${DEEPSEEK_API_KEY:}`、`model`（默认 `deepseek-chat`）、`timeout-ms`（默认 30000）、`max-history`（默认 10）、`max-input-length`（默认 2000）、`system-prompt`（默认客服人设）。
  - 回滚：删除本次新增文件 + 还原 `index.html`/`application.yml` 两处改动 + 执行回滚 SQL；无数据迁移，向后兼容。
- 鉴权、权限和敏感数据：
  - 对话入口对所有登录用户开放（与 `notice/listTop` 同模式，靠 Shiro `user` 过滤器兜底）；历史与审计页面各自带 `@RequiresPermissions`。
  - 水平越权防护只在 service 层实现（按 `session_uuid` 查出的 `user_id` 与 `ShiroUtils.getUserId()` 比对），不依赖前端隐藏；管理员分支通过 `ShiroUtils.isAdmin()` + 权限注解双重限定。
  - `DEEPSEEK_API_KEY` 不进代码、不进 DB、不进日志：`DeepSeekClient` 只记录 `Authorization` 是否为空的布尔值，绝不打印请求头；错误日志只输出状态码与截断后的响应摘要（≤500 字符）。
  - 留痕正文属用户输入，`cs_chat_message.content` 不写入 `sys_oper_log`；导出与审计页展示按 RuoYi 现有导出方式，不引入新脱敏需求。
  - `ip_addr` 复用 `ShiroUtils.getIp()`，与 `sys_oper_log.oper_ip` 同源，受 `ruoyi.addressEnabled` 影响，不额外采集。
- 兼容性、可观测性和降级：
  - `deepseek.enabled=false` 或密钥为空时不抛异常：`send` 返回可读错误，面板显示“客服暂未开放”，其余系统功能不受影响（AC-05、AC-14）。
  - 出站失败三类（非 2xx / 超时 / 解析异常）分别给出 `error_msg` 前缀 `HTTP_`、`TIMEOUT`、`PARSE_`，便于审计统计。
  - 每条 assistant 记录带 `cost_time` 与 token 数，可在审计明细页直接观察耗时分布，作为后续是否改流式的依据。
  - 不引入新依赖、不引入新 Filter/AOP，既有 `@Anonymous`、csrf（默认关闭）与 `demoEnabled` 行为不变。注意演示模式 `DemoModeAspect` 若拦截 `/system/**` 写操作，需要在联调时确认（列入风险 R-2）。

## 3. 任务拆分与依赖

| DEV | 目标 | 前置依赖 | 关联 AC | 独占写入范围 | 负责人/工作树 | 集成顺序 |
|---|---|---|---|---|---|---|
| DEV-01 | 增量 SQL 脚本（2 表 DDL + 菜单/角色授权 + 回滚段）与两个 domain、两个 Mapper 接口、两个 Mapper XML | 无 | AC-07、AC-08、AC-11、AC-13 | `sql/20261115_cs_chat.sql`；`ruoyi-system/.../domain/CsChat*.java`；`ruoyi-system/.../mapper/CsChat*Mapper.java`；`ruoyi-system/src/main/resources/mapper/system/CsChat*Mapper.xml` | 主控（或甲） | 1 |
| DEV-02 | `DeepSeekProperties` + `DeepSeekClient` + `DeepSeekResult`（请求体构造、上下文裁剪入参、超时/状态码/解析三类失败、token 与耗时提取） | DEV-01 契约（无文件重叠） | AC-03、AC-05、AC-06 | `ruoyi-system/.../config/DeepSeekProperties.java`；`ruoyi-system/.../service/client/DeepSeek*.java` | 主控（或甲） | 2 |
| DEV-03 | `ICsChatService/Impl`（会话创建与归属校验、上下文装配、user/assistant 双行落库、失败行落库、计数与 last_message_time 更新）+ `ICsChatQueryService/Impl`（本人分页、按 uuid 取明细、审计条件查询、逻辑删除）+ `application.yml` 配置块 | DEV-01、DEV-02 | AC-03、AC-04、AC-06、AC-07、AC-09、AC-11 | `ruoyi-system/.../service/ICsChat*Service.java`、`.../service/impl/CsChat*ServiceImpl.java`；`ruoyi-admin/src/main/resources/application.yml` | 主控（或乙） | 3 |
| DEV-04 | `CsChatController` + 对话面板页 `chat.html` + `cs-chat.js`/`cs-chat.css` + `index.html` 悬浮入口 | DEV-03 | AC-01、AC-02、AC-04、AC-12、AC-14 | `ruoyi-admin/.../controller/system/CsChatController.java`；`templates/system/cschat/chat.html`；`static/ruoyi/js/cs-chat.js`；`static/ruoyi/css/cs-chat.css`；`templates/index.html`（仅追加） | 主控（或乙） | 4 |
| DEV-05 | `CsChatAuditController` + 我的历史页 + 审计页 + 明细页 | DEV-03、DEV-01 菜单 | AC-09、AC-10、AC-11、AC-14 | `ruoyi-admin/.../controller/monitor/CsChatAuditController.java`；`templates/system/cschat/session.html`、`detail.html`；`templates/monitor/csaudit/*.html` | 主控（或乙） | 5 |
| DEV-06 | 单元测试（`ruoyi-system` 首个 `src/test`）与 pom test 依赖 | DEV-02、DEV-03 | AC-03、AC-04、AC-05、AC-06、AC-09、AC-12 | `ruoyi-system/pom.xml`；`ruoyi-system/src/test/**` | 主控（或甲） | 6 |

并行可行性：DEV-01/02（甲）与 DEV-03/04/05（乙）文件集合互不相交，唯一共享物是 DEV-01 定义的表/字段契约与 DEV-02 定义的 `DeepSeekResult` 字段；两处契约由主控在 G1 后先落盘为 `03-coding-plan.md` 的“共享契约”，写入者不得单方变更。`templates/index.html` 只允许一个写入者（DEV-04）。

## 4. 验证策略

| 层级 | 范围 | 命令/方式 | 通过标准 |
|---|---|---|---|
| 单元 | `DeepSeekClient`（mock `HttpClient`）、`CsChatServiceImpl`（mock Mapper）、上下文裁剪、越权分支 | `mvn -B -pl ruoyi-system -am test`（Q-04 已授权新增 test 依赖） | 全部用例通过；每用例有断言与 `evidence/surefire-reports` 报告 |
| 接口/集成 | `/system/cschat/send`、`/messages`、`/mySessions`、`/monitor/csaudit/*` | G1 已授权使用外部 `ry` 库（Q-03）：执行增量脚本 → `mvn -B -DskipTests package` → 用仓库外配置覆盖数据源启动应用 → 登录态 curl + SQL 断言 | 达到 AC-07/AC-09/AC-11；成功对话子项额外依赖人工提供 `DEEPSEEK_API_KEY`，缺失则标记阻塞 |
| E2E/验收 | 悬浮按钮 → 面板 → 多轮对话 → 我的历史 → 管理员审计 | 浏览器手工（应用启动后登录）；按 TC-02/04/16 检查点逐项记录；账号使用库中既有 `admin`/`ry`/`xubin`（`user_id` 1/2/100，`xubin` 无角色） | 无脚本执行、内容显示正确、历史与审计一致 |
| 回归/冒烟 | 既有登录、首页、通知公告面板、用户/菜单列表、日志页 | `mvn -B -DskipTests compile` 必须通过；登录后手工走 5 个页面 | 编译 exit 0；既有页面行为与基线一致（AC-14） |
| 静态 | 密钥泄漏、消息表无写改删、越界文件改动 | `git grep -nI "sk-"`；`git diff --name-only`；`grep -A3 "<update\|<delete" CsChatMessageMapper.xml` | AC-08、AC-13、AC-14 判定为真 |

## 5. 风险与人工门禁

| 风险/操作 | 影响 | 预防或回滚 | 是否需人工确认 |
|---|---|---|---|
| 目标 MySQL 为共享实例（同机 18 个其他项目库），R4/R5 需在其中建表 | 误操作爆炸半径超出本工作树 | G1 已授权改 `ry`；只执行 `CREATE TABLE` + `sys_menu` INSERT，执行前复核表不存在/`menu_id` 空闲，逐条记录到 `evidence/ddl-exec.txt`，人工在 G2 复核 | 是（G1 已授权，G2 复核） |
| 新增 `spring-boot-starter-test` 改 pom | 构建配置变更，可能需联网下载 | 仅 test scope；已授权（Q-04） | 是（G1 已授权） |
| 执行 DDL/菜单脚本 | 库内变更不可自动撤销 | 同时交付 `sql/20261115_cs_chat.sql` 与注释回滚段；`ry` 数据表基线 32 张先取 `information_schema` 快照比对 | 是（G1 已授权） |
| 修改框架页 `templates/index.html` | 全站入口，易与并行任务冲突 | 只在文件末尾追加一段 DOM + 脚本，不动既有公告/锁屏逻辑；单写入者；`git diff` 复核 | 是（G2 差异走查） |
| `DemoModeAspect` 或 `RepeatSubmit` 影响联调 | 演示模式下写操作可能被拦截 | 联调前确认 `ruoyi.demoEnabled`；如拦截则在报告中记录，不擅自改全局切面 | 否（记录即可） |
| 出站调用把用户输入发往第三方 | 合规与数据外发风险 | 系统提示词中禁止收集敏感信息；密钥仅环境变量；上线前人工评估是否允许外发 | 是（上线决定） |
| 模型名/接口形态随平台变化 | 400 或字段缺失 | 全部做成配置；失败按 `HTTP_/PARSE_` 分类落库便于发现 | 否（Q-07 人工核对模型名） |
| 面板长文本、Markdown 渲染 | 显示错乱 | 本期按纯文本 + 换行渲染，不引入 Markdown 解析库 | 否 |

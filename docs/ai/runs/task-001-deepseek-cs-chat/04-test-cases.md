# 测试用例：task-001-deepseek-cs-chat - 基于 DeepSeek 的客服对话框与留痕审计

> 验收、接口和 E2E 预期只来自 `01-requirement-plan.md` 的 AC、`02/03` 已确认契约（表列、`DeepSeekResult.errorCode` 集合、接口路径与权限串），不从实现代码反推。
> 现状基线：项目无测试框架、无 CI、本机无 MySQL（见 `00-run-plan.md` R3/R4），因此“自动化方式”列给出目标自动化形态，实际执行状态记录在 `05/06`。

| TC | 类型 | 优先级 | 关联 AC | 前置条件/测试数据 | 操作步骤或输入 | 预期结果 | 自动化方式 | 证据要求 |
|---|---|---|---|---|---|---|---|---|
| TC-01 | 接口 | P0 | AC-01 | 未登录（清除会话 cookie）；基线库 | `curl -i -X GET {base}/system/cschat/panel`；随后 `select count(*) from cs_chat_session` / `cs_chat_message` | 响应为 302 或登录页 HTML，不含面板正文；两表计数与操作前一致（未新增） | 登录态 curl + SQL 计数（无框架则脚本化） | `evidence/tc01-*.txt`、SQL 结果截图/文本 |
| TC-02 | E2E | P0 | AC-01、AC-02 | admin 已登录框架页 | 观察右下角悬浮按钮 → 点击 → 关闭 → 再打开 | 按钮存在且唯一；面板以侧滑 iframe 打开，含欢迎语、输入框、发送按钮；关闭后面板消失；重开仍在同一会话（消息列表可回显） | 浏览器手工（项目无 E2E 框架） | `evidence/tc02-*.png` 截图 2 张（打开前/打开后） |
| TC-03 | 单元 | P0 | AC-03 | `maxHistory=10`；会话已有 12 条历史（6 user + 6 assistant） | 调用请求体构造入口，输入本次问题“第 13 条” | 出站体 `messages` = 1 条 `system`（配置人设）+ 该会话最近 10 条（按 `message_id` 升序、不含本次）+ 本次 `user`；`model` 等于配置值；`stream=false` | JUnit5 + 对注入 `HttpClient` 的 `ArgumentCaptor` 断言 | surefire 报告 |
| TC-04 | E2E | P1 | AC-03 | 真实 `DEEPSEEK_API_KEY`；网络可达 | 连续提问：“我叫小王”→“我叫什么名字？” | 两轮均得到回复；气泡按时间顺序显示；第二轮回复体现第一轮的上下文 | 浏览器手工 | `evidence/tc04-*.png` |
| TC-05 | 单元 + 接口 | P0 | AC-04 | `maxInputLength=2000` | 分别提交：空串、纯空格、2001 字符、上一条请求未完成时再次提交 | 均返回 `AjaxResult.code=500`（非 200）且 `msg` 指明“请输入问题/内容过长（上限 2000）/正在回复中”；空串与超长不产生 assistant 行；接口返回后前端输入框文本未被清空 | JUnit5（service 校验分支）+ curl | surefire 报告、`evidence/tc05-*.txt` |
| TC-06 | 单元 + 接口 | P0 | AC-05 | 场景 A：`deepseek.enabled=false`；场景 B：enabled=true 且 `api-key` 为空 | 启动应用（应无异常）→ 提交任意问题 | 应用正常启动、其他菜单可访问；返回失败且 `msg` 含“客服功能未启用”/“未配置客服密钥”；不发起任何出站请求（mock 层验证 `send` 未被调用） | JUnit5（两场景 + mock verify）+ 手工启动确认 | surefire 报告、启动日志片段 |
| TC-07 | 单元 | P0 | AC-06 | mock `HttpClient` 分别返回：① 401 带错误体；② 抛出超时异常且超过 `timeoutMs`；③ 200 但缺 `choices`；④ 200 正常体 | 调用 `DeepSeekClient` 对话入口 | ①②③ 分别得到 `errorCode` 前缀 `HTTP_401`、`TIMEOUT`、`PARSE`，`success=false`，`errorMessage` 非空且长度 ≤500；④ `success=true` 且 `content/promptTokens/completionTokens/costTime` 有值；四种情况均不抛异常到调用方 | JUnit5 + Mockito（mock `HttpClient`/`HttpResponse`） | surefire 报告 |
| TC-08 | 接口 + SQL | P0 | AC-07 | admin 账号，真实 DB 与 key | 提交一次成功对话 → `select` 最新会话的 2 行消息与该会话行 | 消息表新增 2 行，`role` 分别 `user`/`assistant`，`status='0'`，`user_id/user_name/ip_addr/create_by/create_time` 均非空，assistant 行 `model/prompt_tokens/completion_tokens/cost_time` 非空；会话行 `msg_count` 增加 2、`last_message_time` 更新、`title` 为首条提问前缀 | 登录态 curl + SQL 断言脚本 | `evidence/tc08-*.txt`、SQL 输出 |
| TC-09 | 单元 | P0 | AC-07 | mock Mapper + mock 客户端返回成功 | 调用 service 对话入口 | 依序调用：会话查询/新建 → 插入 user 行 → 插入 assistant 行（字段与客户端结果一致）→ 更新会话计数；`insertMessage` 捕获参数中 `ip_addr`、`user_name` 来自传入的身份参数而非请求参数 | JUnit5 + `ArgumentCaptor` | surefire 报告 |
| TC-10 | 静态/走查 | P0 | AC-08 | 完成 DEV-01/04/05 | `grep -E "<(update\|delete)" CsChatMessageMapper.xml`；全仓搜 `csChatMessage.*(edit\|remove\|delete)` | MessageMapper 仅含 `insert`/`select`，命中数为 0；控制器与前端无消息编辑/删除入口（会话逻辑删除不算消息删除） | Shell 命令 + 代码走查 | 命令输出、走查结论写入 `07` |
| TC-11 | 单元 | P0 | AC-09 | 会话归属 `user_id=1`；当前身份 `user_id=2` | 以身份 2 调用 service 的“按 uuid 取消息”和“发送”入口 | 返回失败（错误码/异常消息为“无权访问该会话”）；未调用出站客户端；`selectRecentMessages` 未被以该 sessionId 调用 | JUnit5（mock Mapper 返回他人归属） | surefire 报告 |
| TC-12 | 接口/E2E | P0 | AC-09 | 两个账号 A/B，B 的 `sessionUuid` 已知（从审计页获取） | A 登录后请求 `POST /system/cschat/messages` 与 `/send`，携带 B 的 uuid | 两个接口均返回失败且响应体不含 B 的任何消息内容；页面不跳转不白屏 | 双账号 curl / 浏览器手工 | `evidence/tc12-*.txt` |
| TC-13 | 接口 + 走查 | P1 | AC-10 | 角色 R1 无 `monitor:csaudit:*`；角色 R2 具备 | R2 访问 `/monitor/csaudit`、`POST /list`（带 `userName`、时间范围、`isDel`）、`/messages`、`/export`；R1 访问同样 URL | R2 页面与数据均正确、筛选生效、导出成功；R1 得到未授权页（`/unauth`）或权限异常，且不返回任何数据；控制器四个入口分别带对应 `@RequiresPermissions` | 双角色手工 + 注解走查 | `evidence/tc13-*.png`、走查结论 |
| TC-14 | 接口 + SQL | P1 | AC-11 | 一个含 4 条消息的会话；管理员权限 | 审计页勾选会话 → 删除 → `select del_flag from cs_chat_session`；`select count(*) from cs_chat_message where session_id=?`；分别在默认列表与 `isDel=2` 条件下列表 | 会话 `del_flag='2'`；消息行数仍为 4 未变；默认列表不含该会话，`isDel` 条件下可见并标注已删除 | 登录态 curl + SQL 断言 | `evidence/tc14-*.txt` |
| TC-15 | 走查 | P1 | AC-12 | 完成 DEV-04/DEV-05 | 检查 `cs-chat.js`、`chat.html`、`monitor/csaudit/detail.html` 中所有把消息写入 DOM 的位置 | 消息内容只经 `escapeHtml`/`jQuery.text()` 输出，无 `$(...).html(消息原文)`、无 `innerHTML = 消息原文`、无 `eval/new Function`；`\n`→`<br>` 只发生在转义之后的固定字符串替换 | Shell `grep` + 代码走查 | `evidence/tc15-grep.txt`、走查结论 |
| TC-16 | E2E | P0 | AC-12 | 已登录，真实 key（或 stub 成功回复） | 提问输入 `<script>window.__x=1</script>` 与 `"><b>x` 两种内容 → 提交 → 查看面板、我的历史、审计明细三处 | 三处均以纯文本原样显示该串；`window.__x` 仍为 `undefined`（控制台断言）；页面结构不错位；历史与审计显示一致 | 浏览器手工（控制台求值） | `evidence/tc16-*.png`、控制台输出 |
| TC-17 | 静态 | P0 | AC-13 | 全部文件已写入 | `git grep -nI "sk-"`；`git grep -nI -E "(api-key|apiKey)\s*[:=]\s*['\"]?[^$]" -- '*.yml' '*.java' '*.sql'` | 命中结果中不存在任何真实密钥串；`application.yml` 只有 `${DEEPSEEK_API_KEY:}` 占位；`docs/ai/runs/**/evidence/` 内日志无 `Authorization` 头值 | Shell 命令 | `evidence/tc17-grep.txt` |
| TC-18 | 构建 + 回归 | P0 | AC-14 | 基线 `96cddb98` | `mvn -B -DskipTests compile`；`git diff --name-only`；登录后依次走：登录页 → 首页 → 顶部公告面板 → 用户管理列表 → 操作日志列表 | 编译 exit 0；差异文件全部落在 DEV 允许清单内，`include.html`、`ry-ui.js`、`common.js`、`ShiroConfig.java`、`sql/ry_20260319.sql` 未被修改；5 个既有页面行为与基线一致 | Shell + 浏览器手工冒烟 | `evidence/compile-after.txt`、`evidence/diff-names.txt`、冒烟记录 |

## AC×TC 覆盖矩阵

| AC | 覆盖 TC | 正常/边界/异常 | 覆盖状态 | 未覆盖原因和风险 |
|---|---|---|---|---|
| AC-01 | TC-01、TC-02 | 正常 + 异常（未登录） | 已覆盖 | — |
| AC-02 | TC-02 | 正常 + 边界（重开面板） | 已覆盖 | 仅手工，无 E2E 框架 |
| AC-03 | TC-03、TC-04 | 正常 + 边界（12 条历史裁剪） | 已覆盖 | — |
| AC-04 | TC-05 | 边界（空/超长/并发） | 已覆盖 | — |
| AC-05 | TC-06 | 异常（未启用/无密钥） | 已覆盖 | — |
| AC-06 | TC-07 | 异常（401/超时/解析/正常） | 已覆盖 | — |
| AC-07 | TC-08、TC-09 | 正常 | 已覆盖 | TC-08 需真实 DB |
| AC-08 | TC-10 | 静态断言 | 已覆盖 | — |
| AC-09 | TC-11、TC-12 | 异常（水平越权） | 已覆盖 | TC-12 需两个账号 |
| AC-10 | TC-13 | 正常 + 异常（无权限） | 已覆盖 | 需两个角色 |
| AC-11 | TC-14 | 正常 + 边界（已删除可见性） | 已覆盖 | 需真实 DB |
| AC-12 | TC-15、TC-16 | 异常（脚本注入） | 已覆盖 | 无 JS 单测框架，TC-15 降级为走查 |
| AC-13 | TC-17 | 静态 | 已覆盖 | — |
| AC-14 | TC-18 | 回归/冒烟 | 已覆盖 | 冒烟部分需应用可运行 |
| 全部 | — | 性能/并发/长文本压力 | **未覆盖** | 理由：本期无压测基线，出站并发未做限额；风险记入 `08-delivery-report.md`，建议上线前人工评估 `timeoutMs` 与并发上限 |

## 自动化限制

| TC | 未自动化或阻塞原因 | 人工验证步骤 | 风险 | 责任人 |
|---|---|---|---|---|
| TC-01、TC-08、TC-12、TC-14 | 数据库环境已在 G1 解决（外部 `ry` 库、已授权执行增量脚本），但项目无接口测试框架，需以“登录态 curl + SQL 断言”脚本化执行；TC-08 的 assistant 行成功断言还需人工提供 `DEEPSEEK_API_KEY` | 应用以仓库外配置启动 → 登录取 cookie → 按用例步骤跑 curl → 采集 SQL 输出到 `evidence/` | 属手工脚本而非可重复回归套件，后续改动需重跑而非自动跑 | 主控执行，人工供 key |
| TC-02、TC-04、TC-16 | 项目无 Selenium/Playwright 等 E2E 框架，Thymeleaf 页面测试成本高；TC-04/TC-08 的成功回复还需真实 key | 按步骤在浏览器逐项确认并截图；TC-16 额外在控制台求值 `window.__x` | 前端回归无自动化护栏，后续改动需重复手工 | 人工 + 主控 |
| TC-03、TC-05、TC-06、TC-07、TC-09、TC-11 | 已由 Q-04 授权新增 `spring-boot-starter-test`，无阻塞；若 Maven 无法联网下载依赖则回退为走查 | 直接 `mvn -B -pl ruoyi-system -am test` | 低；若首次解析失败需人工确认镜像源 | 甲（DEV-06） |
| TC-13 | 需要两个不同权限角色与真实登录态；该库现成可用：`admin(user_id=1, role_id=1 超管，代码内直接放行 *:*:*)` 与 `ry(user_id=2, role_id=2 普通角色，无审计权限)` | 用 admin 跑正向（页面/列表/明细/导出/删除），用 ry 跑反向（应跳未授权页） | 权限串配置错误可能到上线才暴露 | 主控 |
| TC-10、TC-15、TC-17 | 已可自动化（Shell），但无 CI，需人工执行一次 | 直接运行命令并把输出存入 `evidence/` | 低 | 主控 |

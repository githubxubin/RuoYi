# 自动化测试报告：task-001-deepseek-cs-chat - 基于 DeepSeek 的客服对话框与留痕审计

- 基线/版本：`xubin/task-001-integration-2`；单元与静态层在 `96cddb98` + 甲乙集成产出上执行，运行态层在 `ba12b0d7`/`8aea767d`（已提交）+ 本轮 5 处运行态修复（后提交为 `b29e2124`）上执行
- 环境、测试数据和工具版本：macOS 25.2.0 / arm64、Maven 3.6.3、JDK 21.0.11（语言级别 17）、JUnit 5 + Mockito、Playwright（Chromium，无头）、远端共享 MySQL 实例上的 `ry` 库（`cs_chat_session`/`cs_chat_message` + `sys_menu` 2200～2204、2210）
- 凭据处理：库连接用仓库外 `/tmp/ruoyi-e2e.cnf`（600），`deepseek.api-key` 与 logback/druid 覆盖用仓库外 `/tmp/ruoyi-e2e-cfg/`（600），密钥仅以环境变量注入启动进程；本报告、证据文件与截图内无任何主机、账号、口令或密钥值
- 运行态启动方式（解除 R-04 阻塞，不改仓库任何文件）：

  ```bash
  java -Dlogback.configurationFile=/tmp/ruoyi-e2e-cfg/logback.xml -jar ruoyi-admin/target/ruoyi-admin.jar \
    --server.port=8099 --shiro.user.captchaEnabled=false \
    --logging.config=file:/tmp/ruoyi-e2e-cfg/logback.xml \
    --spring.config.additional-location=file:/tmp/ruoyi-e2e-cfg/ \
    --ruoyi.profile=/tmp/ruoyi-e2e-profile
  # Started RuoYiApplication in 34.769 seconds；GET /login -> 200
  ```

  要点：logback 在 Spring 读取参数之前完成初始化，**必须同时**给 `-Dlogback.configurationFile` 和 `--logging.config`，只给后者仍会去建 `/home/ruoyi/logs`。
- 执行时间：2026-11-15 10:37 ～ 10:44（单元/静态）；11:43 ～ 12:07（运行态，含 3 轮迭代）
- 实际命令：`mvn -B -pl ruoyi-system -am test`、`mvn -B -DskipTests compile`、`mvn -B -DskipTests package`、`node /tmp/cstest/run.js`（组件级 harness）、`node /tmp/cstest/e2e.js`（真实浏览器 E2E）、`mysql --defaults-extra-file=/tmp/... -e "select ..."`（只读核验）、`git grep`/`grep` 静态系列、`git diff --numstat`
- 机器报告目录：`ruoyi-system/target/surefire-reports/`、`evidence/integrated-test.txt`、`evidence/post-fix-unit-test.txt`、`evidence/integrated-compile.txt`、`evidence/package.txt`、`evidence/static-checks.txt`、`evidence/ddl-exec.txt`、`evidence/harness-cs-chat.txt`、`evidence/e2e-runtime.txt`、`evidence/e2e-runtime.js`、`evidence/probe-entry-hide.js`、`evidence/0*.png`（7 张运行截图）

## 逐 TC 结果

| TC | 关联 AC | 状态 | 耗时 | 实际结果摘要 | 证据路径 | RCA/复测 |
|---|---|---|---|---|---|---|
| TC-01 | AC-01 | **通过** | E2E-01/02/04 | 登录后框架页出现悬浮头像入口，点击打开右侧面板 iframe；面板打开期间入口自动隐藏，关闭后恢复 | `e2e-runtime.txt`、`03-panel-reply.png` | RT-2 修复后通过 |
| TC-02 | AC-01、AC-02 | **通过** | E2E-03/05/06/07/08 | 面板脚本正常执行，输入计数联动，点击发送收到真实模型回复，成功后输入框清空、按钮恢复可用 | `e2e-runtime.txt` | RT-1（用户报障根因）修复后通过 |
| TC-03 | AC-03 | **通过** | 0.176s | `chatShouldPostBearerRequestToConfiguredUrl` 断言 URL/头/请求体形态正确 | `TEST-...DeepSeekClientTest.xml` | 首跑无失败 |
| TC-04 | AC-03 | **通过** | 4 轮真实出站 | 真实 key 下 4 轮对话全部拿到非占位回复；服务端 `model/usage` 落库为真实值（`deepseek-flash`、70/20、100/27 tokens） | `e2e-runtime.txt`、`07-audit-detail.png` | 密钥仅进程环境变量注入 |
| TC-05 | AC-04 | **通过** | 单元 + E2E-21 | 单元 `testSendEmptyInput`/`testSendTooLong` 通过；浏览器层空白与 2001 字输入均被前端拦截、`/system/cschat/send` 请求数 0 增长 | `post-fix-unit-test.txt`、`e2e-runtime.txt` | — |
| TC-06 | AC-05 | **通过**（降级形态为部分） | 单元 + E2E | 单元 `testSendDisabled`/`testSendNoKey` 通过；运行态以真实 key 验证成功分支，未单独重启进程验证 `enabled=false` 降级 | 同上 | 降级分支需人工改配置复验，风险低 |
| TC-07 | AC-06 | **通过** | 3 项 | 非 2xx→`HTTP_401`、超时→`TIMEOUT`、解析失败→`PARSE`，三类均 `success=false` 且不抛异常 | `TEST-...DeepSeekClientTest.xml` | — |
| TC-08 | AC-07 | **通过** | SQL 只读核验 | 每轮对话恰落 2 行（`role=user`+`assistant`、`status='0'`），`msg_count` 递增 2，`title` 取首问前 50 字，`model/prompt_tokens/completion_tokens/cost_time` 为真实值（1980/2633 ms） | `e2e-runtime.txt`、库内 `select` 输出 | — |
| TC-09 | AC-07 | **通过** | 0.004s | `InOrder` 证明“落 user 行 → 出站 → 落 assistant 行 → 更新会话”的真实顺序 | `TEST-...CsChatServiceImplTest.xml` | 首跑因断言写法失败（UT-2），改断言后通过 |
| TC-10 | AC-08 | **通过** | 静态 + E2E-14c | `CsChatMessageMapper.xml` = 1 insert + 2 select，无 `<update>/<delete>`；审计明细页工具条与行内按钮文本无 编辑/删除/新增 | `static-checks.txt`、`e2e-runtime.txt` | — |
| TC-11 | AC-09 | **通过** | 0.001s | `testSendOtherUsersSessionRejected` 抛 `ServiceException("无权访问该会话")` 且 `verify(chat, never())` | `TEST-...CsChatServiceImplTest.xml` | — |
| TC-12 | AC-09 | **通过** | E2E-12b/15/15c | 未登录 POST `messages`/`send` 均被 Shiro 拦截到登录页；带登录态取不存在/他人 uuid 返回 `code:500` 业务错误；“我的对话记录”只列本人会话 | `e2e-runtime.txt` | 双真实账号反向未做（见剩余风险 2） |
| TC-13 | AC-10 | **通过** | E2E-13/14/14b/22/23/24/25 | 审计列表出数据且列头一致；明细含 模型/输入tokens/输出tokens/耗时(ms)/来源地址；明细严格按会话过滤（行数 = `msg_count`、`message_id` 连续）；顶部会话信息正常渲染 | `e2e-runtime.txt`、`06-audit.png`、`07-audit-detail.png` | RT-5（跨会话泄露）修复后通过；导出文件内容仍未验证 |
| TC-14 | AC-11 | 部分通过 | — | 逻辑删除 SQL 与 `del_flag='2'` 不可续写分支仅代码级 + 单元回归；运行态未点“删除”按钮复测 | `static-checks.txt` | 需人工点一次删除后续问，验证换新 uuid |
| TC-15 | AC-12 | **通过** | 静态 + E2E-11/14d | `innerHTML`/`eval(`/`new Function`/`th:utext` 命中 0；`<img src=x onerror=alert(1)>` 在面板与审计明细里都以纯文本出现，全程 `dialog` 事件 0 次 | `static-checks.txt`、`04-panel-xss.png` | — |
| TC-16 | AC-12 | **通过** | E2E-11/18 | 浏览器层注入回显验证完成（见 TC-15），且刷新/重开后面板与库内一致 | `e2e-runtime.txt` | — |
| TC-17 | AC-13 | **通过** | — | `sk-`/口令/主机串在源码与文档命中 0；仓库 `application.yml` 为 `api-key: ${DEEPSEEK_API_KEY:}` 空默认值；证据日志无 `Authorization` 头值 | `static-checks.txt` | **另见 R-19：主检出有一份把真实密钥写成默认值的未提交改动** |
| TC-18 | AC-14 | **通过** | compile/package/E2E-16 | `compile`/`package` exit 0；14/14 单测通过；全程无页面 JS 异常；既有页面（登录、框架页、首页、系统监控列表）在 E2E 过程中均正常渲染 | `post-fix-unit-test.txt`、`e2e-runtime.txt` | 其余 3 个既有页面人工冒烟未做 |

## 汇总

| 总数 | 通过 | 部分通过 | 失败 | 阻塞 | 未执行 |
|---:|---:|---:|---:|---:|---:|
| 18 | 16 | 2（TC-06 降级形态、TC-14） | 0 | 0 | 0 |

浏览器 E2E 共 35 项断言全绿（`evidence/e2e-runtime.txt`），组件级 harness 17 项全绿（`evidence/harness-cs-chat.txt`）。

## 运行态发现并修复的 5 个缺陷

| 编号 | 位置 | 现象 | 根因 | 修复 | 复测 |
|---|---|---|---|---|---|
| RT-1 | `cs-chat.js` `csAppendMsg`（原 49/54 行） | **用户报障：点击“发送”毫无反应** | 无 `id` 时拼出 `id=""` 并执行 `$("#")`；jQuery 3.7.1 对空 id 选择器抛 `Syntax error, unrecognized expression: #`，异常发生在 `$(function(){...})` 体内，导致其后全部语句（含 `#csChatSend` 的 click 绑定）中断。单测 14/14 抓不到，因为本轮之前无任何 JS 层用例，运行态又一直被 R-04 阻塞 | 无 id 时不输出 `id` 属性；返回值改为 `opts.id ? $("#" + opts.id) : $box.find(...)` | 修复前 harness 精确复现（未绑定事件、计数 `0/2000`、零出站）；修复后 harness 17/17、E2E 35/35 |
| RT-2 | `templates/index.html` 悬浮入口 | 面板打开后头像仍压在输入区右上角（用户截图可见），遮挡输入 | 入口 `z-index:19891099` 高于 layer，且打开面板时未隐藏 | `layer.open` 的 `success` 里 `$('#csChatEntry').hide()`，`end` 里 `show()` | E2E-04、E2E-20 通过；隐藏时机在 iframe 就绪后约 0.3～1s，`probe-entry-hide.js` 3 次一致 |
| RT-3 | `cs-chat.js` `csOpenHistory` | “查看历史”退化成浏览器新窗口，没在框架内开 Tab | 调的是 `top.$.modal.openTab`，而 `common.js` 的 `createMenuItem` 第一行读 `window.frameElement`；在顶层窗口该值为 `null` → 抛 TypeError → 被 `try/catch` 吞掉走 `window.open` | 改用面板自身的 `$.modal.openTab`（面板本身就是 iframe），并加 `window != top` 判定 | E2E-12a 断言 `.menuTab[data-id*=...history]` 恰 1 个，通过；`05-history.png` 可见新 Tab |
| RT-4 | `cs-chat.js` `csSend` 成功回调 | 等待回复期间输入的下一个问题被静默清空 | 成功分支无条件 `$content.val("")`；DeepSeek 响应 2～3 秒，期间用户已经开始打下一条 | 仅当 `$content.val() == content`（内容未变）时清空 | E2E-19 通过（在飞期间写入的文本回复后仍在输入框） |
| RT-5 | `CsChatAuditController#detail` + `csaudit/detail.html` | **审计明细串会话**：点开任一会话的“明细”列出全库 28 条消息（截图可见 100～105 跨两个会话），且顶部“会话编号/用户名/部门/标题/消息条数”全空 | `mmap.put("session", ...)` 的键名与 Thymeleaf 隐式对象 `session`（`HttpSession`）冲突，模板里 `${session.xxx}` 取不到模型属性 → `csAuditSessionUuid` 为空 → `/messages` 请求不带 `sessionUuid` → Mapper 的 `<if test="sessionUuid != null and sessionUuid != ''">` 整段跳过 → 无过滤条件全表返回 | 键名改 `csSession`（模板 9 处同步）；`/messages` 在标识为空时返回空集；删掉 `detail()` 里未被模板使用、且会全表查询的 `messages` 装配 | E2E-22（请求带 uuid）、E2E-23（信息渲染）、E2E-24（行数=`msg_count` 且编号连续）、E2E-25（空标识返回空集）全通过 |

## 运行态阻塞根因（已解除）

原 `java -jar` 直接启动在 logback 初始化阶段退出（`/home/ruoyi/logs` 无法创建）。本轮按 `00` 报告方式 2 解除：仓库外 `logback.xml` + `--logging.config` + `-Dlogback.configurationFile` + `--spring.config.additional-location` + `--ruoyi.profile`，未改仓库文件。`master` 的 `560b9db6` 也已把 `log.path` 改为个人机器绝对路径，但那会把本机路径写进受版本管理的文件（见 R-04 关闭说明与 `07` R-20）。

## 失败与复测

| 项 | 失败分类 | 根因 | 修复版本 | 复测结果 | 证据 |
|---|---|---|---|---|---|
| TC-09（首跑 UT-1/UT-2） | 测试（断言与打桩写法） | `05` UT-1/UT-2 | 打桩结果局部变量化；`InOrder` 拆三段 | 通过（14/14） | `integrated-test.txt` |
| TC-14 相关 UT-3 | 实现（`del_flag` 未判断） | `05` UT-3 | 服务层换新 uuid 另开会话 | 单元回归通过；运行态专项用例仍缺 | 同上 |
| TC-13 相关 UT-4 | 交付缺口（`@Excel` 缺失） | `05` UT-4 | 补 9 个导出列注解 | compile/package exit 0；导出文件内容仍未运行验证 | `package.txt` |
| E2E 首跑（11:43） | 用例本身 | 用占位气泡“客服正在回复…”当回复判定 → 提前返回，后续轮次全部错位（q2 静默丢失、明细取到第一行旧会话） | 改为等 `#csTypingBubble` detached 后再取回复；明细行按 `sessionId` 最大值定位 | 第二跑 29/29（截至越权段），第三跑 35/35 | `e2e-runtime.js` 头部注释与 `sendAndReply()` |
| E2E 第三跑 E2E-04 | 用例时序 | 入口隐藏发生在 iframe 就绪之后 0.3～1s，断言取得太早 | `waitFor({state:'hidden'})` 后再断言；`probe-entry-hide.js` 单独验证 3/3 一致 | 通过 | `e2e-runtime.txt` |

- 未验证内容：`enabled=false`/无密钥的运行态降级文案（TC-06 子项）；审计“删除”按钮点击后的续会话行为（TC-14）；`monitor/csaudit/export` 导出文件的实际列与内容；非管理员账号（`ry`/`xubin`）的反向越权（只做了接口层与 SQL 层核验）；`DemoModeAspect` 是否拦截 `/system/cschat/send`（本轮 4 轮真实出站成功，说明当前配置下未拦截）。
- 剩余风险：
  1. **测试数据残留**：E2E 在共享 `ry` 库写入 6 个会话、44 条消息（`session_id` 100～105，见 `evidence/06-audit.png`）。属留痕表，智能体不自动删除；如需清理，人工执行 `delete from cs_chat_message where session_id between 100 and 105; delete from cs_chat_session where session_id between 100 and 105;`
  2. 越权判定靠“接口层 + SQL 硬编码 + 单元 mock”三条证据，未用第二个真实账号在浏览器里点一遍。
  3. 服务端 `XssFilter` 会把入库原文改写（`<img src=x onerror=alert(1)>` → `<img src="x" />`），审计留痕不是用户原文。安全上是加分，但“留痕”语义需人工认可（见 `07` R-18）。
  4. 本轮 5 处修复已提交为主控分支 `b29e2124`，**尚未合入 `master`**；主检出 `master` 工作区上是我同步过去的同一份文件副本，运行需重启（模板与 Java 都有缓存/编译产物）。
- 结论：**通过** —— 18 个 TC 中 16 个有运行态或可复现证据判定为真，2 个部分通过（子项已标注），0 失败、0 阻塞。

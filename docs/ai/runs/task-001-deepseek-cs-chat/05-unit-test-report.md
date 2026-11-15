# 单元测试报告：task-001-deepseek-cs-chat - 基于 DeepSeek 的客服对话框与留痕审计

- 基线/版本：`xubin/task-001-integration-2` @ `96cddb98`（工作树内含甲乙集成产出 + 主控 4 处集成修复，未提交）。11:08 起同一份代码已按层次本地提交：后端 `xubin/task-001-backend` @ `3de1b372`（含本报告全部被测类与其测试），前端 `xubin/task-001-front` @ `ff5e7319`；逐文件字节比对 30/30 一致，见 `evidence/branch-split.txt`
- 环境和工具版本：Apache Maven 3.6.3、JDK 21.0.11（语言级别 17）、JUnit 5 + Mockito（由 `spring-boot-starter-test` 提供）、`maven-surefire-plugin` 3.5.4
- 执行时间：2026-11-15 10:37（集成首跑：2 错误 + 1 失败）→ 10:41（修复后全绿）
- 关联 DEV/AC：DEV-06 → AC-03、AC-04、AC-05、AC-06、AC-07、AC-09、AC-12；TC-03、TC-05、TC-06、TC-07、TC-09、TC-11

## 执行结果

| 命令 | 退出码 | 通过 | 失败 | 错误 | 跳过 | 证据路径 |
|---|---:|---:|---:|---:|---:|---|
| `mvn -B -pl ruoyi-system -am test`（甲单独集成） | 0 | 6 | 0 | 0 | 0 | `evidence/jia-integrated-test.txt` |
| `mvn -B -pl ruoyi-system -am test`（甲乙全集成首跑） | 1 | 11 | 0 | 2 | 0 | 首轮输出被最终结果覆盖，缺陷逐条见下节 UT-1 |
| `mvn -B -pl ruoyi-system -am test`（修复后复跑） | 1 | 13 | 1 | 0 | 0 | 缺陷见下节 UT-2 |
| `mvn -B -pl ruoyi-system -am test`（**最终**） | 0 | **14** | 0 | 0 | 0 | `evidence/integrated-test.txt`、`evidence/TEST-com.ruoyi.system.service.impl.CsChatServiceImplTest.xml`、`evidence/TEST-com.ruoyi.system.service.client.DeepSeekClientTest.xml` |
| `mvn -B -pl ruoyi-system -am test`（11:22，对提交后的树复跑） | 0 | **14** | 0 | 0 | 0 | `surefire-reports`：`DeepSeekClientTest tests=6 failures=0 errors=0`、`CsChatServiceImplTest tests=8 failures=0 errors=0` |
| `mvn -B -pl ruoyi-system -am test`（12:08，5 处运行态修复后复跑） | 0 | **14** | 0 | 0 | 0 | `evidence/post-fix-unit-test.txt`（`Tests run: 14, Failures: 0, Errors: 0` + BUILD SUCCESS）；同批 `mvn -B -DskipTests package` exit 0 |
| `mvn -B -DskipTests compile`（全 6 模块，最终） | 0 | — | — | — | — | `evidence/integrated-compile.txt`（BUILD SUCCESS） |
| `mvn -B -DskipTests package`（最终） | 0 | — | — | — | — | `evidence/package.txt`（`ruoyi-admin/target/ruoyi-admin.jar`） |

## 逐用例证据

### `DeepSeekClientTest`（甲，6 个 —— TC-03、TC-07）

| 用例 | 结果 | 耗时 | 断言要点 |
|---|---|---:|---|
| `chatShouldPostBearerRequestToConfiguredUrl` | 通过 | 0.151s | 出站 URL = `{base-url}/chat/completions`，头含 `Authorization: Bearer`、`Content-Type: application/json`，体含 `model/messages/stream:false` |
| `chatShouldReturnContentWhenHttpSucceeds` | 通过 | — | 2xx 解析 `choices[0].message.content` + `model` + `usage.*_tokens`（AC-03） |
| `chatShouldReturnHttpErrorCodeWhenStatusNotSuccess` | 通过 | — | 401 → `errorCode=HTTP_401`、`success=false`、不抛异常（AC-06） |
| `chatShouldReturnParseErrorWhenChoicesMissing` | 通过 | — | 缺 `choices` → `errorCode=PARSE`（AC-06） |
| `chatShouldFallBackToConfiguredModelAndZeroTokensWhenBodyIncomplete` | 通过 | — | `usage/model` 缺失回落配置值与 0，无 NPE |
| `chatShouldReturnTimeoutWhenRequestTimeout` | 通过 | — | 超时 → `errorCode=TIMEOUT` 且 `costTime` 有值（AC-06） |

### `CsChatServiceImplTest`（乙，8 个 —— TC-05、TC-06、TC-09、TC-11）

| 用例 | 结果 | 耗时 | 断言要点 |
|---|---|---:|---|
| `testSendDisabled` | 通过 | 0.001s | `enabled=false` → `DISABLED`+“客服功能未启用”，不建会话/不落库/不出站 |
| `testSendNoKey` | 通过 | 0.001s | `apiKey` 空白 → `NO_KEY`，无副作用（AC-05） |
| `testSendEmptyInput` | 通过 | 0.001s | 空白内容 → `EMPTY_INPUT`，无副作用（AC-04） |
| `testSendTooLong` | 通过 | 0.474s | 超 `maxInputLength` → `TOO_LONG`，文案含字数上限 |
| `testSendBuildContextUsesRecentHistoryWindow` | 通过（修复后） | 0.013s | `ArgumentCaptor` 断言出站 = 1 system + 10 历史 + 1 本次 user，首 `system` 末 `user`，历史顺序与 mock 一致 |
| `testSendOtherUsersSessionRejected` | 通过 | 0.001s | 归属他人 → `ServiceException("无权访问该会话")`，不出站、不落库（AC-09） |
| `testSendSuccessPersistenceOrder` | 通过（修复后） | 0.004s | `InOrder` 建会话→查历史→落 user 行→**出站**→落 assistant 行→更新会话 + role/status/content 逐项断言（AC-07） |
| `testSendUpstreamFailureStillLogged` | 通过 | 0.006s | 失败仍落 assistant 行 `status='1'`+`errorMsg`+`costTime=123`，返回“客服响应超时，请稍后重试”（AC-06、AC-07） |

测试日志只输出 `errorCode/costTime/detail`，未出现请求头值或密钥明文（AC-13 静态扫描见 `evidence/static-checks.txt`）。

## 发现并修复的 3 个缺陷 + 1 处集成补强

| 编号 | 位置 | 现象 | 定性 | 最小修复 | 复测 |
|---|---|---|---|---|---|
| UT-1 | `CsChatServiceImplTest:140/179` | `UnfinishedStubbing`（2 errors） | **测试问题**：`when(...).thenReturn(okResult(...))` 的参数求值里嵌套了 `mock()`+`when()`，Mockito 禁止嵌套打桩 | 先把 `okResult(...)` 结果存入局部变量再打桩；断言语义不变 | 通过 |
| UT-2 | `CsChatServiceImplTest:190` | `VerificationInOrderFailure`：`chat` “wanted but not invoked”（1 failure） | **测试断言问题，实现顺序是对的**：断言用 `times(2)` 一次吃掉两条 `insertMessage` 后再要求 `chat` 出现在其后，与契约“两条落库之间夹一次出站”矛盾。先读 `CsChatServiceImpl:100-153` 逐行核对 ①~⑧ 顺序确认实现无偏差，才判定为断言缺陷 | 拆成 `insertMessage(user)` → `chat` → `insertMessage(assistant)` 三段 `InOrder`，各自独立 captor 断言 role/status/content | 通过；断言强度提高（今后若把出站挪出两次落库之间会真的失败） |
| UT-3 | `CsChatServiceImpl.resolveSession` | `del_flag='2'` 的会话仍可被继续写入 | **实现/契约缺口**：甲的 Mapper 未过滤 `del_flag`，乙的服务层未判断；直接给 SQL 加过滤会让“命中为空即新建同 uuid”撞 `uk_cs_session_uuid` | 服务层加分支（`DEL_FLAG_DELETED` 常量 + 一行注释）：命中且已删除 → 换新 uuid 另开会话，旧留痕保持不可变 | 通过，14/14 无回归 |
| UT-4 | `CsChatSession`（甲的 domain） | 无 `@Excel` 注解 → `monitor/csaudit/export` 会导出空表头 | **交付缺口**（AC-10 导出） | 按 `SysOperLog` 风格补 9 个导出列，字典字段用 `readConverterExp` | compile/package exit 0；导出内容仍需运行期验证 |

- 结论：**通过** —— 单元层 14/14，全工程 compile 与 package 均 exit 0
- 未验证项：接口级与 E2E 全部 TC（应用本地启动受阻，根因与影响见 `06-automation-test-report.md`）；需真实 `DEEPSEEK_API_KEY` 的成功对话用例；UT-3 新分支尚无专用单测
- 剩余风险：
  1. 单元层全部用 mock 替身，不能证明 Mapper XML 与真实库列匹配。已做的静态替代证据：`useGeneratedKeys/keProperty` 检查、`del_flag` 确在 `selectSessionVo`、`selectRecentMessages` 的“先 desc limit 再 asc”包裹写法、`selectMySessionList` 硬编码 `user_id + del_flag='0'` 在 `<if>` 之外。
  2. `send` 有意不加事务（避免出站 HTTP 长时间占用连接）：两次 insert 之间进程崩溃会留下“有 user 行无 assistant 行”的会话。留痕语义上可接受，但需人工认可。
  3. UT-3 属主控在乙交付后追加的行为，建议人工验收时把它并入 TC-14 一起复测。
  4. **本层证据的边界已被实测证明**：14/14 全绿的同时产品实际不可用 —— `cs-chat.js` 的空选择器异常（RT-1）让发送按钮从未绑定，Java 单测无论如何覆盖不到。项目无前端测试框架、pom 无 Node 插件（超本次范围），本轮以仓库外 Playwright harness 补位（`evidence/harness-cs-chat.js` + `evidence/e2e-runtime.js`），未进构建流水线，因此**改前端文件不会被任何自动门禁拦住**。

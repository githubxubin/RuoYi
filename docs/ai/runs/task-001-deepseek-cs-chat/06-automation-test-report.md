# 自动化测试报告：task-001-deepseek-cs-chat - 基于 DeepSeek 的客服对话框与留痕审计

- 基线/版本：`xubin/task-001-integration-2` @ `96cddb98`（未提交；工作树含甲乙产出 + 主控 4 处集成修复）
- 环境、测试数据和工具版本：macOS 25.2.0 / arm64、Maven 3.6.3、JDK 21.0.11（语言级别 17）、JUnit 5 + Mockito、远端共享 MySQL 实例上的 `ry` 库（本次已建 `cs_chat_session`/`cs_chat_message`，`sys_menu` 新增 2200～2204、2210 共 6 行；账号沿用库内既有 `admin`/`ry`/`xubin`）。凭据全程不入库、不入文档，仅用仓库外 `/tmp` 600 权限文件承载。
- 执行时间：2026-11-15 10:37 ～ 10:44
- 实际命令：`mvn -B -pl ruoyi-system -am test`、`mvn -B -DskipTests compile`、`mvn -B -DskipTests package`、`mysql --defaults-extra-file=/tmp/... -e "..."`（预检与执行后核验）、`git grep`/`grep` 静态系列、`git status --short --untracked-files=all`、`git diff --numstat`
- 机器报告目录：`ruoyi-system/target/surefire-reports/`（已复制进 `evidence/`）、`evidence/integrated-test.txt`、`evidence/integrated-compile.txt`、`evidence/package.txt`、`evidence/static-checks.txt`、`evidence/ddl-exec.txt`

| TC | 关联 AC | 状态 | 耗时 | 实际结果摘要 | 证据路径 | RCA/复测 |
|---|---|---|---:|---|---|---|
| TC-01 | AC-01 | 未执行 | — | 需应用启动后取未登录响应；本机启动受阻（见下节阻塞根因） | 待产出 | 环境阻塞，非代码缺陷 |
| TC-02 | AC-01、AC-02 | 未执行 | — | 浏览器手工项，已列入人工验收清单 | 待产出 | — |
| TC-03 | AC-03 | **通过** | 0.151s | `chatShouldPostBearerRequestToConfiguredUrl` 断言 URL/头/请求体形态正确 | `evidence/TEST-...DeepSeekClientTest.xml` | 首跑无失败 |
| TC-04 | AC-03 | **阻塞** | — | 成功对话需真实 `DEEPSEEK_API_KEY`，人工尚未提供 | — | 阻塞原因：缺外部密钥；提供后与 TC-08 同批复测 |
| TC-05 | AC-04 | 部分通过 | 0.475s | 单元层 `testSendEmptyInput`/`testSendTooLong` 通过（不落库不出站、中文文案正确）；curl 层未执行 | `evidence/TEST-...CsChatServiceImplTest.xml` | 单元层已复测通过 |
| TC-06 | AC-05 | 部分通过 | 0.002s | 单元层 `testSendDisabled`/`testSendNoKey` 通过；“手工启动确认降级”未执行 | 同上 | 同上 |
| TC-07 | AC-06 | **通过** | 3 项 | 非 2xx→`HTTP_401`、超时→`TIMEOUT`、解析失败→`PARSE`，三类均 `success=false` 且不抛异常 | `evidence/TEST-...DeepSeekClientTest.xml` | 首跑即通过 |
| TC-08 | AC-07 | **阻塞** | — | 需真实 key 的成功对话 + SQL 断言（两行留痕、`msg_count+2`、`title` 前缀） | — | 与 TC-04 同批，人工提供 key 后执行 |
| TC-09 | AC-07 | **通过** | 0.004s | `InOrder` 证明“落 user 行 → 出站 → 落 assistant 行 → 更新会话”的真实顺序 | `evidence/TEST-...CsChatServiceImplTest.xml` | 首跑因断言写法失败（UT-2），改断言后通过；实现侧未改动 |
| TC-10 | AC-08 | **通过** | — | `CsChatMessageMapper.xml` 语句统计 = 1 insert + 2 select，无 `<update>/<delete>`；接口无 update/delete 方法；审计列表页与明细页消息编辑/删除入口命中数 = 0 | `evidence/static-checks.txt` | — |
| TC-11 | AC-09 | **通过** | 0.001s | `testSendOtherUsersSessionRejected` 抛 `ServiceException("无权访问该会话")` 且 `verify(chat, never())`；另有 SQL 层硬编码 `user_id`（静态核对在 `<if>` 之外） | `evidence/TEST-...CsChatServiceImplTest.xml`、`.../CsChatSessionMapper.xml` | — |
| TC-12 | AC-09 | 未执行 | — | 双账号越权需运行态 | 待产出 | 环境阻塞 |
| TC-13 | AC-10 | 部分通过 | — | 注解与菜单数据走查通过：`monitor:csaudit:view/list/export/remove/detail` 与 `system:cschat:view` 与控制器注解逐条一致；库内 2200～2299 恰 6 行、父节点正确、`sys_role_menu` 无变更；`CsChatSession` 已补 `@Excel`（UT-4）。双角色（admin 正向 / ry 反向）运行验证未执行 | `evidence/ddl-exec.txt`、`evidence/static-checks.txt` | 导出内容需运行期复测 |
| TC-14 | AC-11 | 未执行 | — | 逻辑删除 curl + SQL 未执行；另主控新增 `del_flag='2'` 不可续写分支（UT-3）需在复测时一并覆盖 | 待产出 | 环境阻塞 + 新增行为待专用用例 |
| TC-15 | AC-12 | **通过** | — | `cs-chat.js`/`cschat/*.html`/`csaudit/*.html` 内 `innerHTML`/`eval(`/`new Function`/`th:utext` 命中 0；`escapeHtml` 定义并调用；本人明细页走 `th:text` 服务端转义；审计明细表 `escape: true` + 列 formatter 只返回固定字面量 | `evidence/static-checks.txt` | — |
| TC-16 | AC-12 | 未执行 | — | 浏览器控制台求值注入回显，属手工项 | 待产出 | 环境阻塞 |
| TC-17 | AC-13 | **通过** | — | `sk-`/口令/主机串在源码与文档命中 0；`api-key` 仅 `${DEEPSEEK_API_KEY:}` 占位；证据日志内无 `Authorization` 头值 | `evidence/static-checks.txt` | — |
| TC-18 | AC-14 | 部分通过 | — | `compile`/`package` exit 0；差异文件全部落在 DEV 允许清单（3 个既有文件为 pom/yml/index.html，均纯追加或授权内）；`include.html`、`ry-ui.js`、`common.js`、`ShiroConfig.java`、`application-druid.yml`、`sql/ry_20260319.sql` 命中 0。5 个既有页面手工冒烟未执行 | `evidence/integrated-compile.txt`、`evidence/static-checks.txt` | — |

## 汇总

| 总数 | 通过 | 部分通过 | 失败 | 阻塞 | 未执行 |
|---:|---:|---:|---:|---:|---:|
| 18 | 7 | 4 | 0 | 2 | 5 |

- 通过：TC-03、07、09、10、11、15、17
- 部分通过（自动化/静态子项已完成，运行态子项未执行）：TC-05、06、13、18
- 阻塞（缺外部条件）：TC-04、TC-08 —— 均需人工以环境变量注入 `DEEPSEEK_API_KEY`
- 未执行（需应用运行态或浏览器）：TC-01、02、12、14、16

## 运行态阻塞根因（新发现，非本次代码引入）

`java -jar ruoyi-admin/target/ruoyi-admin.jar --spring.config.additional-location=file:/tmp/ruoyi-verify-override.yml --server.port=8099` 在 Spring Boot 初始化 logback 阶段退出，端口未绑定：

```
ERROR ... RollingFileAppender[file_info] - Failed to create parent directories for [/home/ruoyi/logs/sys-info.log]
java.io.FileNotFoundException: /home/ruoyi/logs/sys-info.log (No such file or directory)
```

- 定性：**环境**问题。`logback.xml` 里的日志目录是 Linux 绝对路径 `/home/ruoyi/logs`，本机 macOS 无权/不便创建；同源的 `ruoyi.profile` 上传路径也是同类硬编码。与本次甲乙代码无关（基线代码同样无法在本机直接起）。
- 影响：R4（页面/接口）、R5（登录链路）与 5 个运行态 TC 全部未执行，AC-01/02/09/10/11/12 的运行态判定目前**只有单元层与静态层证据**。
- 人工可选的解除方式（任选其一，主控未擅自执行，因为都需要在仓库外或运行参数上做额外改动）：
  1. 在 Linux/Docker 环境（`docker` 里的 `ruoyi` 镜像或临时容器）跑同一个 jar，路径天然存在；
  2. 继续用仓库外配置：`--logging.config=file:/tmp/logback-spring.xml`（把 `logs` 指向可写目录）+ `-Druoyi.profile=/tmp/ruoyi-profile`，不改仓库任何文件；
  3. 由人工在 G2 之后临时创建 `/home/ruoyi/logs` 并授权（不推荐，属机器级改动）。

## 失败与复测

| TC | 失败分类 | 根因报告 | 修复版本 | 复测结果 | 证据 |
|---|---|---|---|---|---|
| TC-09（首跑 UT-1/UT-2） | **测试**（断言与打桩写法），非实现 | `05-unit-test-report.md` 的 UT-1/UT-2 逐条定位；实现顺序经逐行核对确认正确 | 局部变量替代嵌套打桩；`InOrder` 拆成三段 | 通过（14/14，exit 0） | `evidence/integrated-test.txt` |
| TC-14 相关 UT-3 | 实现（`del_flag` 未判断） | `05-unit-test-report.md` UT-3；`03-coding-plan.md` 编码过程决定 10:22 | 服务层换新 uuid 另开会话 | 单元全量回归通过；专项用例待补 | 同上 |
| TC-13 相关 UT-4 | 交付缺口（`@Excel` 缺失） | `05-unit-test-report.md` UT-4 | 补 9 个导出列注解 | compile/package exit 0；导出内容需运行期复测 | `evidence/package.txt` |

- 未验证内容：所有需要应用运行态与浏览器的判定（登录可见性、面板交互、多轮上下文真实效果、越权的 HTTP 层表现、导出文件内容、XSS 实际回显、既有 5 页面回归）；成功出站对话与 token/耗时留痕的真实数值；`del_flag='2'` 新分支。
- 剩余风险：
  1. **最高**：接口层与页面层零运行证据。单元与静态证据不足以判定 AC-01/02/10/11/12 端到端成立，尤其 MyBatis XML 与真实库列、Thymeleaf 模板片段名、Shiro 权限串与菜单 URL 的匹配只能靠启动后确认。
  2. 前端 `localStorage` 会话续用与面板 `layer` iframe 在真实浏览器里的行为未验证（AC-02 的“重开面板继续上一轮”）。
  3. `DemoModeAspect` 是否拦截 `/system/cschat/send` 仍未确认（原风险 R-2，需运行态）。
  4. 共享实例上已建的两张空表与 6 行菜单是**本次已落地的库内变更**，若最终决定不合并代码，需人工执行 `sql/20261115_cs_chat.sql` 末尾注释的回滚段。
- 结论：**有条件通过** —— 自动化可执行部分（单元 14/14 + 静态 4 项）全部通过且无失败用例；运行态与需密钥的用例分别因环境阻塞和缺外部密钥未执行，需人工决定是否解除阻塞后再进入 G3/G4。

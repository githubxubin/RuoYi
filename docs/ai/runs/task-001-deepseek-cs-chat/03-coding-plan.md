# 编码计划：task-001-deepseek-cs-chat - 基于 DeepSeek 的客服对话框与留痕审计

| DEV | 关联 AC | 修改目标 | 允许文件/目录 | 禁止范围 | 验证命令 | 负责人 | 状态 | 实际变更 |
|---|---|---|---|---|---|---|---|---|
| DEV-01 | AC-07、AC-08、AC-11、AC-13 | 增量 DDL + 菜单脚本；`CsChatSession`/`CsChatMessage` domain；两个 Mapper 接口与 XML | `sql/20261115_cs_chat.sql`；`ruoyi-system/src/main/java/com/ruoyi/system/domain/CsChatSession.java`；`.../domain/CsChatMessage.java`；`.../mapper/CsChatSessionMapper.java`；`.../mapper/CsChatMessageMapper.java`；`ruoyi-system/src/main/resources/mapper/system/CsChatSessionMapper.xml`；`.../CsChatMessageMapper.xml` | 不改 `sql/ry_20260319.sql`、`sql/quartz.sql`；不在 MessageMapper 写 `update`/`delete` | `mvn -B -DskipTests compile`；`grep -c "<update\|<delete" CsChatMessageMapper.xml` 应为 0 | 甲 | 已验证 | 12 个新文件已集成；MessageMapper.xml 实测 1 insert + 2 select、无 update/delete；`compile` exit 0；DDL 已在 `ry` 库执行（2 表 + 6 菜单，见 `evidence/ddl-exec.txt`）；遗留：`selectSessionByUuid` 未过滤 `del_flag`，改由 DEV-03 服务层处理 |
| DEV-02 | AC-03、AC-05、AC-06 | `DeepSeekProperties` + `DeepSeekResult` + `DeepSeekClient`（构造请求体、发送、超时/状态码/解析三类失败、提取内容与 token/model） | `ruoyi-system/src/main/java/com/ruoyi/system/config/DeepSeekProperties.java`；`.../system/service/client/DeepSeekClient.java`；`.../service/client/DeepSeekResult.java` | 不打印或使用 `apiKey` 明文；不新增第三方 http 依赖；不改 `ruoyi-common/.../http/HttpUtils.java` | `mvn -B -DskipTests compile`；DEV-06 单测 | 甲 | 已验证 | 4 个新文件已集成；`DeepSeekClientTest` 6 用例通过（`Tests run: 6, Failures: 0`）；超时分支改为 `HttpTimeoutException` + `isTimeout(Throwable)` 兜底，公开契约未变 |
| DEV-03 | AC-03、AC-04、AC-05、AC-06、AC-07、AC-09、AC-11 | 服务层：会话创建/归属校验/上下文裁剪/双行落库/失败行落库/计数更新；查询服务；`application.yml` 配置块 | `ruoyi-system/src/main/java/com/ruoyi/system/service/ICsChatService.java`；`.../service/ICsChatQueryService.java`；`.../service/impl/CsChatServiceImpl.java`；`.../service/impl/CsChatQueryServiceImpl.java`；`ruoyi-admin/src/main/resources/application.yml` | 不改 `application-druid.yml`；不在 yml 写真实密钥；不改 `include.html` | `mvn -B -DskipTests compile`；DEV-06 单测 | 乙 | 已验证 | 5 个文件已集成；`CsChatServiceImplTest` 8 用例通过（修 UT-1/UT-2 后）；`send` 无事务为有意设计已带注释；主控追加 `del_flag='2'` 分支（见 10:39 决定） |
| DEV-04 | AC-01、AC-02、AC-04、AC-12、AC-14 | 对话控制器 + 面板页 + 前端组件 + 框架页悬浮入口 | `ruoyi-admin/src/main/java/com/ruoyi/web/controller/system/CsChatController.java`；`ruoyi-admin/src/main/resources/templates/system/cschat/chat.html`；`.../static/ruoyi/js/cs-chat.js`；`.../static/ruoyi/css/cs-chat.css`；`.../templates/index.html`（仅追加） | 不改 `include.html`、`ry-ui.js`、`common.js`、`ShiroConfig`；`index.html` 内不改动既有公告与锁屏脚本 | `mvn -B -DskipTests compile`；`git diff --stat templates/index.html` 只含追加 | 乙 | 已验证 | 4 个文件已集成；`index.html` 实测 hunk `@@ -528,0 +529,45 @@` 纯追加 45 行、0 删除；`application.yml` hunk `@@ -153,0 +154,11 @@` 纯追加；控制器无 `userId` 入参、`send` 带 `@RepeatSubmit`、表单参数提交；**运行态已验证**（E2E 35 项：入口可见/面板对话/4 轮真实回复/续会话回放/XSS 纯文本/零异常）；集成后修 4 处运行态缺陷 RT-1～RT-4（`cs-chat.js` 空选择器抛异常导致发送按钮未绑定、入口遮挡输入区、查看历史退化成新窗口、回复期间输入被误清空），修复未提交 |
| DEV-05 | AC-09、AC-10、AC-11、AC-14 | 我的历史页 + 审计控制器/审计页/明细页 | `ruoyi-admin/src/main/java/com/ruoyi/web/controller/monitor/CsChatAuditController.java`；`templates/system/cschat/session.html`；`templates/system/cschat/detail.html`；`templates/monitor/csaudit/audit.html`；`templates/monitor/csaudit/detail.html` | 不改 `sql/ry_20260319.sql`（菜单只在增量脚本里）；不给消息加编辑/删除入口 | `mvn -B -DskipTests compile` | 乙 | 已验证 | 6 个文件（含 `CsChatSendResult` 与服务接口/实现的配套）已集成；审计明细页只读、无消息改删入口（TC-10 静态 + E2E-14c 运行态双重判定）；`escape: true` + 固定字面量 formatter；导出依赖的 `@Excel` 由主控补齐（R-02）；**运行态已验证列表/明细/列头/token 与耗时**（E2E-13/14/22/23/24）；集成后修 RT-5：`mmap.put("session")` 与 Thymeleaf 隐式 `session` 冲突导致明细跨会话列出全库消息、会话信息全空，改键名 `csSession` + 空标识返回空集；导出文件内容与非超管角色反向仍未验证 |
| DEV-06 | AC-03、AC-04、AC-05、AC-06、AC-07、AC-09 | 单元测试与测试依赖（TC-03/05/06/07/09/11） | `ruoyi-system/pom.xml`（仅新增 test scope 依赖，甲独占）；`ruoyi-system/src/test/java/com/ruoyi/system/service/client/DeepSeekClientTest.java`（甲）；`ruoyi-system/src/test/java/com/ruoyi/system/service/impl/CsChatServiceImplTest.java`（乙） | 不改运行期依赖与业务代码语义；不在测试里使用真实密钥或真实出站调用 | `mvn -B -pl ruoyi-system -am test` | 甲（pom + 客户端测试）+ 乙（服务层测试） | 已验证 | 14 用例全绿（甲 6 + 乙 8），exit 0；`ruoyi-system/pom.xml` 由甲加 test 依赖、主控加 surefire 3.5.4；首跑 3 个缺陷（UT-1/2/3）已修复并复测，详见 `05-unit-test-report.md` |

状态：待办 / 进行中 / 阻塞 / 已实现 / 已验证 / 退回修复。

## 共享契约

| 契约 | 已确认内容 | 唯一修改负责人 | 消费方 |
|---|---|---|---|
| 表 `cs_chat_session` 列 | `session_id, session_uuid, user_id, user_name, dept_name, title, status('0'/'1'), msg_count, last_message_time, del_flag('0'/'2'), create_by, create_time, update_by, update_time, remark` | DEV-01 | DEV-03、DEV-05 |
| 表 `cs_chat_message` 列 | `message_id, session_id, session_uuid, user_id, user_name, role('user'/'assistant'), content, status('0'/'1'), error_msg, model, prompt_tokens, completion_tokens, cost_time, ip_addr, create_by, create_time`（无 update/del 列） | DEV-01 | DEV-03、DEV-04、DEV-05 |
| `DeepSeekProperties` 键 | `deepseek.enabled, base-url, api-key, model, timeout-ms, max-history, max-input-length, system-prompt`（默认 true / `https://api.deepseek.com` / 空 / `deepseek-chat` / 30000 / 10 / 2000 / 内置客服人设） | DEV-02 | DEV-03、DEV-04、DEV-06 |
| 出站调用形态 | `POST {base-url}/chat/completions`，头 `Authorization: Bearer <key>`、`Content-Type: application/json`，体 `{model, messages:[...], stream:false}`；解析 `choices[0].message.content`、`model`、`usage.prompt_tokens`、`usage.completion_tokens` | DEV-02 | DEV-03、DEV-06 |
| HTTP 层 | JDK `java.net.http.HttpClient`；`HttpClient.newBuilder().connectTimeout(Duration.ofMillis(timeoutMs)).build()`，请求带 `.timeout(Duration.ofMillis(timeoutMs))`；提供 `setHttpClient(HttpClient)` 测试接缝 | DEV-02 | DEV-03、DEV-06 |
| 校验职责划分 | **服务层做全部受理前校验**（未启用、无密钥、空白、超长），**客户端只负责出站与解析**，避免同一规则两处实现 | DEV-03 | DEV-02、AC-04、AC-05、TC-05、TC-06 |
| 受理与留痕规则 | 校验失败（`EMPTY_INPUT/TOO_LONG/DISABLED/NO_KEY`）→ 不建会话、不落库、无出站调用；进入出站后无论成功或失败 → 必落 user 行 + assistant 行（失败行 `status='1'` 且写 `error_msg`、`cost_time`） | DEV-03 | AC-04、AC-05、AC-06、AC-07、TC-05、TC-06、TC-08、TC-09 |
| `errorCode` 取值与 UI 文案映射 | `DISABLED`→“客服功能未启用”；`NO_KEY`→“客服服务未配置，请联系管理员”；`EMPTY_INPUT`→“请输入咨询内容”；`TOO_LONG`→“咨询内容过长，单次最多 {maxInputLength} 字”；`HTTP_401`→“客服认证失败，请检查密钥配置”；`HTTP_429`→“客服请求过于频繁，请稍后再试”；`HTTP_{其他}`→“客服服务暂时不可用（HTTP {status}）”；`TIMEOUT`→“客服响应超时，请稍后重试”；`PARSE`→“客服响应解析失败”；`UNKNOWN`→“客服服务异常” | DEV-02（码值）/ DEV-03（文案） | AC-04、AC-05、AC-06、TC-05、TC-06、TC-07 |
| 会话标识 | 前端持有 `sessionUuid`（`UUID.randomUUID().toString()`，36 位）；服务端 `selectSessionByUuid` 命中且归属不符 → `ServiceException("无权访问该会话")`；命中为空 → 以该 uuid 为当前用户新建会话；前端不接触 `session_id` | DEV-03 | DEV-04、DEV-05、AC-09 |
| 越权规则 | `send/messages/mySessions/detail` 的身份一律取 `ShiroUtils.getUserId()`；`user_id` 不作为请求参数接收；`selectMySessionList` 的 SQL 硬编码 `user_id = #{userId}`，不写在 `<if>` 内 | DEV-01（SQL）/ DEV-03（校验） | DEV-04、DEV-05、DEV-06、AC-09 |
| 权限串与菜单 | `system:cschat:view`（我的对话记录，父=系统管理 1）；`monitor:csaudit:view/list/export/remove`（审计，父=系统监控 2）；`menu_id` 使用 **2200～2299 空闲段**（实测该库 `max(menu_id)=1061`，`>=2200` 为 0 行）；默认不插 `sys_role_menu`（超管走代码放行） | DEV-01 | DEV-04、DEV-05 |
| 前端渲染 | 消息一律经 `escapeHtml`/`jQuery.text()` 输出；`\n`→`<br>` 只发生在转义之后；不引入 Markdown 库；不使用 `innerHTML`/`eval` | DEV-04 | DEV-05、AC-12 |

### 跨边界 Java 签名（甲乙唯一真源，任何一方不得单方面改动；需变更时先报主控，由主控更新本节并通知对方）

```java
/* ========== 甲（DEV-01）产出，乙按此消费 ========== */
package com.ruoyi.system.domain;                       // 均 extends com.ruoyi.common.core.domain.BaseEntity
public class CsChatSession extends BaseEntity {        // getter/setter 齐全，风格照抄 SysNotice（无 Lombok）
    private Long sessionId; private String sessionUuid; private Long userId; private String userName;
    private String deptName; private String title; private String status; private Integer msgCount;
    private Date lastMessageTime; private String delFlag;
}
public class CsChatMessage extends BaseEntity {
    private Long messageId; private Long sessionId; private String sessionUuid; private Long userId;
    private String userName; private String role; private String content; private String status;
    private String errorMsg; private String model; private Integer promptTokens; private Integer completionTokens;
    private Long costTime; private String ipAddr;
}

package com.ruoyi.system.mapper;
public interface CsChatSessionMapper {
    CsChatSession selectSessionByUuid(String sessionUuid);
    List<CsChatSession> selectSessionList(CsChatSession session);      // 审计：全部用户；userName like + params.beginTime/endTime + delFlag 条件
    List<CsChatSession> selectMySessionList(CsChatSession session);    // 硬编码 user_id=#{userId} AND del_flag='0'，按 last_message_time desc
    int insertSession(CsChatSession session);
    int updateSessionOnMessage(CsChatSession session);                 // msg_count/last_message_time/title/update_by/update_time
    int deleteSessionByIds(String[] sessionIds);                       // update ... set del_flag='2'
}
public interface CsChatMessageMapper {
    int insertMessage(CsChatMessage message);
    List<CsChatMessage> selectMessageList(CsChatMessage message);      // 明细：按 session_id/session_uuid 过滤，message_id asc
    List<CsChatMessage> selectRecentMessages(@Param("sessionId") Long sessionId, @Param("limit") int limit);
    // 必须返回“最近 limit 条且按 message_id 升序”：
    // select * from (select ... where session_id=#{sessionId} order by message_id desc limit #{limit}) t order by message_id asc
}

/* ========== 甲（DEV-02）产出，乙按此消费 ========== */
package com.ruoyi.system.config;
@Component @ConfigurationProperties(prefix = "deepseek")
public class DeepSeekProperties {                      // 实例字段 + 实例 getter/setter，风格照 DruidProperties
    boolean enabled = true; String baseUrl = "https://api.deepseek.com"; String apiKey = "";
    String model = "deepseek-chat"; long timeoutMs = 30000L; int maxHistory = 10;
    int maxInputLength = 2000; String systemPrompt = "你是企业内部客服助手……";
}

package com.ruoyi.system.service.client;
public class DeepSeekMessage {                         // 轻量出站消息载体，不依赖 DEV-01 的 domain
    public DeepSeekMessage() {}
    public DeepSeekMessage(String role, String content);
    String getRole(); void setRole(String role); String getContent(); void setContent(String content);
}
public class DeepSeekResult {
    static DeepSeekResult ok(String content, String model, int promptTokens, int completionTokens, long costTime);
    static DeepSeekResult fail(String errorCode, String errorMessage, long costTime);
    boolean isSuccess(); String getContent(); String getModel(); int getPromptTokens();
    int getCompletionTokens(); long getCostTime(); String getErrorCode(); String getErrorMessage();
}
@Component
public class DeepSeekClient {
    public DeepSeekClient(DeepSeekProperties properties);              // 内部 build HttpClient
    public void setHttpClient(HttpClient httpClient);                  // 测试接缝（DEV-06 用）
    /** 纯出站：不做业务校验；异常全部内部消化为 fail(...)，不向调用方抛出 */
    public DeepSeekResult chat(List<DeepSeekMessage> messages);
}

/* ========== 乙（DEV-03）产出，DEV-04/05 消费 ========== */
package com.ruoyi.system.domain;
public class CsChatSendResult {                        // 普通 POJO，不 extends BaseEntity
    String sessionUuid; Long messageId; String replyContent; String model;
    long costTime; int promptTokens; int completionTokens;
    boolean success; String errorCode; String errorMessage;
}
package com.ruoyi.system.service;
public interface ICsChatService {
    /** 受理一次提问：校验 → 建/复用会话 → 落 user 行 → 出站 → 落 assistant 行 → 更新会话计数。
     *  userId/userName/deptName/ipAddr 必须由调用方从 Shiro 取值传入，绝不来自请求参数。
     *  越权时抛 com.ruoyi.common.exception.ServiceException("无权访问该会话")。 */
    CsChatSendResult send(String sessionUuid, String content, Long userId, String userName, String deptName, String ipAddr);
    /** 本人会话消息明细；归属不符抛 ServiceException("无权访问该会话") */
    List<CsChatMessage> listMessages(String sessionUuid, Long userId);
}
public interface ICsChatQueryService {
    List<CsChatSession> selectMySessionList(CsChatSession session);
    List<CsChatSession> selectAuditSessionList(CsChatSession session);
    List<CsChatMessage> selectAuditMessageList(CsChatMessage message);
    CsChatSession selectSessionByUuid(String sessionUuid);
    int deleteSessionByIds(String ids);                // 逻辑删除，入参为 session_id 逗号串
}
```

服务层 `send` 的固定执行顺序（TC-09 按此断言）：① 四项受理前校验（`enabled`→`DISABLED`、`apiKey` 空白→`NO_KEY`、`trim(content)` 空白→`EMPTY_INPUT`、长度>`maxInputLength`→`TOO_LONG`，命中即 return，不落库不出站）② `selectSessionByUuid` → 归属校验/新建 ③ `selectRecentMessages(sessionId, maxHistory)` ④ 组 `messages` = `system` + 历史 ⑤ `insertMessage(user 行, status='0')` ⑥ `deepSeekClient.chat(messages)` ⑦ `insertMessage(assistant 行, status=成功'0'/失败'1')` ⑧ `updateSessionOnMessage`（`msgCount+2`、`lastMessageTime`、首条提问前 50 字作 `title`）。

## 编码过程决定

| 时间 | DEV | 问题或偏差 | 决定 | 影响的 AC/TC |
|---|---|---|---|---|
| 2026-11-15 09:40 | DEV-05 | 审计入口最初拟挂在“系统管理”用 `system:` 前缀 | 改挂“系统监控”，与操作日志同级并使用 `monitor:csaudit:*`，控制器进 `web/controller/monitor` | AC-10、TC-13 |
| 2026-11-15 09:40 | DEV-02/03 | `DeepSeekProperties` 若按先例放 `ruoyi-framework/config/properties`，则 `ruoyi-system` 内的客户端读不到（依赖方向为 framework → system） | 放在 `com.ruoyi.system.config.DeepSeekProperties`，为分层先例的有意偏离 | AC-05、AC-06 |
| 2026-11-15 09:40 | DEV-03 | 既有 `HttpUtils.sendPost` 基于 `HttpURLConnection`，读超时与错误码分支不便 | 用 JDK `java.net.http.HttpClient`，零新增依赖且可注入 mock | AC-06、TC-07 |
| 2026-11-15 09:56 | DEV-02/03 | 原计划把空白/超长/未启用校验放客户端，会导致“先建会话再报错”的脏数据且规则两处实现 | 校验全部上移到服务层；客户端只做出站与解析；校验失败一律不建会话、不落库 | AC-04、AC-05、TC-05、TC-06、TC-07 |
| 2026-11-15 09:56 | DEV-02 | 客户端入参若复用 `CsChatMessage`（DEV-01 产物），甲乙两轨无法独立成模 | 客户端定义自有 `DeepSeekMessage{role,content}`，DEV-02 对 DEV-01 零依赖，两轨可真并行 | AC-03、TC-03 |
| 2026-11-15 09:56 | DEV-01 | 目标库实测 `max(menu_id)=1061`、`menu_id>=2200` 空闲；`sys_role_menu` 中 role_id=1 无行而超管走代码放行 | 菜单固定用 2200～2299 段；默认不插 `sys_role_menu`，非管理员由人工在角色管理授权 | AC-10、TC-13 |
| 2026-11-15 10:21 | DEV-01 | 目标库 `sys_menu` 实际为 16 列（`url/target/menu_type/visible/is_refresh`），不是 RuoYi-Vue 的 `path/component/is_frame/is_cache` | 菜单 INSERT 按 16 列序书写并经 `information_schema` 复核后执行，执行结果恰 6 行且类型/父节点正确 | AC-10、TC-13 |
| 2026-11-15 10:22 | DEV-01/03 | `selectSessionByUuid` 不加 `del_flag` 过滤，逻辑删除的会话仍可被继续写入；若改为过滤，服务层“命中为空即按同 uuid 新建”会撞 `uk_cs_session_uuid` 唯一键 | **保留甲的 Mapper 不过滤**（改动会引入唯一键冲突），由 DEV-03 在 `send` 第 3 步判定：命中会话且 `del_flag='2'` 时视为不可继续，改用新 `UUID` 新建会话并在响应里回传新 `sessionUuid`（前端已有“成功后写回 localStorage”逻辑，故旧审计数据保持不可变且面板不卡死） | AC-07、AC-11、TC-09、TC-14 |
| 2026-11-15 10:17 | DEV-06 | Maven 3.6.3 默认 surefire 2.12.4 无 JUnit5 provider，`mvn test` 静默跳过并假绿；根 pom 超出甲的写入范围 | 由主控在 `ruoyi-system/pom.xml` 固定 `maven-surefire-plugin` 3.5.4（不动根 pom，test 阶段生效、不进运行期产物） | AC-03、AC-06、TC-03、TC-07 |
| 2026-11-15 10:37 | DEV-06 | 集成首跑 `mvn -B -pl ruoyi-system -am test` 出现 2 errors + 1 failure：UT-1 `thenReturn(okResult(...))` 内嵌套 `mock()+when()` → `UnfinishedStubbing`；UT-2 `InOrder` 用 `times(2)` 一次吃掉两条 `insertMessage` 后再要求 `chat`，与契约“两条落库夹一次出站”矛盾 | 先逐行读 `CsChatServiceImpl:100-153` 确认**实现顺序正确**，判定为测试缺陷；打桩结果局部变量化、`InOrder` 拆成 insert(user)→chat→insert(assistant) 三段。断言强度提高，实现零改动 | TC-09、AC-07 |
| 2026-11-15 10:39 | DEV-03/01 | 落实 10:22 的决定：`resolveSession` 未判断 `del_flag='2'`，已删除会话可被续写；给 SQL 加过滤又会撞 `uk_cs_session_uuid` | 服务层新增 `DEL_FLAG_DELETED` 分支，命中已删除会话时换新 uuid 另开新会话，旧留痕不可变（甲的 Mapper 保持不动） | AC-11、AC-07、TC-14 |
| 2026-11-15 10:40 | DEV-01/05 | `CsChatSession` 无 `@Excel` 注解 → 审计导出会是空表头 | 主控按 `SysOperLog` 风格补 9 个导出列（`readConverterExp` 处理状态/删除标志字典） | AC-10、TC-13 |
| 2026-11-15 10:41 | 全局 | 用户要求切换快速收尾：停止创建 Agent、不再重复跑库脚本、运行态与需密钥用例分别标记未执行/阻塞 | 环节 4 只做单元与静态验证；`06`/`07` 如实记录 logback `/home/ruoyi/logs` 导致的应用启动阻塞与自审独立性缺口；停在人工门禁 | TC-01/02/04/08/12/14/16、AC-01/02/09/10/11/12/14 |
| 2026-11-15 11:05 | 全部（文件归属） | 用户判定本轮 Agent 创建方式有问题，自建了两个分支要求接管代码；这与 G1 已确认的“主控创建并调度甲乙”不同，属人工改派 | 按**层次**而非按甲乙角色切分归属：DEV-01～03、DEV-06 与 DEV-04/05 的控制器 + SQL/XML/pom/yml 共 22 文件 → `xubin/task-001-backend`（`3de1b372`）；DEV-04/05 的 5 个模板 + `cs-chat.js` + `cs-chat.css` + `index.html` 追加段共 8 文件 → `xubin/task-001-front`（`ff5e7319`）。原因：甲乙任务在同一文件上本来互相依赖（如 `index.html` 与控制器、模板与 `CsChatSendResult`），按角色切会把一个 DEV 拆到两个分支 | AC-01～14、全部 DEV |
| 2026-11-15 11:08 | DEV-04/06 | 用户自建 `agent-yi` 在乙的原工作树里留下两份与主控最终态不同的文件，并声称发现“双重转义/弹窗按钮缺陷” | 逐行核对判定该两项缺陷**不成立**（见 `07` R-13），按人工决定采用已实跑验证的最终态；后到文件与更早被否的 `del_flag` 下推变体一并归档到 `evidence/late-variants-not-adopted/`，随后删除 `worktree-agent-general-purpose-724df705`、`-7bf8939b` 两个工作树与分支 | TC-05、TC-11、AC-12 |
| 2026-11-15 11:43 | DEV-04 | 用户报障“点击发送没有反应”。浏览器层复现出 `Uncaught Error: Syntax error, unrecognized expression: #`、`#csChatSend` 无 click 事件、计数停在 `0/2000`、零出站 | `csAppendMsg` 无 id 时不再输出 `id` 属性、返回值不拼空选择器（RT-1）；单元层 14/14 抓不到，因项目无 JS 测试 | TC-02、AC-02、AC-04 |
| 2026-11-15 11:52 | DEV-04/05 | 真实浏览器跑通后又暴露 3 处仅运行态可见的缺陷：入口图标压在面板输入区（RT-2）、`top.$.modal.openTab` 因 `createMenuItem` 读顶层 `window.frameElement` 抛异常退化成新窗口（RT-3）、成功回调无条件清空输入框丢掉等待期间输入的下一个问题（RT-4） | 分别改为 `layer.open` 的 `success/end` 隐藏恢复入口、面板自身 `$.modal.openTab` + `window != top` 判定、仅当 `$content.val() == content` 时清空 | AC-01、AC-02、AC-04、TC-01/02/05 |
| 2026-11-15 12:02 | DEV-05 | 审计明细截图显示点开单会话却列出全库 28 条消息、顶部会话信息全空。根因是 `mmap.put("session", ...)` 与 Thymeleaf 隐式 `session`（HttpSession）同名，模板取不到模型属性 → 前端未带 `sessionUuid` → Mapper `<if>` 整段跳过（RT-5） | 键名改 `csSession`（模板 9 处同步）；`/messages` 在标识为空时返回空集；删除 `detail()` 中未被模板使用的全表查询 | AC-08、AC-10、TC-10/13 |
| 2026-11-15 12:10 | 全局 | 运行态阻塞（R-04）以仓库外 logback + 配置覆盖 + `--server.port=8099` 解除，真实 key 仅进程环境变量注入；E2E 35 项与 harness 17 项全绿后，DEV-04/05 状态由“已实现/部分验证”改为“已验证”，TC-01/02/04/08/12/15/16/18 由未执行/阻塞改为通过 | 修复未提交，等 G4；测试数据残留 5 会话约 40 条消息，清理 SQL 交人工执行 | AC-01～14、TC-01～18 |

# 任务简报：甲 — 客服对话数据层与 DeepSeek 出站客户端

## 0. 你的身份与环境

- 你是本次多智能体开发的**写入智能体甲**，在一个独立的 git worktree 中工作，主控稍后集成你的差异。
- 项目：RuoYi 4.8.3 **服务端渲染版**（Spring Boot 4.1.2 + Spring MVC + Thymeleaf + Shiro 3.0.1 + MyBatis + MySQL + fastjson2，Java 17）。模块依赖方向：`ruoyi-common ← ruoyi-system ← ruoyi-framework ← ruoyi-admin`。
- 任务编号：`task-001-deepseek-cs-chat`（基于 DeepSeek 的客服对话框 + 留痕审计）。
- 你只负责下面“允许写入范围”内的文件。**范围外的文件一律不得创建或修改**，包括 `application.yml`、任何 `templates/**`、任何 `ruoyi-admin/**`、`sql/ry_20260319.sql`。

## 1. 目标、非目标与关联编号

- 目标：交付客服对话的**数据库脚本 + 领域实体 + Mapper 接口/XML（DEV-01）**、**DeepSeek 出站客户端与配置（DEV-02）**、**`ruoyi-system` 首个测试基础设施与客户端单元测试（DEV-06 甲部分）**。
- 非目标：不写 service、controller、页面、静态资源；不写任何 `ruoyi-admin` 文件；不做真实出站调用；不加运行期新依赖。
- 关联：AC-03、AC-05、AC-06、AC-07、AC-08、AC-13；DEV-01、DEV-02、DEV-06；TC-07、TC-10、TC-17。

## 2. 必读的现有样板（先读再写，照抄风格）

1. `ruoyi-system/src/main/java/com/ruoyi/system/domain/SysNotice.java` — domain 风格：无 Lombok，纯 getter/setter，`ToStringBuilder` + `ToStringStyle.SHORT_PREFIX_STYLE`，类头 javadoc 中文。
2. `ruoyi-common/src/main/java/com/ruoyi/common/core/domain/BaseEntity.java` — 已提供 `createBy/createTime/updateBy/updateTime/remark/params`，**不要在子类重复这些字段**。
3. `ruoyi-system/src/main/java/com/ruoyi/system/mapper/SysNoticeMapper.java` — Mapper 接口风格。
4. `ruoyi-system/src/main/resources/mapper/system/SysNoticeMapper.xml` — XML 风格：`resultMap` 列对齐、`<sql id="...Vo">`、`<if>` 动态列、时间用 `sysdate()`。
5. `ruoyi-framework/src/main/java/com/ruoyi/framework/config/properties/DruidProperties.java` — `@ConfigurationProperties` 实例字段风格（**用它，不用 `RuoYiConfig` 的静态字段风格**）。
6. `ruoyi-common/src/main/java/com/ruoyi/common/utils/http/HttpUtils.java` — 仅了解现状，**不要修改、不要复用**。
7. `ruoyi-system/pom.xml` 与根 `pom.xml` — 依赖管理方式（`spring-boot-dependencies` BOM 已在根 pom `dependencyManagement` 导入）。

## 3. 允许写入范围（你独占）

```
sql/20261115_cs_chat.sql
ruoyi-system/src/main/java/com/ruoyi/system/domain/CsChatSession.java
ruoyi-system/src/main/java/com/ruoyi/system/domain/CsChatMessage.java
ruoyi-system/src/main/java/com/ruoyi/system/mapper/CsChatSessionMapper.java
ruoyi-system/src/main/java/com/ruoyi/system/mapper/CsChatMessageMapper.java
ruoyi-system/src/main/resources/mapper/system/CsChatSessionMapper.xml
ruoyi-system/src/main/resources/mapper/system/CsChatMessageMapper.xml
ruoyi-system/src/main/java/com/ruoyi/system/config/DeepSeekProperties.java
ruoyi-system/src/main/java/com/ruoyi/system/service/client/DeepSeekMessage.java
ruoyi-system/src/main/java/com/ruoyi/system/service/client/DeepSeekResult.java
ruoyi-system/src/main/java/com/ruoyi/system/service/client/DeepSeekClient.java
ruoyi-system/pom.xml                                                     （只加 test scope 依赖）
ruoyi-system/src/test/java/com/ruoyi/system/service/client/DeepSeekClientTest.java
```

## 4. DEV-01 详细要求

### 4.1 `sql/20261115_cs_chat.sql`

- 中文头注释说明用途、执行前提、幂等性；**不使用 `drop table`**（目标库是共享实例，禁止破坏性语句），建表用 `create table if not exists`。
- 表一 `cs_chat_session`（列名与顺序严格如下，`comment` 齐全）：
  `session_id bigint(20) not null auto_increment` 主键、`session_uuid varchar(64) not null`、`user_id bigint(20) not null`、`user_name varchar(50) default ''`、`dept_name varchar(50) default ''`、`title varchar(200) default ''`、`status char(1) default '0'`（0进行中 1已结束）、`msg_count int(6) default 0`、`last_message_time datetime`、`del_flag char(1) default '0'`（0存在 2删除）、`create_by varchar(64) default ''`、`create_time datetime`、`update_by varchar(64) default ''`、`update_time datetime`、`remark varchar(500) default ''`。
  约束与索引：`unique key uk_cs_session_uuid (session_uuid)`、`key idx_cs_session_user (user_id, last_message_time)`、`key idx_cs_session_del (del_flag)`；`engine=innodb auto_increment=100 comment='客服对话会话表'`。
- 表二 `cs_chat_message`：
  `message_id bigint(20) not null auto_increment` 主键、`session_id bigint(20) not null`、`session_uuid varchar(64) default ''`、`user_id bigint(20) not null`、`user_name varchar(50) default ''`、`role varchar(16) not null`（user/assistant）、`content text`、`status char(1) default '0'`（0成功 1失败）、`error_msg varchar(500) default ''`、`model varchar(64) default ''`、`prompt_tokens int(11) default 0`、`completion_tokens int(11) default 0`、`cost_time bigint(20) default 0`、`ip_addr varchar(128) default ''`、`create_by varchar(64) default ''`、`create_time datetime`。
  **不要 `update_by/update_time/del_flag` 列**（留痕表只追加）。索引：`key idx_cs_msg_session (session_id, message_id)`、`key idx_cs_msg_user_time (user_id, create_time)`、`key idx_cs_msg_uuid (session_uuid)`；`engine=innodb auto_increment=100 comment='客服对话消息留痕表'`。
- 菜单插入（**`menu_id` 只能用 2200～2299 段；实测目标库 `max(menu_id)=1061`、该段空闲**）：列序完全照抄 `sql/ry_20260319.sql` 的 `insert into sys_menu values(...)` 写法。需要：
  - `2200` 菜单「客服对话审计」，父 `2`（系统监控），`url='/monitor/csaudit'`，`menu_type='C'`，`perms='monitor:csaudit:view'`，图标 `fa fa-comments-o`，排序 10。
  - `2201`～`2204` 按钮（父 2200，`menu_type='F'`）：查询 `monitor:csaudit:list`、删除 `monitor:csaudit:remove`、导出 `monitor:csaudit:export`、明细 `monitor:csaudit:detail`。
  - `2210` 菜单「我的对话记录」，父 `1`（系统管理），`url='/system/cschat/history'`，`menu_type='C'`，`perms='system:cschat:view'`，图标 `fa fa-history`，排序 12。
  - **不要插 `sys_role_menu`**：该库超管（role_id=1）在 `sys_role_menu` 无行且代码直接放行 `*:*:*`（证据 `ruoyi-framework/.../shiro/realm/UserRealm.java:66-69`、`ruoyi-system/.../impl/SysMenuServiceImpl.java:54-60`）。脚本末尾提供一段**注释掉的**授权示例（给 role_id=2 授权）并注明由人工按需启用。
- 最后提供注释形式的回滚段：`-- drop table ...` / `-- delete from sys_menu where menu_id between 2200 and 2299;`，整段用 `--` 注释，确保不会被误执行。

### 4.2 domain 两个类

字段与 XML resultMap 一一对应（`camelCase` ↔ `snake_case`），类型：`Long sessionId/messageId/userId`、`Integer msgCount/promptTokens/completionTokens`、`Long costTime`、`Date lastMessageTime`、其余 `String`。每个字段一行中文块注释。`CsChatMessage` 不要加 `params` 相关自定义逻辑。

### 4.3 Mapper 接口与 XML（签名不得改动）

```java
public interface CsChatSessionMapper {
    CsChatSession selectSessionByUuid(String sessionUuid);
    List<CsChatSession> selectSessionList(CsChatSession session);      // 审计：全部用户；userName like + params.beginTime/endTime 范围 + delFlag 条件
    List<CsChatSession> selectMySessionList(CsChatSession session);    // 硬编码 user_id = #{userId} AND del_flag = '0'，按 last_message_time desc
    int insertSession(CsChatSession session);
    int updateSessionOnMessage(CsChatSession session);                 // 更新 msg_count、last_message_time、title（仅当原 title 为空）、update_by、update_time
    int deleteSessionByIds(String[] sessionIds);                       // update cs_chat_session set del_flag='2' where session_id in (...)
}
public interface CsChatMessageMapper {
    int insertMessage(CsChatMessage message);
    List<CsChatMessage> selectMessageList(CsChatMessage message);      // 按 sessionId / sessionUuid / userId / role 条件过滤，message_id asc
    List<CsChatMessage> selectRecentMessages(@Param("sessionId") Long sessionId, @Param("limit") int limit);
}
```

硬性要求（会被独立审查逐条核对）：

1. `CsChatMessageMapper.xml` **只能有 `<insert>` 和 `<select>`，不得出现任何 `<update>` 或 `<delete>` 标签**（AC-08 留痕不可篡改）。
2. `selectMySessionList` 的 `where user_id = #{userId}` 必须在 `<if>` 之外硬编码，并且条件里带 `del_flag = '0'`。这是水平越权的最后一道防线，写成 `<if>` 即视为缺陷。
3. `selectRecentMessages` 必须返回「最近 limit 条、且按 `message_id` 升序」，写法：
   ```sql
   select * from (select ...从 cs_chat_message... where session_id = #{sessionId} order by message_id desc limit #{limit}) t order by t.message_id asc
   ```
4. `selectSessionList` 支持 `delFlag` 为空时默认只取 `del_flag='0'`；传 `delFlag='2'` 时只取已删除（审计页“显示已删除”开关用）。时间范围用 RuoYi 既有写法：`AND date_format(create_time,'%y%m%d') >= date_format(#{params.beginTime},'%y%m%d')`（配 `<if test="params.beginTime != null and params.beginTime != ''">`）。
5. XML `resultMap type` 用短名 `CsChatSession`/`CsChatMessage`（`typeAliasesPackage: com.ruoyi.**.domain` 已生效）。
6. `namespace` 为 `com.ruoyi.system.mapper.CsChatSessionMapper` / `CsChatMessageMapper`。

## 5. DEV-02 详细要求

```java
package com.ruoyi.system.config;
@Component
@ConfigurationProperties(prefix = "deepseek")
public class DeepSeekProperties { /* 实例字段 + 实例 getter/setter */ }
```
字段与默认值（**默认值必须写在字段初始化处，保证没有 yml 配置块也能启动**）：`enabled=true`、`baseUrl="https://api.deepseek.com"`、`apiKey=""`、`model="deepseek-chat"`、`timeoutMs=30000L`、`maxHistory=10`、`maxInputLength=2000`、`systemPrompt="你是企业内部业务系统的客服助手。请用简体中文，简洁、准确、礼貌地回答用户关于系统使用、功能和流程的问题。不确定的内容明确说明未知，不要编造。不要在对话中索取或复述密码、令牌、身份证号等敏感信息。"`。

```java
package com.ruoyi.system.service.client;
public class DeepSeekMessage {
    public DeepSeekMessage() {}
    public DeepSeekMessage(String role, String content) {...}
    // getRole/setRole/getContent/setContent
}
public class DeepSeekResult {
    public static DeepSeekResult ok(String content, String model, int promptTokens, int completionTokens, long costTime);
    public static DeepSeekResult fail(String errorCode, String errorMessage, long costTime);
    // isSuccess/getContent/getModel/getPromptTokens/getCompletionTokens/getCostTime/getErrorCode/getErrorMessage
}
@Component
public class DeepSeekClient {
    public DeepSeekClient(DeepSeekProperties properties) { this.properties = properties; this.httpClient = HttpClient.newBuilder().connectTimeout(Duration.ofMillis(properties.getTimeoutMs())).build(); }
    public void setHttpClient(HttpClient httpClient);          // 测试接缝
    public DeepSeekResult chat(List<DeepSeekMessage> messages); // 纯出站
}
```

`DeepSeekClient.chat` 的行为契约（**它不做任何业务校验：未启用、无密钥、空内容、超长都由主控/服务层拦在前面，不归你实现**）：

1. 用 fastjson2（`com.alibaba.fastjson2.JSON` / `JSONObject` / `JSONArray`）构造请求体：`{"model": properties.getModel(), "messages":[{"role":..,"content":..}], "stream": false}`。
2. 请求：`POST {baseUrl}/chat/completions`，头 `Content-Type: application/json`、`Accept: application/json`、`Authorization: Bearer {apiKey}`；`.timeout(Duration.ofMillis(properties.getTimeoutMs()))`。
3. 分支与 `errorCode`（严格取值，主控与测试依赖它）：
   - HTTP 状态 2xx 且能取到 `choices[0].message.content` → `ok(content, model, usage.prompt_tokens, usage.completion_tokens, costTime)`；`model` 优先取响应体的 `model`，缺失则取配置值；`usage` 缺失则 token 记 0。
   - HTTP 非 2xx → `fail("HTTP_" + status, <截断到 500 字符的响应体或状态说明>, costTime)`。
   - `HttpTimeoutException` 或 `TimeoutException` → `fail("TIMEOUT", "请求超时", costTime)`。
   - 2xx 但 JSON 解析异常/缺字段 → `fail("PARSE", "响应解析失败", costTime)`。
   - 其他异常（含 `InterruptedException`，捕获后 `Thread.currentThread().interrupt()`）→ `fail("UNKNOWN", <异常简述>, costTime)`。
4. **绝不向调用方抛异常**，全部转成 `fail(...)`。
5. `costTime` = 从发起请求到拿到结果/判定失败的毫秒数。
6. **安全红线（AC-13）**：日志与 `errorMessage` 中不得出现 `apiKey`、完整 `Authorization` 头、完整请求体；只允许状态码、截断后的响应体摘要、耗时。禁止 `System.out`。异常摘要不得包含密钥（拼接前先确认）。
7. 类上加 `private static final Logger log = LoggerFactory.getLogger(DeepSeekClient.class);`，出错只 `log.error` 一次，且信息不含密钥。

## 6. DEV-06（甲部分）测试基础设施与客户端单测

- 在 `ruoyi-system/pom.xml` 的 `<dependencies>` 追加**且仅追加**：
  ```xml
  <dependency>
      <groupId>org.springframework.boot</groupId>
      <artifactId>spring-boot-starter-test</artifactId>
      <scope>test</scope>
  </dependency>
  ```
  版本由根 pom 的 `spring-boot-dependencies` BOM 管理，**不要写 version**。不改其他任何依赖，不碰运行期依赖。
- `DeepSeekClientTest`（JUnit 5 + Mockito，`org.mockito.Mockito.mock/when/verify`）：
  - 用 `new DeepSeekProperties()` 构造（默认值即可，必要时改 `timeoutMs`/`model`），`client.setHttpClient(mockHttpClient)`。
  - mock `HttpResponse<String>`（泛型用 `HttpResponse` 原始类型 + `@SuppressWarnings` 或直接 mock `BodyHandler` 结果均可，以能编译为准）。
  - 必须覆盖 4 个用例（对应 TC-07）：① 200 + 正常体 → `isSuccess()` 且 `content/promptTokens/completionTokens/model` 正确、`costTime >= 0`；② 401 + 错误体 → `errorCode` 为 `"HTTP_401"`；③ `when(httpClient.send(any(), any(BodyHandler.class))).thenThrow(new HttpTimeoutException("timeout"))` → `errorCode` 为 `"TIMEOUT"`；④ 200 + `{}`（缺 choices）→ `errorCode` 为 `"PARSE"`。
  - 再加 1 个断言：用 `ArgumentCaptor<HttpRequest>` 捕获请求，断言 `hdr("Authorization")` 存在且以 `Bearer ` 开头（**不要把该头的值打印到任何输出或写进报告**），并断言 URI 等于 `baseUrl + "/chat/completions"`。
  - 断言四个用例都不抛异常。
- 测试数据不写任何真实密钥，用 `"sk-test-placeholder"` 这类明显假值即可；若你认为 `"sk-test-placeholder"` 会触发密钥扫描规则，改用 `"test-key-value"`。

## 7. 验证要求（必须实际执行并把命令与输出报告给主控）

1. `mvn -B -DskipTests compile` — 应 BUILD SUCCESS（你这一轨不依赖 service，理论可独立编译通过）。
2. `mvn -B -pl ruoyi-system -am test` — 你的 `DeepSeekClientTest` 应全绿。若 Maven 无法下载 `spring-boot-starter-test`（离线/网络受限），**不要反复重试**，把失败命令、退出码与关键报错原样报告给主控，并继续保证代码本身完整。
3. `grep -nE "<update|<delete" ruoyi-system/src/main/resources/mapper/system/CsChatMessageMapper.xml` — 应无输出（AC-08 证据）。
4. `git status --short` — 未跟踪/修改文件必须**全部落在第 3 节清单内**。

## 8. 禁止事项

- 禁止 `git commit`、`git push`、`git stash`、`git checkout`、`git reset`、创建分支。只写工作区文件。
- 禁止连接任何数据库、禁止执行你的 SQL（脚本只是交付物，执行由主控在人工授权下做）。
- 禁止修改第 3 节清单外的任何文件；禁止顺手重构、格式化无关文件、调整 import 顺序以外的既有代码。
- 禁止把任何真实主机、端口、账号、口令、API key 写入代码、注释、配置、日志、测试或报告。
- 代码注释保持最少，只写“为什么”，不写“做什么”。中文 javadoc 与项目风格一致。

## 9. 返回给主控的内容（结构化，不要贴大段代码）

1. 新增/修改文件清单（路径 + 一句话作用 + 行数）。
2. 第 7 节四条命令的**实际执行结果**：命令、退出码、关键输出摘要；未执行的写“未执行 + 原因”。
3. 与第 4/5/6 节契约的任何偏离点（若有，必须显式说明，不得静默改签名）。
4. 你识别到的风险或需要主控决定的问题（最多 5 条）。
5. 不要总结你没做的事为“已完成”。

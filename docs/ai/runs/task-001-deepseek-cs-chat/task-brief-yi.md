# 任务简报：乙 — 客服对话服务层、Web 控制器与页面（含框架页入口）

## 0. 你的身份与环境

- 你是本次多智能体开发的**写入智能体乙**，在一个独立的 git worktree 中工作，主控稍后集成你的差异。
- 项目：RuoYi 4.8.3 **服务端渲染版**（Spring Boot 4.1.2 + Spring MVC + Thymeleaf + Shiro 3.0.1 + MyBatis + MySQL，Java 17；前端 jQuery 3.7.1 + Bootstrap 3.4.1 + layer 3.7.0 + bootstrap-table 1.24.1，无前端构建链）。
- 任务编号：`task-001-deepseek-cs-chat`（基于 DeepSeek 的客服对话框 + 留痕审计）。
- **重要并行前提**：甲正在另一个 worktree 同时实现 `CsChatSession`/`CsChatMessage`/两个 Mapper/`DeepSeekProperties`/`DeepSeekClient`/`DeepSeekMessage`/`DeepSeekResult`。你的 worktree 里**这些文件不存在**，所以**你不要试图用 `mvn compile` 验证自己的代码，编译报错“找不到符号”是预期的**，不要因此改动设计或去创建甲的文件。严格按第 5 节的签名书写，集成时由主控统一编译并把错误清单回派给你。
- 你只负责下面“允许写入范围”内的文件。**范围外的文件一律不得创建或修改**，包括 `sql/**`、`ruoyi-system/src/main/java/com/ruoyi/system/domain/CsChat*.java`（除 `CsChatSendResult.java`）、`.../mapper/CsChat*`、`.../config/DeepSeekProperties.java`、`.../service/client/**`、`ruoyi-system/pom.xml`、`templates/include.html`、`static/ruoyi/js/ry-ui.js`、`static/ruoyi/js/common.js`、`ShiroConfig.java`。

## 1. 目标、非目标与关联编号

- 目标：交付**服务层（DEV-03）**、**对话控制器 + 客服面板页 + 框架页悬浮入口（DEV-04）**、**我的历史页 + 管理员审计控制器与页面（DEV-05）**、**服务层单元测试（DEV-06 乙部分）**。
- 非目标：不写 DDL/菜单脚本、不写 domain（除 `CsChatSendResult`）、不写 Mapper/XML、不写 HTTP 出站客户端、不加 Maven 依赖（甲负责 pom）、不做流式（SSE）输出。
- 关联：AC-01～AC-07、AC-09～AC-14；DEV-03、DEV-04、DEV-05、DEV-06；TC-02、TC-03、TC-04、TC-05、TC-06、TC-09、TC-11、TC-12、TC-15、TC-16。

## 2. 必读的现有样板（先读再写，照抄风格）

1. `ruoyi-admin/src/main/java/com/ruoyi/web/controller/system/SysNoticeController.java` — 控制器风格：`@Controller` + `prefix` 模板路径、`@RequiresPermissions`、`@Log`、`startPage()`+`getDataTable()`、`AjaxResult`、`@Validated`。
2. `ruoyi-admin/src/main/java/com/ruoyi/web/controller/monitor/SysOperlogController.java` — 审计类页面控制器（列表/明细/导出/删除），第 54-62 行是导出写法：`new ExcelUtil<T>(T.class).exportExcel(list, "标题")`。
3. `ruoyi-admin/src/main/resources/templates/system/notice/notice.html` 与 `add.html`、`view.html` — 列表页 `$.table.init` 与表单页结构（`th:replace="include :: header('xxx')"` / `include :: footer`）。
4. `ruoyi-admin/src/main/resources/templates/include.html` — 只用它的 `header(title)` / `footer` 片段，**不要修改该文件**。
5. `ruoyi-admin/src/main/resources/templates/index.html` — 框架页。重点看顶部公告面板那段：`top.layer.open({type:2, offset:'r', anim:'slideLeft', title:false, closeBtn:0, shade:[0.25,'#1a202c'], shadeClose:true, area:['600px','100%'], content:url, success:..., end:...})` 以及它如何在 `$('body', top.document)` 上挂悬浮关闭按钮、`end` 里移除。你的客服面板**复用同一交互形态**。
6. `ruoyi-common/src/main/java/com/ruoyi/common/core/controller/BaseController.java` — `startPage/getDataTable/success/error/toAjax/getLoginName`。
7. `ruoyi-common/src/main/java/com/ruoyi/common/utils/ShiroUtils.java` — `getUserId()/getLoginName()/getSysUser()/getIp()`；`SysUser.getDept()` 返回 `SysDept`（可能为 null）。
8. `ruoyi-common/src/main/java/com/ruoyi/common/exception/ServiceException.java` 与 `ruoyi-framework/src/main/java/com/ruoyi/framework/web/exception/GlobalExceptionHandler.java` 第 88-99 行 — `ServiceException` 在 ajax 请求下会返回 `AjaxResult.error(e.getMessage())`，这正是“无权访问该会话”需要的返回形态。
9. `ruoyi-system/src/main/java/com/ruoyi/system/service/ISysNoticeService.java` + `impl/SysNoticeServiceImpl.java` — service 接口/实现风格。
10. `ruoyi-common/src/main/java/com/ruoyi/common/annotation/RepeatSubmit.java`、`Log.java`、`enums/BusinessType.java`。

## 3. 允许写入范围（你独占）

```
ruoyi-system/src/main/java/com/ruoyi/system/domain/CsChatSendResult.java
ruoyi-system/src/main/java/com/ruoyi/system/service/ICsChatService.java
ruoyi-system/src/main/java/com/ruoyi/system/service/ICsChatQueryService.java
ruoyi-system/src/main/java/com/ruoyi/system/service/impl/CsChatServiceImpl.java
ruoyi-system/src/main/java/com/ruoyi/system/service/impl/CsChatQueryServiceImpl.java
ruoyi-admin/src/main/resources/application.yml                                    （只新增 deepseek 配置块）
ruoyi-admin/src/main/java/com/ruoyi/web/controller/system/CsChatController.java
ruoyi-admin/src/main/java/com/ruoyi/web/controller/monitor/CsChatAuditController.java
ruoyi-admin/src/main/resources/templates/system/cschat/chat.html
ruoyi-admin/src/main/resources/templates/system/cschat/session.html
ruoyi-admin/src/main/resources/templates/system/cschat/detail.html
ruoyi-admin/src/main/resources/templates/monitor/csaudit/audit.html
ruoyi-admin/src/main/resources/templates/monitor/csaudit/detail.html
ruoyi-admin/src/main/resources/static/ruoyi/js/cs-chat.js
ruoyi-admin/src/main/resources/static/ruoyi/css/cs-chat.css
ruoyi-admin/src/main/resources/templates/index.html                               （只做追加，见第 6 节）
ruoyi-system/src/test/java/com/ruoyi/system/service/impl/CsChatServiceImplTest.java
```

## 4. 接口与权限契约（不得自行改名）

| 方法 | 路径 | 权限 | 入参 | 返回 |
|---|---|---|---|---|
| GET | `/system/cschat/panel` | 仅登录（不加 `@RequiresPermissions`） | `sessionUuid`（可选） | 模板 `system/cschat/chat` |
| POST | `/system/cschat/send` | 仅登录 | 表单参数 `sessionUuid`、`content` | `AjaxResult`：成功 `success(data)`，`data` 含 `sessionUuid/replyContent/messageId/model/costTime/promptTokens/completionTokens`；失败 `error(中文 msg)` |
| POST | `/system/cschat/messages` | 仅登录 | 表单参数 `sessionUuid` | `AjaxResult.success(List<CsChatMessage>)` |
| GET | `/system/cschat/history` | `system:cschat:view` | — | 模板 `system/cschat/session` |
| POST | `/system/cschat/mySessions` | `system:cschat:view` | `pageNum/pageSize` + `params[beginTime]`/`params[endTime]` | `TableDataInfo` |
| GET | `/system/cschat/detail` | 仅登录 | `sessionUuid` | 模板 `system/cschat/detail`（先做归属校验） |
| GET | `/monitor/csaudit` | `monitor:csaudit:view` | — | 模板 `monitor/csaudit/audit` |
| POST | `/monitor/csaudit/list` | `monitor:csaudit:list` | `userName`、`params[beginTime]`、`params[endTime]`、`delFlag` | `TableDataInfo` |
| POST | `/monitor/csaudit/messages` | `monitor:csaudit:list` | `sessionUuid` | `TableDataInfo` |
| GET | `/monitor/csaudit/detail` | `monitor:csaudit:detail` | `sessionUuid` | 模板 `monitor/csaudit/detail` |
| POST | `/monitor/csaudit/export` | `monitor:csaudit:export` | 同 list | `AjaxResult`（`ExcelUtil`） |
| POST | `/monitor/csaudit/remove` | `monitor:csaudit:remove` + `@Log(title="客服对话审计", businessType=BusinessType.DELETE)` | `ids`（session_id 逗号串） | `AjaxResult` |

三条硬性安全规则（审查会逐条核对，违反按阻断问题处理）：

1. **控制器里绝对不接收 `userId` 请求参数**。用户身份一律 `ShiroUtils.getUserId()` / `getLoginName()` / `getIp()` / `getSysUser().getDept()`（dept 可能为 null，取 `deptName` 前要判空）。
2. `send` 与 `messages` 与 `detail` 都必须把 `ShiroUtils.getUserId()` 传给 service，由 service 做归属校验；控制器不得自行“查了再判断”绕过 service。
3. `send` 上加 `@RepeatSubmit`（防连点）。`CsChatMessage` 的 `content` 走表单参数提交，因而命中既有 `XssFilter`（`xss.urlPatterns` 已含 `/system/*` 与 `/monitor/*`）——**不要改成 JSON 请求体**，那会让既有 XSS 过滤失效。

## 5. 服务层契约与实现规则（DEV-03）

### 5.1 你要消费的甲侧类型（签名固定，按此写 import）

```java
import com.ruoyi.system.domain.CsChatSession;      // sessionId/sessionUuid/userId/userName/deptName/title/status/msgCount/lastMessageTime/delFlag
import com.ruoyi.system.domain.CsChatMessage;      // messageId/sessionId/sessionUuid/userId/userName/role/content/status/errorMsg/model/promptTokens/completionTokens/costTime/ipAddr（+BaseEntity 的 createBy/createTime）
import com.ruoyi.system.mapper.CsChatSessionMapper;// selectSessionByUuid / selectSessionList / selectMySessionList / insertSession / updateSessionOnMessage / deleteSessionByIds(String[])
import com.ruoyi.system.mapper.CsChatMessageMapper;// insertMessage / selectMessageList / selectRecentMessages(@Param sessionId, @Param limit)
import com.ruoyi.system.config.DeepSeekProperties; // isEnabled/getBaseUrl/getApiKey/getModel/getTimeoutMs/getMaxHistory/getMaxInputLength/getSystemPrompt
import com.ruoyi.system.service.client.DeepSeekClient;   // chat(List<DeepSeekMessage>) : DeepSeekResult
import com.ruoyi.system.service.client.DeepSeekMessage;  // new DeepSeekMessage(role, content)
import com.ruoyi.system.service.client.DeepSeekResult;   // isSuccess/getContent/getModel/getPromptTokens/getCompletionTokens/getCostTime/getErrorCode/getErrorMessage
```
`DeepSeekResult.getErrorCode()` 取值集合：`DISABLED`、`NO_KEY`、`EMPTY_INPUT`、`TOO_LONG`、`HTTP_{status}`、`TIMEOUT`、`PARSE`、`UNKNOWN`。

### 5.2 你要产出的签名（固定）

```java
package com.ruoyi.system.domain;
public class CsChatSendResult {   // 普通 POJO，不 extends BaseEntity；getter/setter 齐全
    private String sessionUuid; private Long messageId; private String replyContent; private String model;
    private long costTime; private int promptTokens; private int completionTokens;
    private boolean success; private String errorCode; private String errorMessage;
}

package com.ruoyi.system.service;
public interface ICsChatService {
    CsChatSendResult send(String sessionUuid, String content, Long userId, String userName, String deptName, String ipAddr);
    List<CsChatMessage> listMessages(String sessionUuid, Long userId);
}
public interface ICsChatQueryService {
    List<CsChatSession> selectMySessionList(CsChatSession session);
    List<CsChatSession> selectAuditSessionList(CsChatSession session);
    List<CsChatMessage> selectAuditMessageList(CsChatMessage message);
    CsChatSession selectSessionByUuid(String sessionUuid);
    int deleteSessionByIds(String ids);
}
```
`impl` 用 `@Service` + `@Autowired` 字段注入，事务只加在 `send` 上：`@Transactional` **不要加**（出站 HTTP 在事务内会长时间占用连接，这是有意的设计；落库靠两次独立 insert 保证，失败行也必须留下）。请在实现里用一行注释说明这个决定。

### 5.3 `CsChatServiceImpl.send` 的固定执行顺序（TC-09 按此断言，顺序不得调整）

1. `content = StringUtils.trim(content)`。
2. 受理前校验，命中即 `return fail(errorCode, 中文msg)`，**不建会话、不落库、不出站**：
   - `!properties.isEnabled()` → `DISABLED` / “客服功能未启用”
   - `StringUtils.isBlank(properties.getApiKey())` → `NO_KEY` / “客服服务未配置，请联系管理员”
   - `StringUtils.isBlank(content)` → `EMPTY_INPUT` / “请输入咨询内容”
   - `content.length() > properties.getMaxInputLength()` → `TOO_LONG` / “咨询内容过长，单次最多 {maxInputLength} 字”
3. 解析/创建会话：`sessionUuid` 空白 → `UUID.randomUUID().toString()` 并 `insertSession`（填 `userId/userName/deptName/title=""`、`status="0"`、`msgCount=0`、`createBy=userName`）。否则 `selectSessionByUuid`；命中且 `!session.getUserId().equals(userId)` → `throw new ServiceException("无权访问该会话")`；命中为空 → 以该 uuid 新建会话（不覆盖他人会话）。
4. `List<CsChatMessage> recent = messageMapper.selectRecentMessages(session.getSessionId(), properties.getMaxHistory())`。
5. 组装 `List<DeepSeekMessage> messages`：先 `new DeepSeekMessage("system", properties.getSystemPrompt())`，再把 `recent` 逐条按原 `role/content` 加入（`status='1'` 的失败历史行**不加入**上下文），最后 `new DeepSeekMessage("user", content)`。
6. 先落用户行：`insertMessage(role="user", status="0", content, sessionId, sessionUuid, userId, userName, ipAddr, createBy=userName)`，`costTime` 不填。
7. `DeepSeekResult r = deepSeekClient.chat(messages)`。
8. 落回复行：成功 → `role="assistant", status="0", content=r.getContent(), model=r.getModel(), promptTokens/completionTokens/costTime` 全填；失败 → `role="assistant", status="1", errorMsg=r.getErrorMessage()`（截断到 500）、`content=""`、`model=properties.getModel()`、`costTime=r.getCostTime()`。
9. `updateSessionOnMessage`：`msgCount = 原值 + 2`、`lastMessageTime = new Date()`、`title` 若原为空则取本次 `content` 前 50 字（超长截断加 `…`）、`updateBy=userName`。
10. 返回 `CsChatSendResult`：`sessionUuid`、`messageId`（assistant 行 id）、`success=r.isSuccess()`、成功时填 `replyContent/model/costTime/promptTokens/completionTokens`；失败时填 `errorCode` 与**中文** `errorMessage`（映射表见 5.2 前面第 2 步与下面 5.4）。

### 5.4 失败码 → 用户可读中文文案（在 service 侧集中实现，一处映射）

`HTTP_401`→“客服认证失败，请检查密钥配置”；`HTTP_429`→“客服请求过于频繁，请稍后再试”；其他 `HTTP_*`→“客服服务暂时不可用（HTTP {status}）”；`TIMEOUT`→“客服响应超时，请稍后重试”；`PARSE`→“客服响应解析失败”；`UNKNOWN`→“客服服务异常”。

### 5.5 `listMessages`

`selectSessionByUuid` → 不存在或归属不符分别抛 `ServiceException("会话不存在")` / `ServiceException("无权访问该会话")`；命中则用 `CsChatMessage` 条件（`sessionId`）调 `selectMessageList` 返回。`CsChatQueryServiceImpl` 只做查询转发与 `deleteSessionByIds(String ids)`（用 `Convert.toLongArray(ids)` 或 `Convert.toStrArray`，与 `SysNoticeServiceImpl.deleteNoticeByIds` 保持一致的写法）；**查询服务不做用户过滤，用户过滤靠 `selectMySessionList` 的 SQL 硬编码**。

## 6. 前端与框架页要求（DEV-04 / DEV-05）

### 6.1 `templates/index.html` — 只做追加

- 在 `<body>` 末尾、既有 `<script>` 块之后、`</body>` 之前追加：客服悬浮按钮 DOM + 一个 `<script>` 段 + 一处 `cs-chat.css` 的 `<link>`。
- **不得改动或删除既有公告面板、锁屏、皮肤、菜单加载相关代码**；不得调整既有 `<script>` 顺序。
- 按钮：`<a id="csChatEntry" ...>` 固定右下角（`position:fixed;right:22px;bottom:90px;z-index:19891099`），内含 `<i class="fa fa-comments-o">` 或头像图片；带 `title="在线客服"`。
- 点击调用 `top.csChatOpenPanel()` 或本地函数，用 `layer.open({type:2, offset:'r', area:['420px','100%'], title:false, closeBtn:0, shade:[0.25,'#1a202c'], shadeClose:true, content: ctx + 'system/cschat/panel'})`，`end` 回调清理挂出去的悬浮关闭按钮（照抄公告面板的 `success/end` 模式）。
- 只在框架页渲染入口：面板 iframe 内的页面不再挂按钮。

### 6.2 `templates/system/cschat/chat.html` + `static/ruoyi/js/cs-chat.js` + `static/ruoyi/css/cs-chat.css`

- 页面用 `include :: header('在线客服')` 与 `include :: footer`，再额外引入 `cs-chat.css`、`cs-chat.js`。
- 结构：头部标题栏（含“查看历史”链接跳 `/system/cschat/history`）、消息滚动区、底部输入区（`textarea` + 发送按钮 + 字数提示）。
- `sessionUuid` 存 `localStorage`（key 例如 `csChatSessionUuid`），实现“关掉面板再打开仍在同一会话”。
- 打开时：有 `sessionUuid` → `$.post(ctx+'system/cschat/messages',{sessionUuid})` 回显历史气泡；无则显示欢迎语气泡。
- 发送：`$.post(ctx+'system/cschat/send',{sessionUuid, content})`，`data.code!==30/warning` 判定按 RuoYi 的 `AjaxResult` 结构（成功 `code==0`/`WARN`…——请以 `ruoyi-common/.../AjaxResult.java` 的实际 `code` 常量为准来判断，不要凭记忆写 `code==1`）。**实现前先读 `AjaxResult.java` 和 `static/ruoyi/js/common.js` 里既有的成功/失败判定写法并照抄。**
- 发送中：禁用发送按钮 + 显示“客服正在回复…”占位气泡；`error` 回调与业务失败都要恢复按钮、**保留用户已输入文本不清空**（AC-04）。
- 成功后把返回的 `sessionUuid` 写回 `localStorage`（首次对话场景）。

### 6.3 XSS 渲染红线（AC-12，审查逐行核对）

- `cs-chat.js` 里必须有 `escapeHtml(str)` 函数（转义 `& < > " ' /`）。
- 所有消息内容、`title`、`userName` 输出到 DOM 时，**只能**用 `escapeHtml` 后的字符串，或 `$('<div>').text(v)`；`\n → <br>` 的替换必须发生在转义之后。
- 禁止 `$(...).html(消息原文)`、禁止 `innerHTML = 消息原文`、禁止 `eval`/`new Function`/`setTimeout(字符串)`。
- 该规则同样适用于 `session.html`、`detail.html`、`monitor/csaudit/detail.html`（审计页展示原始内容，是注入回显的高风险点）。

### 6.4 `session.html` / `monitor/csaudit/audit.html` / 两个 `detail.html`

- 列表用 `$.table.init({url, columns, ...})`，照抄 `templates/system/notice/notice.html` 与 `templates/monitor/operlog/operlog.html` 的写法（先读 `operlog.html`，它是最贴近审计页的样板：条件查询 + 时间范围 + 明细弹层 + 导出）。
- 审计页查询条件：用户名、开始/结束时间（`params[beginTime]`/`params[endTime]`，控件照抄 operlog）、`delFlag`（“显示已删除”下拉）、导出按钮 `$.export`、删除按钮走 `$.modal.confirm` + `$.operate.post`。
- 审计明细页：按 `message_id` 升序展示 `role/content/status/error_msg/model/token/cost_time/ip_addr/create_time`；失败行用红底标注；**只读**，不提供任何编辑/删除消息的入口（AC-08）。
- 我的历史页只列本人会话，点行进 `system/cschat/detail`。
- 页面 `shiro:has-permission` 标签用于按钮显隐，权限串用第 4 节表格里的值。

### 6.5 `application.yml`

在文件末尾新增（**不写任何真实密钥**）：
```yaml
# DeepSeek 客服对话配置
deepseek:
  enabled: true
  base-url: https://api.deepseek.com
  # 密钥只从环境变量读取，禁止写入代码、数据库、日志与文档
  api-key: ${DEEPSEEK_API_KEY:}
  model: deepseek-chat
  timeout-ms: 30000
  max-history: 10
  max-input-length: 2000
```
其余内容一行都不要改（`system-prompt` 由 `DeepSeekProperties` 的字段默认值提供，甲实现）。

## 7. 服务层单元测试（DEV-06 乙部分）

- 文件：`ruoyi-system/src/test/java/com/ruoyi/system/service/impl/CsChatServiceImplTest.java`，JUnit 5 + Mockito（依赖由甲在 `ruoyi-system/pom.xml` 添加；若你的 worktree 里没有该依赖，测试代码照样写完，不执行，报告给主控说明“待集成后执行”）。
- 用 `@ExtendWith(MockitoExtension.class)` + `@Mock` 两个 Mapper + `@Mock DeepSeekClient` + 真实 `new DeepSeekProperties()` 注入（`@InjectMocks` 若因构造器注入不便，可手动 `new CsChatServiceImpl()` + 反射/`ReflectionTestUtils.setField` 填充依赖）。
- 必须覆盖（对应 TC-03/05/06/09/11）：
  1. `DISABLED`（`enabled=false`）、`NO_KEY`（apiKey 空）、空白内容、超长内容四个用例 → 返回 `success=false` 且 `errorMessage` 为约定中文；`verify(messageMapper, never()).insertMessage(any())` 且 `verify(sessionMapper, never()).insertSession(any())` 且 `verify(deepSeekClient, never()).chat(any())`。
  2. 已有 12 条历史（6 user + 6 assistant）时 `maxHistory=10`：用 `ArgumentCaptor<List<DeepSeekMessage>>` 断言出站 `messages` = 1 条 system + 10 条历史（顺序与被 mock 的 `selectRecentMessages` 返回一致）+ 1 条本次 user；断言首条 role 为 `system`、末条 role 为 `user`。
  3. 会话归属他人（`selectSessionByUuid` 返回 `userId=1`，调用方传 2）→ `assertThrows(ServiceException.class, ...)`，异常 message 含“无权访问该会话”，且 `verify(deepSeekClient, never()).chat(any())`。
  4. 成功路径落库顺序：`InOrder` 断言 `insertSession?` → `selectRecentMessages` → `insertMessage(user)` → `chat` → `insertMessage(assistant)` → `updateSessionOnMessage`；断言两个 `insertMessage` 的 role 与 status。
  5. 出站失败（mock 返回 `fail("TIMEOUT","请求超时",123)`）→ 仍落 assistant 行且 `status="1"`、`errorMsg` 非空、`costTime=123`，`send` 返回 `success=false` 且中文 `errorMessage` 为“客服响应超时，请稍后重试”。

## 8. 禁止事项

- 禁止 `git commit`/`push`/`stash`/`checkout`/`reset`/建分支。只写工作区文件。
- 禁止创建或修改第 3 节清单外的文件；禁止为“让它能编译”而去补甲的类或改甲的签名。
- 禁止连接任何数据库、禁止执行 SQL。
- 禁止修改 `templates/include.html`、`ry-ui.js`、`common.js`、`ShiroConfig.java`、`application-druid.yml`。
- 禁止在代码/注释/模板/测试/报告中出现任何真实主机、端口、账号、口令、API key。
- 禁止引入新的第三方 JS/CSS 库或 Maven 依赖；不引入 Markdown 渲染库。
- 注释保持最少，只写“为什么”。

## 9. 返回给主控的内容（结构化，不要贴大段代码）

1. 新增/修改文件清单（路径 + 一句话作用 + 行数），并逐条确认是否落在第 3 节清单内。
2. `templates/index.html` 的改动是否**纯追加**（给出行号区间），以及你是否改到过既有代码（若有必须显式声明）。
3. 你实际执行过的检查命令与结果（可执行的只有 `grep`/`git status` 类；编译/测试预期失败，只需说明你未据此改设计）。
4. 自查清单逐条结论：`userId` 未从请求参数接收 / `send` 有 `@RepeatSubmit` / 表单参数而非 JSON / 所有消息渲染走 `escapeHtml` 或 `text()` / 无 `innerHTML` 拼接 / 审计明细无消息删改入口 / 事务未包住出站调用。
5. 与第 4/5 节契约的任何偏离（不得静默偏离）。
6. 需要主控或人工决定的问题（最多 5 条）。

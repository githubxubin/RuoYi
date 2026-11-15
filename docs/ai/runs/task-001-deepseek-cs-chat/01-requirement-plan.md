# 需求计划：task-001-deepseek-cs-chat - 基于 DeepSeek 的客服对话框与留痕审计

## 1. 输入与范围

- 原始需求及来源：用户 2026-11-15 通过 `$ali3-dev` 提出——“开发新的功能，基于 deepseek 的客服对话框功能，在用户登陆后，在页面可以点击客服头像进行对话 chat，需要有留痕审计的历史功能”。
- 目标：
  1. 在 RuoYi（Thymeleaf 版）已登录用户的框架页提供客服头像悬浮入口，点击后打开对话面板，可与基于 DeepSeek Chat Completions 的客服助手多轮对话。
  2. 每一次提问与每一次回复（含失败回复）都持久化为可检索的留痕记录，用户可查看本人历史会话，具备权限的管理员可审计全部用户的会话与消息明细并按条件筛选。
- 非目标：
  - 不做人工客服坐席接入、消息转人工、工单流转、知识库/RAG 检索。
  - 不做文件、图片上传与多模态输入。
  - 不做实时双向推送（WebSocket）、不做客服消息主动外发或离线通知。
  - 不改造现有 `sys_oper_log` 结构，不改 Shiro 认证方式。
  - 不在本期实现对话内容的删除与物理清理（留痕要求），仅实现会话逻辑删除。
  - 不做多语言、移动端 App 适配（面板在桌面端 iframe 内可用即可）。
- 用户/角色：
  - 普通已登录后台用户：使用客服对话、查看本人历史。
  - 具备 `monitor:csaudit:*` 权限的管理员：审计全部对话记录、导出。
  - 系统管理员/运维：配置 `DEEPSEEK_API_KEY`、执行 DDL 与菜单脚本。
- 前置条件：应用以 `application-druid.yml` 配置的 MySQL 正常启动；`DEEPSEEK_API_KEY` 由环境变量注入；出站网络可达 `https://api.deepseek.com`。
- 影响模块：`ruoyi-system`（domain/mapper/service/配置）、`ruoyi-admin`（controller/模板/静态资源/`application.yml`/框架页 `index.html`）、`sql`（增量脚本）。`ruoyi-framework`、`ruoyi-common` 预计不改（见 `02-implementation-plan.md` 第 2 节）。

## 2. 需求拆分

| REQ/UC | 用户可感知能力 | 优先级 | 依赖 | 状态 |
|---|---|---|---|---|
| UC-01 登录后全局客服入口 | 已登录用户在框架页看到客服头像悬浮按钮，点击展开/关闭对话面板 | P0 | 无 | 草案 |
| UC-02 与 DeepSeek 客服对话 | 输入问题得到客服回复，同一会话内可连续多轮并保留上下文 | P0 | UC-01、UC-03 | 草案 |
| UC-03 对话留痕（数据层） | 提问与回复（含失败）自动落库，记录人、时间、模型、token、耗时、IP | P0 | 无 | 草案 |
| UC-04 我的历史会话 | 用户分页查看本人历史会话列表与消息明细，可继续既有会话或新建会话 | P1 | UC-02、UC-03 | 草案 |
| UC-05 管理员审计 | 管理员按用户/时间/角色/关键词分页查询全部会话与消息，可导出，可逻辑删除会话 | P1 | UC-03、菜单权限 | 草案 |
| UC-06 可配置与可控失败 | 密钥、模型、超时、上下文条数、字数上限、开关走配置；未配置或调用失败时给出明确提示且不影响其他功能 | P0 | UC-02 | 草案 |

## 3. 验收标准

| AC | 关联 UC | 可观察、可断言的结果 | 验证方式 | 状态 |
|---|---|---|---|---|
| AC-01 | UC-01 | 登录后框架页存在客服悬浮按钮（`#csChatEntry`）；未登录状态直接请求 `GET /system/cschat/panel` 被 Shiro 重定向到 `/login`，且数据库不新增 `cs_chat_session`/`cs_chat_message` 记录 | TC-01（接口/手工）；TC-02（E2E/手工） | 草案 |
| AC-02 | UC-01 | 点击按钮以侧滑面板打开对话页，显示欢迎语、输入框与发送按钮；再次点击关闭按钮面板关闭且已输入内容在下一次打开时不丢失（同会话内） | TC-02（E2E/手工） | 草案 |
| AC-03 | UC-02 | 提交非空问题后面板按时间顺序出现用户气泡与客服气泡；出站 DeepSeek 请求 `messages` 数组为 `system` + 本会话最近 `deepseek.maxHistory` 条历史 + 本次新问题，`model` 取配置值 | TC-03（单元，断言请求体构造）；TC-04（E2E/手工） | 草案 |
| AC-04 | UC-02 | 输入为空白、长度超过 `deepseek.maxInputLength`、或存在进行中的请求时，前端提示且后端返回 `AjaxResult.error` 且 `msg` 指明具体原因；失败时用户已输入的文本不被清空 | TC-05（单元 + 接口） | 草案 |
| AC-05 | UC-02 / UC-06 | `deepseek.enabled=false` 或 `apiKey` 为空时，`POST /system/cschat/send` 返回失败且 `msg` 明确说明“客服未启用/未配置密钥”，应用可正常启动、其他菜单不受影响 | TC-06（接口/手工 + 单元） | 草案 |
| AC-06 | UC-02 / UC-06 | DeepSeek 返回非 2xx、超时（超过 `deepseek.timeoutMs`）、响应缺 `choices[0].message.content` 时，接口返回失败提示，且落库一条 `role='assistant', status='1'` 的消息，`error_msg` 有原因、`cost_time` 有值；不返回未定义内容 | TC-07（单元，mock HttpClient 三种分支） | 草案 |
| AC-07 | UC-03 | 每次成功对话在 `cs_chat_message` 新增 2 行（`role='user'` 与 `role='assistant'`），字段 `session_id/user_id/user_name/content/model/prompt_tokens/completion_tokens/cost_time/ip_addr/create_by/create_time` 均按契约填充；`cs_chat_session.msg_count` 与 `last_message_time` 同步更新 | TC-08（接口/SQL 断言，需真实 DB）；TC-09（单元，service 落库调用参数） | 草案 |
| AC-08 | UC-03 / UC-05 | 系统不提供消息物理删除或内容修改接口：`CsChatMessageMapper` 无 `update`/`delete` 语句，前端与控制器无对应入口 | TC-10（静态检查：mapper XML 与 controller 代码走查） | 草案 |
| AC-09 | UC-04 | 普通用户在“我的对话记录”只能看到本人会话；构造 `sessionId` 属于他人时，`GET /system/cschat/session/messages` 返回无权访问错误且不返回对方任何消息内容（水平越权防护） | TC-11（单元：归属校验分支）；TC-12（接口/手工，需两个账号） | 草案 |
| AC-10 | UC-05 | 具备 `monitor:csaudit:view` 的管理员可按用户名、时间范围、角色、关键词分页查询全部会话/消息并进入会话明细；不具备该权限的用户访问 `GET /monitor/csaudit` 返回未授权页 | TC-13（接口/手工 + `@RequiresPermissions` 走查） | 草案 |
| AC-11 | UC-05 | 管理员删除会话为逻辑删除（`del_flag='2'`），消息行保持原样；明细与列表默认过滤已删除会话，可通过条件显示 | TC-14（接口/SQL 断言，需真实 DB） | 草案 |
| AC-12 | UC-03 / UC-06 | 对话内容渲染到页面时经过 HTML 转义：在输入框提交 `<script>alert(1)</script>` 后，页面以文本形式显示该串且不执行脚本 | TC-15（代码走查，项目无 JS 测试框架）；TC-16（E2E/手工） | 草案 |
| AC-13 | UC-06 | `git grep` 全仓（代码、yml、SQL、docs、evidence）不存在以 `sk-` 开头的真实密钥串；`application.yml` 中密钥仅为 `${DEEPSEEK_API_KEY:}` 占位符 | TC-17（静态检查命令） | 草案 |
| AC-14 | 全部 | 新增代码不改变既有功能行为：`mvn -B -DskipTests compile` 通过，`include.html`/`footer` 片段、`ry-ui.js`、`ShiroConfig` 未被修改（`git diff --name-only` 断言） | TC-18（构建 + 差异范围走查） | 草案 |

## 4. 假设、疑点与决定

| ID | 内容 | 影响 | 建议 | 人工决定 |
|---|---|---|---|---|
| Q-01 | 回复形态：非流式一次性返回（实现简单、零新增依赖）vs SSE 流式打字机（体验好，需新增异步接口与前端流处理） | 改变后端接口形态、前端 JS 与 AC-03 的可观察结果 | 本期采用非流式 + 面板内 loading 提示；若要求打字机体验需追加需求 | **已定：非流式 + loading**（2026-11-15 G1） |
| Q-02 | “用户登陆后”是否指全部后台用户可用，还是仅特定角色 | 决定入口是否需要权限串 | 建议全部已登录用户可用（无 `@RequiresPermissions`，与 `notice/listTop` 同模式） | 待确认 |
| Q-03 | 本机 MySQL 3306 未监听，但 G1 后人工提供外部 MySQL 实例（`ry` 库已含 32 张基线表、`sys_user` 3 行、`cs_chat%` 0 张）；同机另有 18 个其他项目库，属共享实例 | 决定 G2/G3 证据强度：可实跑接口与 E2E | 人工授权在既有 `ry` 库执行本次增量脚本；主控只执行 `CREATE TABLE` + `sys_menu` 插入，禁止 `DROP`/`ALTER` 既有对象 | **已定：授权直接改 `ry`**（2026-11-15 09:52），执行纪律见 `00-run-plan.md` |
| Q-04 | 项目无测试框架，需要为 `ruoyi-system` 新增 `spring-boot-starter-test`（scope test）才能执行单元测试，可能触发 Maven 联网下载 | 决定是否满足 G2 单测证据要求 | 建议新增（仅 test scope，不入运行期） | **已定：允许**（2026-11-15 09:52） |
| Q-05 | 密钥与参数落点：`application.yml` + 环境变量 vs `sys_config` 参数配置表 | 影响密钥是否会出现在 UI 和 `sys_oper_log.oper_param` 中 | 建议密钥只走 yml/环境变量；系统提示词等非敏感参数也先留在 yml，避免 DB 明文与 UI 可见 | 待确认 |
| Q-06 | 审计菜单挂载位置：系统管理下 vs 系统监控下（与操作日志同级） | 只影响 `sys_menu` 父节点与运维习惯 | 建议挂“系统监控”，与“操作日志/登录日志”同级 | 待确认 |
| Q-07 | 出站模型名以开放平台当前列表为准（社区资料给出 `deepseek-chat`/`deepseek-reasoner`，另有出现新别名的资料） | 模型名写错会导致 400，属运行期配置问题 | 模型名做成配置项，默认 `deepseek-chat`，由人工按控制台核对 | 待确认 |
| A-01 | 假设：DeepSeek 走 OpenAI 兼容 `POST {baseUrl}/chat/completions`，`Authorization: Bearer <key>`，响应取 `choices[0].message.content` 与 `usage.prompt_tokens/completion_tokens` | 接口契约基础 | 依据公开资料，编码后用真实 key 联调确认 | 采纳 |
| A-02 | 假设：RuoYi `XssFilter` 只清洗 `getParameterValues`，不覆盖 JSON 请求体，因此对话提交沿用表单参数 POST 以复用既有防护 | 决定前端用 `$.post` 表单参数而非 JSON 体 | 采纳并在渲染侧再做一次转义 | 采纳 |
| A-03 | 假设：客服悬浮入口放在框架页 `templates/index.html`，业务 iframe 内页面不重复渲染入口 | 决定入口唯一挂载点，避免多份面板 | 采纳 | 采纳 |

## 5. 需求变更记录

| 时间 | 变化 | 受影响 AC/DEV/TC | 更新的产物 |
|---|---|---|---|
| 2026-11-15 09:38 | 首次生成，无变更 | — | 01～04 |

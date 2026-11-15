# 代码审查报告：task-001-deepseek-cs-chat

- 基线和差异范围：`96cddb98` → 已提交的 `ba12b0d7`（30 个代码/SQL/配置文件）+ `8aea767d`/`9dac675b`/`63f766ec`（治理文档）→ 5 处运行态修复（4 个文件）已提交为 `b29e2124`，治理文档与运行态证据随后一笔提交。新增 29 个文件 + 修改 3 个既有文件（`ruoyi-system/pom.xml`、`application.yml`、`templates/index.html`），另有 `ry` 库内 2 表 + 6 菜单行变更与测试对话数据。
- 验收标准来源：`01-requirement-plan.md`（AC-01～AC-14）
- 实际执行的检查：
  - `git status --short --untracked-files=all`、`git diff --numstat`、`git diff --name-only`（越界与纯追加判定）
  - `mvn -B -DskipTests compile` / `package`（exit 0）、`mvn -B -pl ruoyi-system -am test`（14/14，exit 0）
  - 契约逐条比对：跨边界签名、`errorCode` 取值、接口路径与权限串、`send` 十步顺序
  - **运行态（11:43～12:07，本轮新增）**：隔离实例 `127.0.0.1:8099` + Playwright 无头 Chromium，35 项 E2E 断言 + 17 项组件级 harness 断言全绿；4 轮真实 DeepSeek 出站；库内只读 `select` 核验双行留痕与 token/耗时真实值；截图 7 张入 `evidence/`
  - 安全走查：身份来源、XSS 渲染红线、消息表不可变、密钥外置、事务与出站调用关系、**审计明细的会话隔离（本轮发现并修复 RT-5）**
  - 静态证据汇总：`evidence/static-checks.txt`；运行证据：`evidence/e2e-runtime.txt`、`evidence/harness-cs-chat.txt`、`evidence/post-fix-unit-test.txt`、`evidence/integrated-*.txt`、`evidence/ddl-exec.txt`、`evidence/package.txt`、`evidence/0*.png`
- **审查独立性声明（重要）**：本轮为**主控自审**，不是独立第三方审查。用户在收尾阶段明确要求不再创建任何 Agent，因此 G3 所要求的“独立审查角色”未执行；下列结论可能带有实现者盲点，需人工补位或另行授权独立审查。**运行态证据本身也说明了这一点的重要性**：单元层 14/14 全绿的同时，产品实际不可用（RT-1），另有 4 个只在浏览器/真实库里暴露的缺陷。

## 追踪完整性

| AC | DEV | 代码范围 | TC | 执行结果证据 | 是否一致 |
|---|---|---|---|---|---|
| AC-01 登录后可见入口 | DEV-04 | `templates/index.html`（+45/-0 → 本轮再 +3）、`CsChatController#panel` | TC-01、TC-02 | 运行态：登录后入口可见、点击开面板、面板打开时入口隐藏、关闭恢复（E2E-01/02/04/20） | 是 |
| AC-02 面板对话与续会话 | DEV-04 | `cschat/chat.html`、`cs-chat.js`、`cs-chat.css` | TC-02、TC-04 | 运行态：4 轮真实回复、关面板重开从库回放同一会话（E2E-06～10、17/18/19） | 是 |
| AC-03 出站请求形态 | DEV-02 | `DeepSeekClient`、`DeepSeekMessage` | TC-03、TC-04 | 单测 + 真实出站回复落地 | 是 |
| AC-04 空输入/失败保留输入 | DEV-03、DEV-04 | `CsChatServiceImpl:81-98`、`cs-chat.js` | TC-05 | 单测 + 浏览器层空白/超长零出站（E2E-21）；本轮补修 RT-4 输入误清空 | 是 |
| AC-05 未启用/无密钥降级 | DEV-03 | `CsChatServiceImpl:81-90`、`application.yml` | TC-06 | 单测通过；运行态以真实 key 验证成功分支，降级文案未单独重启复验 | **部分**（仅降级子项） |
| AC-06 三类失败分类 | DEV-02 | `DeepSeekClient`、`CsChatServiceImpl#toUserMessage` | TC-07 | 单测 3 项通过 | 是 |
| AC-07 双行留痕 | DEV-01、DEV-03 | `CsChatServiceImpl:100-153`、两个 Mapper | TC-08、TC-09 | `InOrder` 顺序断言 + 真实库 `select` 核验每轮 2 行、`msg_count+2`、`title` 前缀、token/耗时真实值 | 是 |
| AC-08 消息不可改删 | DEV-01、DEV-05 | `CsChatMessageMapper.xml`、`csaudit/detail.html` | TC-10 | 静态 1 insert + 2 select；运行态明细页无任何改删按钮（E2E-14c） | 是 |
| AC-09 水平越权防护 | DEV-01、DEV-03 | `checkOwner`、`selectMySessionList` 硬编码、控制器只取 `ShiroUtils` | TC-11、TC-12 | 单测 + 未登录 POST 被拦 + 无效 uuid 返回业务错误 + 我的记录只列本人（E2E-12b/15/15c）；双真实账号反向未做 | **部分**（反向账号子项） |
| AC-10 审计列表/明细/导出 | DEV-01、DEV-05 | `CsChatAuditController`、`csaudit/*.html`、菜单 2200～2204 | TC-13 | 运行态列表/明细/列头/token 与耗时通过；**明细曾跨会话（RT-5）已修复并复测**；导出文件内容仍未验证 | **部分**（导出子项） |
| AC-11 逻辑删除 | DEV-01、DEV-03 | `deleteSessionByIds`、`resolveSession` 新分支 | TC-14 | 仅代码级 + 单元回归；运行态未点“删除”后续问 | **部分** |
| AC-12 渲染安全 | DEV-04、DEV-05 | `escapeHtml`、`th:text`、`escape: true` | TC-15、TC-16 | 静态 0 命中 + 浏览器层 XSS 以纯文本出现在面板与审计明细、`dialog` 0 次（E2E-11/14d/18） | 是 |
| AC-13 密钥不外泄 | DEV-02、DEV-03 | `DeepSeekProperties`、`application.yml`、客户端日志 | TC-17 | `git grep` 0 命中；证据日志无头值；仓库 yml 为空默认值 | 是（但见 R-19 主检出未提交改动） |
| AC-14 无回归 | 全部 | 4 个既有文件改动 | TC-18 | compile/package exit 0、14/14、禁改文件 0 命中、E2E 全程无 JS 异常、登录/框架/首页/监控列表正常 | 是 |

结论：14 条 AC 中 **10 条已有一致性证据（含运行态）**，**4 条仍缺子项**（AC-05 降级文案、AC-09 反向账号、AC-10 导出文件、AC-11 删除后续问）。原先集中在“应用起不来”的运行态缺口已随 R-04 解除而关闭。

## 发现清单

| 编号 | 级别 | 文件:行号 | 触发条件和影响 | 修复建议 | 状态 |
|---|---|---|---|---|---|
| R-01 | 严重 | `CsChatServiceImpl.resolveSession` | 审计逻辑删除后仍可向已删除会话续写 | 服务层判 `del_flag='2'` 换新 uuid 另开会话 | **已关闭**（14/14 回归；运行态点删除场景仍未复测，并入 TC-14） |
| R-02 | 严重 | `CsChatSession.java` | 无 `@Excel` → 导出空表头 | 补 9 个导出列 | **已关闭**（compile/package exit 0；导出内容需运行期复测） |
| R-03 | 一般 | `CsChatServiceImplTest:140/179/190` | 嵌套打桩与 `times(2)` 吃掉两条 insert | UT-1/UT-2 修复 | **已关闭** |
| R-04 | 一般 | 交付整体 | 应用本机起不来，运行态零证据 | 仓库外 logback + 配置覆盖启动隔离实例 | **已关闭**（本轮 35 项 E2E 全绿；`master` 的 `560b9db6` 改用个人绝对路径能解同类阻塞，但把本机路径写进受版本管理文件，见 R-20） |
| R-05 | 一般 | `CsChatServiceImpl`（无 `@Transactional`） | 两次落库之间进程崩溃留下“有问无答” | 保留设计，需人工认可 | **未关闭**（需人工认可） |
| R-06 | 一般 | `CsChatController#send` + `cs-chat.js` | 业务失败时 `data` 里带 `sessionUuid`（契约超集） | 运行期确认失败分支不触发意外弹窗 | **部分关闭**（本轮运行态只验证了成功与前端拦截分支，业务失败弹窗分支未复现） |
| R-07 | 一般 | `CsChatAuditController#export` | 导出未加 `@Log` | 补 `@Log(EXPORT)` 或记录为有意差异 | **未关闭**（需人工选择） |
| R-08 | 一般 | `csaudit/detail.html`、`CsChatMessageMapper.xml` | 明细顺序依赖 PageHelper 覆盖 | 运行期确认升序 | **已关闭**（E2E-24 断言 `message_id` 连续且行数=`msg_count`，实测升序） |
| R-09 | 建议 | `csaudit/detail.html` 的 `role` formatter | 非预期 role 走 `nullToStr` 分支 | 保持现状可接受 | **不关闭**（记录） |
| R-10 | 建议 | `CsChatController#panel` 的 `sessionUuid` GET 入参 | 枚举风险 | 保留 | **不成立**（已核） |
| R-11 | 严重（**非本次引入**） | `application-druid.yml`（基线） | 共享实例明文凭据入库；会话中出现过真实口令 | 轮换口令 + 改环境变量占位 | **未关闭**（`560b9db6` 疑似已轮换，但新值仍明文写入版本库） |
| R-12 | 建议 | `cs-chat.js` 106～122 | 受理前失败/网络失败时面板留下一条库里没有的提问气泡 | 按 `errorCode` 移除该气泡 | **未关闭**（记录，人工验收时定） |
| R-13 | 说明 | 用户自建 `agent-yi` 的交叉审查结论 | 其“双重转义/弹窗按钮缺陷”经逐行核对不成立 | 无需改码 | **已澄清** |
| R-14 | **阻断（已修复）** | `cs-chat.js:44-56` | **用户报障“点击发送没有反应”的根因**：`$("#")` 在 jQuery 3.7.1 抛异常，`$(function(){})` 体内后续语句全部中断 → 发送按钮从未绑定 click。单元层 14/14 全绿也抓不到（无 JS 用例 + 运行态被 R-04 阻塞） | 无 id 时不输出 `id` 属性；返回值不拼空选择器 | **已关闭**（修复前 harness 精确复现，修复后 17/17 + 35/35） |
| R-15 | 一般（已修复） | `templates/index.html` 悬浮入口 | 面板打开后头像压在输入区右上（用户截图可见） | `success` 隐藏、`end` 恢复 | **已关闭**（E2E-04/20） |
| R-16 | 一般（已修复） | `cs-chat.js` `csOpenHistory` | `top.$.modal.openTab` → `createMenuItem` 读顶层 `window.frameElement`（null）抛异常 → 退化成浏览器新窗口 | 改用面板自身 `$.modal.openTab` + `window != top` 判定 | **已关闭**（E2E-12a + `05-history.png`） |
| R-17 | 一般（已修复） | `cs-chat.js` `csSend` 成功回调 | 出站 2～3 秒期间用户输入的下一个问题被无条件 `val("")` 丢弃 | 仅内容未变时清空 | **已关闭**（E2E-19） |
| R-18 | **严重（已修复）** | `CsChatAuditController#detail:69` + `csaudit/detail.html:19-36` | `mmap.put("session", ...)` 与 Thymeleaf 隐式 `session`（HttpSession）同名冲突 → 模板取不到模型属性 → `csAuditSessionUuid` 为空 → `/messages` 不带过滤条件 → **任一会话的“明细”列出全库所有消息（跨会话串数据）**，顶部会话信息同时全空。管理员审计会据此得出错误的会话结论 | 键名改 `csSession`（模板 9 处同步）；`/messages` 空标识返回空集；删除未被模板使用的全表查询 | **已关闭**（E2E-22/23/24/25；首跑截图 `07-audit-detail.png` 旧版可见 100～105 跨会话） |
| R-19 | 严重（**非本次代码引入，需人工处置**） | 主检出 `ruoyi-admin/src/main/resources/application.yml:160`（未提交） | 用户本机把真实 DeepSeek 密钥写成 `${DEEPSEEK_API_KEY:sk-…}` 的**默认值**并留在受版本管理文件的未提交改动里，一次 `git add -A` 就会入库 | 人工改回 `api-key: ${DEEPSEEK_API_KEY:}`，密钥只放进程环境变量；若已提交需轮换密钥。主控未代改（属用户已有改动 + 超范围） | **未关闭**（安全优先） |
| R-20 | 一般（非本次引入） | `master` 的 `560b9db6` 对 `logback.xml` 的改动 | 为解本机阻塞把**个人机器绝对路径**写进受版本管理文件，换机器/容器会再次触发 R-04 同类阻塞 | 改为 `${log.path:-/home/ruoyi/logs}` 之类可覆盖占位，或仓库外 `--logging.config` | **未关闭**（人工决定） |
| R-21 | 说明 | 服务端 `XssFilter`（基线能力） | `<img src=x onerror=alert(1)>` 入库被改写为 `<img src="x" />`，审计留痕不是用户原文（面板实时气泡与刷新后回放会不一致） | 安全上是加分，不改；请人工确认“留痕以过滤后文本为准”的语义可接受 | **未关闭**（需人工认可） |

- 阻断问题：0（R-14 已关闭）
- 严重问题：6 项 → R-01、R-02、R-14、R-18 已关闭；R-11、R-19 未关闭且均为基线/用户本机改动引入
- 一般/建议：15 项 → 已关闭 6（R-03、R-04、R-08、R-15、R-16、R-17），未关闭 6（R-05、R-06 部分、R-07、R-12、R-20、R-21），记录不处理 2（R-09、R-10），澄清 1（R-13）

## 门禁判定

**可以进入 G4 人工集成决策，但仍不满足 G3 的字面要求**，理由一条：

1. G3 要求“独立审查且无未关闭的阻断/严重问题”。本轮仍是主控自审（用户要求不再创建 Agent），独立性缺失；R-11 与 R-19 两项未关闭的严重项都属基线/用户本机凭据问题，按规则不应由我判断可豁免。

功能可用性判定已发生实质变化：上一版只能给出“代码与契约一致、缺口集中在运行态”；本轮运行态 35 项断言 + 4 轮真实出站 + 库内核验把 AC-01/02/03/04/06/07/08/12/13/14 判定为真，并暴露并修复了 1 个阻断（用户报障）+ 1 个严重（审计串会话）+ 3 个一般缺陷。

提交状态更新（12:30，覆盖 12:10 版本）：`ba12b0d7`/`8aea767d`/`9dac675b`/`63f766ec` 已在主控分支，用户已自行把 `xubin/task-001-integration-2` 合入 `master`（`0789ab92`）。本轮 5 处运行态修复已提交为 `b29e2124`（fix(cs-chat)），治理文档与 13 个运行态证据文件随其后一笔提交；两笔均**只在主控分支，未推送、未合入 `master`**，合入由人工决定；主检出的 `src` 与 `target/classes` 已同步这些文件，Java 与模板改动需重启应用生效。

## 未验证内容和剩余风险

- 审计导出文件的实际列与内容（TC-13 子项）、`enabled=false`/无密钥的运行态降级文案（TC-06 子项）、点“删除”后续会话（TC-14）、第二个真实账号的反向越权（TC-12 子项）。
- 业务失败分支的运行态弹窗表现（R-06）：本轮只覆盖成功与前端拦截路径。
- 测试数据残留：共享 `ry` 库内 6 个会话、44 条消息（`session_id` 100～105）为本次 E2E 写入，清理 SQL 见 `06` 报告剩余风险 1，未执行。
- 机器侧遗留：`/tmp/ruoyi-e2e.cnf`、`/tmp/ruoyi-e2e-cfg/*`（含 600 权限的密钥 env 文件）、`/tmp/ruoyi-e2e-app.out`、`/tmp/ruoyi-verify-*`、`/tmp/cstest/*`、隔离实例进程（`127.0.0.1:8099`）。人工决定是否停止与删除。
- 治理文档 `docs/ai/**` 与 `evidence/` 只在主控工作树/主控分支；`master` 已合并代码，若不同步文档，单看主干看不到 AC→DEV→TC 追踪。

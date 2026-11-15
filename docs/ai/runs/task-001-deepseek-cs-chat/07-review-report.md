# 代码审查报告：task-001-deepseek-cs-chat

- 基线和差异范围：`96cddb98` → 当前工作树（未提交）。新增 29 个文件 + 修改 3 个既有文件（`ruoyi-system/pom.xml`、`application.yml`、`templates/index.html`），另有 `ry` 库内 2 表 + 6 菜单行变更。
- 验收标准来源：`01-requirement-plan.md`（AC-01～AC-14）
- 实际执行的检查：
  - `git status --short --untracked-files=all`、`git diff --numstat`、`git diff --name-only`（越界与纯追加判定）
  - `mvn -B -DskipTests compile` / `package`（exit 0）、`mvn -B -pl ruoyi-system -am test`（14/14，exit 0）
  - 契约逐条比对：跨边界签名、`errorCode` 取值、接口路径与权限串、`send` 十步顺序
  - 安全走查：身份来源、XSS 渲染红线、消息表不可变、密钥外置、事务与出站调用关系
  - 静态证据汇总：`evidence/static-checks.txt`；运行证据：`evidence/integrated-*.txt`、`evidence/ddl-exec.txt`、`evidence/package.txt`
- **审查独立性声明（重要）**：本轮为**主控自审**，不是独立第三方审查。用户在收尾阶段明确要求不再创建任何 Agent，因此 G3 所要求的“独立审查角色”未执行；下列结论可能带有实现者盲点，需人工补位或另行授权独立审查。

## 追踪完整性

| AC | DEV | 代码范围 | TC | 执行结果证据 | 是否一致 |
|---|---|---|---|---|---|
| AC-01 登录后可见入口 | DEV-04 | `templates/index.html`（+45/-0，第 529～573 行）、`CsChatController#panel` | TC-01、TC-02 | 纯追加经 diff 核实；运行态未验证 | **部分** |
| AC-02 面板对话与续会话 | DEV-04 | `cschat/chat.html`、`cs-chat.js`、`cs-chat.css` | TC-02、TC-04 | 仅代码走查 | **部分** |
| AC-03 出站请求形态 | DEV-02 | `DeepSeekClient`、`DeepSeekMessage` | TC-03、TC-04 | 单测通过（请求体/头/URL 断言） | 是 |
| AC-04 空输入/失败保留输入 | DEV-03、DEV-04 | `CsChatServiceImpl:81-98`、`cs-chat.js` | TC-05 | 单元通过；前端行为未运行验证 | **部分** |
| AC-05 未启用/无密钥降级 | DEV-03 | `CsChatServiceImpl:81-90`、`application.yml` `api-key: ${DEEPSEEK_API_KEY:}` | TC-06 | 单元通过；启动降级未验证 | **部分** |
| AC-06 三类失败分类 | DEV-02 | `DeepSeekClient`（`HTTP_/TIMEOUT/PARSE`）、`CsChatServiceImpl#toUserMessage` | TC-07 | 单测 3 项通过 | 是 |
| AC-07 双行留痕 | DEV-01、DEV-03 | `CsChatServiceImpl:100-153`、两个 Mapper | TC-08、TC-09 | `InOrder` 顺序断言通过；真实库落库未验证（缺 key） | **部分** |
| AC-08 消息不可改删 | DEV-01、DEV-05 | `CsChatMessageMapper.xml`、`csaudit/detail.html` | TC-10 | 静态 1 insert + 2 select、UI 无入口，判定为真 | 是 |
| AC-09 水平越权防护 | DEV-01、DEV-03 | `checkOwner`、`selectMySessionList` 硬编码 `user_id`+`del_flag='0'`（在 `<if>` 外）、控制器只取 `ShiroUtils` | TC-11、TC-12 | 单测越权分支通过；SQL 静态核实；双账号运行态未验证 | **部分** |
| AC-10 审计列表/明细/导出 | DEV-01、DEV-05 | `CsChatAuditController`、`csaudit/*.html`、菜单 2200～2204 | TC-13 | 菜单与注解一致、`@Excel` 已补；导出内容与角色反向未运行验证 | **部分** |
| AC-11 逻辑删除 | DEV-01、DEV-03 | `deleteSessionByIds`（`del_flag='2'`）、`resolveSession` 新分支 | TC-14 | SQL 与新增分支仅代码级核实 | **部分** |
| AC-12 渲染安全 | DEV-04、DEV-05 | `escapeHtml`、`th:text`、`escape: true` | TC-15、TC-16 | 静态 grep 0 命中；浏览器注入回显未验证 | **部分** |
| AC-13 密钥不外泄 | DEV-02、DEV-03 | `DeepSeekProperties`、`application.yml`、客户端日志 | TC-17 | `git grep` 0 命中；证据日志无头值 | 是 |
| AC-14 无回归 | 全部 | 3 个既有文件改动 | TC-18 | compile/package exit 0、禁改文件 0 命中；5 页面冒烟未执行 | **部分** |

结论：14 条 AC 中 **4 条判定为真**（AC-03/06/08/13，均有可复现证据），**10 条只到单元或静态层**，判定依据不完整 —— 缺口全部集中在应用运行态，与 `06` 报告的 logback 阻塞同源。

## 发现清单

| 编号 | 级别 | 文件:行号 | 触发条件和影响 | 修复建议 | 状态 |
|---|---|---|---|---|---|
| R-01 | 严重 | `CsChatServiceImpl.resolveSession`（原 100～122） | 审计逻辑删除后，前端 `localStorage` 仍持旧 `sessionUuid`，任何一次继续提问都会把新消息写进“已删除”会话，AC-11 语义被破坏 | 服务层判断 `del_flag='2'` → 换新 uuid 另开会话（不可直接给 SQL 加过滤，会撞 `uk_cs_session_uuid`） | **已关闭**（主控实现 + 全量回归 14/14；建议人工并入 TC-14 复测） |
| R-02 | 严重 | `CsChatSession.java`（字段声明区） | `ExcelUtil<CsChatSession>` 依赖 `@Excel`，无注解时 `monitor/csaudit/export` 产出空表头文件，AC-10 的导出功能实际不可用 | 按 `SysOperLog` 风格补 9 列（含 `readConverterExp` 字典与日期宽度） | **已关闭**（compile/package exit 0；导出文件内容需运行期复测） |
| R-03 | 一般 | `CsChatServiceImplTest:140/179/190` | `thenReturn(okResult(...))` 嵌套打桩 → `UnfinishedStubbing`；`times(2)` 吃掉两条 insert 后再找 `chat` → `InOrder` 必然失败，会把正确实现误判成缺陷 | UT-1 局部变量化；UT-2 拆三段断言 | **已关闭**（14/14 通过，且新断言能抓住“出站被挪出两次落库”的真实回归） |
| R-04 | 一般 | 交付整体 | 应用本机起不来（logback 写 `/home/ruoyi/logs`），5 个运行态 TC 与 R4/R5 全未执行，接口层与页面层零证据 | 人工按 `06` 报告三选一解除阻塞后复跑 TC-01/02/12/13/14/16/18 | **未关闭**（环境阻塞，需人工决定。**11:25 更新**：`master` 的 `560b9db6` 已把 `logback.xml` 的 `log.path` 改为本机可写路径，阻塞具备解除条件；本分支基线仍是 `96cddb98`，需人工决定是否 rebase 后由我复跑 TC-01/02/12/13/14/16/18） |
| R-05 | 一般 | `CsChatServiceImpl`（类级，无 `@Transactional`） | 落 user 行与落 assistant 行之间进程崩溃或 JVM OOM，会留下“有问无答”的会话行；这是为避开出站 HTTP 占连接的有意设计 | 保留设计，但请人工明确认可该留痕窗口；否则需引入补偿（如 assistant 行 by-session 兜底写失败行） | **未关闭**（需人工认可） |
| R-06 | 一般 | `CsChatController#send` + `cs-chat.js` | 乙为保住会话连续性，在业务失败时除 `error(msg)` 外还把 `sessionUuid` 塞进 `data`（契约超集）。`AjaxResult` 的 `code/msg` 未变，但 RuoYi 通用弹窗/`$.operate` 对 error 带 data 的处理未经验证 | 运行期确认一次失败分支不触发意外弹窗、且前端能拿到新 uuid；如不希望超集可改为仅回 `msg` | **未关闭**（属已声明的契约偏离，需运行期判定） |
| R-07 | 一般 | `CsChatAuditController#export`（第 76～84 行） | 导出未加 `@Log`，与 `SysOperlogController#export` 样板不一致；管理员导出行为不会进入 `sys_oper_log` | 若审计要求“导出也留痕”，补 `@Log(title="客服对话审计", businessType=EXPORT)`；否则记录为有意差异 | **未关闭**（需人工选择） |
| R-08 | 一般 | `csaudit/detail.html` 第 44～45 行、`CsChatMessageMapper.xml` | 明细顺序依赖 bootstrap-table 的 `sortName=messageId&isAsc=asc` 经 PageHelper 覆盖 mapper 默认排序；若某版本 PageHelper 不生效，顺序退化为 mapper 自身排序（当前 mapper 也是 `message_id asc`，两者一致） | 运行期确认一次翻页后顺序仍为升序；风险低 | **未关闭**（低） |
| R-09 | 建议 | `csaudit/detail.html` 的 `role` formatter | 非预期 `role` 值走 `$.common.nullToStr(value)` 分支，转义完全依赖 `escape: true` 而非显式 `esc()`；`role` 由服务端固定写入，实际不可达 | 保持现状可接受；如要纵深防御，给该列也套显式转义 | **不关闭**（记录） |
| R-10 | 建议 | `CsChatController#panel` 的 `sessionUuid` GET 入参 | 乙询问“URL 传 uuid 是否有枚举风险”。判定：uuid 为 36 位随机、不可枚举，且 `messages`/`detail` 都有归属校验，越权读别人消息的路径不存在 | 保留 GET 初值（体验需要：换设备/清 localStorage 时仍可续会话） | **不成立**（已核） |
| R-11 | 严重（**非本次引入**） | `ruoyi-admin/src/main/resources/application-druid.yml`（基线第 9～11 行）、会话历史中人工粘贴过的口令 | 基线仓库把共享实例的 root 账号与明文口令提交在版本库里，属既有状况；本次未修改该文件（`git diff` 命中 0）。真实口令已在会话中出现过 | 建议人工：轮换该口令，并把 `application-druid.yml` 的凭据改为环境变量占位；本次未代改（超范围且涉基线） | **未关闭**（人工，安全优先。**11:25 更新**：`master` 的 `560b9db6` 已改动该文件的 url 与 password，疑似完成口令轮换，泄露面缩小；但新值同样以明文写入受版本管理的文件，未改为环境变量占位，故本项只缓解不关闭） |

| R-12 | 建议 | `cs-chat.js` 第 106～122 行 | 发送时先本地追加提问气泡再发请求；若服务端在受理前就拒绝（`DISABLED`/`NO_KEY`，此时按 AC-04 不落库）或请求进入 `.fail()`，面板上会留下一条数据库里不存在的提问，刷新后消失 —— 展示与留痕短暂不一致，不影响安全与越权 | 若要严格一致，改为“业务失败且 `errorCode` 属受理前校验”时移除该气泡；本轮不改（快速收尾约束 + 无运行态验证手段） | **未关闭**（记录，人工验收时定） |
| R-13 | 说明 | 用户自建 `agent-yi` 的交叉审查结论 | 该 Agent 报告“会话页存在双重转义、弹窗按钮缺陷”，经逐行核对**不成立**：最终态 `csAppendMsg` 对内容只调用一次 `escapeHtml`（换行由 CSS `white-space:pre-wrap` 处理），`csSend()` 在成功、业务失败与 `.fail()` 三条路径都执行 `$send.prop("disabled", false)`，失败还保留输入文本（AC-04）。它引用的缺陷指向它接手前的旧版本 | 无需改码；两份后到文件与判定依据归档在 `evidence/late-variants-not-adopted/` | **已澄清** |

- 阻断问题：0
- 严重问题：3 项 → R-01、R-02 已关闭；**R-11 未关闭但属基线既有状况，不由本次差异引入**
- 一般/建议：10 项 → 已关闭 1（R-03），未关闭 6（R-04～R-08、R-12），记录不处理 2（R-09、R-10），澄清 1（R-13）

## 门禁判定

**可以进入 G4 人工集成决策，但不满足 G3 的字面要求**，理由两条，均需人工处置：

1. G3 要求“独立审查且无未关闭的阻断/严重问题”。本轮是主控自审（用户要求不再创建 Agent），独立性缺失；且 R-11（基线明文凭据）为未关闭的严重项 —— 虽然不由本次差异引入，按规则不应由我判断它可豁免。
2. 10 条 AC 只有单元/静态证据，运行态判定为零（R-04）。因此“功能是否真的可用”目前无法给出通过结论，只能给出“代码与契约一致、已执行检查全部通过、缺口已如实标注”。

提交状态更新（11:08，人工后来改口）：原“不提交”约束已被人工决定**分层本地提交**取代 —— 后端 22 文件 = `xubin/task-001-backend` 的 `3de1b372`，前端 8 文件 = `xubin/task-001-front` 的 `ff5e7319`，两笔均为本地提交，**仍未推送、未合并、未部署**，库脚本也只执行过此前授权的那一次（记录在 `evidence/ddl-exec.txt`）。逐文件与主控工作树字节比对 30/30 一致，见 `evidence/branch-split.txt`；旧的两个 Agent 工作树与分支已按人工要求删除，其差异文件先归档再删。

## 未验证内容和剩余风险

- 全部运行态与浏览器项：登录可见性、面板交互与多轮上下文、越权的 HTTP 表现、导出文件内容、XSS 实际回显、既有 5 页面冒烟、`DemoModeAspect` 是否拦截 `/system/cschat/send`。
- 分支收敛后新增的核对项：主控分支相对 `master` 落后两笔提交，`logback.xml` 的路径改动是否影响打包与部署（个人绝对路径进了 `logback.xml`，换机器或容器会再次触发 R-04）未评估。
- 需真实 `DEEPSEEK_API_KEY` 的 TC-04、TC-08（成功对话 + token/耗时留痕真实数值）。
- R-01 的新分支无专用单测，仅由全量回归保证不破坏既有行为。
- 库内已落地的 2 张空表与 6 行菜单：若最终不合并代码，需人工执行 `sql/20261115_cs_chat.sql` 末尾的回滚段（当前为注释，未执行）。
- 机器侧遗留：`/tmp/ruoyi-verify-my.cnf`、`/tmp/ruoyi-verify-override.yml`（均 600，仓库外）与 `/tmp/ruoyi-verify-app.out`。验证彻底结束后应删除；配合 R-11 的口令轮换一并处理。
- 分支切分带来的新缺口：治理文档（`docs/ai/**` 含本套报告与 `evidence/`）只在 `task-001-integration-2` 工作树，**未随代码进两个分支**，所以单看分支看不到 AC→DEV→TC 追踪；主控工作树仍保留同一份未提交代码（与分支逐字节一致），是否清理由人工决定。两笔提交分开 cherry-pick 到 `master` 会产生“有控制器无页面”或“有页面无表”的中间态，G4 请一起合。

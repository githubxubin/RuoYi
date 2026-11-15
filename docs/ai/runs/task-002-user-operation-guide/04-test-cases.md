# 测试用例：task-002-user-operation-guide - 用户操作指引

> 验收、接口和 E2E 预期只来自已确认需求、AC、契约（`02` 第 2 节）和设计来源，不从实现代码反推。
> E2E 前置（除特别说明）：`menuStyle=default` 环境，`localStorage` 已清空 `ruoyi.userGuide.*`，以 `ry` 或 `xubin` 账号登录进入 `/index`；浏览器 Chrome 最新版；非 80 端口。

| TC | 类型 | 优先级 | 关联 AC | 前置条件/测试数据 | 操作步骤或输入 | 预期结果 | 自动化方式 | 证据要求 |
|---|---|---|---|---|---|---|---|---|
| TC-01 | 单元(语法) | P0 | AC-07 | Node v26 可用 | 对 `user-guide.js` 执行 `node --check` | exit 0，无语法错误；且文件不含 `=>`/`let `/`const `/反引号 | `node --check` + 断言脚本正则粗检 | 命令、退出码、输出片段入 `evidence/` |
| TC-02 | 单元(契约) | P0 | AC-02、AC-04 | stub `window/$`/`localStorage` 后加载脚本 | 断言步骤数组长度、每步字段、存储键与取值枚举、z-index 段、公开 API 名称 | 共 6 步且顺序为契约 5 项 target；字段 `target/title/text/placement` 非空；键为 `ruoyi.userGuide.state`，取值 ∈ `done/skip/mute`；API 含 `init/auto/play/finish/close/state`；z-index ≥ 19900000 | `node evidence/check-user-guide.mjs` | 脚本输出全断言列表与 exit 0 |
| TC-03 | E2E 正常 | P0 | AC-01 | 无标记；首次登录 | 登录成功后观察 `/index` | 蒙层出现；`a.menuItem[href$="/system/main"]` 被高亮；气泡标题"首页与工作台"；进度 `1/6` | 手工（或浏览器自动化，环境可用时） | 截图 + DOM 快照（`#ugMask`、`#ugTip` 文本） |
| TC-04 | E2E 正常 | P0 | AC-02、AC-03 | TC-03 之后；桌面宽度 ≥1100px | ①观察第 1 步"上一步"状态 ②连点"下一步"5 次 ③每次记录高亮元素与进度 | 第 1 步"上一步"禁用；高亮依次切到 `nav.navbar-static-side`（CR-01 取代 `#side-menu`）、`#noticeDropdown`、`.user-menu`、`#csChatEntry`、`.content-tabs`；进度 2/6→6/6；第 6 步主按钮文案"完成"；第 6 步"下一步"不再出现 | 手工 | 每步截图（6 张）+ 进度文本 |
| TC-05 | E2E 正常 | P0 | AC-03、AC-04 | 播放至第 3 步 | 点"上一步"2 次回到第 1 步，再点"跳过" | 回到第 1 步且高亮复原；写入 `ruoyi.userGuide.state=skip`；再按 `Esc` 重新播放时等同 skip 语义 | 手工 + `localStorage.getItem` 断言 | 截图 + 存储值 |
| TC-06 | E2E 正常 | P0 | AC-04 | 分别用三条结束路径各跑一轮 | 路径A 点"完成"；路径B 点"跳过"；路径C 点"不再提示"；随后刷新页面并退出重登 | 三种结束后蒙层均消失；`state` 分别为 `done/skip/mute`；刷新与重新登录后均不再自动播放 | 手工 | 3 组截图 + 3 个存储值 |
| TC-07 | E2E 正常 | P1 | AC-04、AC-06 | 任一结束路径执行后 | 检查 DOM 与后续操作 | 页面无残留 `#ugMask/#ugHole/#ugTip`；客服悬浮、公告面板、菜单点击恢复可用 | 手工 + DOM 查询 | 截图（结束前后） |
| TC-08 | E2E 正常 | P1 | AC-05 | `state=mute`（TC-06 路径C 后） | 点顶部栏"操作指引"入口 | 从第 1 步重新播放，进度 `1/6`，且本次播放结束后不覆盖已存在的 `mute` 之外的语义变化 | 手工 | 入口位置截图 + 播放中截图 |
| TC-09 | E2E 边界 | P1 | AC-06 | 播放至第 5 步前，控制台执行 `$('#csChatEntry').hide()` | 前进到第 5 步 | 高亮框隐藏，气泡降级为屏幕居中显示；无未捕获 JS 错误；"下一步"仍可继续 | 手工 | 截图 + 控制台输出（无 error） |
| TC-10 | E2E 边界 | P1 | AC-06 | 播放至第 2 步 | 先折叠侧边菜单（或收起），再拖动窗口尺寸（宽 1440→900） | 高亮框位置与尺寸随 resize 重算；折叠态下 target 不可见时按 TC-09 方式降级；无报错 | 手工 | 两种尺寸截图 |
| TC-11 | E2E 边界 | P2 | AC-06 | DevTools 切换移动端 UA（或 `isMobile=true` 环境） | 登录后观察 | 不自动播放；顶部入口仍存在且手动播放可用（降级为居中气泡） | 手工 | 移动端截图 |
| TC-12 | 手工异常 | P1 | AC-06 | ~~Chrome 无痕模式或站点禁用存储~~ | **作废（REV-04/CR-06）**：无痕下 `index.html:295` 的 `storage.get("skin")` 会让既有内联脚本整块抛错、首屏 iframe 无 src，页面级失败早于引导失败，该验证方式证明的是既有缺陷而非引导降级。由 TC-19 取代 | — | — | — | — |
| TC-13 | 接口/构建 | P0 | AC-07 | 基线 `cd4264a0` 之后的实现差异 | `mvn -B -DskipTests compile` | BUILD SUCCESS，exit 0 | 命令 | `evidence/compile.txt` |
| TC-14 | 回归冒烟 | P0 | AC-07 | 实现完成后 | ①`git diff --stat` 核对差异文件集合；②逐项冒烟：菜单折叠展开、公告面板与"全部已读"、客服侧滑面板、页签切换/刷新、主题切换、锁定屏幕 | 差异仅限 `03` 允许范围（2 个新建 + 1 个 `index.html` + 文档/脚本）；`include.html`、`common.js`、`ry-ui.js`、`index-topnav.html` 无差异；既有交互行为与基线一致；引导标记键值不含账号或业务数据 | 命令 + 手工冒烟清单 | `git diff --stat` 输出 + 冒烟记录 |
| TC-15 | E2E 边界 | P0 | AC-06 | `sys.account.initPasswordModify=1` 且账号 `pwd_update_date` 为 null（新装库 admin 即满足）；`state` 为空 | 登录后进入 `/index`，观察引导与"初始密码" confirm 的先后与可点性 | 二者不同时抢焦点：引导检测到 `.layui-layer` 后延迟重试（≤12 次×500ms），confirm 的"确认/取消"可点；放弃自动播放时不写任何标记 | 手工 + 控制台 `$('.layui-layer').length` | 截图 + 时序记录（CR-03） |
| TC-16 | E2E 边界 | P0 | AC-05 | `state=done`；浏览器宽度调到 1000px 及以下 | 查看顶部 `#userGuideEntry` 是否存在且可点，点击后播放 | 入口不受 `.welcome-message` 媒体查询影响（应位于 `.navbar-header`），`$("#userGuideEntry").is(":visible")` 为 true 且可重播 | 手工 + 控制台断言 | 两种宽度截图 + 断言输出（CR-02） |
| TC-17 | E2E 边界 | P0 | AC-06 | `state` 为空；宽度 ≤1000px（`.welcome-message` 被媒体查询隐藏） | 自动播放走到步骤 3、4 | 隐藏高亮、气泡居中，左上角不出现零尺寸或错位的洞；关键断言是实现用 `:visible`/rect 宽高而非 `length` | 手工 + 控制台 `$("#ugHole").css("width")` 与 `#ugTip` 位置 | 截图 + 断言（CR-04/REV-03） |
| TC-18 | E2E 边界 | P1 | AC-06 | 宽度 <769px（桌面窗口缩到移动尺寸，UA 保持桌面）；`state` 为空 | 登录后等到 `window.load` 之后观察 | 不自动播放；手动入口播放时步骤 1/2/6 全部走居中降级，不指向已消失元素 | 手工 | 截图（CR-04 附带阈值） |
| TC-19 | 手工异常 | P0 | AC-06 | 控制台覆写 `Storage.prototype.getItem`/`setItem` 使其抛异常（取代 TC-12 的无痕方式） | 手动重播并走完完成/跳过/不再提示三条路径 | 引导正常播放与关闭，无未捕获异常；仅"不再提示"无法持久化；控制台只允许 `[user-guide]` 前缀告警；结束后引导节点全部移除 | 手工 + 控制台 | 控制台输出与截图（REV-04/CR-06） |
| TC-20 | E2E 正常 | P0 | AC-04、AC-07 | 分别以 完成 / 跳过 / `Esc` 三种方式结束 | 每次结束后检查节点、监听器并实际操作 | `#ugLayer`（含 `#ugMask`/`#ugHole`/`#ugTip` 及注入样式）length 为 0；`document` 无残留 `keydown.userGuide`；`#csChatEntry`、`#noticeCloseBtn`、`#csChatCloseBtn` 未被误删；随后点一次侧栏菜单、一次页签、一次客服球均正常 | 手工 + 控制台断言 | 断言输出 + 操作截图（CR-08/REV-10） |
| TC-21 | E2E 边界 | P1 | AC-06 | 引导停在步骤 2 | ①拖窗口宽度跨越 1000px 与 769px；②点一次 `.navbar-minimalize` 触发折叠动画 | 高亮随 resize 重算或降级，不留在旧位置；`#side-menu` fadeIn 中间态（0 尺寸）不产生错位高亮 | 手工 | 跨阈值前后截图（REV-06/REV-08） |
| TC-22 | E2E 边界 | P1 | AC-05、AC-06 | 先点开在线客服面板（此时 `#csChatEntry` 被 hide）。**前提更正（环节 3/E 项）**：面板以 `shade:[0.25]` 打开，遮罩覆盖顶栏，入口的真实鼠标路径不可达，故降级路径由程序触发 `$('#userGuideEntry').trigger('click')` 复现，遮挡现象本身另列为一条观察断言 | 走到步骤 5 | 步骤 5 隐藏高亮、气泡居中降级且文案完整；`$("#csChatEntry").is(":visible")` 为 false 时洞不指向底部球位置 | 自动化（`e2e-user-guide.js`） | 截图（REV-15/CR-04；真实用户路径为"先关面板再重播"，见 `02` 已知限制③） |
| TC-23 | E2E 边界 | P1 | AC-06 | `sys.index.tagsView` 置 false；桌面宽度 ≥1100px | 完整走完 6 步 | 步骤 1～5 正常高亮，仅步骤 6 居中降级（`.content-tabs` display:none），不报错；与 TC-18 的窄屏根因分开记录 | 手工 | 逐步截图（REV-15/CR-04） |
| TC-24 | 手工走查 | P0 | AC-02 | 实现完成后 | 核对步骤 3 文案 | 表述为"鼠标移到「消息」可查看公告列表"一类悬停语义，不出现"点击展开/点击查看" | 文案走查（可并入 checker 逐字断言） | `user-guide.js` 片段 + checker 输出（REV-07/CR-05） |
| TC-25 | 静态检查 | P0 | AC-07 | 实现完成后 | 对 `user-guide.js` 执行 ES5 正则门禁：`grep -nE '(^\|[^A-Za-z_$.])(const\|let\|class)[ (]\|=>\|`\|\.\.\.\|\\bObject\\.assign\\b\|\\bPromise\\b'` | 期望零命中；`node --check` 通过只作附加信息、不作为 ES5 证据（实测其对 ES6 语法亦返回 0） | 命令 + checker 内断言 | 命令输出（REV-14/CR-10） |

## AC×TC 覆盖矩阵

| AC | 覆盖 TC | 正常/边界/异常 | 覆盖状态 | 未覆盖原因和风险 |
|---|---|---|---|---|
| AC-01 | TC-03、TC-02、TC-13、TC-15 | 正常 + 共存边界 | 已覆盖 | |
| AC-02 | TC-02、TC-04、TC-24 | 正常 + 语义走查 | 已覆盖 | |
| AC-03 | TC-04、TC-05、TC-06 | 正常 | 已覆盖 | |
| AC-04 | TC-02、TC-05、TC-06、TC-07、TC-19、TC-20 | 正常 + 异常 | 已覆盖 | |
| AC-05 | TC-08、TC-16、TC-22 | 正常 + 宽度/状态边界 | 已覆盖 | |
| AC-06 | TC-07、TC-09、TC-10、TC-11、TC-15、TC-17、TC-18、TC-19、TC-21、TC-22、TC-23 | 边界 + 异常 | 已覆盖 | TC-12 作废（REV-04），存储异常改由 TC-19 验证 |
| AC-07 | TC-01、TC-13、TC-14、TC-02、TC-20、TC-25 | 正常 + 静态门禁 | 已覆盖 | |

TC-15～TC-25 由乙的独立只读复核（`evidence/worker-B-review.txt`）派生，来源是需求 AC 与契约，不读取甲的实现代码；`02` 的 CR-01～CR-12 修订是这批用例的前置条件，修订未落实时它们必然失败。

## 自动化限制

| TC | 未自动化或阻塞原因 | 人工验证步骤 | 风险 | 责任人 |
|---|---|---|---|---|
| TC-03～TC-11、TC-15～TC-24 | 项目无 E2E 框架与前端测试栈，本次不新增依赖；验收改由**仓库外** Playwright 挂具 `evidence/e2e-user-guide.js`（全局安装 + `NODE_PATH`，不进构建路径）执行。**当前唯一阻塞**：登录凭据未注入环境，脚本无凭据时 exit 2 拒绝运行（挂具本身已用不存在账号 dry-run 验证管线可用） | 注入 `UG_TEST_USER/UG_TEST_PASS` 后一条命令跑完并落盘逐条结果与截图（命令见 `06` §3）；或按各行步骤在 Chrome 逐项手工操作并截图 | 若凭据始终不可得，AC-01～AC-06 记为阻塞而非通过；手工替代同样需要登录态 | 主控（验收阶段） |
| TC-12 | 方法无效，已作废，由 TC-19 取代（理由 REV-04） | — | 若不取代，会把既有 `storage` 缺陷误判为引导降级通过 | 主控 |
| TC-19 | 需要覆写 `Storage.prototype`，无法在静态断言里等价复现 | 挂具已实现：登录后覆写 `getItem/setItem` 抛异常、走完三条结束路径、断言零未捕获异常且只允许 `[user-guide]` 前缀告警，结束后 reload 恢复原生原型 | 真实浏览器差异（旧 Safari 私密模式的 `QuotaExceeded` 语义）仍属推断；期望措辞为"无非 `[user-guide]` 前缀的未捕获异常"，不可写成"控制台无 error"，否则设计内告警会误判失败 | 主控 |
| TC-21 | 可自动化，但当前实现预期失败：`.navbar-minimalize` 折叠既不触发 `resize` 也不触发 `scroll`，高亮不会重算（环节 3 的 R3-01） | 挂具在步骤 2 点一次折叠按钮并比对洞的矩形 | 若 R3-01 未收口就跳过本条，CR-04 承诺的"折叠动画中间态降级"只有半条证据 | 甲（修复）/主控（复测） |
| TC-23 | 前置需把共享库 `sys.index.tagsView` 置 false，属 UPDATE，智能体不得自动执行 | 挂具以客户端 `$('.content-tabs').hide()` 等效复现并标明替代关系；真实参数切换脚本交人工执行后复测 | 等效复现覆盖了 `is(':visible')` 判定，但未覆盖后端 `th:classappend` 渲染路径 | 主控 + 人工 |
| TC-01、TC-02、TC-13、TC-14、TC-25 | 可自动化，无阻塞（TC-14 的登录后冒烟并入挂具） | — | — | 甲/主控 |

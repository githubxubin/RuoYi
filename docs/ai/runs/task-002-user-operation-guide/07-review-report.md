# 审查报告：task-002-user-operation-guide - 用户操作指引

- 审查轮次：环节 3 集成后交叉审查（乙，只读，dispatch `ctx_de7abbc88099`）；首轮独立复核为 `ctx_dc70ab1fbde7`
- 审查对象：集成工作树 `task-001-integration-3` 内 `user-guide.js`(386)、`user-guide.css`(52)、`index.html`(9 插入 0 删除)、`check-user-guide.mjs`(383)
- 契约事实源：`02-implementation-plan.md` 第 2 节 + `contract-amendments-CR1.md`
- 证据：`evidence/worker-B-review.txt`（首轮 15 条）、`evidence/worker-A-report-CR1.txt`（甲二轮）、`evidence/worker-B-cross-review-CR1.txt`（本轮全文）、`05-unit-test-report.md`（主控复跑）
- 时间：2026-11-15 14:26 集成，14:50 乙回报，14:52 主控判定第三轮

## 1. 首轮发现（REV-01～REV-16）闭合状态

| REV | 主题 | 首轮级别 | 本轮判定 | 代码证据（集成树真实行号） |
|---|---|---|---|---|
| REV-01 | 初始密码 confirm 被引导压住 | 严重 | 已关闭（CR-03） | `user-guide.js:29-32` 三常量、`:334-348 ugAutoAttempt`、`:351-354` 入口清重试计时器；`index.html:581-584` 的 `auto()` 落在最后一个 ready 回调，晚于 `:387-398` 的 `layer.confirm` 创建，闸门检查时弹层已在 DOM |
| REV-02 | ≤1000px 入口随 `.welcome-message` 消失 | 严重 | 已关闭（CR-02） | `index.html:200` 入口为 `.navbar-header` 第二个 `<a>`；隐藏规则只命中 `.welcome-message`，`.navbar-header` 在 bootstrap.min.css 无 display 规则 |
| REV-03 | 隐藏元素 `offset()` 静默零矩形 | 严重 | 已关闭（CR-04） | `user-guide.js:230-246` 三重判定（length → `is(':visible')` → rect 宽高 > 0）+ rect 读取 try/catch；`:242` 的非 `(rect.width>0)` 形式对无 width 的旧引擎也安全 |
| REV-04 | 全局 `storage` 无 try/catch、无痕验证无效 | 严重 | 已关闭（CR-06） | `user-guide.js:91-113` 私有读写各自 try/catch、`:78-79` 内存降级、`:115-120` 统一 `[user-guide]` 前缀；全文未引用全局 `storage` |
| REV-05 | 步骤 2 高亮 `#side-menu` 几何不成立 | 一般 | 已关闭（CR-01） | `user-guide.js:43` 改 `nav.navbar-static-side`（`position:fixed;width:200px;height:100%`，非被 slimScroll 裁切的长 ul）；`:266-269` 再把洞夹进取口尺寸 |
| REV-06 | 窄屏 load 时序与 769 阈值 | 一般 | 已关闭（CR-04），残留一条尾巴 → R3-01 | `:25-27`、`:122-133`、`:335` 首行拦截；`:198-202` 另加 resize/scroll 重算（超出原建议） |
| REV-07 | 步骤 3 文案应为悬停 | 一般 | 已关闭（CR-05） | `:51` "鼠标移到「消息」可查看公告列表…"，双向断言见 checker |
| REV-08 | 遮罩点击穿透竞态 | 一般 | 已关闭（CR-09） | `user-guide.css:13/:19` 无 pointer-events；`user-guide.js` 全文无 `pointerEvents`；与 layer 自身口径（`.layui-layer-shade{pointer-events:auto}`）一致 |
| REV-09 | 与既有全局 Esc 共存 | 一般 | 已关闭（CR-07） | `:193-197` 绑 `document` 的 `keydown.userGuide`，无 `return false`/`stopPropagation`/`preventDefault`；`:374-375` close 解绑；入口用独立命名空间 `.userGuideEntry`，jQuery 3.7.1 整段 token 匹配不碰撞 |
| REV-10 | close 需可枚举且无误删 | 一般 | 已关闭（CR-08） | `:136-165` 单 wrapper、`:376` 唯一 `remove('#ugLayer')`、`:371-377` 复位；`:139` 挂到 body 末位，为 `#csChatEntry` 的兄弟，不被祖先裁切 |
| REV-11 | 层级余量（正面结论） | 一般 | 已关闭 | `:14-16` 常量 + `:159-161` JS 单点落地，CSS 全文无 z-index；19900000 段对 19891099/19891014 余量充足 |
| REV-12 | topnav 与移动端无引导无入口 | 一般 | 部分关闭：代码划界正确，欠书面记录 | 已在 `02` 兼容性小节补写，见本报告 §4 |
| REV-13 | 不得写入共用 `index.js`、引用带版本号 | 一般 | 已关闭（CR-11） | `index.html:18/:533` 均 `?v=4.8.3`；`static/ruoyi/index.js` 零差异；加载顺序晚于 `index.js` |
| REV-14 | `node --check` 不能证明 ES5 | 一般 | 已关闭（CR-10） | checker 内主控给定正则零命中；主控另独立 `grep -nE` 复跑零命中；`class=` 字符串不误报已核 |
| REV-15 | 步骤 6 降级前提要分根因 | 一般 | 部分关闭：代码天然覆盖两原因，用例已分条，且乙更正首轮"必然降级"表述 | `index.html:251` 的 `.hide`（带 important）与 `@media(max-width:768px){.content-tabs{display:none}}` 都被 `:232` 捕获；`tagsView` 种子为 true（`sql:551`、`SysIndexController.java:60`），默认桌面步骤 6 正常高亮 |
| REV-16 | PII 与越界面 | 一般 | 已关闭（CR-12） | 无后端请求、文案全字面量（`:35-72`）、写入白名单（`:87-89`、`:361-366`）；`git diff --stat` 仅 1 文件 9 插入 0 删除，无 `.java`/SQL/`ShiroConfig` |

小结：**13 已关闭 / 3 部分关闭（REV-12、REV-15 只欠与已补文档，REV-15 代码到位）/ 0 未关闭**；无新增阻断、无新增严重。

## 2. 主控上交的 5 项判定结果

| 项 | 内容 | 判定 | 处置 |
|---|---|---|---|
| A | `#ugLayer` 为 `position:static`、三 z-index 仍由 JS 内联，是否等价满足契约 | **等价满足，不改** | static 定位元素 z-index 无效且 wrapper 块内无 transform/opacity/filter/will-change，不建层叠上下文；三份实际加载的 CSS 未给 body/#wrapper/.gray-bg 加 transform 类属性，fixed 包含块仍是视口；与 `.navbar-static-side`(2001)、`.navbar-static-top`(1000) 同处根上下文，数值差五个数量级。脆弱点只在 `css:5` 一行，其断言关键词不全 → R3-02 |
| B | `.ug-entry` 自定蓝底白字 | **接受乙的反对意见，改** | 顶栏底色随皮肤变（skins.css:16/:194 等五套，种子 `sql:542` skin-blue），既有口径是"透明底 + 白字 + hover 压暗"（skins.css:26-38、:41-46），固定实色会在五套皮肤下产生五种撞色 → R3-04。尺寸/边距/图标字形（font-awesome `\f14e`）乙已核过，无需改 |
| C | stub jQuery 的绑定去重断言能否作单元级证据 | **接受，但限定表述并补强** | stub 的多事件拆分与真实 `event.remove` 同构，`off-before-on` 幂等形态确实被覆盖；命名空间匹配偏差方向保守（只会误报失败）。但 mjs:337 恒真 → R3-03；真实去重由浏览器 `$._data` 三条断言承担，已写入验收脚本 |
| D | `ugEnsureNodes` 返回的死字段 `layer` | **建议级** | 全文无 `.layer` 属性访问，两个调用方（`:208`、`:254`）只读 tip/mask/hole，且不在对外 API 上；同字段两种语义属误导 → R3-06 顺手删 |
| E | 手动重播不避让模态弹窗 | **非缺陷，主控原假设错误** | 乙在打包源码实测：layer 默认 `shade:0.3`，shade 节点为 `z-index:(zIndex-1)` 的满屏可命中遮罩且 confirm 的 `shadeClose` 默认 false → confirm 打开期间入口根本点不到，我描述的"压住初始密码框"在鼠标路径上不可达。CR-03 只挡自动播放既正确又充分。唯一可达变体是 `shade:false` 的 toast（`ry-ui.js:434`），后果仅"看不见一条 3 秒提示"，建议级，落文档不改码 |

## 3. 新发现与派工

| 编号 | 级别 | 主题 | 处置 |
|---|---|---|---|
| R3-01 | 一般（功能缺口） | 折叠动画期间高亮不重算：`.navbar-minimalize` 不触发 resize/scroll，侧栏 200↔70px 全靠 CSS 类驱动，CR-04 的"折叠中间态降级"只闭合一半 | 派甲：加 `.navbar-minimalize` 的 `click.userGuide` 委托触发 `ugLocate`（同命名空间，close 自动解绑） |
| R3-02 | 一般（断言鉴别力） | wrapper 层叠上下文断言关键词漏 `overflow`：`overflow:hidden` 不建上下文却会裁掉 9999px 外扩阴影，功能等效失效而 138 项仍全绿 | 派甲：关键词补 `overflow|contain|isolation|perspective|mix-blend-mode` |
| R3-03 | 一般（证据边界） | 138 项零渲染层覆盖（`lengthOf` 默认 exists=1 使创建分支与四个按钮绑定从未执行；`ugGo` 被整体替换使 `ugRender/ugLocate/ugTipXY` 从未跑）；另 mjs:337 为恒真断言 | 派甲：补 6～10 项纯函数与 DOM 层断言（placement 五向 + 四处夹取、exists:0 环境跑创建分支、放行一次 `ugLocate` 断居中分支），并把恒真项改成有鉴别力形式；主控侧同步在 `05/06` 标注未覆盖面 |
| R3-04 | 一般（用户可见一致性） | `.ug-entry` 配色与皮肤口径不一致 | 派甲：改透明底 + 白字 + `rgba(0,0,0,0.1)` hover |
| R3-05 | 建议 | `close()` 未清 `ugLayerTimer`：让位重试待定时公开调用 close 后，500ms 定时器仍会触发 `ugAutoAttempt`，标记为空且无弹层时引导自行弹出 | 派甲：`:376` 前补 clearTimeout 并置 0，附注释 |
| R3-06 | 建议 | `layer` 死字段 | 派甲：删键 |
| R3-07 | 建议 | UA 判定与项目 `$.common.isMobile()`（`ry-ui.js:1774-1776`）分叉，微信 PC 内置浏览器被无谓抑制 | 派甲：改用 `$.common.isMobile()`（带 typeof 保护）并保留 769 宽度判定；不改则回报理由供文档记录 |
| N-06 | 建议 | resize/scroll 重算无节流且 `.ug-hole` 带 0.18s 过渡（仓库先例 `static/js/resize-tabs.js` 自带 1000ms throttle） | **不派工**：按乙要求先看真机是否真卡再决定，浏览器验收时由主控判定，不凭猜测加复杂度 |

## 4. 文档收口（本轮由主控落）

- 已知限制补写：topnav 风格与移动端既无自动播放也无重播入口（REV-12/A-01，用户若已在左侧风格点"不再提示"，切到顶部风格后无处解除，需人工清 `localStorage` 键 `ruoyi.userGuide.state`）；手动重播不避让模态弹窗——模态遮罩本身已阻止该次点击（E）；无遮罩 toast 期间引导蒙层会盖住该提示（建议级）。已写入 `02` 兼容性小节。
- 用例修正：TC-19 期望从"控制台无 error"改为"无非 `[user-guide]` 前缀的未捕获异常"（设计内 `console.error` 告警会误判失败）；TC-22 前提更正为"面板 `shade` 覆盖顶栏，入口真实点击不可达，降级路径由程序触发复现"；TC-23 与 TC-18 的根因保持分条（配置关闭页签 vs 窄屏媒体查询）。已写入 `04`。
- 追踪闭合：AC-01～AC-07 → DEV-01～04 → 代码行 → TC-01～TC-25 → 结果，见 `03` 与 `05/06`；`04` 的 AC×TC 矩阵无需调整（TC-12 作废、TC-19 取代关系已记）。

## 5. 门禁判定

## 6. 第三轮复审（主控 15:06～15:12，独立复核非采信回报）

### 6.1 R3-01～R3-07 闭合

逐条在集成树 grep 到行号、断言与变异三重对应，完整证据见 `05` §6/§6.1/§6.2。结论：**7 条全部真实落实**，其中 R3-03 的"渲染层零覆盖"是本轮最大改动——探针改用迷你 DOM 并删掉 `box.ugGo` 替换，断言 138 → 229，新增的 28 条渲染层断言经变异 M-D/M-F 证明有鉴别力（不是把数字堆上去）。甲自曝的 10 条恒真/假阳性/误命名已逐条 grep 验证删除或改名到位，且全文再无 `check(…, true, …)` 形式。

### 6.2 本轮唯一新增的独立复核价值

主控自注 5 处变异（含甲未测的 `UG_TIP_Z_INDEX` 降级），失败计数与甲自报的 M1/M2/M8 完全一致。**过程同样入证**：M-B/M-C 首次 `perl -0pi` 注入正则失配，得到"229 全过"——若直接引用就会被读成"断言漏检"这一负面证据。改按行号注入并先 grep 落地计数后，才得到真实的 7 条与 3 条失败。教训写入 `05` §6.1 引注。

### 6.3 新发现（本轮）

| 编号 | 级别 | 主题 | 处置 |
|---|---|---|---|
| R4-01 | 一般（视觉瞬时态） | 折叠瞬间的居中降级会**粘住**：`index.js:110-116` 先 `hide()` 再 `fadeIn(500)`，R3-01 的委托在点击同步时刻测量，步骤 1 的 target（`#side-menu` 内）此刻隐藏 → 走居中降级；`fadeIn` 结束后 target 恢复可见，但没有任何事件再触发重算，引导会保持居中直到换步或滚动 | 定级一般非严重：降级路径本身是契约要求的安全行为（宁可居中不可画错洞），无数据/流程影响，且**优于 R3 前**（此前是洞停在旧宽度）。修法要么延时重算、要么动画监听，两者均在 `contract-amendments-R3.md` 的"不做清单"里，理由是为一处瞬时视觉状态引入定时器或动画事件不划算。**转环节 4 真机判定**：若人眼可见且观感不可接受，再作为缺陷回炉（届时优先方案是点击后单次 `setTimeout(ugLocate, 600)`，仍不加动画监听） |
| R4-02 | 建议（口径残留） | R3-07 改用 `$.common.isMobile()` 后，纯血鸿蒙（OpenHarmony UA 不含 Android/iPhone）手机被判桌面 → 可能自动播放 | **已缓解，无需改码**：`user-guide.js:127-128` 的 769 宽度闸门独立于 UA 判定仍然生效，真机视口 <769 一律不自动播放；只有"UA 未列出且视口 ≥769"这种桌布形态才会播，而那本身就该按桌面处理。要扩大 UA 拦截面必须同步改 `index.js:51` 的侧栏收起判定，否则两处口径自相矛盾——属范围外，记 `02` 已知限制 |
| R4-03 | 建议（文档） | 折叠委托引入后，`close()` 的 `$(document).off(".userGuide")`（`js:382`）同时解绑 Esc/resize/scroll/click 四类，重播时由 `ugBindGlobal` 一次恢复 | 甲已在断言里覆盖（"重播后引导绑定恢复为 4 处"，M-B 变异即由该条捕获），无需额外动作 |

### 6.4 门禁判定（替换 §5 的临时结论）

- **G3：有条件通过**。依据：`05` §6 显示 R3-01～R3-07 全部落实且集成后复跑 229/229、ES5 独立零命中、`mvn package` BUILD SUCCESS、jar 与运行态字节一致；变异 5/5 被捕获；越界核对无 `.java`/SQL/配置/依赖改动；`index.html` 三轮均保持 9 插入 0 删除。全仓无未关闭的阻断或严重问题（首轮 4 严重、二轮 3 一般均已闭合）。
- "有条件"指的是**验证完整性条件**，不是审查发现条件：AC-01～AC-06 的浏览器行为仍未实跑（17 条 TC 阻塞于登录凭据），R4-01 与 N-06 的观感判定必须等真机。若环节 4 暴露视觉级问题，按缺陷回炉并重新过 G3。
- 是否建议合并：**仍不建议在环节 4 完成前合并**；即便环节 4 通过，合并/推送/部署由人工在 G4 决定，智能体不代执行（当前工作树改动未提交）。
- §5 的"退回第三轮"结论已完成使命，保留原文作为门禁历史，不再作为当前状态。

### 6.5 顺带关闭乙遗留的静态未验证项

乙 §4-4 只核到 `font-awesome.min.css` 的 `\f14e` 码点、未验字体文件是否真含该字形。主控 15:15 实测：`static/fonts/fontawesome-webfont.svg` 内存在 `glyph glyph-name="compass"` 且 `unicode="&#xf14e;"`；`fontawesome-webfont.ttf` 的 post 表字形名命中 `compass` 1 次（同表对照已用图标 `lock` 亦命中，排除检索方式假阴性）。入口图标自此有静态实证，仅"渲染后的实际观感"仍归浏览器。

## 7. 环节 4 真机验收后的补记（主控 21:07）

### 7.1 R4-01 由"待真机判定"转为实测成立

`e2e-user-guide.txt` 第 8 轮：折叠动画结束 900ms 后步骤 1 仍为 `{center:true, hole:false}`，而 target 已可见且与洞相距 `dy=64 / dh=62.8`。判定：**居中降级会无限期粘滞到换步或滚动，不是瞬时态**。定级维持一般（纯视觉、无数据与流程影响、且降级本身是契约要求的安全行为），但因它让"引导用户看这个元素"这一步实际没指到元素，**不建议按原样长期留在主干**：最小修法是折叠委托回调内追加单次 `setTimeout(ugLocate, 600)`，仍属 `contract-amendments-R3.md` 不做清单，需人工决定是否另开缺陷单（本轮按用户指示未再改码）。

### 7.2 新增发现 R4-04（一般，覆盖面性质而非缺陷）

真机实测：引导播放期间 `.navbar-minimalize` 的真实鼠标点击被 `#ugMask` 拦截（Playwright `intercepts pointer events`）。含义有三：

1. R3-01 的折叠委托在正常引导路径上**触发不到**（用户点不到折叠按钮），它是为程序化触发/其他入口折叠兜底的防御性覆盖——CR-09 与 R3-01 都不需要改，但 `02/05` 里"折叠动画期间重算"的效果描述要按此收窄；
2. 由此 R4-01 的粘滞同样只能由程序触发或换步复现，真实用户遇到它的概率进一步降低（先点折叠按钮就得先跳过引导）；
3. 挂具凡涉及 target 交互一律先 `close()` 或 `trigger('click')`，这一点已写进脚本注释，避免后续维护者误判为产品缺陷。

### 7.3 门禁更新

**G3：通过**（原"有条件通过"的条件——AC-01～AC-06 浏览器行为未实跑——已在环节 4 解除：54 项断言 53 通过，TC 层 0 失败）。未关闭项仅剩：R4-01 的处置决定（人工）、TC-15 让位分支因环境造不出 confirm 而未实测（等价证据在案）。合并动作由人工授权并执行。

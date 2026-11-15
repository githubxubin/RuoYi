契约修订 R3（主控发出，依据乙的环节 3 交叉审查 `evidence/worker-B-cross-review-CR1.txt`；CR-01～CR-12 已全部落实，本文件只处理新增与遗留）

无阻断与严重项；R3-01～R3-04 为一般级必须收口，R3-05～R3-07 为建议级顺手做。仍只允许改你那 4 个文件。

1. R3-01 折叠动画期间的高亮重算缺触发源，CR-04 承诺的第四条降级只闭合了一半。事实：`user-guide.js:198-202` 只监听 `resize` 与 `scroll`，而点 `.navbar-minimalize` 既不触发 window resize 也不触发 scroll——它只切 body 的 `mini-navbar` 类并走 `fixedSidebar` 的 hide + `fadeIn(500)`（`index.js:20-27`、`:110-116`、`:129-144`），侧栏 200↔70px 全靠 CSS 类驱动。后果：引导停在步骤 1 或 2 时洞保持旧宽度，直到下次 resize 或切步。改法：给 `.navbar-minimalize` 加一条 `click.userGuide` 委托触发 `ugLocate`，绑在同一命名空间使 `close()` 现有 `off` 自动解绑、零残留；不要在 `ugGo` 里加延时重算，不要引入动画监听。对应 TC-21。（N-02）

2. R3-02 `check-user-guide.mjs:162` 的"wrapper 不建层叠上下文"关键词漏 `overflow`。风险：`overflow` 不创建层叠上下文，所以现正则不报错，但 `#ugLayer{overflow:hidden}` 会把 `.ug-hole` 的 `box-shadow:0 0 0 9999px` 压暗区（`user-guide.css:19`）整块裁掉——挖孔等效失效而 138 项仍全绿。改法：关键词补 `overflow|contain|isolation|perspective|mix-blend-mode`。（N-01）

3. R3-03 补渲染层与纯函数断言，并把恒真断言改成有鉴别力的形式。事实成因：`mjs:182` 的 `lengthOf` 对普通选择器默认返回 `exists=1`，使 `user-guide.js:138` 的创建分支永不进入，`:139-157` 的 HTML 拼装与 `:168-186` 的四个按钮绑定在探针里从未执行；`mjs:241` 又把 `ugGo` 整体替换，`ugRender/ugLocate/ugTipXY` 全部不跑。因此目前零自动化证据的契约点：按钮动作语义（跳过写 skip、末步"下一步"变"完成"并写 done）、首步 prev 禁用（`:213`、`:218-224`）、进度 `n/6` 文本（`:211`）、target 不可用时"隐藏高亮 + 气泡居中"的 DOM 表现（`:256-260`，即 CR-04 前半句）、placement 五向计算与 `:293-304` 四处视口夹取。改法（不需要浏览器，补 6～10 项）：`ugTipXY` 纯函数直接调用断言五向与四处夹取；用 `exists:0` 的环境跑创建分支并断言 4 个 click 处理器齐备、再驱动 next/skip/mute 校验落盘值；把 `ugGo` 的替换改为放行一次 `ugLocate`，断 `.ug-tip--center` 的 addClass 分支与 `hole.hide` 分支。另 `mjs:337`"入口 click 绑定不随 close 丢失"结构上不可能失败（`scopeOf` 把 `#userGuideEntry` 单独分桶，而 `ugClose` 只 off document 与 window）：请让 stub 用单一 handler 表并按 jQuery 的 `(^|\.)ns(\.|$)` 整段 token 匹配命名空间，或把入口与 document 放同桶构造反例。回报时必须自列"删改的恒真条目"。（N-03、C 项）

4. R3-04 `.ug-entry` 配色改为沿用顶栏既有口径。事实：顶栏底色随皮肤变（`skins.css:16` `.skin-blue .navbar` `#3c8dbc`，另有 green `#00a65a`、red `#dd4b39`、yellow `#f39c12`、purple `#605ca8`；种子 `sql:542` 为 skin-blue，用户可在"切换主题"里改），既有顶栏图标按钮口径是"透明底 + 白字 + hover 压暗"（`skins.css:26-28`、`:30-38`、`:41-46`，相邻折叠按钮同口径）。现状是固定 `#1c7aed` 实色压在皮肤色上，五套皮肤五种撞色。改法（纯 css，不动结构与断言）：`.ug-entry` 去底色、`color:#fff`；`.ug-entry:hover,:focus` 改 `background:rgba(0,0,0,0.1); color:#f6f6f6`。尺寸与边距乙已核过无需动（入口总高约 46 < `.navbar{min-height:50px}`），`fa-compass` 字形已核（`\f14e`）。可读性本身是安全的（单类选择器不被皮肤规则覆盖），本条只解决一致性。（B 项）

5. R3-05 `close()` 未清 `ugLayerTimer`：`:371-377` 复位了 `ugStep` 与 `ugLayerTries`，但清定时器只发生在 `ugPlay`（`:351-354`）。若通过公开 API 在让位重试待定时关闭，那个 500ms 定时器仍会稍后触发 `ugAutoAttempt`，标记为空且无弹层时引导会自己弹出来，与"已关闭"的用户预期相悖。改法：`:376` 之前补 `if (ugLayerTimer) { window.clearTimeout(ugLayerTimer); ugLayerTimer = 0; }`，并写一行注释说明为什么。（N-05）

6. R3-06 `ugEnsureNodes` 返回对象的 `layer` 键（`:137` 求值、`:164` 返回）是 append 前的空集合，全文无人读（`:208`、`:254` 只取 tip/mask/hole），同一字段两种语义属误导。改法：删掉该键。（D 项）

7. R3-07 UA 判定与项目口径分叉：`:26` 自建 `UG_MOBILE_UA` 含 `micromessenger`/`harmonyos`，项目口径是 `ry-ui.js:1774-1776` 的 `$.common.isMobile()`，`index.js:51` 用它决定是否收起侧栏。后果：微信 PC 内置浏览器（UA 同含 Windows NT 与 MicroMessenger）被判移动 → 不自动播放，而该环境侧栏顶栏完整、六步都能高亮。改法：改用 `$.common.isMobile()`（加 `typeof` 保护）并保留 769 宽度判定；若你判断不改，回报理由由我写进 `02`。CR-04 原文只写"移动 UA"未定口径，所以两种选择都不算违约。（N-04）

明确不做：
- 手动重播避让模态弹窗——乙实测 layer 的 `shade` 是 `z-index:(zIndex-1)` 满屏可命中遮罩且 confirm `shadeClose` 默认 false，confirm 打开期间入口根本点不到，该缺陷在鼠标路径上不可达；闸门只放自动播放是正确的。我落 `02` 已知限制③。（E 项）
- resize/scroll 节流——按乙要求先看真机是否真卡，不凭猜测加复杂度，浏览器验收时由我判定。（N-06）

完成后请重新执行 `node --check`、`node check-user-guide.mjs`、`git diff --stat`（相对基线 `cd4264a0` 必须仍是 `index.html` 9 插入 0 删除），回报逐条 文件:行 + 断言总数变化 + 恒真条目自查。若某条你认为不该采纳，先回报理由再停手，不要静默偏离。

契约修订 CR-1（主控发出，依据乙的独立只读复核，必须并入当前实现）

严重项 CR-01～CR-04 未落实不得交付；理由编号 R-xx 对应 07-review-report.md 的发现。

1. CR-01 步骤 2 的 target 改为 `nav.navbar-static-side`（placement 仍 right），不再是 `#side-menu`。原因：`#side-menu` 是包含用户卡片和全部层级菜单的完整 ul，高度超出侧栏可视区且被 slimScroll 裁切（`index.js:13-17`、`style.min.css` 中 `#side-menu{padding-bottom:60px}`），按 offset+outerHeight 画的洞会溢出到底部内容区，且侧栏滚动后不重算。（R-05）

2. CR-02 顶部入口不得放进 `ul.welcome-message`。原因：`@media(max-width:1000px){.welcome-message{display:none}}` 会让入口连同 `#noticeDropdown`、`.user-menu` 一起消失，AC-05 手动重播在该宽度整体不可达。改放 `.navbar-header`（`index.html:195-199`，当前只含 `.navbar-minimalize`，始终可见），作为该 div 内第二个 `<a>`：`<a id="userGuideEntry" href="javascript:;" title="操作指引" class="ug-entry"><i class="fa fa-compass"></i></a>`；外观样式写在 `user-guide.css` 的 `.ug-entry` 里，不要用内联 style，以维持"不动既有行、纯新增"。（R-02）

3. CR-03 `auto()` 必须与既有 layer 弹层互斥：触发前检查 `$('.layui-layer').length > 0`，若存在则每 500ms 重试、最多 12 次后放弃本次自动播放（放弃时不写任何标记）。原因：种子配置 `sys.account.initPasswordModify='1'`（`sql/ry_20260319.sql:547`）叠加 `pwd_update_date` 为 null 时，`index.html:385-395` 必弹 layer.confirm，而 confirm 属 layer 层级段（基址 19891014）低于引导的 19900000，遮罩会压住它的"确认/取消"按钮。（R-01）

4. CR-04 target 可见性判定必须是 `$(t).is(':visible')` 且 `getBoundingClientRect()` 宽高均大于 0，不得只判 `$(t).length`。原因：jQuery 3.7.1 的 `offset()` 对隐藏元素静默返回 `{top:0,left:0}`，只判存在性的实现会画出一个看不见的洞。（R-03）
   随之必须在真实环境里成立的四条降级：宽度 ≤1000px 时步骤 3/4；`tagsView=false` 或宽度 ≤768px 时步骤 6（`.content-tabs` 被 display:none）；客服面板打开时步骤 5（`index.html:556` 会 hide `#csChatEntry`）；点击 `.navbar-minimalize` 折叠动画期间（`#side-menu` 先 hide 再 fadeIn）步骤 1/2。
   自动播放阈值：`$(window).width() < 769` 或移动 UA 时不自动播放。原因：`index.js:50-67` 的隐藏逻辑绑在 `window.load/resize`，晚于所有 ready 回调，ready 时测量会出现"测得可见、随后消失"的中间态。（R-06）

5. CR-05 步骤 3 文案改为悬停表述：标题"消息通知"，正文"鼠标移到「消息」可查看公告列表，点开后可用"全部已读"一次清空。"不得写"点击展开/点击查看"。原因：`data-hover="dropdown"` 在全仓 static 目录内没有任何脚本处理器，实际生效的是 `.nav>li:hover .dropdown-menu`；且 `.dropdown-menu` 的 z-index 只有 1000，引导期间即使展开也在遮罩之下。（R-07）

6. CR-06 不要复用全局 `storage`（`common.js:438`，直接调 `window.localStorage` 且无 try/catch）。引导内部实现私有读写函数，自带 try/catch，异常只输出 `[user-guide]` 前缀告警并转内存标记。原因：禁用存储时 `index.html:295` 的 `storage.get("skin")` 会让 289-528 整块内联脚本抛错、ready 回调不注册、首屏 iframe 拿不到 src，页面级失败早于引导失败——因此"用无痕窗口验证引导降级"这个测试设计本身无效，验收改为在控制台覆写 `Storage.prototype.getItem/setItem` 抛异常来定点验证。（R-04）

7. CR-07 `Esc` 监听绑 `$(document).on('keydown.userGuide', ...)`，`close()` 中 `$(document).off('.userGuide')`；不得使用 `return false` 或 stopPropagation。原因：`index.js:571-576` 已在 window 上绑 keyCode 27 用于退出页签全屏，一次按键会同时命中两处，必须保证引导不干扰既有处理。（R-09）

8. CR-08 三个引导节点统一挂在同一个 wrapper `#ugLayer` 下（若运行时注入临时 style 也放进去）；`close()` 只移除 `#ugLayer` 并复位内部状态，重复调用不报错；禁止使用宽泛选择器清理。原因：`index.html` 同一 body 层存在 `#noticeCloseBtn`、`#csChatCloseBtn`、`#csChatEntry` 等既有动态节点，宽泛选择器有误删风险。（R-10）

9. CR-09 蒙层必须拦截点击，`#ugHole` 不得设 `pointer-events: none`，引导期间不承诺 target 可操作。原因：点穿步骤 1 的高亮链接会走 `menuItem()`，追加 iframe 与页签并 `scrollToTab()` 改 margin-left，还会 `$.modal.loading`（loading 属 layer 层被遮罩盖住），用户会看到"点了没反应"。（R-08）

10. CR-10 `check-user-guide.mjs` 的 ES5 检查不能只依赖 `node --check`——实测含 `const`/`let`/箭头函数/模板字符串的文件同样返回 exit 0，它只校验语法合法性不校验语言级别。改为对 `user-guide.js` 源码做正则断言零命中：`/(^|[^A-Za-z_$.])(const|let|class)[\s(]|=>|`|\.\.\.|\bObject\.assign\b|\bPromise\b/`，`node --check` 保留为附加信息。（R-14）

11. CR-11 红线重申：引导代码不得写进 `static/ruoyi/index.js`（该文件被 `index-topnav.html` 物理共用，而两页引用的 query 版本不同：`index.html:287` 是 `?v=20261113`，`index-topnav.html:338` 是 `?v=20201208`，改了会造成 topnav 页也执行引导且缓存不刷新）。`index.html` 中引用你的两个新文件必须带 `?v=4.8.3`。（R-13）

12. CR-12 数据与文案边界：文案不得出现真实账号（如 admin）、域名或密钥；不读取任何后端用户数据；`localStorage` 只写 `done|skip|mute` 三个枚举值。`/ruoyi/**` 已在 Shiro anon 列表（`ShiroConfig.java:293`），无需后端改动，diff 里出现 `ShiroConfig.java` 或任何 `.java`、任何 SQL 即为越界。（R-16）

不需要调整的部分：`#ugMask`/`#ugHole`/`#ugTip` 的 z-index 19900000/19900001/19900002 保持不变，乙已核实现有最高层级为客服悬浮球 19891099、layer 基址 19891014 且每次 open 自增，余量约 8900，覆盖关系成立；顶层 body 为 `overflow:hidden`，故 `offset()` 与视口坐标等价，定位算法不用改。

完成后请重新执行 `node --check`、`node check-user-guide.mjs`、`git diff --stat`，并在回报中逐条写明 CR-01～CR-12 的落实位置（文件:行号）。若某条你认为不该采纳，先回报理由再停手，不要静默偏离。

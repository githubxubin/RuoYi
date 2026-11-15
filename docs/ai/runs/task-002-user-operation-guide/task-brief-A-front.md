# 任务简报（甲·写入）：task-002-user-operation-guide DEV-01～DEV-04

- 工作树：`/Users/xubin/orca/workspaces/RuoYi/task-002-front`，分支 `xubin/task-002-front`（基线 `cd4264a0`）
- 本简报自包含：你的工作树里没有 `docs/ai/runs/task-002-*`，所有契约都在下面，不要去别处找。

## 目标

给若依（RuoYi 4.8.3，Spring Boot + Thymeleaf + jQuery，服务端渲染单体，无前端构建链）新增"用户操作指引"：登录进入 `/index` 后，以全屏蒙层挖孔高亮 + 气泡的形式播放 6 步导览，支持上一步/下一步/跳过/完成/不再提示，状态存 `localStorage`，顶部栏提供可随时重播的入口。

## 非目标

不做后端接口、数据库、菜单权限、管理端步骤配置；不覆盖 `index-topnav.html`；不引入任何第三方引导库（intro.js/bootstrap-tour/shepherd）；不改 `include.html` 的 `footer` 片段和全站脚本加载顺序；不做 iframe 业务页内部的元素高亮。

## 前置依赖与已确认契约（不得自行更改；确有必要先回报主控）

技术约束：**ES5 语法**（只用 `var` 和函数表达式；禁止箭头函数、`let`、`const`、模板字符串），零依赖，只可用已加载的 jQuery 3.7.1 与原生 DOM API。

1. 新文件 `ruoyi-admin/src/main/resources/static/ruoyi/js/user-guide.js`
   - 全局挂载 `$.userGuide`，公开方法：`init()`（注册顶部入口与 `Esc` 快捷键）、`auto()`（按标记决定是否自动播放）、`play(index)`（从第 1 步或指定步播放，`index` 省略时取 0）、`finish(mode)`（`mode` ∈ `done|skip|mute`，写标记并关闭）、`close()`（移除所有引导节点）、`state()`（返回当前标记字符串或 `''`）。
   - 步骤常量 `UG_STEPS`：6 项，每项字段 `target`（jQuery 选择器）、`title`、`text`、`placement`（`right|bottom|top|left|center`）。
   - DOM 节点 id 固定：`#ugMask`（蒙层，z-index `19900000`）、`#ugHole`（高亮框，`19900001`）、`#ugTip`（气泡，`19900002`）。这三个数值必须高于现有 layer（19891017）与客服悬浮球（19891099）。
   - 存储键 `ruoyi.userGuide.state`，取值仅 `done|skip|mute`，空/不存在 = 未完成 → 自动播放。读写一律包 `try/catch`；异常时降级为内存标记，使同一会话内不重复自动弹出，并只输出 `[user-guide]` 前缀的 `console.warn/error`。
2. 新文件 `ruoyi-admin/src/main/resources/static/ruoyi/css/user-guide.css`，类名前缀一律 `ug-`，包含：蒙层、高亮框（含 2px 描边 + 外扩阴影形成挖孔效果）、气泡（标题/正文/进度/按钮行）、按钮禁用态、居中降级态 `.ug-tip--center`。
3. 修改 `ruoyi-admin/src/main/resources/templates/index.html`，**只做 4 处纯新增，禁止移动或改写任何既有行**：
   - `<head>` 末尾（现第 17 行 `ry-ui.css` 之后）加 `<link th:href="@{/ruoyi/css/user-guide.css?v=4.8.3}" rel="stylesheet"/>`；
   - 客服 `<link>`（现第 530 行）之后加 `<script th:src="@{/ruoyi/js/user-guide.js?v=4.8.3}"></script>`；
   - 顶部栏 `<ul class="nav navbar-top-links navbar-right welcome-message">` 内、"文档"那个 `<li>` 之前加一个 `<li><a id="userGuideEntry" href="javascript:;" title="操作指引"><i class="fa fa-compass"></i> 指引</a></li>`；
   - 页面就绪处调用 `$.userGuide.init(); $.userGuide.auto();`（建议放在既有 `$(function () {...})` 之后新增的独立 `<script>` 块中，不改既有块内部），并给 `#userGuideEntry` 绑定 `$.userGuide.play(0)`（绑定动作可放在 `init()` 内，`index.html` 只调用两个方法即可）。
4. 新文件 `docs/ai/runs/task-002-user-operation-guide/evidence/check-user-guide.mjs`（DEV-04，一次性验证脚本，不进构建路径、不放 `src/`、不加 `package.json`）：以 stub（`window`/`document`/`localStorage`/`$`）装载 `user-guide.js`，断言：步骤数 = 6、每步 4 个字段非空、target 选择器与下方清单逐字一致、存储键与取值枚举、`$.userGuide` 六个方法齐备、z-index 常量 ≥ 19900000、源码正则粗检无 `=>`/`let `/`const `/反引号。断言失败以非 0 退出。

## 6 步 target 与文案（逐字实现，这是验收依据）

| 步 | target | placement | 标题 | 说明文案 |
|---|---|---|---|---|
| 1 | `a.menuItem[href$="/system/main"]` | right | 首页与工作台 | 这里是工作台，登录后默认停留在此页。 |
| 2 | `#side-menu` | right | 菜单导航 | 左侧是功能菜单，点击一级菜单可展开子项，选中项会在右侧以页签打开。 |
| 3 | `#noticeDropdown` | bottom | 消息通知 | 铃铛图标显示未读数量，点开可查看通知公告，并用"全部已读"一次清空。 |
| 4 | `.navbar-right .user-menu` | bottom | 个人中心 | 右上角头像菜单可进入个人中心、修改密码、切换主题或退出登录。 |
| 5 | `#csChatEntry` | left | 在线客服 | 右下角悬浮图标打开在线客服，使用中有问题可以随时咨询。 |
| 6 | `.content-tabs` | bottom | 页签与刷新 | 打开的页面以页签保留，可左右切换、关闭或用"刷新"重载当前页。 |

交互细则：进度显示 `n/6`；第 1 步"上一步"禁用；第 6 步主按钮文案为"完成"（其余步为"下一步"）；气泡固定含"上一步/下一步或完成""跳过""不再提示"三个动作；点击蒙层不前进也不关闭；`Esc` 等同"跳过"（写 `skip`）；target 不存在或 `!$(t).is(":visible")` 时隐藏高亮框、气泡降级为屏幕居中；`resize` 与滚动后重算高亮位置；`close()` 必须移除 `#ugMask/#ugHole/#ugTip` 三个节点，不留残留。移动端（`navigator.userAgent` 命中常见移动 UA，或 `window.innerWidth < 768`）不调用自动播放。

## 允许修改范围

仅上述 4 个文件：2 个新建静态资源、1 个 `index.html`、1 个 runs 目录下的验证脚本。

## 禁止修改范围

`common.js`、`ry-ui.js`、`cs-chat.js`、`static/ruoyi/index.js`、`include.html`、`index-topnav.html`、`ShiroConfig.java`、任何 `.java`、任何 `pom.xml`、任何 `sql/` 脚本；不新增依赖；不执行 `git commit`/`push`/`merge`；不启动应用、不连数据库、不做浏览器 E2E（这些归主控在验收阶段执行）。

## 验收标准（AC，你的自查依据）

| AC | 可观察结果 |
|---|---|
| AC-01 | 清标记后登录，`/index` 就绪即自动出现蒙层，第 1 步高亮首页菜单项，进度 `1/6` |
| AC-02 | 共 6 步且顺序、target、标题、文案与上表逐字一致，无空步骤 |
| AC-03 | 下一步/上一步按序切换且高亮随之变化；第 1 步上一步禁用；第 6 步主按钮为"完成" |
| AC-04 | 跳过/完成/不再提示分别写入 `skip|done|mute`，此后刷新与重新登录不再自动播放 |
| AC-05 | 任一标记存在时，点顶部"指引"入口仍从第 1 步播放 |
| AC-06 | target 缺失/不可见时居中降级且不抛 JS 错误；resize 后高亮重算；存储异常时同会话不重复弹出；移动端不自动播放 |
| AC-07 | `include.html`/`common.js`/`ry-ui.js`/`index-topnav.html` 零差异；既有交互不受影响；`mvn -B -DskipTests compile` 通过；存储值仅为枚举字符串 |

## 必跑验证命令（只跑这几条，失败时只重跑失败项）

```bash
cd /Users/xubin/orca/workspaces/RuoYi/task-002-front
node --check ruoyi-admin/src/main/resources/static/ruoyi/js/user-guide.js
node docs/ai/runs/task-002-user-operation-guide/evidence/check-user-guide.mjs
git diff --stat
```

不要求你跑 Maven 编译、浏览器验证或数据库（主控执行）。若 `node --check` 非 0，说明实现未完成，需修复后重跑。

## 交付内容（回报主控时必须包含）

1. 实际修改/新增文件清单与每个文件的改动原因；
2. 上面三条命令的原样输出与退出码；
3. `git diff --stat` 结果（证明未越界）；
4. 未验证项（明确写出 AC-01～AC-06 的浏览器行为尚未由你验证）；
5. 剩余风险与你做过的任何契约偏离（哪怕只是变量名变化，也要列出）。

## 风险与人工门禁

- `index.html` 内含已合并的 task-001 公告面板与客服悬浮球代码，行号可能因你新增而漂移——以"纯新增、不动既有行"为铁律，完成后用 `git diff` 逐行自查。
- 蒙层层级高于客服悬浮球和 layer，引导期间它们不可点属预期，但 `close()` 后必须恢复。
- 未经主控转达的人工授权，不得提交或推送。

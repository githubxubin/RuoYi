/**
 * task-002 用户操作指引契约校验（DEV-04，一次性验证脚本，不进构建路径）
 * 三段：静态契约（含 CR-10 的 ES5 语言级别正则）、渲染探针（迷你 DOM，真实跑创建分支与按钮语义）、
 * 门禁探针（layer 让位、窄屏与移动口径、存储降级、事件命名空间）。
 * 运行：node docs/ai/runs/task-002-user-operation-guide/evidence/check-user-guide.mjs
 * 断言失败以非 0 退出。真实层叠顺序、动画与皮肤观感不在本脚本范围内。
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '../../../../..');
const JS_FILE = path.join(repoRoot, 'ruoyi-admin/src/main/resources/static/ruoyi/js/user-guide.js');
const CSS_FILE = path.join(repoRoot, 'ruoyi-admin/src/main/resources/static/ruoyi/css/user-guide.css');
const HTML_FILE = path.join(repoRoot, 'ruoyi-admin/src/main/resources/templates/index.html');
const SHARED_JS = path.join(repoRoot, 'ruoyi-admin/src/main/resources/static/ruoyi/index.js');
const RY_UI = path.join(repoRoot, 'ruoyi-admin/src/main/resources/static/ruoyi/js/ry-ui.js');

// 与需求表格逐字对齐的验收依据（含 CR-01、CR-05 修订）
const EXPECTED = [
  { target: 'a.menuItem[href$="/system/main"]', title: '首页与工作台', text: '这里是工作台，登录后默认停留在此页。', placement: 'right' },
  { target: 'nav.navbar-static-side', title: '菜单导航', text: '左侧是功能菜单，点击一级菜单可展开子项，选中项会在右侧以页签打开。', placement: 'right' },
  { target: '#noticeDropdown', title: '消息通知', text: '鼠标移到「消息」可查看公告列表，点开后可用“全部已读”一次清空。', placement: 'bottom' },
  { target: '.navbar-right .user-menu', title: '个人中心', text: '右上角头像菜单可进入个人中心、修改密码、切换主题或退出登录。', placement: 'bottom' },
  { target: '#csChatEntry', title: '在线客服', text: '右下角悬浮图标打开在线客服，使用中有问题可以随时咨询。', placement: 'left' },
  { target: '.content-tabs', title: '页签与刷新', text: '打开的页面以页签保留，可左右切换、关闭或用“刷新”重载当前页。', placement: 'bottom' },
];

const PLACEMENTS = ['right', 'bottom', 'top', 'left', 'center'];
const API_METHODS = ['init', 'auto', 'play', 'finish', 'close', 'state'];
const Z_PINNED = { UG_MASK_Z_INDEX: 19900000, UG_HOLE_Z_INDEX: 19900001, UG_TIP_Z_INDEX: 19900002 };
const BTN_KEYS = { prev: '#ugTip .ug-btn__prev', next: '#ugTip .ug-btn__next', skip: '#ugTip .ug-btn__skip', mute: '#ugTip .ug-btn__mute' };
// CR-10：node --check 只校验语法合法性、不校验语言级别，ES5 一律靠本正则零命中
const NON_ES5 = /(^|[^A-Za-z_$.])(const|let|class)[\s(]|=>|`|\.\.\.|\bObject\.assign\b|\bPromise\b/;
const UG_RECT = { left: 12, top: 34, width: 200, height: 40 };
const DESKTOP_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148';
const ANDROID_UA = 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36';
// R3-07 后移动判定完全沿用项目口径，这两条用来钉住口径边界
const HARMONY_UA = 'Mozilla/5.0 (Phone; OpenHarmony 5.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/114.0.0.0 Safari/537.36 ArkWeb/4.1.6.1 Mobile';
const WIN_WECHAT_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/107.0 Safari/537.36 MicroMessenger/3.9.5 WindowsWechat';
// 与 ry-ui.js 的 $.common.isMobile 等价，stub 依赖，源码变化时由断言先失败提醒
const PROJECT_MOBILE_UA = /(Android|iPhone|SymbianOS|Windows Phone|iPad|iPod)/i;

const results = [];
function check(name, pass, detail) {
  results.push({ name, pass });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${pass ? '' : `   -> ${detail}`}`);
}
function eq(name, actual, expected) {
  check(name, actual === expected, `期望 ${JSON.stringify(expected)}，实际 ${JSON.stringify(actual)}`);
}
// 读声明块，替代易被反向引用穿过的否定预查
function decls(rule) {
  const out = {};
  (rule.match(/([a-z-]+)\s*:\s*([^;}]+)/g) || []).forEach((m) => {
    const i = m.indexOf(':');
    const k = m.slice(0, i).trim();
    const v = m.slice(i + 1).trim();
    out[k] = out[k] ? out[k] + ' | ' + v : v;
  });
  return out;
}
function ruleOf(sel) {
  return (css.match(new RegExp(sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*\\{([^}]*)\\}')) || [, ''])[1];
}

const src = fs.readFileSync(JS_FILE, 'utf8');
const css = fs.existsSync(CSS_FILE) ? fs.readFileSync(CSS_FILE, 'utf8') : '';
const html = fs.readFileSync(HTML_FILE, 'utf8');

// ---------------------------------------------------------------- 静态契约
console.log('---------- 装载与步骤文案（AC-02 / CR-01 / CR-05）----------');

const store = new Map();
const storageStub = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => { store.set(k, String(v)); },
  removeItem: (k) => { store.delete(k); },
};
// 装载期只允许挂 $.userGuide，任何 DOM 访问都必须报错，防止脚本在装载期抢跑
const $ = function jqStub() {
  throw new Error('user-guide.js 在装载期访问了 DOM，只应定义函数并挂载 $.userGuide');
};
const loadBox = {
  window: { localStorage: storageStub, console, innerWidth: 1280, innerHeight: 800 },
  document: { title: '若依系统首页' },
  navigator: { userAgent: DESKTOP_UA },
  localStorage: storageStub,
  $,
  console,
};
let loadError = null;
try {
  vm.runInNewContext(src, loadBox, { filename: 'user-guide.js' });
} catch (e) {
  loadError = e;
}
check('[基线] 装载期零 DOM 访问、无异常', loadError === null, loadError && loadError.message);
const steps = Array.isArray(loadBox.UG_STEPS) ? loadBox.UG_STEPS : [];
const api = (typeof $.userGuide === 'object' && $.userGuide) || {};

check('[基线] UG_STEPS 为数组且步骤数 = 6', steps.length === 6, `实际 ${steps.length}`);
EXPECTED.forEach((want, i) => {
  const got = steps[i] || {};
  eq(`第 ${i + 1} 步 target 逐字一致`, got.target, want.target);
  eq(`第 ${i + 1} 步 title 逐字一致`, got.title, want.title);
  eq(`第 ${i + 1} 步 text 逐字一致`, got.text, want.text);
  eq(`第 ${i + 1} 步 placement 一致`, got.placement, want.placement);
});
check('[CR-05] 步骤 3 改成悬停表述', /鼠标移到/.test(steps[2] ? steps[2].text : ''), steps[2] && steps[2].text);
check('[CR-05] 步骤 3 不再承诺点击展开', !/点开可查看|点击查看|点击展开/.test(steps[2] ? steps[2].text : ''), steps[2] && steps[2].text);
const fieldIssues = [];
steps.forEach((step, i) => {
  ['target', 'title', 'text', 'placement'].forEach((f) => {
    if (typeof step[f] !== 'string' || step[f].trim() === '') fieldIssues.push(`第 ${i + 1} 步 ${f} 空`);
  });
  if (!PLACEMENTS.includes(step.placement)) fieldIssues.push(`第 ${i + 1} 步 placement=${step.placement}`);
});
check('[基线] 每步 4 个字段非空且 placement 合法（无空步骤）', fieldIssues.length === 0, fieldIssues.join(', '));

console.log('\n---------- 常量、API 与层级（AC-07 / CR-06 / CR-11 / CR-12 / R3-07）----------');
eq('[基线] 存储键 = ruoyi.userGuide.state', loadBox.UG_STORAGE_KEY, 'ruoyi.userGuide.state');
check('[基线] 取值枚举恰为 done|skip|mute',
  Array.isArray(loadBox.UG_STATE_VALUES) && loadBox.UG_STATE_VALUES.join('|') === 'done|skip|mute',
  JSON.stringify(loadBox.UG_STATE_VALUES));
API_METHODS.forEach((m) => eq(`[基线] $.userGuide.${m} 为函数`, typeof api[m], 'function'));
eq('[基线] $.userGuide 方法数 = 6', Object.keys(api).length, 6);
Object.keys(Z_PINNED).forEach((name) => {
  eq(`[基线] ${name} 保持契约值`, loadBox[name], Z_PINNED[name]);
  check(`[基线] ${name} 高于 layer 基址 19891014 与客服悬浮球 19891099`, loadBox[name] > 19891099, `实际 ${loadBox[name]}`);
});
check('[基线] 层级递增：蒙层 < 高亮框 < 气泡',
  loadBox.UG_MASK_Z_INDEX < loadBox.UG_HOLE_Z_INDEX && loadBox.UG_HOLE_Z_INDEX < loadBox.UG_TIP_Z_INDEX,
  Object.keys(Z_PINNED).map((n) => loadBox[n]).join('/'));
check('[基线] 源码含三个节点 id', ['#ugMask', '#ugHole', '#ugTip'].every((id) => src.includes(id)), '缺节点 id');
eq('[CR-03] layer 探测选择器', loadBox.UG_LAYER_SELECTOR, '.layui-layer');
eq('[CR-03] 让位重试上限 12 次', loadBox.UG_LAYER_MAX_TRIES, 12);
eq('[CR-03] 让位重试间隔 500ms', loadBox.UG_LAYER_RETRY_INTERVAL, 500);
eq('[CR-04] 自动播放宽度阈值与 index.js 同口径', loadBox.UG_AUTO_MIN_WIDTH, 769);
check('[CR-06] 不复用 common.js 的全局 storage 对象', !/(^|[^.\w$])storage\s*\.\s*(get|set|remove)/m.test(src), '源码调用了全局 storage');
check('[CR-06] 私有读写自带 try/catch', (src.match(/catch\s*\(\s*e\s*\)/g) || []).length >= 2, 'catch 块少于 2 处');
check('[CR-06] 日志带 [user-guide] 前缀且只拼一处', (src.match(/\[user-guide\]/g) || []).length === 1, '前缀出现次数异常');
check('[R3-07] 移动判定沿用项目口径 $.common.isMobile', /\$\.common\.isMobile\s*\(\s*\)/.test(src), '未调用 $.common.isMobile');
check('[R3-07] 已删除自建 UA 常量表', !/UG_MOBILE_UA|iphone\|ipod|harmonyos/i.test(src), '仍留自建 UA 表');
check('[R3-07] $.common 缺失时有 typeof 保护', /typeof \$\.common\s*!=/.test(src), '缺 typeof 保护');
check('[R3-07] stub 正则与 ry-ui.js 的 isMobile 一致',
  (fs.readFileSync(RY_UI, 'utf8').match(/isMobile: function \(\)\s*\{\s*\n?\s*return navigator\.userAgent\.match\(\/(.+?)\/i\)/) || [])[1] === PROJECT_MOBILE_UA.source,
  'ry-ui.js 口径与 stub 不符，需复核探针');
check('[CR-11] 未把引导代码写进共用的 static/ruoyi/index.js', !fs.readFileSync(SHARED_JS, 'utf8').includes('userGuide'), 'index.js 被污染');
check('[CR-11] index.html 两个引用均带 ?v=4.8.3',
  html.includes('/ruoyi/css/user-guide.css?v=4.8.3') && html.includes('/ruoyi/js/user-guide.js?v=4.8.3'), '缺版本号');
check('[CR-12] 文案无真实账号', !/\badmin\b|\bry\b/i.test(src + css), '出现真实账号');
check('[CR-12] 文案无域名、外链与密钥字样', !/https?:|\.vip\b|\.com\b|\.cn\b|appsecret|api[_-]?key/i.test(src), (src.match(/https?:|\.vip\b|\.com\b|\.cn\b|appsecret|api[_-]?key/i) || [''])[0]);
check('[CR-12] 不读取任何后端数据', !/\$\.(ajax|get|post|getJSON|load)\s*\(/.test(src), '源码出现后端请求');
check('[CR-12] 落盘只写枚举变量而非字面量',
  /setItem\s*\(\s*UG_STORAGE_KEY,\s*state\s*\)/.test(src) && !/setItem\s*\([^)]*["']/.test(src), 'setItem 参数异常');
const es5Hit = src.match(NON_ES5);
check('[CR-10] 非 ES5 语法零命中（const/let/class、=>、反引号、...、Object.assign、Promise）',
  es5Hit === null, es5Hit && JSON.stringify(es5Hit[0]));

console.log('\n---------- index.html 接线（CR-02 / CR-11）----------');
const header = (html.match(/<div class="navbar-header">[\s\S]*?<\/div>/) || [''])[0];
const welcome = (html.match(/<ul class="nav navbar-top-links navbar-right welcome-message">[\s\S]*?<\/ul>/) || [''])[0];
check('[CR-02] 入口位于始终可见的 .navbar-header', header.includes('id="userGuideEntry"'), header.slice(0, 140));
check('[CR-02] 入口为 class="ug-entry" 的第二个 a', (header.match(/<a /g) || []).length === 2 && header.includes('class="ug-entry"'), header);
check('[CR-02] 入口已移出 ul.welcome-message（≤1000px 会被整体隐藏）', !welcome.includes('userGuideEntry'), '仍在 welcome-message 内');
check('[CR-02] 入口用 CSS 类而非内联 style', !/id="userGuideEntry"[^>]*style=/i.test(html) && css.includes('.ug-entry'), '内联样式或缺 .ug-entry');
check('[CR-02] 折叠按钮等既有行未被改写', html.includes('<a class="navbar-minimalize minimalize-styl-2" style="color:#FFF;" href="javascript:;" title="收起菜单">'), '折叠按钮行发生变化');
check('[CR-11] 页面就绪只调 init 与 auto', /\$\.userGuide\.init\(\);/.test(html) && /\$\.userGuide\.auto\(\);/.test(html), '调用点缺失');
check('[CR-11] 既有 ready 块保持独立、未就地插入', (html.match(/\$\(\s*function/g) || []).length === 2 && html.includes('loadNoticeTop();\n});'), 'ready 块结构异常');
check('[CR-11] 既有 footer 与脚本加载顺序未变',
  html.indexOf('/ruoyi/js/common.js') > html.indexOf('/ruoyi/js/ry-ui.js') && html.indexOf('/ruoyi/js/user-guide.js') > html.indexOf('/ruoyi/index.js'),
  '脚本顺序发生变化');

console.log('\n---------- 样式（CR-04 / CR-08 / CR-09 / R3-02 / R3-04）----------');
check('[基线] user-guide.css 存在', css.length > 0, `未读到 ${CSS_FILE}`);
['.ug-mask', '.ug-mask--dim', '.ug-hole', '.ug-tip', '.ug-tip--center', '.ug-tip__title', '.ug-tip__text', '.ug-tip__progress', '.ug-tip__actions', '.ug-btn', '.ug-btn--disabled']
  .forEach((cls) => check(`[基线] CSS 含 ${cls}`, css.includes(cls), `未出现 ${cls}`));
check('[基线] CSS 类名一律 ug- 前缀', !/^\s*\.(?!ug-)[a-zA-Z]/m.test(css), '出现非 ug- 前缀的类选择器');
check('[基线] 高亮框 2px 描边 + 外扩阴影形成挖孔',
  /\.ug-hole\s*\{[^}]*border:\s*2px/.test(css) && /\.ug-hole\s*\{[^}]*box-shadow:[^}]*9999px/.test(css), '.ug-hole 描边或阴影缺失');
check('[基线] CSS 不重复设置 z-index（层级由 JS 落地）', !/z-index/.test(css), 'CSS 出现 z-index');
// R3-02：overflow/contain 一类裁切属性同样会砍掉 9999px 压暗阴影，与层叠上下文一并禁止
check('[CR-08/R3-02] #ugLayer 不建层叠上下文、不裁切、不锚定',
  css.includes('#ugLayer') && !/#ugLayer\s*\{[^}]*(z-index|transform|opacity|filter|will-change|overflow|contain|isolation|perspective|mix-blend-mode|clip|position:\s*(fixed|relative|sticky|absolute))/.test(css),
  (css.match(/#ugLayer\s*\{[^}]*\}/) || ['未出现 #ugLayer 规则'])[0]);
check('[CR-09] 蒙层与高亮框均未放行指针事件', !/pointer-?events|pointerEvents/i.test(css + src), '出现指针事件放行');
check('[CR-09] 蒙层全屏覆盖', /\.ug-mask\s*\{[^}]*position:\s*fixed[^}]*left:\s*0[^}]*top:\s*0[^}]*right:\s*0[^}]*bottom:\s*0/.test(css), '蒙层未全屏');
check('[CR-09] 蒙层未绑定点击推进或关闭', !/\$\(["']#ugMask["']\)\.on\(/.test(src), '蒙层绑定了点击行为');
const entryBase = decls(ruleOf('.ug-entry'));
const entryHover = decls(ruleOf('.ug-entry:hover, .ug-entry:focus'));
eq('[R3-04] 入口底色为 transparent（不写死实色块，避免与五种皮肤撞色）', entryBase.background, 'transparent');
eq('[R3-04] 入口文字为 #fff', entryBase.color, '#fff');
eq('[R3-04] hover/focus 压暗为 rgba(0, 0, 0, 0.1)', entryHover.background, 'rgba(0, 0, 0, 0.1)');
eq('[R3-04] hover/focus 文字转 #f6f6f6', entryHover.color, '#f6f6f6');
check('[R3-04] hover 与 focus 同一条规则（键盘可达）', /\.ug-entry:hover,\s*\.ug-entry:focus\s*\{/.test(css), ruleOf('.ug-entry:hover, .ug-entry:focus') || '未找到 hover 规则');
check('[R3-04] 入口不设内联样式，样式全部来自 .ug-entry', !/id="userGuideEntry"[^>]*style=/i.test(html) && Object.keys(entryBase).length > 4, JSON.stringify(entryBase));

// ---------------------------------------------------------------- 迷你 DOM
/*
 * 只实现 user-guide.js 用到的链式调用，不渲染、不排版，但真实执行 append 出的 HTML、
 * 事件表与样式写入，使 R3-03 关心的创建分支、按钮语义与降级分支成为可失败断言。
 * 单一 handler 表 + 按 jQuery 的 type 与命名空间 token 精确匹配，
 * 让 off(".userGuide") 不误删 ".userGuideEntry"、close 后归零这类断言真正有鉴别力。
 */
function makeDom(opts) {
  const env = Object.assign({
    ua: DESKTOP_UA, width: 1280, height: 800, layers: 0, broken: false, hasCommon: true,
    targetExists: true, targetVisible: true, rect: UG_RECT, tipW: 300, tipH: 130,
  }, opts || {});
  const mem = new Map();
  const nodes = {};
  // key -> 'live' | 'dead'：与 jQuery 一致，remove() 会连带清掉整棵子树的事件与数据
  const reg = {};
  const home = {};
  const handlers = [];
  const timers = [];
  const logs = [];
  const box = {};
  // 引导自建节点在未 append 前必须判为不存在，否则创建分支会被恒真地跳过
  ['#ugLayer', '#ugMask', '#ugHole', '#ugTip'].forEach((k) => { reg[k] = 'dead'; });

  const newRec = () => ({ classes: new Set(), attrs: {}, css: {}, text: '', hidden: false, removed: false });
  const normKey = (sel) => (sel === box.window ? '@window' : sel === box.document ? '@document' : String(sel));
  const rec = (key) => (nodes[key] = nodes[key] || newRec());
  const state = (key) => reg[key];
  const existsOf = (key) => {
    if (key === '@window' || key === '@document' || key === 'body' || key === '#userGuideEntry') return true;
    if (key === '.layui-layer') return env.layers > 0;
    if (state(key)) return state(key) === 'live';
    const space = key.lastIndexOf(' ');
    if (space > 0 && state(key.slice(0, space))) {
      return state(key.slice(0, space)) === 'live' && state(key.slice(space + 1)) === 'live';
    }
    return env.targetExists;
  };

  const chain = (key) => {
    const self = {
      length: existsOf(key) ? 1 : 0,
      0: { getBoundingClientRect: () => env.rect },
      get() { return this[0]; },
      width: () => env.width,
      height: () => env.height,
      outerWidth: () => env.tipW,
      outerHeight: () => env.tipH,
      is: () => env.targetVisible,
      find: (sub) => chain(key.trim() + ' ' + sub),
      on(evt, selector, fn) {
        const realFn = typeof selector == 'function' ? selector : fn;
        const delegate = typeof selector == 'function' ? null : selector || null;
        String(evt).split(' ').forEach((one) => {
          const parts = one.split('.');
          handlers.push({ key, type: parts[0], ns: parts.slice(1), fn: realFn, delegate });
        });
        return self;
      },
      off(evt) {
        String(evt === undefined ? '' : evt).split(' ').forEach((p) => {
          const parts = p.split('.');
          const type = parts[0];
          const ns = parts.slice(1);
          for (let i = handlers.length - 1; i >= 0; i -= 1) {
            const h = handlers[i];
            if (h.key !== key || (type && h.type !== type)) continue;
            if (ns.length && !ns.every((n) => h.ns.indexOf(n) > -1)) continue;
            handlers.splice(i, 1);
          }
        });
        return self;
      },
      // 空集合上 jQuery 静默无效，这里同样不落记录：选择器写错时断言会失败而不是恒真
      text: (v) => { if (self.length && v !== undefined) rec(key).text = String(v); return self; },
      css: (a, b) => {
        if (self.length && typeof a == 'string') rec(key).css[a] = b;
        else if (self.length && a) Object.keys(a).forEach((k) => { if (a[k] === '' || a[k] === null) delete rec(key).css[k]; else rec(key).css[k] = a[k]; });
        return self;
      },
      attr: (a, b) => { if (self.length) rec(key).attrs[a] = b === undefined ? '' : b; return self; },
      removeAttr: (a) => { if (self.length) delete rec(key).attrs[a]; return self; },
      addClass: (c) => { if (self.length) c.split(' ').forEach((one) => rec(key).classes.add(one)); return self; },
      removeClass: (c) => { if (self.length) c.split(' ').forEach((one) => rec(key).classes.delete(one)); return self; },
      show: () => { if (self.length) rec(key).hidden = false; return self; },
      hide: () => { if (self.length) rec(key).hidden = true; return self; },
      append(markup) {
        const ids = (markup.match(/id="([^"]+)"/g) || []).map((m) => '#' + m.slice(4, -1));
        const cls = [];
        (markup.match(/class="([^"]+)"/g) || []).forEach((m) => m.slice(7, -1).split(' ').forEach((c) => cls.push('.' + c)));
        const root = ids.length ? ids[0] : key;
        ids.concat(cls).forEach((k) => {
          nodes[k] = newRec();
          reg[k] = 'live';
          home[k] = root;
        });
        return self;
      },
      remove() {
        const doomed = Object.keys(reg).filter((k) => k === key || home[k] === key);
        doomed.forEach((k) => {
          reg[k] = 'dead';
          if (nodes[k]) nodes[k].removed = true;
        });
        if (nodes[key]) nodes[key].removed = true;
        for (let i = handlers.length - 1; i >= 0; i -= 1) {
          const hk = handlers[i].key;
          const sp = hk.lastIndexOf(' ');
          if (doomed.indexOf(hk) > -1 || (sp > 0 && doomed.indexOf(hk.slice(0, sp)) > -1)) handlers.splice(i, 1);
        }
        return self;
      },
    };
    return self;
  };

  const jq = (sel) => chain(sel === undefined ? '' : normKey(sel));
  // 复刻项目口径（ry-ui.js 的 $.common.isMobile 返回 match 数组或 null）
  jq.common = env.hasCommon ? { isMobile: () => (PROJECT_MOBILE_UA.test(env.ua) ? [env.ua] : null) } : undefined;

  const ls = {
    getItem: (k) => { if (env.broken) throw new Error('SecurityError'); return mem.has(k) ? mem.get(k) : null; },
    setItem: (k, v) => { if (env.broken) throw new Error('QuotaExceeded'); mem.set(k, String(v)); },
  };
  const noop = () => {};
  box.window = {
    localStorage: ls, innerWidth: env.width, innerHeight: env.height,
    setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
    clearTimeout: () => { timers.length = 0; },
  };
  box.window.console = { warn: (m) => logs.push(String(m)), error: (m) => logs.push(String(m)), log: noop };
  box.document = { title: '若依系统首页' };
  box.navigator = { userAgent: env.ua };
  box.localStorage = ls;
  box.console = box.window.console;
  box.$ = jq;
  vm.runInNewContext(src, box, { filename: 'user-guide.js' });

  return {
    env,
    box,
    mem,
    reg,
    nodes,
    handlers,
    timers,
    logs,
    jq,
    api: jq.userGuide,
    view: (key) => nodes[key] || newRec(),
    has: (key) => existsOf(key),
    count: (key, evt) => handlers.filter((h) => {
      if (h.key !== key) return false;
      if (!evt) return true;
      const parts = String(evt).split('.');
      return h.type === parts[0] && (!parts[1] || h.ns.indexOf(parts[1]) > -1);
    }).length,
    fire(key, evt) {
      const parts = String(evt).split('.');
      const hit = handlers.filter((h) => h.key === key && h.type === parts[0] && (!nodes[key] || !nodes[key].removed));
      hit.forEach((h) => h.fn({ keyCode: 27 }));
      return hit.length;
    },
    fireDelegated(key, delegate, evt) {
      const parts = String(evt).split('.');
      const hit = handlers.filter((h) => h.key === key && h.type === parts[0] && h.delegate === delegate);
      hit.forEach((h) => h.fn({ keyCode: 27 }));
      return hit.length;
    },
    flush() {
      const pending = timers.splice(0, timers.length);
      pending.forEach((t) => t.fn());
      return pending.length;
    },
  };
}

// ---------------------------------------------------------------- 渲染探针
console.log('\n---------- 渲染层（R3-03：创建分支、按钮语义、进度、禁用态、降级）----------');

let d = makeDom();
d.api.play(0);
eq('[R3-03] 首次播放走创建分支，append 出包裹层与三节点', ['#ugLayer', '#ugMask', '#ugHole', '#ugTip'].filter((k) => d.has(k)).join(), '#ugLayer,#ugMask,#ugHole,#ugTip');
eq('[R3-03] 三节点内联层级落地为契约值',
  [d.view('#ugMask').css['z-index'], d.view('#ugHole').css['z-index'], d.view('#ugTip').css['z-index']].join(),
  String(Z_PINNED.UG_MASK_Z_INDEX) + ',' + String(Z_PINNED.UG_HOLE_Z_INDEX) + ',' + String(Z_PINNED.UG_TIP_Z_INDEX));
eq('[R3-03] 四个按钮各绑一个 click', Object.keys(BTN_KEYS).map((k) => d.count(BTN_KEYS[k], 'click')).join(), '1,1,1,1');
eq('[AC-02] 气泡标题取当前步文案', d.view('#ugTip .ug-tip__title').text, EXPECTED[0].title);
eq('[AC-02] 气泡正文取当前步文案', d.view('#ugTip .ug-tip__text').text, EXPECTED[0].text);
eq('[AC-03] 进度显示 1/6', d.view('#ugTip .ug-tip__progress').text, '1/6');
check('[AC-03] 第 1 步上一步禁用（disabled 属性 + 禁用类）',
  d.view(BTN_KEYS.prev).attrs.disabled === 'disabled' && d.view(BTN_KEYS.prev).classes.has('ug-btn--disabled'), JSON.stringify(d.view(BTN_KEYS.prev).attrs));
eq('[AC-03] 非末步主按钮文案为下一步', d.view(BTN_KEYS.next).text, '下一步');
check('[CR-04] 目标可用时高亮框有实测尺寸且未隐藏',
  d.view('#ugHole').hidden === false && d.view('#ugHole').css.width === UG_RECT.width + 12 && d.view('#ugHole').css.left === UG_RECT.left - 6,
  JSON.stringify(d.view('#ugHole').css));
check('[CR-04] 目标可用时气泡不居中', !d.view('#ugTip').classes.has('ug-tip--center') && typeof d.view('#ugTip').css.left === 'number', JSON.stringify(d.view('#ugTip').css));
eq('[CR-04] 目标可用时蒙层不压暗', d.view('#ugMask').classes.has('ug-mask--dim'), false);
check('[CR-09] 蒙层处于显示状态以拦截点击', d.view('#ugMask').hidden === false, '蒙层被隐藏');

d.fire(BTN_KEYS.prev, 'click');
eq('[AC-03] 第 1 步点上一步不越界', d.view('#ugTip .ug-tip__progress').text, '1/6');
d.fire(BTN_KEYS.next, 'click');
eq('[AC-03] 点下一步到第 2 步并换文案', d.view('#ugTip .ug-tip__progress').text + '|' + d.view('#ugTip .ug-tip__title').text, '2/6|' + EXPECTED[1].title);
check('[AC-03] 第 2 步上一步解除禁用', d.view(BTN_KEYS.prev).attrs.disabled === undefined && !d.view(BTN_KEYS.prev).classes.has('ug-btn--disabled'), JSON.stringify(d.view(BTN_KEYS.prev).attrs));
d.fire(BTN_KEYS.prev, 'click');
eq('[AC-03] 点上一步回到第 1 步', d.view('#ugTip .ug-tip__progress').text, '1/6');
d.fire(BTN_KEYS.skip, 'click');
eq('[AC-04] 点跳过写 skip', d.mem.get('ruoyi.userGuide.state'), 'skip');
check('[CR-08] 跳过整体摘除包裹层，三子节点一并消失',
  !d.has('#ugLayer') && !d.has('#ugMask') && !d.has('#ugHole') && !d.has('#ugTip'), '仍有残留');
eq('[R3-03] 摘除后按钮处理器随子树一起清除（jQuery remove 语义）', d.fire(BTN_KEYS.next, 'click'), 0);
eq('[R3-03] 幽灵点击不会复活包裹层（选择器已失效）', d.has('#ugLayer'), false);
eq('[R3-03] 幽灵点击不会再写入标记', d.mem.get('ruoyi.userGuide.state'), 'skip');
d.api.play(3);
eq('[R3-03] 重播重建节点并重新绑上 4 个按钮', ['#ugLayer', '#ugTip'].filter((k) => d.has(k)).length + '/' + Object.keys(BTN_KEYS).map((k) => d.count(BTN_KEYS[k], 'click')).join(), '2/1,1,1,1');
eq('[AC-05] 重播后进度为第 4 步', d.view('#ugTip .ug-tip__progress').text, '4/6');

d = makeDom();
d.api.play(5);
eq('[AC-03] 末步进度 6/6', d.view('#ugTip .ug-tip__progress').text, '6/6');
eq('[AC-03] 末步主按钮文案为完成', d.view(BTN_KEYS.next).text, '完成');
d.fire(BTN_KEYS.next, 'click');
eq('[AC-04] 末步点完成写 done', d.mem.get('ruoyi.userGuide.state'), 'done');
d = makeDom();
d.api.play(2);
eq('[AC-02] 第 3 步正文为悬停表述', d.view('#ugTip .ug-tip__text').text, EXPECTED[2].text);
d.fire(BTN_KEYS.mute, 'click');
eq('[AC-04] 中途点不再提示写 mute', d.mem.get('ruoyi.userGuide.state'), 'mute');
eq('[AC-04] 不再提示后节点已摘除', d.has('#ugLayer'), false);

// CR-04：target 不可用时的降级表现（真跑 ugLocate，不再拦截 ugGo）
console.log('\n---------- 降级与定位（CR-04 / R3-03）----------');
d = makeDom({ targetVisible: false });
d.api.play(0);
eq('[CR-04] 目标不可见时隐藏高亮框', d.view('#ugHole').hidden, true);
check('[CR-04] 目标不可见时气泡加居中类且清空绝对定位',
  d.view('#ugTip').classes.has('ug-tip--center') && d.view('#ugTip').css.left === undefined, JSON.stringify(d.view('#ugTip').css));
eq('[CR-04] 降级时蒙层补回压暗', d.view('#ugMask').classes.has('ug-mask--dim'), true);
d = makeDom({ targetExists: false });
d.api.play(0);
check('[CR-04] 目标不存在时同样降级且不抛错',
  d.view('#ugTip').classes.has('ug-tip--center') && d.view('#ugHole').hidden === true, '降级未生效');
d = makeDom({ rect: { left: 5, top: 5, width: 0, height: 40 } });
d.api.play(0);
eq('[CR-04] 实测宽度为 0 时判为不可用并降级', d.view('#ugTip').classes.has('ug-tip--center'), true);
d = makeDom({ rect: { left: 5, top: 5, width: 100, height: 0 } });
d.api.play(0);
eq('[CR-04] 实测高度为 0 时判为不可用并降级', d.view('#ugTip').classes.has('ug-tip--center'), true);
d = makeDom();
d.api.play(0);
d.env.targetVisible = false;
d.api.play(1);
check('[CR-04] 步内切换会重读可见性（不缓存上一步结果）', d.view('#ugTip').classes.has('ug-tip--center'), '仍按上一步渲染');
d = makeDom({ rect: { left: 0, top: 0, width: 220, height: 900 } });
d.api.play(1);
eq('[CR-04] 贴边目标的高亮框不越出左边界', d.view('#ugHole').css.left, 0);
eq('[CR-04] 超高目标的高亮框被夹到视口内', d.view('#ugHole').css.height, 800);

// R3-01：折叠侧栏既不触发 resize 也不触发 scroll，靠委托处理器重算
d = makeDom();
d.api.init();
d.api.play(0);
const fold = d.handlers.filter((h) => h.key === '@document' && h.type === 'click' && h.ns.join('.') === 'userGuide');
eq('[R3-01] document 上有 click.userGuide 委托', fold.length, 1);
eq('[R3-01] 委托目标为 .navbar-minimalize', fold[0] && fold[0].delegate, '.navbar-minimalize');
d.env.rect = { left: 0, top: 34, width: 70, height: 400 };
d.view('#ugHole').css = {};
d.fireDelegated('@document', '.navbar-minimalize', 'click.userGuide');
eq('[R3-01] 折叠后高亮框按新宽度重算', d.view('#ugHole').css.width, 70 + 6);
d.env.targetVisible = false;
d.fireDelegated('@document', '.navbar-minimalize', 'click.userGuide');
eq('[R3-01] 折叠瞬间目标隐藏则降级', d.view('#ugTip').classes.has('ug-tip--center'), true);
// fixedSidebar 会先 hide 再 fadeIn，折叠瞬间的降级分支正是靠这条保护目标读不到
d.box.ugStep = -1;
d.view('#ugHole').css = {};
eq('[R3-01] 委托只挂 1 个处理器', d.fireDelegated('@document', '.navbar-minimalize', 'click.userGuide'), 1);
eq('[R3-01] 未播放态委托直接返回、不重算高亮框', d.view('#ugHole').css.width, undefined);
d.api.close();
eq('[R3-01] close 后折叠委托归零', d.handlers.filter((h) => h.ns.indexOf('userGuide') > -1).length, 0);
d.api.play(0);
eq('[R3-01] 重播后引导绑定恢复为 4 处', d.handlers.filter((h) => h.ns.indexOf('userGuide') > -1).length, 4);
eq('[R3-01] 委托不误挂到最小化之外的选择器', d.handlers.filter((h) => h.delegate && h.delegate !== '.navbar-minimalize').length, 0);

// placement 五向与四处视口夹取（纯函数直接断言）
const xy = makeDom().box.ugTipXY;
const GAP = makeDom().box.UG_TIP_GAP;
const EDGE = makeDom().box.UG_TIP_EDGE;
let r = xy('right', 240, 200, 200, 40, 300, 130, 1280, 800);
eq('[基线] right 按间距摆放', r.left, 240 + 200 + GAP);
eq('[基线] right 与高亮框顶部对齐', r.top, 200);
r = xy('left', 600, 200, 200, 40, 300, 130, 1280, 800);
eq('[基线] left 在目标左侧', r.left, 600 - 300 - GAP);
r = xy('bottom', 600, 200, 200, 40, 300, 130, 1280, 800);
eq('[基线] bottom 在目标下方', r.top, 200 + 40 + GAP);
r = xy('top', 600, 200, 200, 40, 300, 130, 1280, 800);
eq('[基线] top 在目标上方', r.top, 200 - 130 - GAP);
r = xy('center', 400, 300, 100, 40, 300, 130, 1280, 800);
eq('[基线] center 不改坐标（交 CSS 居中）', r.left + ',' + r.top, '400,300');
r = xy('right', 800, 100, 220, 40, 300, 130, 1280, 800);
eq('[基线] 右侧空间不足时贴右留白', r.left, 1280 - EDGE - 300);
r = xy('left', 200, 100, 58, 40, 300, 130, 1280, 800);
eq('[基线] 左侧空间不足时贴左留白', r.left, EDGE);
r = xy('bottom', 600, 700, 100, 40, 300, 130, 1280, 800);
eq('[基线] 下方空间不足时贴底留白', r.top, 800 - EDGE - 130);
r = xy('top', 600, 60, 100, 40, 300, 130, 1280, 800);
eq('[基线] 上方空间不足时贴上留白', r.top, EDGE);
r = xy('未知方位', 100, 100, 10, 10, 300, 130, 1280, 800);
eq('[基线] 未知 placement 退回原坐标', r.left + ',' + r.top, '100,100');
const right = xy('right', 800, 100, 220, 40, 300, 130, 1280, 800);
check('[基线] 夹取后气泡完整落在视口留白内', right.left + 300 <= 1280 - EDGE && right.left >= EDGE && right.top + 130 <= 800 - EDGE, JSON.stringify(right));
eq('[基线] right 夹取不改纵向坐标', right.top, 100);

// ---------------------------------------------------------------- 门禁探针
console.log('\n---------- 门禁与事件（AC-04~AC-06 / CR-03 / CR-06 / CR-07）----------');

let p = makeDom();
p.api.auto();
eq('[CR-03] 无弹层时自动播到第 1 步', p.view('#ugTip .ug-tip__progress').text, '1/6');

p = makeDom({ layers: 1 });
p.api.auto();
eq('[CR-03] 有 layer 弹层时先让位不播', p.has('#ugLayer'), false);
eq('[CR-03] 让位只排一个重试计时器', p.timers.length, 1);
eq('[CR-03] 重试间隔 500ms 生效', p.timers[0] && p.timers[0].ms, 500);
let ticks = 0;
while (p.flush() && ticks < 30) ticks += 1;
eq('[CR-03] 弹层持续存在时最多重试 12 次', ticks, 12);
eq('[CR-03] 放弃时不写任何标记', p.mem.has('ruoyi.userGuide.state') ? '已写' : '', '');
eq('[CR-03] 放弃时不建任何节点', p.has('#ugLayer'), false);
check('[CR-03] 放弃时给出 warn 级日志', p.logs.length === 1 && /放弃本次自动播放/.test(p.logs[0]), JSON.stringify(p.logs));
p.api.auto();
eq('[CR-03] 放弃后同一会话不再尝试（一次性闸门）', p.has('#ugLayer'), false);

p = makeDom({ layers: 1 });
p.api.auto();
p.env.layers = 0;
p.flush();
eq('[CR-03] 弹层关闭后的重试会播出', p.view('#ugTip .ug-tip__progress').text, '1/6');
p = makeDom({ layers: 1 });
p.api.auto();
p.mem.set('ruoyi.userGuide.state', 'skip');
p.env.layers = 0;
p.flush();
eq('[CR-03] 重试期间用户手动跳过则不再弹出', p.has('#ugLayer'), false);

// R3-05：让位重试待定期间关闭，必须取消定时器
p = makeDom({ layers: 1 });
p.api.auto();
eq('[R3-05] 关闭前确有一个待定重试', p.timers.length, 1);
p.api.close();
eq('[R3-05] close 取消待定重试定时器', p.timers.length, 0);
p = makeDom({ layers: 1 });
p.api.auto();
p.api.play(0);
eq('[R3-05] 手动播放同样取消待定重试', p.timers.length, 0);
eq('[R3-05] 取消后定时器队列为空', p.flush(), 0);
p = makeDom({ layers: 1 });
p.api.auto();
p.api.finish('skip');
eq('[R3-05] 让位期间点跳过同样取消重试', p.timers.length, 0);
p.env.layers = 0;
eq('[R3-05] 跳过写盘后重试队列已空', p.flush(), 0);
eq('[R3-05] 跳过写盘后不会自己弹出', p.has('#ugLayer'), false);

// CR-04 窄屏与 R3-07 移动口径
p = makeDom({ width: 769 });
p.api.auto();
eq('[CR-04] 宽 769 视为桌面并播放', p.has('#ugLayer'), true);
p = makeDom({ width: 768 });
p.api.auto();
eq('[CR-04] 宽 768 不自动播放', p.has('#ugLayer'), false);
p = makeDom({ ua: IPHONE_UA });
p.api.auto();
eq('[R3-07] iPhone 按项目口径不自动播放', p.has('#ugLayer'), false);
p = makeDom({ ua: ANDROID_UA });
p.api.auto();
eq('[R3-07] Android 按项目口径不自动播放', p.has('#ugLayer'), false);
p = makeDom({ ua: HARMONY_UA });
p.api.auto();
eq('[R3-07] 纯血鸿蒙（UA 无 Android/iPhone）按桌面处理，口径与 index.js 完全一致', p.has('#ugLayer'), true);
p = makeDom({ ua: WIN_WECHAT_UA });
p.api.auto();
eq('[R3-07] 微信 PC 内置浏览器按桌面处理（口径已对齐，不再自行放大判定面）', p.has('#ugLayer'), true);
p = makeDom({ ua: IPHONE_UA, width: 375 });
p.api.play(0);
eq('[AC-06] 窄屏仍可手动播放', p.view('#ugTip .ug-tip__progress').text, '1/6');
p = makeDom({ hasCommon: false });
p.api.auto();
eq('[R3-07] 缺 $.common 时按桌面处理且不抛错', p.has('#ugLayer'), true);
p = makeDom({ hasCommon: false, width: 500 });
p.api.auto();
eq('[R3-07] 缺 $.common 时宽度阈值仍生效', p.has('#ugLayer'), false);
['done', 'skip', 'mute'].forEach((v) => {
  p = makeDom();
  p.mem.set('ruoyi.userGuide.state', v);
  p.api.auto();
  eq(`[AC-04] 标记 ${v} 时不自动播放`, p.has('#ugLayer'), false);
  p.api.play(0);
  eq(`[AC-05] 标记 ${v} 时入口仍可播放`, p.has('#ugLayer'), true);
});
p = makeDom();
p.mem.set('ruoyi.userGuide.state', 'garbage');
p.api.auto();
eq('[CR-12] 非枚举脏值按未完成对待', p.view('#ugTip .ug-tip__progress').text, '1/6');

// CR-07：Esc 语义、绑定幂等与解绑范围
p = makeDom();
p.api.init();
p.api.play(2);
eq('[CR-07] Esc 处理器挂在 document 的 keydown.userGuide', p.count('@document', 'keydown.userGuide'), 1);
eq('[CR-04] resize 与 scroll 同时监听', p.count('@window', 'resize.userGuide') + p.count('@window', 'scroll.userGuide'), 2);
p.api.play(4);
p.api.play(0);
eq('[CR-07] 重复播放不产生重复绑定', p.count('@document', 'keydown.userGuide') + p.count('@document', 'click.userGuide'), 2);
eq('[CR-07] 重复播放不产生重复 window 绑定', p.count('@window', 'resize.userGuide') + p.count('@window', 'scroll.userGuide'), 2);
eq('[CR-07] 入口绑定不随重复 init 累积', (p.api.init(), p.count('#userGuideEntry', 'click.userGuideEntry')), 1);
p.env.rect = { left: 300, top: 300, width: 100, height: 40 };
p.view('#ugHole').css = {};
p.fire('@window', 'resize.userGuide');
eq('[基线] resize 后按新位置重算高亮框', p.view('#ugHole').css.left, 294);
eq('[AC-03] Esc 等同跳过并写 skip', (p.fire('@document', 'keydown.userGuide'), p.mem.get('ruoyi.userGuide.state')), 'skip');
eq('[CR-08] close 只摘除包裹层 #ugLayer', p.has('#ugLayer'), false);
eq('[CR-07] close 后 document 侧引导绑定归零', p.handlers.filter((h) => h.key === '@document' && h.ns.indexOf('userGuide') > -1).length, 0);
eq('[CR-07] close 后 window 侧引导绑定归零', p.handlers.filter((h) => h.key === '@window').length, 0);

// R3-03：入口断言要有鉴别力，先用 decoy 自证命名空间匹配器
p = makeDom();
p.api.init();
p.jq('#userGuideEntry').on('click.userGuide', () => {});
p.jq('#userGuideEntry').off('.userGuide');
eq('[R3-03] 匹配器自证：同元素上的 .userGuide 被 off(.userGuide) 删掉', p.count('#userGuideEntry', 'click.userGuide'), 0);
eq('[R3-03] 匹配器自证：.userGuideEntry 不被 off(.userGuide) 误删', p.count('#userGuideEntry', 'click.userGuideEntry'), 1);
p.jq('#userGuideEntry').off('.userGuideEntry');
p.api.init();
eq('[R3-03] 匹配器自证：off(type.ns) 精确匹配后仍可重绑', p.count('#userGuideEntry', 'click.userGuideEntry'), 1);
p.mem.set('ruoyi.userGuide.state', 'mute');
p.api.close();
eq('[AC-05] close 不摘入口绑定', p.count('#userGuideEntry', 'click.userGuideEntry'), 1);
p.fire('#userGuideEntry', 'click.userGuideEntry');
eq('[AC-05] 已有 mute 标记时入口仍从第 1 步播放', p.view('#ugTip .ug-tip__progress').text, '1/6');
eq('[CR-07] 重播时重新绑定 Esc', p.count('@document', 'keydown.userGuide'), 1);
p.api.close();
p.api.close();
eq('[CR-08] close 重复调用不报错', p.has('#ugLayer'), false);

// play 边界与 finish 语义
p = makeDom();
[[undefined, '1/6'], [0, '1/6'], [5, '6/6'], [9, '6/6'], [-3, '1/6'], [NaN, '1/6']].forEach(([arg, want]) => {
  p.api.close();
  p.api.play(arg);
  eq(`[基线] play(${String(arg)}) 落到进度 ${want}`, p.view('#ugTip .ug-tip__progress').text, want);
});
[['done', 'done'], ['skip', 'skip'], ['mute', 'mute']].forEach(([mode, want]) => {
  p = makeDom();
  p.api.play(0);
  p.api.finish(mode);
  eq(`[AC-04] finish(${mode}) 写入 ${want}`, p.mem.get('ruoyi.userGuide.state'), want);
  eq(`[CR-08] finish(${mode}) 同步关闭引导`, p.has('#ugLayer'), false);
});
p = makeDom();
p.api.play(0);
p.api.finish('bogus');
eq('[CR-12] 非法 mode 不落盘', p.mem.has('ruoyi.userGuide.state') ? '已写' : '', '');
check('[CR-12] 非法 mode 记 error 日志', /非法的完成态/.test(p.logs.join()), JSON.stringify(p.logs));
eq('[基线] state() 无标记时返回空串', p.api.state(), '');
p = makeDom();
p.mem.set('ruoyi.userGuide.state', 'done');
eq('[基线] state() 只读回真实标记', p.api.state(), 'done');

// CR-06：存储异常降级
p = makeDom({ broken: true });
p.api.auto();
eq('[CR-06] 存储异常时仍自动播放一次', p.view('#ugTip .ug-tip__progress').text, '1/6');
p.api.play(2);
p.api.auto();
eq('[CR-06] 存储异常时同会话不重复弹出', p.view('#ugTip .ug-tip__progress').text, '3/6');
p.api.finish('skip');
eq('[CR-06] 存储异常时 finish 不抛错且降级为内存标记', p.api.state(), 'skip');
eq('[CR-06] 存储异常时 finish 仍摘除节点', p.has('#ugLayer'), false);
check('[CR-06] 写失败只给 error 日志、不外抛', p.logs.length === 1 && /localStorage 写入失败/.test(p.logs[0]), JSON.stringify(p.logs));

const failed = results.filter((rr) => !rr.pass);
console.log(`\n合计 ${results.length} 项，通过 ${results.length - failed.length}，失败 ${failed.length}`);
if (failed.length) {
  console.log('失败项：\n' + failed.map((f) => `  - ${f.name}`).join('\n'));
}
process.exit(failed.length ? 1 : 0);

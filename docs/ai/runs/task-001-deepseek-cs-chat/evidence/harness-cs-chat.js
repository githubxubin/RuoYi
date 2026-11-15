const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const REPO = '/Users/xubin/orca/workspaces/RuoYi/task-001-integration-2/ruoyi-admin/src/main/resources';
const CASE = process.env.CS_JS || `${REPO}/static/ruoyi/js/cs-chat.js`;

function harness(csJsPath) {
  const body = fs.readFileSync(`${REPO}/templates/system/cschat/chat.html`, 'utf8')
    .replace(/<th:block[^>]*>[^<]*<\/th:block>/g, '')
    .replace(/<link[^>]*>/g, '')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/g, '')
    .replace(/<\/?(html|head|body)[^>]*>/g, '');
  return `<!DOCTYPE html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="file://${REPO}/static/ruoyi/css/cs-chat.css">
<script src="file://${REPO}/static/js/jquery.min.js"></script>
<script>
var ctx = "/";
var web_status = { SUCCESS: 0, WARNING: 301, FAIL: 500 };
window.__modal = []; window.__post = []; window.__dialog = [];
window.__mode = "success"; window.__response = null;
$.modal = { msgWarning: function (m) { window.__modal.push(m); } };
$.post = function (url, data, cb) {
  window.__post.push({ url: url, data: data });
  var box = { _fail: null, fail: function (h) { this._fail = h; return this; } };
  setTimeout(function () {
    if (window.__mode === "network") { if (box._fail) box._fail(); }
    else { cb(window.__response); }
  }, 0);
  return box;
};
</script>
<script src="file://${csJsPath}"></script>
</head><body class="cs-chat-page">${body}</body></html>`;
}

const OK = [], FAIL = [];
function check(name, pass, detail) {
  (pass ? OK : FAIL).push(name + (pass ? '' : '  <<< ' + detail));
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${pass ? '' : '   -> ' + detail}`);
}

(async () => {
  const dir = '/tmp/cstest';
  const file = path.join(dir, `panel-${path.basename(CASE, '.js')}.html`);
  fs.writeFileSync(file, harness(CASE));
  console.log(`被测脚本: ${CASE.replace(/^.*\/static\//, 'static/')}`);

  const browser = await chromium.launch();
  const results = [];
  const newPage = async () => {
    const page = await browser.newPage();
    const errors = [], dialogs = [];
    page.on('pageerror', e => errors.push(String(e)));
    page.on('dialog', async d => { dialogs.push(d.message()); await d.dismiss(); });
    await page.goto('file://' + file);
    await page.waitForTimeout(60);
    return { page, errors, dialogs };
  };

  // T1 载入不应抛异常，且事件绑定已建立
  let { page, errors, dialogs } = await newPage();
  check('T1 页面载入无 JS 异常', errors.length === 0, errors[0]);
  const bound = await page.evaluate(() => ($._data(document.getElementById('csChatSend'), 'events') || {}).click ? 1 : 0);
  check('T2 发送按钮 click 已绑定', bound === 1, 'click handler 未绑定（被异常中断）');
  const greet = await page.locator('.cs-bubble').first().textContent();
  check('T3 欢迎气泡已渲染', greet.includes('我是在线客服'), greet);

  // T4 计数联动
  await page.fill('#csChatContent', '你是谁');
  check('T4 输入后计数联动', (await page.textContent('#csChatCount')) === '3/2000', await page.textContent('#csChatCount'));

  // T5 成功路径
  await page.evaluate(() => {
    window.__mode = 'success';
    window.__response = { code: 0, data: { sessionUuid: 'uuid-srv-1', replyContent: '我是若依在线客服', model: 'deepseek-chat', costTime: 1200 } };
  });
  await page.click('#csChatSend');
  await page.waitForTimeout(80);
  const posts = await page.evaluate(() => window.__post);
  check('T5 点击发送发出 /system/cschat/send 且带内容',
    posts.length === 1 && posts[0].url === '/system/cschat/send' && posts[0].data.content === '你是谁',
    JSON.stringify(posts));
  const bubbles = await page.locator('.cs-bubble').allTextContents();
  check('T6 提问与回复气泡均可见', bubbles.includes('你是谁') && bubbles.includes('我是若依在线客服'), JSON.stringify(bubbles));
  check('T7 成功后清空输入并恢复按钮',
    (await page.inputValue('#csChatContent')) === '' && !(await page.locator('#csChatSend').isDisabled()),
    await page.inputValue('#csChatContent'));
  check('T8 占位气泡已移除', (await page.locator('#csTypingBubble').count()) === 0, '客服正在回复… 残留');

  // T9 业务失败路径（AC-04：保留输入、恢复按钮）
  ({ page, errors, dialogs } = await newPage());
  await page.fill('#csChatContent', '在吗');
  await page.evaluate(() => {
    window.__mode = 'success';
    window.__response = { code: 500, msg: '客服服务未配置，请联系管理员', data: { sessionUuid: 'uuid-srv-2' } };
  });
  await page.click('#csChatSend');
  await page.waitForTimeout(80);
  const b2 = await page.locator('.cs-bubble').allTextContents();
  check('T9 业务失败展示可读原因', b2.includes('客服服务未配置，请联系管理员'), JSON.stringify(b2));
  check('T10 业务失败保留输入且按钮可用',
    (await page.inputValue('#csChatContent')) === '在吗' && !(await page.locator('#csChatSend').isDisabled()),
    await page.inputValue('#csChatContent'));

  // T11 网络异常路径
  ({ page, errors, dialogs } = await newPage());
  await page.fill('#csChatContent', '在吗');
  await page.evaluate(() => { window.__mode = 'network'; });
  await page.click('#csChatSend');
  await page.waitForTimeout(80);
  const b3 = await page.locator('.cs-bubble').allTextContents();
  check('T11 网络异常有兜底文案', b3.some(t => t.includes('网络异常')), JSON.stringify(b3));
  check('T12 网络异常后按钮可再次点击', !(await page.locator('#csChatSend').isDisabled()), '按钮仍 disabled');

  // T13 受理前拦截
  ({ page, errors, dialogs } = await newPage());
  await page.click('#csChatSend');
  await page.fill('#csChatContent', '   ');
  await page.click('#csChatSend');
  const m = await page.evaluate(() => window.__modal);
  check('T13 空白输入前端拦截且不出站', m.includes('请输入咨询内容') && (await page.evaluate(() => window.__post.length)) === 0,
    JSON.stringify(m) + ' post=' + await page.evaluate(() => window.__post.length));
  await page.evaluate(len => { $('#csChatContent').val('a'.repeat(len)).trigger('input'); }, 2001);
  await page.click('#csChatSend');
  check('T14 超长输入前端拦截', (await page.evaluate(() => window.__post.length)) === 0, '仍然出站');

  // T15 XSS 与换行
  ({ page, errors, dialogs } = await newPage());
  await page.evaluate(() => {
    window.__mode = 'success';
    window.__response = { code: 0, data: { sessionUuid: 'u', replyContent: '<img src=x onerror=alert(1)>\n第二行' } };
  });
  await page.fill('#csChatContent', '<script>window.__dialog.push("injected")<\/script>');
  await page.click('#csChatSend');
  await page.waitForTimeout(80);
  const b4 = await page.locator('.cs-bubble').allTextContents();
  check('T15 用户输入按文本渲染（无脚本执行）',
    (await page.evaluate(() => window.__dialog)).length === 0 && b4.some(t => t.includes('<script>')),
    JSON.stringify(b4) + ' dialog=' + await page.evaluate(() => window.__dialog));
  check('T16 回复中的尖括号按文本渲染', b4.some(t => t.includes('<img src=x onerror=alert(1)>')), JSON.stringify(b4));
  check('T17 全程无 JS 异常', errors.length === 0, errors.join(' | '));

  await browser.close();
  console.log(`\n合计：通过 ${OK.length}，失败 ${FAIL.length}`);
  process.exit(FAIL.length ? 1 : 0);
})();

const { chromium, request } = require('playwright');
const fs = require('fs');
const BASE = 'http://127.0.0.1:8099';
const OUT = '/tmp/cstest/shots';
fs.mkdirSync(OUT, { recursive: true });

const OK = [], BAD = [];
function check(name, pass, detail) {
  (pass ? OK : BAD).push(name);
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${pass ? '' : '   -> ' + detail}`);
}

// 凭据处理：账号与口令由运行环境注入（CS_TEST_USER / CS_TEST_PASS），不写入本文件与 Git。
// 提交副本与实跑副本仅在这一处不同：实跑时由仓库外环境变量提供同一账号，其余逻辑完全一致。
const TEST_USER = process.env.CS_TEST_USER;
const TEST_PASS = process.env.CS_TEST_PASS;
if (!TEST_USER || !TEST_PASS) {
  console.error('缺少 CS_TEST_USER / CS_TEST_PASS 环境变量，拒绝运行（不内置任何凭据）');
  process.exit(2);
}
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const dialogs = [];
  const errors = [];
  page.on('dialog', async d => { dialogs.push(d.message()); await d.dismiss(); });
  page.on('pageerror', e => errors.push(String(e)));
  let sendPosts = 0;
  page.on('request', r => { if (r.url().indexOf('/system/cschat/send') >= 0) sendPosts++; });

  // 等到占位气泡消失（成功/失败都会移除），再取最后一条客服气泡
  async function sendAndReply(frame, text, expectIndex) {
    await frame.locator('#csChatContent').fill(text);
    await frame.locator('#csChatSend').click();
    await frame.locator('#csTypingBubble').waitFor({ state: 'detached', timeout: 120000 });
    const b = frame.locator('.cs-msg:not(.cs-mine) .cs-bubble');
    await b.nth(expectIndex).waitFor({ timeout: 10000 });
    return ((await b.nth(expectIndex).textContent()) || '').trim();
  }

  // 1 登录
  await page.goto(BASE + '/login');
  await page.fill('input[name="username"]', TEST_USER);
  await page.fill('input[name="password"]', TEST_PASS);
  await page.click('#btnSubmit');
  await page.waitForFunction(() => !location.pathname.endsWith('/login'), null, { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(2500);
  check('E2E-01 登录成功进入框架页', !page.url().endsWith('/login'), page.url());

  // 2 悬浮入口与面板
  await page.waitForSelector('#csChatEntry', { timeout: 15000 });
  await page.click('#csChatEntry');
  await page.waitForSelector('iframe[src*="system/cschat/panel"]', { timeout: 20000 });
  await page.locator('#csChatEntry').waitFor({ state: 'hidden', timeout: 15000 }).catch(() => {});
  let panel = page.frameLocator('iframe[src*="system/cschat/panel"]');
  check('E2E-02 点击头像打开面板 iframe', true, '');
  const greet = await panel.locator('.cs-bubble').first().textContent();
  check('E2E-03 面板内脚本正常执行（欢迎气泡）', greet.includes('我是在线客服'), greet);
  check('E2E-04 面板打开后悬浮入口自动隐藏（不再压住输入区）',
    !(await page.locator('#csChatEntry').isVisible()), '客服头像仍可见');

  // 3 真实对话（DeepSeek 出站）
  const q1 = '请用一句话介绍你自己，并说明你能做什么。';
  await panel.locator('#csChatContent').fill(q1);
  const cnt = await panel.locator('#csChatCount').textContent();
  check('E2E-05 输入后字数计数联动', cnt.startsWith(q1.length + '/'), cnt);
  await page.screenshot({ path: OUT + '/01-panel-before-send.png' });
  await panel.locator('#csChatSend').click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: OUT + '/02-panel-typing.png' });
  await panel.locator('#csTypingBubble').waitFor({ state: 'detached', timeout: 120000 });
  const reply1 = ((await panel.locator('.cs-msg:not(.cs-mine) .cs-bubble').nth(1).textContent()) || '').trim();
  const bubbles1 = await panel.locator('.cs-bubble').allTextContents();
  check('E2E-06 点击发送后提问气泡出现', bubbles1.includes(q1), JSON.stringify(bubbles1));
  check('E2E-07 收到真实模型回复（非错误占位）',
    reply1.length > 4 && !/回复…|正在回复/.test(reply1) && !/超时|未配置|异常|未启用/.test(reply1), reply1.slice(0, 120));
  check('E2E-08 成功后输入框清空且按钮可用',
    (await panel.locator('#csChatContent').inputValue()) === '' && !(await panel.locator('#csChatSend').isDisabled()),
    'input=' + await panel.locator('#csChatContent').inputValue());
  await page.screenshot({ path: OUT + '/03-panel-reply.png' });

  // 4 多轮上下文
  const q2 = '我上一句话问了你什么？请原样复述。';
  const reply2 = await sendAndReply(panel, q2, 2);
  check('E2E-09 第二轮收到回复', reply2.length > 4 && !/超时|正在回复/.test(reply2), reply2.slice(0, 120));
  check('E2E-10 多轮上下文生效（回复里复述第一轮问题）',
    reply2.includes('介绍') || reply2.includes('一句话'), reply2.slice(0, 200));

  // 5 回复期间输入的新问题不能被清空（F4）
  const q3 = '这个系统能管理菜单吗？一句话回答。';
  const keep = '这条不该被清空';
  await panel.locator('#csChatContent').fill(q3);
  await panel.locator('#csChatSend').click();
  await page.waitForTimeout(500);                       // 请求在飞、占位气泡在
  await panel.locator('#csChatContent').fill(keep);     // 等待期间输入下一个问题
  await panel.locator('#csTypingBubble').waitFor({ state: 'detached', timeout: 120000 });
  const reply3 = ((await panel.locator('.cs-msg:not(.cs-mine) .cs-bubble').nth(3).textContent()) || '').trim();
  check('E2E-19 出站期间已输入的下一条内容未被静默清空',
    (await panel.locator('#csChatContent').inputValue()) === keep,
    JSON.stringify({ reply3: reply3.slice(0, 60), now: await panel.locator('#csChatContent').inputValue() }));
  check('E2E-19b 第三轮回复正常', reply3.length > 4 && !/超时|正在回复/.test(reply3), reply3.slice(0, 120));
  await panel.locator('#csChatContent').fill('');

  // 6 XSS
  const xss = '<img src=x onerror=alert(1)>';
  const reply4 = await sendAndReply(panel, xss, 4);
  const b6 = await panel.locator('.cs-bubble').allTextContents();
  check('E2E-11 XSS 载荷按纯文本渲染且未触发脚本',
    dialogs.length === 0 && b6.some(t => t.includes('<img src=x')), JSON.stringify({ dialogs, tail: b6.slice(-2) }));
  check('E2E-11b XSS 轮次仍收到回复（未因内容被过滤而中断）',
    reply4.length > 4 && !/超时|正在回复/.test(reply4), reply4.slice(0, 120));
  await page.screenshot({ path: OUT + '/04-panel-xss.png' });

  // 7 关面板重开 → 从库回放同一会话（AC-02 续会话 + AC-07 留痕）
  const beforeClose = await panel.locator('.cs-bubble').allTextContents();
  await page.locator('#csChatCloseBtn').click();
  await page.waitForTimeout(1200);
  check('E2E-20 关闭面板后悬浮入口恢复可见', await page.locator('#csChatEntry').isVisible(), '入口未恢复');
  await page.click('#csChatEntry');
  await page.waitForTimeout(4000);
  panel = page.frameLocator('iframe[src*="system/cschat/panel"]');
  const afterReopen = await panel.locator('.cs-bubble').allTextContents();
  check('E2E-17 关闭后重开回到同一会话（提问与回复都在）',
    afterReopen.length >= beforeClose.length - 1 && afterReopen.includes(q1) && afterReopen.some(t => t.includes('<img')),
    JSON.stringify({ before: beforeClose.length, after: afterReopen.length, list: afterReopen.map(t => t.slice(0, 20)) }));
  check('E2E-18 回放内容来自数据库（服务端 XssFilter 后的形态）',
    afterReopen.some(t => /<img src="x"/.test(t)) && !afterReopen.some(t => t.includes('客服正在回复')),
    JSON.stringify(afterReopen.map(t => t.slice(0, 30))));
  await page.screenshot({ path: OUT + '/05-reopen.png' });

  // 8 我的历史：应在框架页新开 Tab（F3）
  await panel.locator('.cs-chat-history').click();
  await page.waitForTimeout(4000);
  const tabCount = await page.locator('.menuTab[data-id*="system/cschat/history"]').count();
  check('E2E-12a 查看历史在框架内新开 Tab（非浏览器新窗口）', tabCount === 1, 'Tab 数=' + tabCount);
  const hist = page.frameLocator('iframe[src*="system/cschat/history"]');
  let histRows = -1, histText = '';
  try {
    histRows = await hist.locator('.bootstrap-table table tbody tr').count();
    histText = await hist.locator('body').innerText();
  } catch (e) { histText = String(e); }
  check('E2E-12 我的对话记录页列出本次会话', histRows >= 1 && /请用一句话/.test(histText), '行数=' + histRows + ' ' + histText.slice(0, 160));
  check('E2E-12b 我的对话记录只含本人会话（无他人行）', !/xubin|ry\b/.test(histText.replace(/请用|一句/g, '')), histText.slice(0, 200));
  await page.screenshot({ path: OUT + '/05-history.png' });

  // 9 审计页
  await page.goto(BASE + '/monitor/csaudit');
  await page.waitForTimeout(4000);
  const auditRows = await page.locator('.bootstrap-table table tbody tr').count();
  check('E2E-13 客服对话审计页列出留痕会话', auditRows >= 1, '行数=' + auditRows);
  const auditText = await page.locator('.bootstrap-table').first().textContent().catch(() => '');
  check('E2E-14 审计列表列头与数据一致（用户名/消息条数/状态）',
    /用户名/.test(auditText) && /消息条数/.test(auditText) && /正常|已删除/.test(auditText), (auditText || '').slice(0, 200));
  await page.screenshot({ path: OUT + '/06-audit.png' });

  // 9b 明细：取最新一条会话，校验按会话过滤、会话信息渲染、token/耗时列与只读
  const audit = await page.evaluate(() => {
    const d = $('#bootstrap-table').bootstrapTable('getData');
    let best = null, bi = -1;
    for (let i = 0; i < d.length; i++) if (!best || d[i].sessionId > best.sessionId) { best = d[i]; bi = i; }
    return best ? { rowIdx: bi, sessionId: best.sessionId, sessionUuid: best.sessionUuid, msgCount: best.msgCount } : { rowIdx: -1 };
  });
  check('E2E-14e 审计列表能定位到本次会话行', audit.rowIdx >= 0, JSON.stringify(audit));
  let messagesPost = '';
  page.on('request', r => { if (r.url().indexOf('/monitor/csaudit/messages') >= 0) messagesPost = r.postData() || ''; });
  await page.locator('#bootstrap-table a:has-text("明细")').nth(audit.rowIdx).click();
  await page.waitForTimeout(4000);
  const detailFrame = page.frameLocator('.layui-layer iframe').first();
  const detailText = await detailFrame.locator('.bootstrap-table').first().textContent().catch(() => '<明细未打开>');
  const headText = await detailFrame.locator('.cs-audit-head').first().innerText().catch(() => '<空>');
  const ids = (await detailFrame.locator('.bootstrap-table table tbody tr td:first-child').allTextContents().catch(() => []))
    .map(t => parseInt(String(t).trim(), 10)).filter(n => !isNaN(n));
  check('E2E-22 明细请求带上了本会话 sessionUuid（服务端不再退化为全库）',
    messagesPost.indexOf('sessionUuid=' + audit.sessionUuid) >= 0, messagesPost);
  check('E2E-23 明细顶部会话信息已渲染（模型属性未被隐式 session 覆盖）',
    new RegExp('会话编号：\\s*' + audit.sessionId).test(headText) && new RegExp('消息条数：\\s*' + audit.msgCount).test(headText),
    headText.replace(/\s+/g, ' ').slice(0, 160));
  check('E2E-24 明细只列本会话消息（行数=消息条数且编号连续）',
    ids.length === audit.msgCount && ids[ids.length - 1] - ids[0] === ids.length - 1,
    JSON.stringify({ ids, msgCount: audit.msgCount }));
  check('E2E-14b 明细含模型/输入tokens/输出tokens/耗时列且有数据',
    /模型/.test(detailText) && /输入tokens/.test(detailText) && /输出tokens/.test(detailText) && /耗时/.test(detailText)
    && !/没有找到匹配的记录/.test(detailText), (detailText || '').slice(0, 220));
  const detailBtns = await detailFrame.locator('a.btn, button.btn, .btn-group a, .btn-group button').allTextContents().catch(() => []);
  check('E2E-14c 明细只读：工具条与行内无编辑/删除/新增按钮',
    !detailBtns.some(t => /编辑|删除|新增/.test(t)), JSON.stringify(detailBtns));
  check('E2E-14d XSS 载荷在审计明细里也是纯文本', /img src="x"/.test(detailText), (detailText || '').slice(0, 220));
  await page.screenshot({ path: OUT + '/07-audit-detail.png' });

  // 9c 空标识直接请求 /messages 不得返回全库消息
  const allBlank = await page.evaluate(async () => {
    const r = await fetch(prefix + '/messages', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'sessionUuid='
    });
    return await r.json();
  });
  check('E2E-25 空 sessionUuid 调 /messages 返回空集而非全库', allBlank.total === 0, JSON.stringify(allBlank).slice(0, 160));

  // 10 鉴权与越权
  const uuid = await page.evaluate(() => localStorage.getItem('csChatSessionUuid'));
  const anon = await request.newContext({ baseURL: BASE });
  const bad = await anon.post('/system/cschat/messages', { form: { sessionUuid: uuid || 'x' } });
  const badBody = await bad.text();
  check('E2E-15 未登录调用消息接口被拦截', bad.status() !== 200 || /login|登录/.test(badBody), 'HTTP ' + bad.status() + ' ' + badBody.slice(0, 100));
  const badSend = await anon.post('/system/cschat/send', { form: { content: '你好' } });
  check('E2E-15b 未登录调用 send 同样被拦截', badSend.status() !== 200 || /login|登录/.test(await badSend.text()), 'HTTP ' + badSend.status());
  await anon.dispose();

  const foreign = await page.evaluate(async () => {
    const r = await fetch(ctx + 'system/cschat/messages', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'sessionUuid=' + encodeURIComponent('00000000-0000-0000-0000-000000000000')
    });
    return await r.text();
  });
  check('E2E-15c 取不存在/他人会话历史返回业务错误而非空成功', /"code"\s*:\s*500|无权|不存在/.test(foreign), foreign.slice(0, 200));

  // 11 空输入与超长（前端拦截，不出站）—— 审计页是独立页，先回框架页重开面板
  await page.goto(BASE + '/index');
  await page.waitForTimeout(3000);
  await page.click('#csChatEntry');
  await page.waitForSelector('iframe[src*="system/cschat/panel"]', { timeout: 20000 });
  panel = page.frameLocator('iframe[src*="system/cschat/panel"]');
  await panel.locator('#csChatContent').waitFor({ timeout: 20000 });
  const before = sendPosts;
  await panel.locator('#csChatContent').fill('   ');
  await panel.locator('#csChatSend').click();
  await page.waitForTimeout(800);
  await panel.locator('#csChatContent').evaluate(el => { el.value = '啊'.repeat(2001); });
  await panel.locator('#csChatSend').click();
  await page.waitForTimeout(800);
  check('E2E-21 空白与超长输入被前端拦截、未发起出站请求', sendPosts === before, '新增出站 ' + (sendPosts - before) + ' 次');

  check('E2E-16 全程无页面 JS 异常', errors.length === 0, errors.join(' | '));
  await browser.close();
  console.log(`\n合计：通过 ${OK.length}，失败 ${BAD.length}`);
  if (BAD.length) console.log('失败项：' + BAD.join('；'));
  process.exit(BAD.length ? 1 : 0);
})();

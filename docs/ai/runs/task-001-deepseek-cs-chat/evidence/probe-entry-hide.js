const { chromium } = require('playwright');
const BASE = 'http://127.0.0.1:8099';
// 凭据处理：账号与口令由运行环境注入（CS_TEST_USER / CS_TEST_PASS），不写入本文件与 Git。
// 提交副本与实跑副本仅在这一处不同：实跑时由仓库外环境变量提供同一账号，其余逻辑完全一致。
const TEST_USER = process.env.CS_TEST_USER;
const TEST_PASS = process.env.CS_TEST_PASS;
if (!TEST_USER || !TEST_PASS) {
  console.error('缺少 CS_TEST_USER / CS_TEST_PASS 环境变量，拒绝运行（不内置任何凭据）');
  process.exit(2);
}
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await p.goto(BASE + '/login');
  await p.fill('input[name="username"]', TEST_USER);
  await p.fill('input[name="password"]', TEST_PASS);
  await p.click('#btnSubmit');
  await p.waitForFunction(() => !location.pathname.endsWith('/login'), null, { timeout: 30000 }).catch(() => {});
  await p.waitForTimeout(2500);
  for (let i = 0; i < 3; i++) {
    await p.click('#csChatEntry');
    await p.waitForSelector('iframe[src*="system/cschat/panel"]', { timeout: 20000 });
    const t0 = await p.locator('#csChatEntry').isVisible();
    await p.waitForTimeout(1500);
    const t15 = await p.locator('#csChatEntry').isVisible();
    const style = await p.evaluate(() => document.getElementById('csChatEntry').getAttribute('style'));
    console.log(`第${i + 1}次：iframe 就绪时可见=${t0}，+1.5s 后可见=${t15}`);
    console.log(`  style 片段: ${String(style).slice(-40)}`);
    await p.locator('#csChatCloseBtn').click();
    await p.waitForTimeout(1500);
    console.log(`  关闭后可见=${await p.locator('#csChatEntry').isVisible()}`);
  }
  await b.close();
})();

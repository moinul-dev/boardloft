/* LinkBasa headless QA: NODE_PATH=/tmp/golpoqa/node_modules node tests/qa-playwright.js */
const { chromium } = require('playwright-core');
const http = require('http');
const fs = require('fs');
const EXT = process.env.HOME + '/workspace/linkbasa-extension';
const SHOTS = EXT + '/screenshots';
fs.mkdirSync(SHOTS, { recursive: true });
const results = [];
const check = (name, ok, extra = '') => { results.push([name, !!ok]); console.log(ok ? 'PASS' : 'FAIL', name, extra); };

(async () => {
  const server = http.createServer((req, res) => {
    res.setHeader('content-type', 'text/html');
    res.end(`<title>Test Page ${req.url}</title><h1>hi</h1>`);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;

  const ctx = await chromium.launchPersistentContext('/tmp/linkbasa-test/profile-' + Date.now(), {
    executablePath: process.env.HOME + '/.cache/ms-playwright/chromium-1260/chrome-linux64/chrome',
    headless: true,
    args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, '--no-sandbox'],
    viewport: { width: 1280, height: 800 }
  });
  const errors = [];
  ctx.on('page', p => p.on('pageerror', e => errors.push(String(e))));

  // extension id from service worker
  let sw = ctx.serviceWorkers()[0];
  if (!sw) sw = await ctx.waitForEvent('serviceworker', { timeout: 15000 });
  const extId = new URL(sw.url()).host;
  check('extension loaded, service worker running', !!extId, extId);

  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push('newtab: ' + e));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.goto(`chrome-extension://${extId}/newtab.html`);
  await page.waitForSelector('.board');
  check('new tab workspace renders boards', await page.locator('.board').count() >= 3);
  check('page tabs render', await page.locator('.page-tab').count() === 3);
  check('clock + greeting shown', (await page.locator('#clock').innerText()).length >= 4);
  check('onboarding hint shown', await page.locator('#onboarding').isVisible());
  await page.click('#btnOnboardingOk');
  await page.screenshot({ path: SHOTS + '/newtab-dark.png' });

  // create board via UI
  await page.click('#btnAddBoard');
  await page.fill('#fName', 'QA Board');
  await page.click('#mSave');
  await page.waitForFunction(() => document.body.innerText.includes('QA Board'));
  check('create board via UI', true);

  // add link via UI
  const qaBoard = page.locator('.board', { hasText: 'QA Board' });
  await qaBoard.locator('[data-act="add"]').click();
  await page.fill('#fUrl', 'https://example.com/qa');
  await page.fill('#fTitle', 'QA Example Link');
  await page.fill('#fTags', 'qa, test');
  await page.click('#mSave');
  await page.waitForFunction(() => document.body.innerText.includes('QA Example Link'));
  check('add link via UI with tags', await page.locator('.link-tags').first().innerText().then(x => x.includes('#qa')));

  // create page via UI
  await page.click('#btnAddPage');
  await page.fill('#fName', 'QA Page');
  await page.click('#mSave');
  await page.waitForFunction(() => document.body.innerText.includes('QA Page'));
  check('create page via UI', await page.locator('.page-tab').count() === 4);
  // back to Home
  await page.locator('.page-tab', { hasText: 'Home' }).first().click();
  await page.waitForSelector('.board');

  // drag & drop simulation: dispatch HTML5 DnD events link -> another board
  const dndOk = await page.evaluate(() => {
    const boards = document.querySelectorAll('.board');
    const item = [...document.querySelectorAll('.link-item')].find(n => n.innerText.includes('QA Example Link'));
    const target = [...boards].find(b => b.innerText.includes('Daily'));
    if (!item || !target) return false;
    const dt = new DataTransfer();
    item.dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer: dt }));
    const r = target.getBoundingClientRect();
    target.dispatchEvent(new DragEvent('dragover', { bubbles: true, dataTransfer: dt, clientY: r.bottom - 5 }));
    target.dispatchEvent(new DragEvent('drop', { bubbles: true, dataTransfer: dt, clientY: r.bottom - 5 }));
    item.dispatchEvent(new DragEvent('dragend', { bubbles: true, dataTransfer: dt }));
    return true;
  });
  await page.waitForTimeout(400);
  const moved = await page.evaluate(() => {
    const daily = [...document.querySelectorAll('.board')].find(b => b.querySelector('.board-name').innerText === 'Daily');
    return daily && daily.innerText.includes('QA Example Link');
  });
  check('drag & drop link between boards', dndOk && moved);

  // search: / shortcut, filter, exact, scope, keyboard
  await page.keyboard.press('/');
  check('/ focuses search', await page.evaluate(() => document.activeElement.id === 'search'));
  await page.keyboard.type('qa example');
  await page.waitForSelector('.sr-item');
  check('smart search finds link', (await page.locator('.sr-item').count()) >= 1);
  await page.check('#exactToggle');
  await page.waitForTimeout(300);
  check('exact match rejects partial phrase', (await page.locator('.sr-item').count()) === 0);
  await page.uncheck('#exactToggle');
  await page.fill('#search', 'youtube');
  await page.selectOption('#searchScope', 'title');
  await page.waitForTimeout(300);
  const titleScope = await page.locator('.sr-item').count();
  await page.selectOption('#searchScope', 'page');
  await page.waitForTimeout(300);
  check('search scope filters work', titleScope >= 1 && (await page.locator('.sr-item').count()) >= 1);
  await page.fill('#search', '');
  await page.waitForTimeout(200);

  // privacy blur
  await page.locator('.page-tab', { hasText: 'Work' }).first().click();
  await page.waitForSelector('.board.private');
  await page.click('#btnPrivacy');
  await page.waitForTimeout(300);
  const blurred = await page.evaluate(() => {
    const el = document.querySelector('.board.private .board-links');
    return document.body.classList.contains('privacy-on') && getComputedStyle(el).filter.includes('blur');
  });
  check('privacy blur on private board', blurred);
  await page.screenshot({ path: SHOTS + '/privacy-blur.png' });
  await page.click('#btnPrivacy');
  await page.locator('.page-tab', { hasText: 'Home' }).first().click();

  // trash + restore via UI
  const daily = page.locator('.board', { hasText: 'Daily' }).first();
  await daily.locator('.link-item', { hasText: 'QA Example Link' }).hover();
  await daily.locator('.link-item', { hasText: 'QA Example Link' }).locator('[data-act="delete"]').click();
  await page.waitForTimeout(300);
  check('delete link goes to trash', !(await page.locator('.board').first().innerText()).includes('QA Example Link'));
  await page.click('#btnTrash');
  await page.waitForSelector('[data-restore]');
  await page.click('[data-restore]');
  await page.waitForTimeout(300);
  await page.keyboard.press('Escape');
  check('restore from trash', (await page.locator('body').innerText()).includes('QA Example Link'));

  // import HTML/TXT/JSON + export via core in page context (same code paths as file inputs)
  const importOk = await page.evaluate(() => {
    const C = window.__linkbasa.core;
    const s = window.__linkbasa.getState();
    const html = '<DT><H3>Imp</H3><DL><DT><A HREF="https://imp.example.com/">Imported One</A></DL>';
    const r1 = C.importBoards(s, C.parseBookmarkHtml(html), 'Imported', true);
    const txt = C.parseTxtUrls('https://txt.example.com\nTwo | two.example.com');
    const r2 = C.importBoards(s, [C.board('Txt', '#3b82f6', txt)], 'Imported', true);
    const json = C.exportJson(s);
    const back = C.parseBackupJson(json);
    return r1.added === 1 && r2.added === 2 && C.countLinks(back) === C.countLinks(s);
  });
  check('import HTML + TXT + JSON round-trip', importOk);
  await page.evaluate(() => window.__linkbasa.render());

  // theme + language toggle persist
  await page.click('#btnTheme');
  await page.waitForTimeout(300);
  check('light theme applies', await page.evaluate(() => document.body.classList.contains('light')));
  await page.screenshot({ path: SHOTS + '/newtab-light.png' });
  await page.click('#btnLang');
  await page.waitForTimeout(300);
  const bnOk = await page.evaluate(() => document.getElementById('btnAddBoard').innerText.includes('বোর্ড'));
  check('Bangla UI toggle', bnOk);
  await page.screenshot({ path: SHOTS + '/newtab-bangla.png' });
  await page.reload();
  await page.waitForSelector('.board');
  const persisted = await page.evaluate(() =>
    document.body.classList.contains('light') &&
    document.getElementById('btnAddBoard').innerText.includes('বোর্ড'));
  check('theme+language persist after reload', persisted);
  await page.click('#btnLang'); // back to EN
  await page.click('#btnTheme'); // back to dark

  // settings modal opens with import/export
  await page.click('#btnSettings');
  await page.waitForSelector('#impChrome');
  check('settings modal with import/export', await page.locator('#expJson').isVisible());
  await page.screenshot({ path: SHOTS + '/settings.png' });
  await page.keyboard.press('Escape');

  // popup: save current (mock tab) + save all tabs
  const tab1 = await ctx.newPage();
  await tab1.goto(`http://127.0.0.1:${port}/one`);
  const tab2 = await ctx.newPage();
  await tab2.goto(`http://127.0.0.1:${port}/two`);
  const popup = await ctx.newPage();
  popup.on('pageerror', e => errors.push('popup: ' + e));
  await popup.setViewportSize({ width: 360, height: 640 });
  await popup.goto(`chrome-extension://${extId}/popup.html`);
  await popup.waitForSelector('#fBoard option', { state: 'attached' });
  check('popup board picker grouped', (await popup.locator('#fBoard optgroup').count()) >= 3);
  await popup.evaluate(() => window.__linkbasaPopup.setTab({ title: 'Mock Saved Page', url: 'https://mock.example.com/page' }));
  await popup.click('#btnSave');
  await popup.waitForFunction(() => document.getElementById('status').innerText.includes('✓'));
  check('popup quick-save works', true);
  await popup.screenshot({ path: SHOTS + '/popup.png' });
  const addedAll = await popup.evaluate(() => window.__linkbasaPopup.saveAllTabs());
  check('save all open tabs works', addedAll >= 2, 'added=' + addedAll);

  // saved links visible in workspace after storage sync
  await page.bringToFront();
  await page.reload();
  await page.waitForSelector('.board');
  const synced = await page.evaluate(() => {
    const s = window.__linkbasa.getState();
    const all = window.__linkbasa.core.allBoards(s).flatMap(e => e.board.links.map(l => l.title));
    return all.includes('Mock Saved Page') && all.some(t => t.includes('Test Page'));
  });
  check('popup saves land in workspace storage', synced);

  // chrome bookmarks import API reachable (empty tree in test profile is fine)
  const bmOk = await page.evaluate(() => new Promise(res => {
    chrome.bookmarks.getTree(tree => res(!chrome.runtime.lastError && Array.isArray(tree)));
  }));
  check('chrome.bookmarks API available for import', bmOk);

  check('zero page/console errors', errors.length === 0, errors.slice(0, 3).join(' | '));

  await ctx.close();
  server.close();
  const failed = results.filter(r => !r[1]);
  console.log(`\n${results.length - failed.length}/${results.length} passed`);
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error('QA crashed:', e); process.exit(2); });

/* Store screenshots 1280x800 with clean demo data */
const { chromium } = require('playwright-core');
const EXT = process.env.HOME + '/workspace/linkbasa-extension';
const OUT = EXT + '/publish-pack/screenshots';
require('fs').mkdirSync(OUT, { recursive: true });

(async () => {
  const ctx = await chromium.launchPersistentContext('/tmp/linkbasa-shots/profile-' + Date.now(), {
    executablePath: process.env.HOME + '/.cache/ms-playwright/chromium-1260/chrome-linux64/chrome',
    headless: true,
    args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, '--no-sandbox'],
    viewport: { width: 1280, height: 800 }
  });
  let sw = ctx.serviceWorkers()[0] || await ctx.waitForEvent('serviceworker');
  const extId = new URL(sw.url()).host;
  const page = await ctx.newPage();
  await page.goto(`chrome-extension://${extId}/newtab.html`);
  await page.waitForSelector('.board');
  await page.evaluate(async () => {
    const C = window.__linkbasa.core;
    const s = C.defaultState();
    s.settings.onboarded = true;
    s.pages[0].boards.push(C.board('AI & Design', '#8b5cf6', [
      C.link('ChatGPT', 'https://chatgpt.com'),
      C.link('Gemini', 'https://gemini.google.com'),
      C.link('Figma', 'https://www.figma.com'),
      C.link('Canva', 'https://www.canva.com')
    ]));
    s.pages[0].boards.push(C.board('Developer Hub', '#3b82f6', [
      C.link('MDN Web Docs', 'https://developer.mozilla.org'),
      C.link('Stack Overflow', 'https://stackoverflow.com'),
      C.link('Cloudflare', 'https://dash.cloudflare.com')
    ]));
    s.pages[0].boards.push(C.board('Client Projects', '#ef4444', [
      C.link('Client A — Website', 'https://example.com', 'delivery Friday', ['client']),
      C.link('Client B — Dashboard', 'https://example.org', '', ['client'])
    ], true));
    await window.__linkbasa.setState(s);
  });
  await page.waitForTimeout(600);
  await page.screenshot({ path: OUT + '/01-newtab-dark.png' });

  // search shot
  await page.click('#search');
  await page.keyboard.type('git');
  await page.waitForSelector('.sr-item');
  await page.waitForTimeout(300);
  await page.screenshot({ path: OUT + '/02-smart-search.png' });
  await page.fill('#search', '');

  // privacy blur shot
  await page.click('#btnPrivacy');
  await page.waitForTimeout(400);
  await page.screenshot({ path: OUT + '/03-privacy-blur.png' });
  await page.click('#btnPrivacy');

  // light + bangla
  await page.click('#btnTheme');
  await page.waitForTimeout(400);
  await page.screenshot({ path: OUT + '/04-light-theme.png' });
  await page.click('#btnLang');
  await page.waitForTimeout(400);
  await page.screenshot({ path: OUT + '/05-bangla-ui.png' });

  // popup shot on dark
  await page.click('#btnLang');
  await page.click('#btnTheme');
  await page.waitForTimeout(300);
  const popup = await ctx.newPage();
  await popup.setViewportSize({ width: 1280, height: 800 });
  await popup.goto(`chrome-extension://${extId}/popup.html`);
  await popup.waitForSelector('#fBoard option', { state: 'attached' });
  await popup.evaluate(() => {
    document.body.style.width = '340px';
    document.body.style.margin = '60px auto';
    document.body.style.borderRadius = '20px';
    document.documentElement.style.background = 'linear-gradient(160deg,#0b1226,#14213d)';
    window.__linkbasaPopup.setTab({ title: 'How to grow on YouTube — Creator Guide', url: 'https://www.youtube.com/watch?v=example' });
  });
  await popup.waitForTimeout(400);
  await popup.screenshot({ path: EXT + '/screenshots/popup-store.png' });

  await ctx.close();
  console.log('shots done');
})().catch(e => { console.error(e); process.exit(1); });

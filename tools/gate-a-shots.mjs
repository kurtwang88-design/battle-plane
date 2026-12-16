// Screenshots art-review/gate-a.html and checks that every phone fits without overflow.
import { webkit } from '@playwright/test';
const browser = await webkit.launch();
const page = await browser.newPage({ viewport: { width: 1420, height: 1000 }, deviceScaleFactor: 2 });
page.on('pageerror', (e) => { console.error(e); process.exitCode = 1; });
page.on('requestfailed', (r) => console.error('failed', r.url()));
await page.goto(`http://localhost:${process.env.PORT || 8133}/battle-plane/art-review/gate-a.html`);
await page.waitForFunction('window.__ready');
await page.waitForLoadState('networkidle');
console.log(await page.evaluate(() => ({ grey: window.__grey, phones: [...document.querySelectorAll('.phone')].map((p) => {
  const b = p.getBoundingClientRect();
  const kids = [...p.children].map((c) => c.getBoundingClientRect());
  return { overH: p.scrollHeight - p.clientHeight, overW: p.scrollWidth - p.clientWidth,
    used: Math.round(kids.reduce((s, k) => s + k.height, 0)), bottomGap: Math.round(b.bottom - Math.max(...kids.map((k) => k.bottom))) };
}) })));
const rows = await page.locator('.row').all();
await page.screenshot({ path: 'art-review/gate-a.png', fullPage: true });
for (const [i, r] of rows.entries()) await r.screenshot({ path: `art-review/gate-a-${i ? '13pro' : '12mini'}.png` });
await browser.close();

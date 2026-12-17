// Updating the installed app in the middle of a game (PRD v2 §8.6), and the hint on a slowed-down processor (§5.3).
import { test, expect, chromium } from '@playwright/test';
import { execSync } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import * as H from './helpers.js';

const V1 = 'e8a01fb'; // the commit published as v1.0.0
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.webp': 'image/webp' };
// One address that can be switched from one version of the app to the next, like GitHub Pages.
async function site() {
  const now = { dir: '.', version: null };
  const server = createServer((req, res) => {
    const name = new URL(req.url, 'http://x').pathname.slice(1) || 'index.html';
    const file = join(now.dir, name);
    if (!existsSync(file)) { res.writeHead(404); res.end(); return; }
    let body = readFileSync(file);
    if (name === 'sw.js' && now.version) body = String(body).replace(/CACHE_VERSION = '[^']+'/, `CACHE_VERSION = '${now.version}'`);
    res.writeHead(200, { 'Content-Type': TYPES[extname(name)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(body);
  });
  await new Promise((r) => server.listen(0, r));
  return { now, url: `http://localhost:${server.address().port}/`, close: () => server.close() };
}
const lookForUpdate = (page) => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
const fast = (page) => page.evaluate(() => { window.__bp.fast = true; });

test('update from v1.0.0 mid-turn, then a later one from the hand-over chip: the game goes on', async ({ browser }, info) => {
  const old = info.outputPath('v1');
  mkdirSync(old, { recursive: true });
  execSync(`git archive ${V1} | tar -x -C "${old}"`);
  const web = await site();
  const ctx = await browser.newContext({ ...info.project.use, baseURL: web.url, hasTouch: true });
  const page = await ctx.newPage();
  web.now.dir = old;
  await H.open(page, info, 22);
  await page.waitForSelector('[data-ready="true"]', { timeout: 30000 });
  await page.reload(); await page.waitForFunction(() => window.__bp && navigator.serviceWorker.controller); await fast(page);
  await H.ready(page, { names: ['Mimi', 'Dad'] });
  await H.takePhone(page);
  await H.shootAt(page, (await H.missCells(page))[0]); await H.pass(page);
  await H.act(page, 'gm').click(); await page.locator('[data-act="send"][data-kind="extraShots"]').click(); await H.act(page, 'close-sheet').click();
  const before = await H.S(page);
  expect(before.version).toBe(1);

  Object.assign(web.now, { dir: '.', version: '1.1.0-test' });
  await H.act(page, 'settings').click(); await H.act(page, 'leave').click();
  await lookForUpdate(page);
  await H.act(page, 'update').click(); // v1.0.0 only offers the update on Home
  await page.waitForFunction(() => window.__bp?.S.version === 2);
  await fast(page);
  await expect(page.locator('#app')).toHaveClass('handover');
  const after = await H.S(page);
  expect(after.players.map((p) => [p.planes, p.shots])).toEqual(before.players.map((p) => [p.planes, p.shots]));
  expect(after.players[0].pending.extraShots).toBe(1);
  await H.takePhone(page);
  await expect(page.locator('h2').first()).toContainText("Dad's turn");
  await H.shootAt(page, (await H.missCells(page))[0]); await page.waitForSelector('.done'); await H.act(page, 'done').click();

  web.now.version = '1.1.1-test';
  await expect(page.locator('.chip')).toHaveCount(0);
  await lookForUpdate(page);
  await page.locator('.chip').waitFor();
  await page.screenshot({ path: `art-review/shots/${info.project.name}-19-update-chip.png` });
  await page.locator('.chip').click();
  await expect(page.locator('.sheet')).toContainText('Your game is saved.');
  await page.evaluate(() => { window.__old = true; });
  await page.locator('[data-act="now"]').click();
  await page.waitForFunction(() => window.__bp && !window.__old);
  await fast(page);
  expect(await page.evaluate(() => caches.keys())).toEqual(['battle-plane-1.1.1-test']);
  await H.takePhone(page);
  await expect(page.locator('main')).toContainText('One more shot!'); // sent before both updates
  await H.act(page, 'ok').click();
  await H.shootAt(page, (await H.foeHeads(page))[0]);
  await ctx.close(); web.close();
});

// WebKit can't slow its processor down, so this uses the installed Chrome.
test('hint worst case with the processor slowed 6 times stays under 500 ms', async ({ baseURL }, info) => {
  test.skip(info.project.name !== '12-mini', 'once is enough');
  const chrome = await chromium.launch({ channel: 'chrome' }).catch(() => null);
  test.skip(!chrome, 'Chrome is not installed');
  const page = await chrome.newPage();
  await page.goto(baseURL);
  await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: 6 });
  const ms = await page.evaluate(async () => {
    const { possibleSquares } = await import('./js/hint.js');
    return Math.max(...Array.from({ length: 10 }, () => { const t = performance.now(); possibleSquares([], { count: 3 }); return performance.now() - t; }));
  });
  console.log(`hint worst case, throttled 6x: ${ms.toFixed(1)} ms`);
  await chrome.close();
  expect(ms).toBeLessThan(500);
});

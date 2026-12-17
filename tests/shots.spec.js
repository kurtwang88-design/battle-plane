// Screen fit (PRD §11.9) on every screen, and the pictures for the review sheet.
import { test, expect } from '@playwright/test';
import * as H from './helpers.js';

test('every screen fits with no scrolling', async ({ page }, info) => {
  const bad = [];
  const look = async (name, kid = true) => {
    await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode().catch(() => {}))));
    await page.waitForTimeout(450);
    const r = await page.evaluate((isKid) => {
      const app = document.getElementById('app'), cs = getComputedStyle(app), top = parseFloat(cs.paddingTop), low = innerHeight - parseFloat(cs.paddingBottom);
      const out = [];
      if (app.scrollHeight > app.clientHeight + 1 || app.scrollWidth > app.clientWidth + 1) out.push(`app scrolls ${app.scrollHeight}/${app.clientHeight}`);
      const main = app.querySelector('main');
      if (main.scrollHeight > main.clientHeight + 1) out.push(`main ${main.scrollHeight}>${main.clientHeight}`);
      for (const e of app.querySelectorAll('main button, main p, main h1, main h2, main h3, .board')) {
        const b = e.getBoundingClientRect(), t = e.className || e.textContent.slice(0, 20);
        if (b.left < -1 || b.right > innerWidth + 1 || b.top < top - 1 || b.bottom > low + 1) out.push(`outside: ${t} ${Math.round(b.left)},${Math.round(b.top)},${Math.round(b.right)},${Math.round(b.bottom)}`);
        if (e.matches('[data-fit], .big') && e.scrollWidth > e.clientWidth + 2) out.push(`cut off: ${t}`);
        if (isKid && e.matches('.big') && b.height < 71.5) out.push(`small button: ${t} ${b.height}`);
      }
      for (const a of main.children) for (const c of main.children) if (a !== c && a.compareDocumentPosition(c) & 4) {
        const x = a.getBoundingClientRect(), y = c.getBoundingClientRect();
        if (getComputedStyle(a).position !== 'absolute' && y.top < x.bottom - 1 && y.left < x.right && x.left < y.right && y.height) out.push(`overlap: ${a.className || a.tagName} / ${c.className || c.tagName}`);
      }
      return out;
    }, kid);
    if (r.length) bad.push(`${name}: ${r.join('; ')}`);
    await page.screenshot({ path: `art-review/shots/${info.project.name}-${name}.png` });
  };
  await H.open(page, info, 5);
  await page.waitForSelector('[data-ready="true"]', { timeout: 30000 });
  await look('01-home');
  await H.act(page, 'howto').click();
  for (const n of [1, 2, 3, 4]) { await look(`02-howto-${n}`); await H.act(page, 'next').click(); }
  await H.act(page, 'settings').click(); await look('03-settings'); await H.act(page, 'close-sheet').click();
  await H.act(page, 'setup').click(); await look('04-setup');
  await page.locator('[data-act="count"][data-n="1"]').click(); await look('04b-setup-1'); await page.locator('[data-act="count"][data-n="3"]').click();
  await page.locator('[data-name="1"]').fill('Dad');
  await H.act(page, 'start').click(); await look('05-handover');
  await H.takePhone(page); await look('06-place-empty');
  await H.act(page, 'shuffle').click(); await look('07-place-ready');
  await H.act(page, 'done').click();
  await H.placeByShuffle(page); await H.takePhone(page); await look('08-turn-first');
  // A few rounds so the boards have something on them.
  const cell = async (kind) => page.evaluate(async (k) => {
    const { shotResult } = await import('./js/rules.js'); const { canPick, foe } = await import('./js/state.js'); const { S } = window.__bp;
    const all = Array.from({ length: 100 }, (_, i) => [Math.floor(i / 10), i % 10]).filter((c) => shotResult(foe(S).planes, c) === k && canPick(S, c));
    return all[Math.floor(all.length * 0.45)];
  }, kind);
  for (const k of ['miss', 'hit', 'miss', 'down', 'miss', 'hit', 'hit', 'hit', 'miss', 'miss']) { await H.shootAt(page, await cell(k)); await H.pass(page); }
  await H.act(page, 'hint').click(); await page.waitForSelector('.pop', { state: 'detached' });
  const [r, c] = await cell('hit');
  await page.locator(`.enemy [data-i="${r * 10 + c}"]`).click(); await look('09-turn-kid');
  expect(await page.locator('.enemy .sq').first().evaluate((e) => e.getBoundingClientRect().width)).toBeGreaterThanOrEqual(31.9);
  await page.evaluate(() => { window.__bp.fast = false; });
  await H.act(page, 'fire').click(); await page.waitForSelector('.pop'); await look('10-result-hit');
  await page.locator('.pop').click(); await page.waitForSelector('.done'); await look('11-turn-done');
  await H.pass(page); await look('12-turn-grownup', false);
  await H.act(page, 'gm').click(); await page.locator('[data-kind="extraShots"]').click(); await page.locator('[data-act="send"][data-kind="spy"]').click(); await page.locator('[data-act="send"][data-kind="planeMap"]').click(); await look('13-gm-sheet', false);
  await H.act(page, 'close-sheet').click(); await H.shootAt(page, await cell('miss')); await page.waitForSelector('.pop'); await look('14-result-miss'); await page.locator('.pop').click();
  await H.pass(page); await page.waitForTimeout(1500); await look('15-card-ammo'); await H.act(page, 'ok').click(); await page.waitForTimeout(1500); await look('16-card-spy'); await H.act(page, 'ok').click(); await page.waitForTimeout(1000); await look('16b-card-map'); await H.act(page, 'ok').click(); await look('17-turn-extra');
  await page.evaluate(() => { window.__bp.fast = true; });
  const heads = async () => (await H.foeHeads(page))[0] && page.evaluate(() => { const { S } = window.__bp; const me = S.players[S.current]; return S.players[1 - S.current].planes.map((p) => p.head).find((h) => !me.shots.some((s) => `${s.cell}` === `${h}`)); });
  await page.evaluate(() => { window.__bp.fast = false; });
  await H.shootAt(page, await heads());
  await page.locator('.pop', { hasText: 'Look! The whole plane!' }).waitFor(); await look('16c-whole-plane');
  await page.evaluate(() => { window.__bp.fast = true; });
  await page.waitForFunction(() => !document.querySelector('.pop') && document.querySelector('.fire') && !document.querySelector('.actions.off')); await look('17b-turn-whole-plane');
  await H.shootAt(page, await heads());
  if (!(await page.locator('#app').getAttribute('class')).includes('gameover')) {
    await page.waitForFunction(() => !document.querySelector('.actions.off') && !document.querySelector('.pop'));
    if ((await H.S(page)).phase !== 'gameover') { await H.pass(page); await H.shootAt(page, await cell('miss')); await H.pass(page); await H.shootAt(page, await heads()); }
  }
  await expect(page.locator('#app')).toHaveClass('gameover'); await page.waitForTimeout(600); await look('18-gameover');
  expect(bad).toEqual([]);
});

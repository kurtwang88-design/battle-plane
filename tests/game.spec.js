import { test, expect } from '@playwright/test';
import * as H from './helpers.js';

const hidePage = (page) => page.evaluate(() => {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
  document.dispatchEvent(new Event('visibilitychange'));
  delete document.hidden;
});

// Fires for real (normal speed), then leaves the app once `when` is true.
async function fireAndLeave(page, cell, when) {
  await page.evaluate(() => { window.__bp.fast = false; });
  await H.shootAt(page, cell);
  await page.waitForFunction(when);
  await hidePage(page);
  expect(await H.boards(page)).toBe(0);
}

test('R3: leaving while the bomb falls replays the result, then the turn can be finished', async ({ page }, info) => {
  await H.open(page, info, 12); await H.ready(page); await H.takePhone(page);
  await fireAndLeave(page, (await H.missCells(page))[0], () => !!document.querySelector('.bomb'));
  await expect(page.locator('.sign')).toContainText('finish');
  await expect(page.locator('[data-hold]')).toContainText('see my shot');
  await H.takePhone(page);
  await expect(page.locator('.pop')).toContainText('Miss');
  await page.locator('.pop').click();
  await expect(page.locator('.banner')).toContainText(/You fired at [A-J]\d+:\sMiss!/);
  await expect(page.locator('.enemy .pulse')).toHaveCount(1);
  await H.pass(page);
  expect((await H.S(page)).current).toBe(1);
});

test('R3: leaving after the result but before Done does not replay it', async ({ page }, info) => {
  await H.open(page, info, 12); await H.ready(page); await H.takePhone(page);
  await H.shootAt(page, (await H.foeHeads(page))[0]);
  await page.waitForSelector('.done');
  await hidePage(page);
  await expect(page.locator('.sign')).toContainText('finish');
  await page.evaluate(() => { window.__bp.fast = false; });
  await H.takePhone(page);
  await page.waitForTimeout(1200);
  await expect(page.locator('.pop')).toHaveCount(0);
  await expect(page.locator('.banner')).toContainText('Plane down!');
  await expect(H.act(page, 'done')).toBeEnabled();
});

test('R3: leaving after the first of 3 shots leaves the other 2 to fire', async ({ page }, info) => {
  await H.open(page, info, 12); await H.ready(page); await H.takePhone(page);
  await H.shootAt(page, (await H.missCells(page))[0]); await H.pass(page);
  await H.act(page, 'gm').click();
  for (let i = 0; i < 2; i++) await page.locator('[data-act="send"][data-kind="extraShots"]').click();
  await H.act(page, 'close-sheet').click();
  await H.shootAt(page, (await H.missCells(page))[0]); await H.pass(page); await H.act(page, 'ok').click();
  await fireAndLeave(page, (await H.missCells(page))[0], () => !!document.querySelector('.bomb'));
  await expect(page.locator('.sign')).not.toContainText('finish');
  await page.evaluate(() => { window.__bp.fast = true; });
  await H.takePhone(page);
  for (let i = 0; i < 2; i++) {
    await page.waitForFunction(() => !document.querySelector('.pop') && document.querySelector('.fire') && !document.querySelector('.actions.off'));
    await H.shootAt(page, (await H.missCells(page))[0]);
  }
  await page.waitForSelector('.done');
  await expect(page.locator('.enemy .pulse')).toHaveCount(3);
  expect((await H.S(page)).players[0].shots).toHaveLength(4);
});

test('B1 and B5: New game asks first, and a finished game stays on Home', async ({ page }, info) => {
  await H.open(page, info, 14); await H.ready(page);
  await H.act(page, 'home').click();
  const b = await H.act(page, 'setup').boundingBox();
  for (const dy of [6, b.height / 2, b.height - 6]) { // a double tap anywhere on New game keeps the game
    await page.mouse.dblclick(b.x + b.width / 2, b.y + dy);
    await expect(page.locator('#app')).toHaveClass('handover');
    await H.act(page, 'home').click();
  }
  await H.act(page, 'setup').click();
  await expect(page.locator('.sheet')).toContainText('The game in progress will be lost.');
  await page.locator('.sheet [data-act="start"]').click();
  await expect(page.locator('#app')).toHaveClass('setup');
  expect((await H.S(page)).players[0].planes).not.toHaveLength(0); // nothing is lost until Start
  await H.act(page, 'home').click(); await H.act(page, 'continue').click();
  await H.takePhone(page);
  for (let n = 0; n < 3; n++) {
    await H.shootAt(page, (await H.foeHeads(page))[n]);
    if (n < 2) { await H.pass(page); await H.shootAt(page, (await H.missCells(page))[0]); await H.pass(page); }
  }
  await expect(page.locator('#app')).toHaveClass('gameover');
  await H.act(page, 'home').click();
  await expect(H.act(page, 'continue')).toHaveText('See last game');
  await H.act(page, 'setup').click();
  await expect(page.locator('.sheet')).toContainText('Start a new game?');
  await page.locator('.sheet [data-act="keep"]').click();
  await expect(page.locator('h1')).toContainText('wins!');
});

test('B2: a setting shows on the screen underneath at once', async ({ page }, info) => {
  await H.open(page, info, 15); await H.ready(page); await H.takePhone(page);
  await H.shootAt(page, (await H.foeHeads(page))[0]); await page.waitForSelector('.done');
  await expect(page.locator('.enemy .m')).toHaveCount(1);
  await H.act(page, 'settings').click();
  await page.locator('[data-key="revealDowned"]').click();
  await expect(page.locator('.sheet')).toHaveCount(1);
  await expect(page.locator('.enemy .m')).toHaveCount(10);
  await page.locator('[data-key="revealDowned"]').click();
  await expect(page.locator('.enemy .m')).toHaveCount(1);
});

test('B3: the hint agrees with a plane shown in full', async ({ page }, info) => {
  await H.open(page, info, 16); await H.ready(page); await H.takePhone(page);
  await H.act(page, 'settings').click(); await page.locator('[data-key="revealDowned"]').click(); await H.act(page, 'close-sheet').click();
  await H.shootAt(page, (await H.foeHeads(page))[0]); await H.pass(page);
  await H.shootAt(page, (await H.missCells(page))[0]); await H.pass(page);
  await H.act(page, 'hint').click(); await page.waitForSelector('.pop', { state: 'detached' });
  const got = await page.evaluate(async () => {
    const { impossibleSquares } = await import('./js/hint.js'); const { planeCells, idx } = await import('./js/rules.js');
    const { S } = window.__bp; const p = S.players[0], known = [S.players[1].planes[0]];
    return { grey: p.hintGrey.map(idx).sort(), want: impossibleSquares(p.shots, { count: S.planeCount, known }).map(idx).sort(), plane: known.flatMap(planeCells).map(idx) };
  });
  expect(got.grey).toEqual(got.want);
  for (const i of got.plane) { expect(got.grey).not.toContain(i); await expect(page.locator(`.enemy [data-i="${i}"]`)).toBeDisabled(); }
});

test('B4: leaving during the winning shot hides the boards', async ({ page }, info) => {
  await H.open(page, info, 17); await H.ready(page); await H.takePhone(page);
  for (let n = 0; n < 2; n++) {
    await H.shootAt(page, (await H.foeHeads(page))[n]); await H.pass(page);
    await H.shootAt(page, (await H.missCells(page))[0]); await H.pass(page);
  }
  await fireAndLeave(page, (await H.foeHeads(page))[2], () => !!document.querySelector('.bomb'));
  await expect(page.locator('h1')).toHaveText('Game over!');
  await page.waitForTimeout(2500); // the cancelled animation must not bring anything back
  expect(await H.boards(page)).toBe(0);
  await H.act(page, 'show').click();
  await expect(page.locator('h1')).toContainText('wins!');
  await expect(page.locator('.board')).toHaveCount(2);
});

const tile = (page) => page.locator('[data-act="send"][data-kind="planeMap"]');
// Plays the grown-up's turn, with the plane map sent.
async function sendMap(page) {
  await H.act(page, 'gm').click(); await tile(page).click();
  await expect(tile(page)).toBeDisabled(); await expect(tile(page)).toContainText('On its way');
}
async function grownUpMisses(page) { await H.shootAt(page, (await H.missCells(page))[0]); await H.pass(page); }

test('R2: plane map sent after a plane-down shows it in full, then later ones too', async ({ page }, info) => {
  await H.open(page, info, 18); await H.ready(page); await H.takePhone(page);
  const heads = await H.foeHeads(page);
  await H.shootAt(page, heads[0]); await H.pass(page);
  await expect(page.locator('.mine .eye')).toHaveCount(0);
  await sendMap(page);
  await page.locator('[data-act="unsend"]').click(); // cancel, then send again
  await expect(tile(page)).toBeEnabled();
  await tile(page).click(); await H.act(page, 'close-sheet').click();
  await grownUpMisses(page);
  await expect(page.locator('main')).toContainText('See whole planes!');
  await expect(page.locator('main')).not.toContainText('Knock a plane down');
  await page.evaluate(() => { window.__bp.fast = false; });
  await H.act(page, 'ok').click();
  await expect(page.locator('.pop')).toContainText('Look! The whole plane!');
  await page.evaluate(() => { window.__bp.fast = true; });
  await page.locator('.pop').click();
  await expect(page.locator('.enemy .m.hit')).toHaveCount(9);
  await expect(page.locator('.enemy .m.down')).toHaveCount(1);
  await page.waitForFunction(() => document.querySelector('.fire') && !document.querySelector('.actions.off'));
  for (const el of await page.locator('.enemy .sq:has(.m)').all()) await expect(el).toBeDisabled();
  expect((await H.S(page)).players[0].shots).toHaveLength(1); // known, not shot
  await H.shootAt(page, heads[1]); await page.waitForSelector('.done');
  await expect(page.locator('.enemy .m.hit')).toHaveCount(18);
  await H.pass(page);
  await expect(page.locator('.mine .eye')).toHaveCount(18);
  await H.act(page, 'gm').click();
  await expect(tile(page)).toBeDisabled(); await expect(tile(page)).toContainText('Already on');
  await H.act(page, 'close-sheet').click();
  await grownUpMisses(page);
  await H.shootAt(page, heads[2]);
  await expect(page.locator('.both')).toContainText('3 shots');
});

test('R2: plane map sent before any plane-down waits for the first one', async ({ page }, info) => {
  await H.open(page, info, 19); await H.ready(page); await H.takePhone(page);
  await grownUpMisses(page); // her first shot, also a miss
  await H.act(page, 'settings').click(); await page.locator('[data-key="revealDowned"]').click(); await H.act(page, 'close-sheet').click();
  await H.act(page, 'gm').click();
  await expect(tile(page)).toBeDisabled(); await expect(tile(page)).toContainText('Already on in Settings');
  await H.act(page, 'close-sheet').click();
  await H.act(page, 'settings').click(); await page.locator('[data-key="revealDowned"]').click(); await H.act(page, 'close-sheet').click();
  await sendMap(page); await H.act(page, 'close-sheet').click();
  await grownUpMisses(page);
  await expect(page.locator('main')).toContainText('Knock a plane down to see it!');
  await H.act(page, 'ok').click();
  await expect(page.locator('.enemy .m')).toHaveCount(1);
  // Leave during "Plane down!": the replay tells it first, and only then fills the plane in.
  await fireAndLeave(page, (await H.foeHeads(page))[0], () => !!document.querySelector('.pop'));
  await H.takePhone(page);
  await expect(page.locator('.enemy .m')).toHaveCount(2);
  await expect(page.locator('.pop')).toContainText('Plane down!'); await page.locator('.pop').click();
  await expect(page.locator('.pop')).toContainText('Look! The whole plane!');
  await expect(page.locator('.enemy .m')).toHaveCount(11);
  await page.locator('.pop').click();
  await expect(H.act(page, 'done')).toBeVisible();
});

for (const count of [1, 2, 3]) test(`R1: a full game with ${count} planes, then play again`, async ({ page }, info) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await H.open(page, info, 3);
  await H.act(page, 'setup').click();
  await expect(page.locator('[data-act="count"][aria-pressed="true"]')).toHaveText('3'); // 3 on every visit
  await page.locator('[data-act="count"][data-n="1"]').click();
  await H.act(page, 'home').click();
  await H.ready(page, { names: ['Mimi', 'Dad'], planes: count });
  await H.takePhone(page);
  await expect(page.locator('.fleet').first().locator('img')).toHaveCount(count);
  await expect(page.locator('.mine .plane')).toHaveCount(count);
  for (let n = 0; n < count; n++) {
    await expect(page.locator('.gm')).toHaveCount(0);
    await expect(page.locator('.hint')).toHaveCount(1);
    await H.shootAt(page, (await H.foeHeads(page))[n]);
    if (n === count - 1) break;
    await H.pass(page);
    await expect(page.locator('.gm')).toHaveCount(1);
    await expect(page.locator('.hint')).toHaveCount(0);
    await H.shootAt(page, (await H.missCells(page))[0]);
    await H.pass(page);
  }
  await expect(page.locator('#app')).toHaveClass('gameover');
  await expect(page.locator('h1')).toHaveText('Mimi wins!');
  await expect(page.locator('.board')).toHaveCount(2);
  await expect(page.locator('.both')).toContainText(`${count} ${count === 1 ? 'plane' : 'planes'} down`);
  await expect(page.locator('main')).not.toContainText(/lose|ammo|spy/i);
  await H.act(page, 'again').click();
  await expect(page.locator('.sign')).toContainText('Dad');
  await H.takePhone(page); // the same number of planes again
  await expect(page.locator('h2')).toHaveText(`Dad, hide your ${count} ${count === 1 ? 'plane' : 'planes'}!`);
  await expect(page.locator('[data-tray]')).toHaveCount(count);
  await expect(H.act(page, 'done')).toBeDisabled();
  await H.act(page, 'shuffle').click();
  await expect(page.locator('.plane')).toHaveCount(count);
  await expect(H.act(page, 'done')).toBeEnabled();
  expect(errors).toEqual([]);
});

test('place by hand: drag from the tray, turn, refuse overlap, put back', async ({ page }, info) => {
  await H.open(page, info);
  await H.start(page);
  await H.takePhone(page);
  await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode().catch(() => {})))); // a picture still loading has no size yet
  const box = await page.locator('.grid').boundingBox(), sq = box.width / 10;
  const at = (r, c) => [box.x + (c + 0.5) * sq, box.y + (r + 0.5) * sq];
  const drag = async (from, to) => {
    await page.mouse.move(...from); await page.mouse.down();
    await page.mouse.move((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, { steps: 4 }); await page.mouse.move(...to, { steps: 4 });
  };
  const tray = async () => {
    await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode().catch(() => {})))); const b = await page.locator('[data-tray]').first().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const planes = async () => (await H.S(page)).players[0].planes;

  await drag(await tray(), at(3 + 3.6, 3));
  await expect(page.locator('.sq.good')).toHaveCount(10);
  await page.mouse.up();
  expect(await planes()).toEqual([{ dir: 'U', head: [3, 3] }]);
  await page.mouse.click(...at(4, 3));
  expect((await planes())[0].dir).toBe('R');

  await drag(await tray(), at(3 + 3.6, 3)); // on top of the first plane
  await expect(page.locator('.sq.bad')).toHaveCount(10);
  await page.mouse.up();
  expect(await planes()).toHaveLength(1);
  await expect(H.act(page, 'done')).toBeDisabled();

  await drag(await tray(), at(0 + 3.6, 7)); await page.mouse.up();
  await drag(await tray(), at(6 + 3.6, 7)); await page.mouse.up();
  expect(await planes()).toHaveLength(3);
  await expect(H.act(page, 'done')).toBeEnabled();
  await drag(at(7, 7), [box.x + box.width / 2, box.y + box.height + 5 * sq]); await page.mouse.up();
  expect(await planes()).toHaveLength(2);
  await H.act(page, 'clear').click();
  expect(await planes()).toHaveLength(0);
});

test('privacy: no board on the hand-over screen, when hidden, or after reopening', async ({ page }, info) => {
  await H.open(page, info, 4);
  await H.start(page);
  expect(await H.boards(page)).toBe(0);
  await H.takePhone(page);
  await H.act(page, 'shuffle').click();
  const before = (await H.S(page)).players[0].planes;
  await hidePage(page);
  expect(await H.boards(page)).toBe(0);
  await H.takePhone(page);
  expect((await H.S(page)).players[0].planes).toEqual(before);
  await H.act(page, 'done').click();
  await H.placeByShuffle(page);
  await H.takePhone(page);
  await hidePage(page);
  expect(await H.boards(page)).toBe(0);
  // a short tap must not start the turn
  await page.locator('[data-hold]').click();
  await page.waitForTimeout(700);
  await expect(page.locator('#app')).toHaveClass('handover');
  await H.takePhone(page);
  await page.reload();
  await page.waitForFunction(() => window.__bp);
  await expect(page.locator('#app')).toHaveClass('handover');
  expect(await H.boards(page)).toBe(0);
});

test('resume: closing the app at every phase keeps the game exactly', async ({ page }, info) => {
  const reopen = async (screen) => {
    const was = await H.S(page);
    await page.reload();
    await page.waitForFunction(() => window.__bp);
    await page.evaluate(() => { window.__bp.fast = true; });
    const now = await H.S(page);
    expect({ ...now, phase: 0 }).toEqual({ ...was, phase: 0 });
    await expect(page.locator('#app')).toHaveClass(screen);
  };
  await H.open(page, info, 6);
  await reopen('home');
  await H.start(page); await reopen('handover');
  await H.takePhone(page); await H.act(page, 'shuffle').click(); await reopen('handover');
  await H.takePhone(page); await H.act(page, 'done').click();
  await H.placeByShuffle(page);
  await H.takePhone(page); await H.act(page, 'hint').click(); await reopen('handover');
  await H.takePhone(page);
  await page.evaluate(() => { window.__bp.fast = false; });
  await H.shootAt(page, (await H.missCells(page))[0]); await reopen('handover'); // closed while the bomb falls
  await H.takePhone(page); await H.pass(page);
  await H.act(page, 'gm').click();
  await page.locator('[data-act="send"][data-kind="extraShots"]').click();
  await page.locator('[data-act="send"][data-kind="spy"]').click();
  await H.act(page, 'close-sheet').click();
  await H.shootAt(page, (await H.missCells(page))[0]); await H.pass(page);
  await expect(page.locator('#app')).toHaveClass('powerups'); await reopen('handover');
  await H.takePhone(page); await H.act(page, 'ok').click(); await reopen('handover');
  await H.takePhone(page); await H.act(page, 'ok').click();
  const heads = await H.foeHeads(page);
  await H.shootAt(page, heads[0]); await page.waitForSelector('.fire'); await H.shootAt(page, heads[1]); await page.waitForSelector('.done');
  await H.pass(page); await H.shootAt(page, (await H.missCells(page))[0]); await H.pass(page);
  await H.shootAt(page, heads[2]);
  await expect(page.locator('#app')).toHaveClass('gameover'); await reopen('gameover');
});

test('power-ups: at most +3, can be cancelled, spy shows a body square that cannot be shot', async ({ page }, info) => {
  await H.open(page, info, 8);
  await H.ready(page);
  await H.takePhone(page);
  await H.shootAt(page, (await H.missCells(page))[0]); await H.pass(page);
  await H.act(page, 'gm').click();
  const more = page.locator('[data-act="send"][data-kind="extraShots"]');
  for (let i = 0; i < 3; i++) await more.click();
  await expect(more).toBeDisabled();
  await H.act(page, 'unsend').click();
  await expect(more).toBeEnabled();
  await page.locator('[data-act="send"][data-kind="spy"]').click();
  await H.act(page, 'close-sheet').click();
  await H.shootAt(page, (await H.missCells(page))[0]);
  await H.pass(page);
  await H.act(page, 'ok').click(); await H.act(page, 'ok').click();
  const s = await H.S(page);
  expect(s.shotsLeftThisTurn).toBe(3);
  const [[r, c]] = s.players[0].revealed;
  expect(s.players[1].planes.map((p) => `${p.head}`)).not.toContain(`${[r, c]}`);
  await expect(page.locator(`.enemy [data-i="${r * 10 + c}"]`)).toBeDisabled();
  await H.act(page, 'hint').click(); // a pop-up must leave all 100 squares in place
  await page.waitForSelector('.pop', { state: 'detached' });
  await expect(page.locator('.enemy .sq')).toHaveCount(100);
  for (let i = 0; i < 3; i++) { await page.waitForFunction(() => !document.querySelector('.pop') && document.querySelector('.fire')); await H.shootAt(page, (await H.missCells(page))[0]); }
  await H.pass(page);
  await expect(page.locator('.mine .eye')).toHaveCount(1); // the grown-up sees what was spotted
});

test('hint: grey squares cannot be picked, and it is quick', async ({ page }, info) => {
  await H.open(page, info, 9);
  await H.ready(page);
  await H.takePhone(page);
  for (let i = 0; i < 6; i++) { await H.shootAt(page, (await H.missCells(page))[i * 5]); await H.pass(page); }
  await H.act(page, 'hint').click();
  const fog = page.locator('.enemy .fog');
  expect(await fog.count()).toBeGreaterThan(0);
  for (const f of await fog.all()) await expect(f).toBeDisabled();
  const ms = await page.evaluate(async () => {
    const { possibleSquares } = await import('./js/hint.js');
    const t = performance.now();
    for (let i = 0; i < 20; i++) possibleSquares([], { count: 3 });
    return (performance.now() - t) / 20;
  });
  console.log(`hint worst case in WebKit: ${ms.toFixed(2)} ms`);
  expect(ms).toBeLessThan(60); // leaves 8x headroom for a slower phone
});

test('offline: after one visit a full game works with no network and every picture shows', async ({ page, context }, info) => {
  await H.open(page, info, 10);
  await page.waitForSelector('[data-ready="true"]', { timeout: 30000 });
  await page.reload(); // now controlled by the service worker
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  await context.route('**/*', (r) => r.abort()); // anything that reaches the network fails
  const left = [];
  page.on('requestfailed', (r) => left.push(r.url()));
  const pictures = () => page.evaluate(async () => {
    const urls = performance.getEntriesByType('resource').map((r) => r.name);
    return { outside: urls.filter((u) => !u.startsWith(location.origin)), broken: [...document.images].filter((i) => i.complete && !i.naturalWidth).map((i) => i.src) };
  });
  await page.evaluate(() => { window.__bp.fast = true; window.__bp.seed(10); });
  await H.ready(page); await H.takePhone(page);
  for (let n = 0; n < 3; n++) {
    await H.shootAt(page, (await H.foeHeads(page))[n]);
    if (n < 2) { await H.pass(page); await H.shootAt(page, (await H.missCells(page))[n]); await H.pass(page); }
    expect(await pictures()).toEqual({ outside: [], broken: [] });
  }
  await expect(page.locator('#app')).toHaveClass('gameover');
  expect(left).toEqual([]);
});

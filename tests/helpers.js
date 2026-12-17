import { expect } from '@playwright/test';

// Opens the app with the phone's Home Screen safe areas, quick animations and seeded randomness.
export async function open(page, info, seed = 1) {
  await page.addInitScript(({ top }) => {
    document.addEventListener('DOMContentLoaded', () => {
      document.documentElement.style.setProperty('--sat', `${top}px`);
      document.documentElement.style.setProperty('--sab', '34px');
    });
  }, { top: info.project.metadata.top });
  await page.goto('./');
  await page.waitForFunction(() => window.__bp);
  await page.evaluate((n) => { window.__bp.fast = true; window.__bp.seed(n); }, seed);
}
export const act = (page, name) => page.locator(`[data-act="${name}"]`).first();
export const S = (page) => page.evaluate(() => JSON.parse(JSON.stringify(window.__bp.S)));
export const boards = (page) => page.locator('.board, .grid, .sq, .plane').count();

export async function takePhone(page) {
  await expect(page.locator('#app')).toHaveClass('handover');
  expect(await boards(page)).toBe(0);
  await page.locator('[data-hold]').click({ delay: 750 });
  await expect(page.locator('#app')).not.toHaveClass('handover');
}
export async function start(page, { names, planes } = {}) {
  await act(page, 'setup').click();
  if (names) for (const i of [0, 1]) await page.locator(`[data-name="${i}"]`).fill(names[i]);
  if (planes) await page.locator(`[data-act="count"][data-n="${planes}"]`).click();
  await act(page, 'start').click();
}
export async function placeByShuffle(page) {
  await takePhone(page);
  await act(page, 'shuffle').click();
  await act(page, 'done').click();
}
export async function ready(page, opts) {
  await start(page, opts);
  await placeByShuffle(page);
  await placeByShuffle(page);
}
export async function shootAt(page, [r, c]) {
  await page.locator(`.enemy [data-i="${r * 10 + c}"]`).click();
  await act(page, 'fire').click();
}
export async function pass(page) { await act(page, 'done').click(); await takePhone(page); }
// Empty squares of the opponent's board that can still be picked.
export const missCells = (page) => page.evaluate(async () => {
  const { shotResult } = await import('./js/rules.js');
  const { canPick, foe } = await import('./js/state.js');
  const { S } = window.__bp;
  return Array.from({ length: 100 }, (_, i) => [Math.floor(i / 10), i % 10]).filter((c) => shotResult(foe(S).planes, c) === 'miss' && canPick(S, c));
});
export const foeHeads = (page) => page.evaluate(() => { const { S } = window.__bp; return S.players[1 - S.current].planes.map((p) => p.head); });

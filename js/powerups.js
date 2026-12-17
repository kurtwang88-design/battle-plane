// ✨ GM power-ups (PRD §5.2). `kid` is the receiving player, `planes` the grown-up's own planes.
// kid: { shots, revealed, planeMap, pending: { extraShots, spy, planeMap } }. Functions return new values, never mutate.
import { planeCells, idx, isDown, pick, secureRandom } from './rules.js';

export const MAX_EXTRA_SHOTS = 3;
export const noPending = () => ({ extraShots: 0, spy: 0, planeMap: 0 });

// Non-head squares of planes still flying that the kid doesn't know yet.
export function spyPool(planes, kid) {
  const known = new Set([...kid.shots.map((s) => idx(s.cell)), ...kid.revealed.map(idx)]);
  return planes.filter((p) => !isDown(p, kid.shots))
    .flatMap((p) => planeCells(p).slice(1))
    .filter((c) => !known.has(idx(c)));
}

export function canSend(kind, planes, kid) {
  if (kind === 'extraShots') return kid.pending.extraShots < MAX_EXTRA_SHOTS;
  if (kind === 'spy') return spyPool(planes, kid).length > kid.pending.spy;
  if (kind === 'planeMap') return !kid.planeMap && !kid.pending.planeMap; // once per game
  return false;
}

export function send(kind, planes, kid) {
  if (!canSend(kind, planes, kid)) return kid.pending;
  return { ...kid.pending, [kind]: kid.pending[kind] + 1 };
}

export function cancel(kind, kid) {
  return { ...kid.pending, [kind]: Math.max(0, kid.pending[kind] - 1) };
}

// At the start of the kid's turn: how many shots she has, which squares the spy shows,
// and whether she has the plane map (for the rest of the game).
export function deliver(planes, kid, rnd = secureRandom) {
  const found = [];
  for (let i = 0; i < kid.pending.spy; i++) {
    const pool = spyPool(planes, { ...kid, revealed: [...kid.revealed, ...found] });
    if (!pool.length) break;
    found.push(pick(pool, rnd));
  }
  return {
    shotsThisTurn: 1 + Math.min(kid.pending.extraShots, MAX_EXTRA_SHOTS),
    found,
    revealed: [...kid.revealed, ...found],
    planeMap: kid.planeMap || kid.pending.planeMap > 0,
    pending: noPending(),
  };
}

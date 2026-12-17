import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../js/rules.js';
import { possibleSquares, impossibleSquares } from '../js/hint.js';

const shoot = (planes, squares) => squares.map((i) => ({ cell: R.cellOf(i), result: R.shotResult(planes, R.cellOf(i)) }));
const shuffled = (rnd) => {
  const a = Array.from({ length: 100 }, (_, i) => i);
  for (let i = 99; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

// Straight reading of the PRD definition, sharing no code with hint.js: try every set of `count` planes.
function reference(shots, revealed, count) {
  const of = (r) => shots.filter((s) => s.result === r).map((s) => R.idx(s.cell));
  const M = of('miss'), D = of('down'), B = [...of('hit'), ...revealed.map(R.idx)];
  const shotNotDown = [...M, ...of('hit')];
  const all = R.ALL_PLACEMENTS.map((p) => R.planeCells(p).map(R.idx)).filter((c) => !c.some((x) => M.includes(x)));
  const out = new Set();
  const grow = (t, from) => {
    if (t.length === count) {
      const heads = t.map((c) => c[0]), bodies = t.flatMap((c) => c.slice(1));
      if (B.every((b) => bodies.includes(b)) && D.every((d) => heads.includes(d))
        && !heads.some((h) => shotNotDown.includes(h))) t.flat().forEach((x) => out.add(x));
      return;
    }
    for (let i = from; i < all.length; i++) if (!all[i].some((x) => t.some((c) => c.includes(x)))) grow([...t, all[i]], i + 1);
  };
  grow([], 0);
  return out;
}

test('never greys a real plane square, and grey only grows (1,200 random games, 1 to 3 planes)', () => {
  const rnd = R.seededRandom(42);
  for (let g = 0; g < 1200; g++) {
    const count = 1 + (g % 3);
    const planes = R.randomLayout(count, rnd);
    const real = planes.flatMap((p) => R.planeCells(p).map(R.idx));
    const order = shuffled(rnd);
    const spy = R.cellOf(R.idx(R.planeCells(planes[0])[1 + Math.floor(rnd() * 9)]));
    let before = [];
    for (const n of [10 + Math.floor(rnd() * 20), 40 + Math.floor(rnd() * 40)]) {
      const shots = shoot(planes, order.slice(0, n));
      const grey = new Set(impossibleSquares(shots, { count, revealed: g % 2 ? [spy] : [] }).map(R.idx));
      for (const s of real) assert.ok(!grey.has(s), `game ${g}: real square ${s} greyed`);
      const done = new Set(order.slice(0, n));
      for (const b of before) assert.ok(grey.has(b) || done.has(b));
      before = [...grey];
    }
  }
});

test('matches the brute-force reference', () => {
  const rnd = R.seededRandom(7);
  for (let g = 0; g < 60; g++) {
    const count = 1 + (g % 3);
    const planes = R.randomLayout(count, rnd);
    const shots = shoot(planes, shuffled(rnd).slice(0, 8 + (g % 30)));
    const spy = g % 4 ? [] : [R.planeCells(planes[0])[4]];
    assert.deepEqual([...possibleSquares(shots, { count, revealed: spy })].sort(), [...reference(shots, spy, count)].sort());
  }
});

test('empty board: only squares no plane can reach are grey', () => {
  for (const count of [1, 2]) {
    const can = reference([], [], count);
    assert.deepEqual(impossibleSquares([], { count }).map(R.idx), Array.from({ length: 100 }, (_, i) => i).filter((i) => !can.has(i)));
  }
});

test('speed: worst case (no information) is far below 500 ms', () => {
  possibleSquares([], { count: 3 });
  const t = performance.now();
  possibleSquares([], { count: 3 });
  const ms = performance.now() - t;
  console.log(`worst case ${ms.toFixed(1)} ms on this Mac`);
  assert.ok(ms < 100);
});

test('B3: planes shown in full count as known, and never grey a real square', () => {
  const rnd = R.seededRandom(13);
  for (let g = 0; g < 300; g++) {
    const count = 1 + (g % 3);
    const planes = R.randomLayout(count, rnd);
    const heads = planes.slice(0, 1 + (g % 5 > 2)).map((p) => R.idx(p.head));
    const shots = shoot(planes, [...new Set([...heads, ...shuffled(rnd).slice(0, g % 25)])]);
    const known = planes.filter((p) => R.isDown(p, shots));
    const seen = possibleSquares(shots, { count, known });
    for (const c of planes.flatMap(R.planeCells)) assert.ok(seen.has(R.idx(c)));
    const without = possibleSquares(shots, { count });
    for (const s of seen) assert.ok(without.has(s));
    assert.ok(R.mappedCells(planes, shots).every((c) => known.some((p) => R.planeCells(p).some((x) => `${x}` === `${c}`)) && !shots.some((x) => `${x.cell}` === `${c}`)));
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../js/rules.js';
import * as P from '../js/powerups.js';

const kidWith = (o = {}) => ({ shots: [], revealed: [], pending: P.noPending(), ...o });
const LAYOUT = [{ head: [0, 2], dir: 'U' }, { head: [0, 7], dir: 'U' }, { head: [5, 4], dir: 'U' }];
const shot = (cell) => ({ cell, result: R.shotResult(LAYOUT, cell) });

test('one more shot: +1 per press, at most +3, cancel works', () => {
  let kid = kidWith();
  for (let i = 1; i <= 5; i++) {
    kid = { ...kid, pending: P.send('extraShots', LAYOUT, kid) };
    assert.equal(kid.pending.extraShots, Math.min(i, 3));
  }
  assert.equal(P.canSend('extraShots', LAYOUT, kid), false);
  kid = { ...kid, pending: P.cancel('extraShots', kid) };
  const got = P.deliver(LAYOUT, kid);
  assert.equal(got.shotsThisTurn, 3);
  assert.deepEqual(got.pending, { extraShots: 0, spy: 0, planeMap: 0 });
  assert.equal(P.deliver(LAYOUT, kidWith()).shotsThisTurn, 1);
  assert.deepEqual(P.cancel('spy', kidWith()), P.noPending());
});

test('the spy never shows a head, a downed plane or a known square', () => {
  const rnd = R.seededRandom(3);
  for (let g = 0; g < 2000; g++) {
    const planes = R.randomLayout(1 + (g % 3), rnd);
    const shots = [];
    for (let i = 0; i < 60; i++) {
      const cell = R.cellOf(Math.floor(rnd() * 100));
      if (R.canShoot(cell, shots)) shots.push({ cell, result: R.shotResult(planes, cell) });
    }
    let kid = kidWith({ shots });
    for (let i = 0; i < 4; i++) kid = { ...kid, pending: P.send('spy', planes, kid) };
    const { found } = P.deliver(planes, kid, rnd);
    assert.equal(found.length, kid.pending.spy);
    assert.equal(new Set(found.map(R.idx)).size, found.length);
    for (const c of found) {
      const owner = planes.find((p) => R.planeCells(p).some((x) => R.idx(x) === R.idx(c)));
      assert.ok(owner && !R.isDown(owner, shots));
      assert.notEqual(R.idx(owner.head), R.idx(c));
      assert.ok(R.canShoot(c, shots));
    }
  }
});

test('the spy is disabled exactly when its pool is empty, counting pending ones', () => {
  const bodies = LAYOUT.flatMap((p) => R.planeCells(p).slice(1));
  const oneLeft = kidWith({ shots: bodies.slice(1).map(shot) });
  assert.equal(P.spyPool(LAYOUT, oneLeft).length, 1);
  assert.equal(P.canSend('spy', LAYOUT, oneLeft), true);
  const sent = { ...oneLeft, pending: P.send('spy', LAYOUT, oneLeft) };
  assert.equal(P.canSend('spy', LAYOUT, sent), false);
  const got = P.deliver(LAYOUT, sent);
  assert.deepEqual(got.found, [bodies[0]]);
  assert.equal(P.canSend('spy', LAYOUT, { ...oneLeft, revealed: got.revealed }), false);
  // two planes down: only the third plane's 9 squares are left
  assert.equal(P.spyPool(LAYOUT, kidWith({ shots: [shot([0, 2]), shot([0, 7])] })).length, 9);
});

test('plane map: once per game, cancel works while pending, stays on', () => {
  let kid = kidWith({ planeMap: false });
  kid = { ...kid, pending: P.send('planeMap', LAYOUT, kid) };
  assert.equal(kid.pending.planeMap, 1);
  assert.equal(P.canSend('planeMap', LAYOUT, kid), false);
  assert.equal(P.send('planeMap', LAYOUT, kid).planeMap, 1);
  assert.equal(P.cancel('planeMap', kid).planeMap, 0);
  const got = P.deliver(LAYOUT, kid);
  assert.equal(got.planeMap, true);
  assert.equal(got.pending.planeMap, 0);
  const on = kidWith({ planeMap: true });
  assert.equal(P.canSend('planeMap', LAYOUT, on), false);
  assert.equal(P.deliver(LAYOUT, on).planeMap, true);
  assert.equal(P.deliver(LAYOUT, kidWith({ planeMap: false })).planeMap, false);
});

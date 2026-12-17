import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../js/rules.js';

test('168 placements, 42 per direction, 10 distinct squares each', () => {
  assert.equal(R.ALL_PLACEMENTS.length, 168);
  for (const d of R.DIRS) assert.equal(R.ALL_PLACEMENTS.filter((p) => p.dir === d).length, 42);
  for (const p of R.ALL_PLACEMENTS) {
    assert.equal(new Set(R.planeCells(p).map(R.idx)).size, 10);
    assert.ok(R.canPlace(p));
  }
});

test('shape matches the PRD drawing in all four directions', () => {
  const draw = (p) => {
    const s = new Set(R.planeCells(p).map(String));
    const rows = [];
    for (let r = 0; r < 10; r++) rows.push(Array.from({ length: 10 }, (_, c) => (s.has(`${r},${c}`) ? '#' : '.')).join(''));
    return rows.filter((x) => x.includes('#')).map((x) => x.slice(2, 9)).join('/');
  };
  assert.equal(draw({ head: [3, 5], dir: 'U' }), '...#.../.#####./...#.../..###..');
  assert.equal(draw({ head: [6, 5], dir: 'D' }), '..###../...#.../.#####./...#...');
  assert.equal(draw({ head: [5, 7], dir: 'R' }), '....#../..#.#../..####./..#.#../....#..');
  assert.equal(draw({ head: [5, 3], dir: 'L' }), '..#..../..#.#../.####../..#.#../..#....');
});

test('rejects off-board and overlapping planes, allows touching', () => {
  assert.equal(R.canPlace({ head: [0, 1], dir: 'U' }), false);
  assert.equal(R.canPlace({ head: [7, 5], dir: 'U' }), false);
  const a = { head: [0, 2], dir: 'U' };
  assert.equal(R.canPlace({ head: [0, 3], dir: 'U' }, [a]), false);
  assert.equal(R.canPlace({ head: [0, 7], dir: 'U' }, [a]), true); // wings side by side
});

test('rotation is clockwise, skips what does not fit, null when stuck', () => {
  assert.deepEqual(R.rotate({ head: [5, 5], dir: 'U' }), { head: [5, 5], dir: 'R' });
  assert.deepEqual(R.rotate({ head: [0, 2], dir: 'U' }), null);
  assert.deepEqual(R.rotate({ head: [5, 2], dir: 'U' }), { head: [5, 2], dir: 'D' }); // R needs 3 columns on the left
});

test('miss, hit and down are right for every square of every placement', () => {
  for (const p of R.ALL_PLACEMENTS) {
    const cells = R.planeCells(p).map(R.idx);
    for (let i = 0; i < 100; i++) {
      const want = i === cells[0] ? 'down' : cells.includes(i) ? 'hit' : 'miss';
      assert.equal(R.shotResult([p], R.cellOf(i)), want);
    }
  }
});

for (const count of [1, 2, 3]) test(`${count} planes: random layouts are valid, the last head wins, no repeat or grey shots`, () => {
  const rnd = R.seededRandom(1);
  for (let g = 0; g < 500; g++) {
    const planes = R.randomLayout(count, rnd);
    assert.equal(planes.length, count);
    assert.ok(R.validLayout(planes, count));
    assert.equal(R.validLayout(planes, count % 3 + 1), false);
    const shots = [];
    planes.forEach((p, i) => {
      assert.equal(R.hasWon(shots, count), false);
      assert.equal(R.planesLeft(planes, shots), count - i);
      assert.ok(R.canShoot(p.head, shots));
      assert.equal(R.canShoot(p.head, shots, [p.head]), false);
      shots.push({ cell: p.head, result: R.shotResult(planes, p.head) });
      assert.equal(R.canShoot(p.head, shots), false);
    });
    assert.ok(R.hasWon(shots, count));
  }
  assert.equal(R.squareName([6, 2]), 'C7');
});

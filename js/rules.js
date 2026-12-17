// Classic 炸飞机 rules: shapes, placement, shots, win check. Pure functions, no DOM.
// A square is an index 0..99 (row * 10 + column). A plane is { head: [r, c], dir }.
export const SIZE = 10;
export const PLANES = 3;
export const DIRS = ['U', 'R', 'D', 'L'];
const COLS = 'ABCDEFGHIJ';

// Facing up, relative to the head. The head is always first.
const UP = [[0, 0], [1, -2], [1, -1], [1, 0], [1, 1], [1, 2], [2, 0], [3, -1], [3, 0], [3, 1]];
const turnRight = (cells) => cells.map(([r, c]) => [c, -r || 0]);
export const SHAPES = { U: UP };
SHAPES.R = turnRight(SHAPES.U);
SHAPES.D = turnRight(SHAPES.R);
SHAPES.L = turnRight(SHAPES.D);

export const idx = ([r, c]) => r * SIZE + c;
export const cellOf = (i) => [Math.floor(i / SIZE), i % SIZE];
export const inBoard = ([r, c]) => r >= 0 && r < SIZE && c >= 0 && c < SIZE;
export const squareName = ([r, c]) => COLS[c] + (r + 1);

export const planeCells = ({ head, dir }) => SHAPES[dir].map(([r, c]) => [head[0] + r, head[1] + c]);
export const onBoard = (plane) => planeCells(plane).every(inBoard);

// Every position that fits an empty board (168).
export const ALL_PLACEMENTS = DIRS.flatMap((dir) =>
  Array.from({ length: SIZE * SIZE }, (_, i) => ({ head: cellOf(i), dir })).filter(onBoard));

export function canPlace(plane, others = []) {
  if (!onBoard(plane)) return false;
  const taken = new Set(others.flatMap((p) => planeCells(p).map(idx)));
  return planeCells(plane).every((c) => !taken.has(idx(c)));
}

export const validLayout = (planes) =>
  planes.length === PLANES && planes.every((p, i) => canPlace(p, planes.slice(0, i)));

// Next clockwise direction that fits about the same head, or null if none does.
export function rotate(plane, others = []) {
  const start = DIRS.indexOf(plane.dir);
  for (let k = 1; k < 4; k++) {
    const next = { head: plane.head, dir: DIRS[(start + k) % 4] };
    if (canPlace(next, others)) return next;
  }
  return null;
}

// rnd() returns a number in [0, 1).
export function secureRandom() {
  return crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
}
export const pick = (list, rnd = secureRandom) => list[Math.floor(rnd() * list.length)];

// Small seeded generator (mulberry32), for tests only.
export function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

export function randomLayout(rnd = secureRandom) {
  for (;;) {
    const planes = [];
    while (planes.length < PLANES) {
      const free = ALL_PLACEMENTS.filter((p) => canPlace(p, planes));
      if (!free.length) break;
      planes.push(pick(free, rnd));
    }
    if (planes.length === PLANES) return planes.map((p) => ({ head: [...p.head], dir: p.dir }));
  }
}

export function shotResult(planes, cell) {
  const i = idx(cell);
  for (const p of planes) {
    const at = planeCells(p).map(idx).indexOf(i);
    if (at === 0) return 'down';
    if (at > 0) return 'hit';
  }
  return 'miss';
}

const shotAt = (shots, cell) => shots.some((s) => idx(s.cell) === idx(cell));
export const isDown = (plane, shots) => shotAt(shots, plane.head);
export const planesLeft = (planes, shots) => planes.filter((p) => !isDown(p, shots)).length;
export const hasWon = (shots) => shots.filter((s) => s.result === 'down').length >= PLANES;

// Every square of every downed plane that hasn't been shot: what a player sees when whole planes are shown.
export const mappedCells = (planes, shots) =>
  planes.filter((p) => isDown(p, shots)).flatMap(planeCells).filter((c) => !shotAt(shots, c));

export function canShoot(cell, shots, grey = []) {
  return inBoard(cell) && !shotAt(shots, cell) && !grey.some((g) => idx(g) === idx(cell));
}

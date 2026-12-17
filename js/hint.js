// The 💡 hint: which unshot squares can no plane possibly cover, given what the shooter knows?
// Exact: checks every consistent set of `count` (1 to 3) non-overlapping planes (PRD §5.1).
import { ALL_PLACEMENTS, SIZE, planeCells, idx, cellOf } from './rules.js';

const WORDS = 4; // 100 squares in four 32-bit words
const maskOf = (squares) => {
  const m = new Uint32Array(WORDS);
  for (const i of squares) m[i >> 5] |= 1 << (i & 31);
  return m;
};
const TABLE = ALL_PLACEMENTS.map((p) => {
  const squares = planeCells(p).map(idx);
  return { head: squares[0], squares, mask: maskOf(squares) };
});

// shots: [{ cell, result }], revealed: [[r, c]] from the spy, known: planes the shooter sees in full,
// count: how many planes each player has.
// Returns a Set of square indexes.
export function possibleSquares(shots, { count, revealed = [], known = [] }) {
  const at = (result) => shots.filter((s) => s.result === result).map((s) => idx(s.cell));
  const miss = new Set(at('miss'));
  const down = new Set(at('down'));
  const body = new Set([...at('hit'), ...revealed.map(idx), ...known.flatMap((p) => planeCells(p).slice(1).map(idx))]);
  const seen = known.map((p) => planeCells(p).map(idx));

  // A single plane is ruled out by a miss, by a known non-head square under its head,
  // or by a known head under any of its other squares. A plane seen in full leaves room for itself only.
  const fits = TABLE.filter((p) => !body.has(p.head)
    && p.squares.every((s, k) => !miss.has(s) && (k === 0 || !down.has(s)))
    && seen.every((k) => k.every((s, i) => s === p.squares[i]) || !k.some((s) => p.squares.includes(s))));
  const n = fits.length;
  const M = new Uint32Array((n + 1) * WORDS);
  fits.forEach((p, i) => M.set(p.mask, i * WORDS));
  // With fewer than 3 planes the spare loops run once, on the empty row n.
  const two = count > 1, three = count > 2;

  // Every known plane square must be covered. Known heads can only be covered by a head here.
  const need = maskOf([...body, ...down]);
  const [n0, n1, n2, n3] = need;
  const used = new Uint8Array(n + 1);

  for (let i = three ? 0 : n; i < (three ? n - 2 : n + 1); i++) {
    const a = i * WORDS;
    const a0 = M[a], a1 = M[a + 1], a2 = M[a + 2], a3 = M[a + 3];
    for (let j = three ? i + 1 : two ? 0 : n; j < (two ? n - 1 : n + 1); j++) {
      const b = j * WORDS;
      const b0 = M[b], b1 = M[b + 1], b2 = M[b + 2], b3 = M[b + 3];
      if ((a0 & b0) | (a1 & b1) | (a2 & b2) | (a3 & b3)) continue;
      const u0 = a0 | b0, u1 = a1 | b1, u2 = a2 | b2, u3 = a3 | b3;
      const r0 = n0 & ~u0, r1 = n1 & ~u1, r2 = n2 & ~u2, r3 = n3 & ~u3;
      for (let k = two ? j + 1 : 0; k < n; k++) {
        const c = k * WORDS;
        const c0 = M[c], c1 = M[c + 1], c2 = M[c + 2], c3 = M[c + 3];
        if ((u0 & c0) | (u1 & c1) | (u2 & c2) | (u3 & c3)) continue;
        if ((r0 & ~c0) | (r1 & ~c1) | (r2 & ~c2) | (r3 & ~c3)) continue;
        used[i] = used[j] = used[k] = 1;
      }
    }
  }
  const possible = new Set();
  fits.forEach((p, i) => { if (used[i]) p.squares.forEach((s) => possible.add(s)); });
  return possible;
}

// Squares to grey out: impossible and not yet shot. Returns [[r, c], ...].
export function impossibleSquares(shots, seen) {
  const possible = possibleSquares(shots, seen);
  const shot = new Set(shots.map((s) => idx(s.cell)));
  const out = [];
  for (let i = 0; i < SIZE * SIZE; i++) if (!possible.has(i) && !shot.has(i)) out.push(cellOf(i));
  return out;
}

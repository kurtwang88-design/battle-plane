import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../js/state.js';
import * as R from '../js/rules.js';
import { readFileSync } from 'node:fs';

const begin = (roles = ['kid', 'adult'], first = 0, count = 3) => {
  const S = G.defaults();
  G.newGame(S, [{ name: 'A', role: roles[0], colour: 'red' }, { name: 'B', role: roles[1], colour: 'blue' }], first, count);
  for (let i = 0; i < 2; i++) { G.takePhone(S); G.me(S).planes = R.randomLayout(count, G.random); assert.ok(G.placementDone(S)); }
  return S;
};
const anyCell = (S) => R.pick(Array.from({ length: 100 }, (_, i) => R.cellOf(i)).filter((c) => G.canPick(S, c)), G.random);

test('300 random full games with 1, 2 and 3 planes reach game over with legal turns, saved and reloaded at every step', () => {
  G.seed(11);
  for (let g = 0; g < 300; g++) {
    let S = begin(g % 3 ? ['kid', 'adult'] : ['kid', 'kid'], g % 2, 1 + (g % 3));
    assert.equal(S.current, g % 2);
    for (let steps = 0; S.phase !== 'gameover'; steps++) {
      assert.ok(steps < 2000);
      S = G.migrate(JSON.parse(JSON.stringify(S)));
      if (G.random() < 0.2) G.putAway(S);
      if (S.phase === 'handover') { const who = S.current; G.takePhone(S); assert.equal(S.current, who); continue; }
      if (S.phase === 'powerups') { G.nextCard(S); continue; }
      if (S.shotsLeftThisTurn === 0) { const who = S.current; G.endTurn(S); assert.equal(S.current, 1 - who); continue; }
      if (G.me(S).role === 'kid' && G.random() < 0.3) G.useHint(S);
      if (G.isGM(S) && G.random() < 0.3) G.sendHelp(S, R.pick(['spy', 'extraShots', 'planeMap'], G.random));
      assert.ok(G.fire(S, anyCell(S)));
    }
    assert.equal(S.players.filter((p) => R.hasWon(p.shots, S.planeCount)).length, 1);
  }
});

test('extra shots arrive once, and putting the phone away does not hand them out again', () => {
  G.seed(2);
  const S = begin(['adult', 'kid']);
  G.takePhone(S);
  for (let i = 0; i < 5; i++) G.sendHelp(S, 'extraShots');
  G.fire(S, anyCell(S)); G.endTurn(S); G.takePhone(S);
  assert.equal(S.shotsLeftThisTurn, 4);
  assert.equal(S.phase, 'powerups');
  G.putAway(S); G.takePhone(S);
  assert.equal(S.phase, 'powerups');
  G.nextCard(S);
  G.fire(S, G.foe(S).planes[0].head);
  assert.equal(S.shotsLeftThisTurn, 3);
  G.putAway(S); G.takePhone(S);
  assert.equal(S.shotsLeftThisTurn, 3);
  assert.equal(S.phase, 'turn');
});

test('roles: only a kid gets hints, only a grown-up facing a kid can send help', () => {
  G.seed(3);
  for (const [roles, gm] of [[['adult', 'kid'], true], [['adult', 'adult'], false], [['kid', 'kid'], false], [['kid', 'adult'], false]]) {
    const S = begin(roles);
    G.takePhone(S);
    assert.equal(G.isGM(S), gm);
    G.sendHelp(S, 'extraShots');
    assert.equal(G.foe(S).pending.extraShots, gm ? 1 : 0);
    G.useHint(S);
    assert.equal(G.me(S).hintsUsed, roles[0] === 'kid' ? 1 : 0);
  }
});

test('play again swaps who goes first; a broken save starts fresh', () => {
  const S = begin(['kid', 'adult'], 0, 2);
  G.playAgain(S);
  assert.equal(S.planeCount, 2);
  assert.equal(S.firstPlayer, 1);
  assert.equal(S.players[0].planes.length, 0);
  assert.equal(G.migrate(null).phase, 'setup');
  assert.equal(G.migrate({ version: 99 }).phase, 'setup');
});

test('R3: leaving right after firing keeps the result until it has been seen', () => {
  G.seed(4);
  const S = begin();
  G.takePhone(S);
  assert.equal(S.shotsLeftThisTurn, 1);
  const result = G.fire(S, [0, 0]);
  G.putAway(S);
  assert.equal(G.turnFinished(S), true);
  G.takePhone(S);
  assert.equal(S.phase, 'turn');
  assert.equal(S.shotsLeftThisTurn, 0);
  assert.deepEqual(S.unseenResult, { cell: [0, 0], result });
  G.resultSeen(S);
  assert.equal(S.unseenResult, null);
  assert.deepEqual(G.thisTurnShots(S).map((x) => x.cell), [[0, 0]]);
});

test('plane map: squares are known, not shot, and the hint never greys a real plane square', () => {
  G.seed(8);
  for (let g = 0; g < 150; g++) {
    const S = begin(['kid', 'adult'], 0, 1 + (g % 3));
    S.players[0].planeMap = true;
    const real = new Set(S.players[1].planes.flatMap(R.planeCells).map(R.idx));
    while (S.phase !== 'gameover') {
      if (S.phase === 'handover') { G.takePhone(S); continue; }
      if (S.current === 1) { S.shotsLeftThisTurn = 0; G.endTurn(S); continue; }
      const heads = S.players[1].planes.map((p) => p.head).filter((h) => G.canPick(S, h));
      const was = S.players[0].shots.length;
      G.fire(S, G.random() < 0.25 ? heads[0] : anyCell(S));
      assert.equal(S.players[0].shots.length, was + 1);
      const last = S.players[0].shots.at(-1);
      const total = () => new Set([...S.players[0].shots.map((s) => R.idx(s.cell)), ...G.mapped(S, 0).map(R.idx)]).size;
      const hidden = total();
      G.resultSeen(S);
      if (last.result === 'down') assert.ok(total() >= hidden); else assert.equal(total(), hidden);
      const down = S.players[1].planes.filter((p) => R.isDown(p, S.players[0].shots));
      const seen = new Set([...S.players[0].shots.map((s) => R.idx(s.cell)), ...G.mapped(S, 0).map(R.idx)]);
      for (const c of down.flatMap(R.planeCells)) assert.ok(seen.has(R.idx(c)));
      S.shotsLeftThisTurn += 1;
      for (const c of G.mapped(S, 0)) assert.equal(G.canPick(S, c), false);
      S.shotsLeftThisTurn -= 1;
      if (S.phase === 'gameover') break;
      G.useHint(S);
      for (const c of S.players[0].hintGrey) assert.ok(!real.has(R.idx(c)));
      G.endTurn(S);
    }
  }
});

test('a real v1.0.0 save, mid-turn with power-ups on the way, is upgraded and plays on to the end', () => {
  G.seed(5);
  const raw = JSON.parse(readFileSync(new URL('./fixtures/save-v1.json', import.meta.url)));
  assert.equal(raw.version, 1);
  const S = G.migrate(structuredClone(raw));
  assert.equal(S.version, 2);
  assert.equal(S.planeCount, 3);
  assert.equal(S.unseenResult, null);
  for (const [i, p] of S.players.entries()) {
    assert.equal(p.planeMap, false);
    assert.deepEqual(p.pending, { ...raw.players[i].pending, planeMap: 0 });
    for (const k of ['name', 'role', 'colour', 'planes', 'shots', 'revealed', 'hintGrey', 'hintsUsed']) assert.deepEqual(p[k], raw.players[i][k]);
  }
  for (const k of ['phase', 'current', 'turnNo', 'turnStarted', 'shotsLeftThisTurn', 'cards', 'lastShot', 'settings']) assert.deepEqual(S[k], raw[k]);
  G.putAway(S); G.takePhone(S);
  assert.equal(S.shotsLeftThisTurn, 1);
  G.sendHelp(S, 'planeMap');
  G.fire(S, anyCell(S)); G.endTurn(S); G.takePhone(S);
  assert.equal(S.shotsLeftThisTurn, 3); // the two extra shots sent in v1.0.0 arrived
  assert.deepEqual(S.cards.map((c) => c.kind), ['extraShots', 'spy', 'planeMap']);
  while (S.phase !== 'gameover') {
    if (S.phase === 'handover') G.takePhone(S);
    else if (S.phase === 'powerups') G.nextCard(S);
    else if (S.shotsLeftThisTurn === 0) G.endTurn(S);
    else G.fire(S, anyCell(S));
  }
  assert.equal(S.players.filter((p) => R.hasWon(p.shots, 3)).length, 1);
});

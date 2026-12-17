import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../js/state.js';
import * as R from '../js/rules.js';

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
      if (G.isGM(S) && G.random() < 0.3) G.sendHelp(S, G.random() < 0.5 ? 'spy' : 'extraShots');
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

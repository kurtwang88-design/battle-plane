// The whole game state, its rules of play, and saving. No DOM here.
import { shotResult, hasWon, canShoot, validLayout, planesLeft, isDown, mappedCells, idx, secureRandom, seededRandom } from './rules.js';
import { impossibleSquares } from './hint.js';
import { noPending, deliver, canSend, send, cancel } from './powerups.js';

const KEY = 'battle-plane';
export const VERSION = 2; // 2 (v1.1): planeCount, unseenResult, and the plane map
export const NAME_MAX = 10;
export const other = (i) => 1 - i;

let rnd = secureRandom;
export const random = () => rnd();
export const seed = (n) => { rnd = n == null ? secureRandom : seededRandom(n); };

const player = (name, role, colour) => ({
  name, role, colour, planes: [], ready: false, shots: [], revealed: [], hintGrey: [], hintsUsed: 0, planeMap: false, pending: noPending(),
});
export const defaults = () => ({
  version: VERSION,
  phase: 'setup', // setup | place | handover | powerups | turn | gameover
  players: [player('Kid', 'kid', 'red'), player('Grown-up', 'adult', 'blue')],
  planeCount: 3, // planes each, for the whole game: 1, 2 or 3
  current: 0, firstPlayer: 0, turnNo: 1,
  turnStarted: false, // power-ups for this turn already handed out
  shotsLeftThisTurn: 0,
  cards: [], // power-up cards still to show: { kind, n?, cell?, none? }
  lastShot: null,
  unseenResult: null, // { cell, result } of a shot whose result pop-up hasn't finished yet
  settings: { sound: false, speak: false, holdToStart: true, revealDowned: false },
});

// Version 1 saves only lack the newer fields, so the defaults fill them in and the game goes on.
// Anything unknown or unreadable starts fresh.
export function migrate(raw) {
  if (!raw || ![1, VERSION].includes(raw.version) || raw.players?.length !== 2) return defaults();
  const base = defaults();
  return { ...base, ...raw, version: VERSION, settings: { ...base.settings, ...raw.settings },
    players: raw.players.map((p, i) => ({ ...base.players[i], ...p, pending: { ...noPending(), ...p.pending } })) };
}
export function load() {
  try { return migrate(JSON.parse(localStorage.getItem(KEY))); } catch { return defaults(); }
}
export function save(S) {
  try { localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch { return false; }
}

export const me = (S) => S.players[S.current];
export const foe = (S) => S.players[other(S.current)];
export const inGame = (S) => S.phase !== 'setup';
export const isGM = (S) => me(S).role === 'adult' && foe(S).role === 'kid';
export const stillFlying = (S, i) => planesLeft(S.players[i].planes, S.players[other(i)].shots);

// Downed planes that player i is shown in full, and the squares that adds to their enemy sky.
// A plane whose "Plane down!" hasn't been told yet stays hidden until it has.
const toldShots = (S, i) => S.players[i].shots.filter((s) => i !== S.current || !S.unseenResult || idx(s.cell) !== idx(S.unseenResult.cell));
export const knownPlanes = (S, i) => (S.settings.revealDowned || S.players[i].planeMap ? S.players[other(i)].planes.filter((p) => isDown(p, toldShots(S, i))) : []);
export const mapped = (S, i) => mappedCells(knownPlanes(S, i), S.players[i].shots);

// players: [{ name, role, colour }]. Whoever goes first also hides their planes first.
export function newGame(S, players, firstPlayer, planeCount) {
  S.players = players.map((p) => player(p.name, p.role, p.colour));
  Object.assign(S, { planeCount, firstPlayer, current: firstPlayer, turnNo: 1, turnStarted: false, shotsLeftThisTurn: 0, cards: [], lastShot: null, unseenResult: null, phase: 'handover' });
}
export const playAgain = (S) => newGame(S, S.players, other(S.firstPlayer), S.planeCount);

// Anything private on screen is put away; the same player carries on after the hand-over screen.
export function putAway(S) {
  if (['place', 'turn', 'powerups'].includes(S.phase)) S.phase = 'handover';
}

export function takePhone(S) {
  if (S.phase !== 'handover') return;
  const p = me(S);
  if (!p.ready) { S.phase = 'place'; return; }
  if (!S.turnStarted) {
    const got = deliver(foe(S).planes, p, rnd);
    S.cards = [...(got.shotsThisTurn > 1 ? [{ kind: 'extraShots', n: got.shotsThisTurn - 1 }] : []),
      ...got.found.map((cell) => ({ kind: 'spy', cell })),
      ...(got.planeMap && !p.planeMap ? [{ kind: 'planeMap', none: !p.shots.some((s) => s.result === 'down') }] : [])];
    p.planeMap = got.planeMap;
    S.shotsLeftThisTurn = got.shotsThisTurn;
    p.revealed = got.revealed;
    p.pending = got.pending;
    S.turnStarted = true;
  }
  S.phase = S.cards.length ? 'powerups' : 'turn';
}
export function nextCard(S) {
  const card = S.cards.shift();
  if (!S.cards.length) S.phase = 'turn';
  return card;
}

export function placementDone(S) {
  if (S.phase !== 'place' || !validLayout(me(S).planes, S.planeCount)) return false;
  me(S).ready = true;
  S.current = other(S.current);
  S.phase = 'handover';
  return true;
}

export const canPick = (S, cell) => S.shotsLeftThisTurn > 0
  && canShoot(cell, me(S).shots, [...me(S).hintGrey, ...me(S).revealed, ...mapped(S, S.current)]);

export function fire(S, cell) {
  if (S.phase !== 'turn' || !canPick(S, cell)) return null;
  const result = shotResult(foe(S).planes, cell);
  me(S).shots.push({ cell, result, turn: S.turnNo });
  S.lastShot = { by: S.current, cell, result };
  S.unseenResult = { cell, result };
  S.shotsLeftThisTurn -= 1;
  if (hasWon(me(S).shots, S.planeCount)) { S.phase = 'gameover'; S.shotsLeftThisTurn = 0; }
  return result;
}

// Returns how many squares turned grey.
export function useHint(S) {
  const p = me(S);
  if (S.phase !== 'turn' || p.role !== 'kid') return 0;
  const grey = new Map(p.hintGrey.map((c) => [idx(c), c]));
  const before = grey.size;
  for (const c of impossibleSquares(p.shots, { count: S.planeCount, revealed: p.revealed, known: knownPlanes(S, S.current) })) grey.set(idx(c), c);
  p.hintGrey = [...grey.values()];
  p.hintsUsed += 1;
  return grey.size - before;
}

export function endTurn(S) {
  if (S.phase !== 'turn' || S.shotsLeftThisTurn > 0) return;
  S.current = other(S.current);
  S.turnNo += 1;
  S.turnStarted = false;
  S.unseenResult = null;
  S.phase = 'handover';
}

// The setting already shows whole planes, so the plane map would add nothing.
export const canHelp = (S, kind) => isGM(S) && !(kind === 'planeMap' && S.settings.revealDowned) && canSend(kind, me(S).planes, foe(S));
export function sendHelp(S, kind) { if (canHelp(S, kind)) foe(S).pending = send(kind, me(S).planes, foe(S)); }
export function cancelHelp(S, kind) { if (isGM(S)) foe(S).pending = cancel(kind, foe(S)); }

export const resultSeen = (S) => { S.unseenResult = null; };
// The current player has fired everything and only has to pass the phone.
export const turnFinished = (S) => me(S).ready && S.turnStarted && S.shotsLeftThisTurn === 0;
export const thisTurnShots = (S) => me(S).shots.filter((s) => s.turn === S.turnNo);
export const lastTurnShots = (S) => foe(S).shots.filter((s) => s.turn === S.turnNo - 1);

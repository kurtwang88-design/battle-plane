import { boardHTML } from '../board.js';
import { esc, room, wait } from '../ui.js';
import { me, foe, fire, canPick, useHint, endTurn, isGM, lastTurnShots, thisTurnShots, resultSeen, stillFlying, other, mapped, knownPlanes } from '../state.js';
import { squareName, cellOf, idx, planeCells, SIZE } from '../rules.js';
import { line, POSE } from '../tutu.js';
import { sound, speak } from '../fx.js';

let target = null, busy = false, run = 0, popped = [], filled = 0;
export const popNext = (cell) => popped.push(cell);
// A plane shown in full lands square by square, then Tutu points it out.
export const mapNext = (cells) => { popped.push(...cells); filled = cells.length; };
async function lookWhole(app, n, alive) {
  await wait(n * 40 + 700);
  if (alive()) await app.pop('tutu-sniff', 'Look! The whole plane!');
  return alive();
}

const SAY = { miss: 'Miss!', hit: 'Hit!', down: 'Plane down!' };
function banner(S) {
  if (S.shotsLeftThisTurn === 0) {
    const mine = thisTurnShots(S).map((s) => `${squareName(s.cell)}: ${SAY[s.result]}`.replaceAll(' ', '\u00a0'));
    return ['tutu-wave', `You fired at ${mine.join(' ')}`, mine.length > 2 ? 'long' : ''];
  }
  const shots = lastTurnShots(S), who = esc(foe(S).name);
  if (!shots.length) return ['tutu-wave', 'Find the enemy planes!'];
  if (shots.some((s) => s.result === 'down')) {
    const n = stillFlying(S, S.current);
    return ['tutu-shrug', `Oh no! Still ${n} ${n === 1 ? 'plane' : 'planes'} flying!`];
  }
  if (shots.length === 1) return ['tutu-wow', `${who} shot ${squareName(shots[0].cell)}: ${SAY[shots[0].result]}`];
  const hits = shots.filter((s) => s.result === 'hit').length;
  return ['tutu-wow', `${who} shot ${shots.length} times: ${hits} ${hits === 1 ? 'hit' : 'hits'}`];
}
const fleet = (colour, left, count) => `<div class="fleet" aria-label="${left} ${left === 1 ? 'plane' : 'planes'} flying">${Array.from({ length: count }, (_, i) =>
  `<img src="art/plane-side-${colour}.webp" alt="" class="${i < left ? '' : 'gone'}">`).join('')}</div>`;

// Only one animation runs at a time. A newer one, or leaving the screen, makes the old one stop.
async function animate(app, steps) {
  const mine = ++run;
  let finished = false;
  busy = true;
  try { finished = await steps(() => run === mine); } finally { if (run === mine) busy = false; }
  if (finished && run === mine) app.render();
}
const lock = (root) => {
  root.querySelector('.actions').classList.add('off');
  root.querySelectorAll('.enemy .sq').forEach((b) => { b.disabled = true; });
};
// Tutu tells the result. Only then does the shot count as seen.
async function tell(app, { cell, result }, alive) {
  const { S } = app;
  sound(S, result);
  speak(S, `${squareName(cell)}. ${SAY[result]}`);
  await wait(350);
  if (!alive()) return false;
  await app.pop(POSE[result], line(result, stillFlying(S, other(S.current))), { miss: 'Miss', hit: 'Hit!', down: 'Plane down!' }[result]);
  if (!alive()) return false;
  const had = mapped(S, S.current).length;
  resultSeen(S);
  app.commit();
  const now = mapped(S, S.current);
  if (S.phase === 'turn' && now.length > had) {
    const own = new Set(planeCells(foe(S).planes.find((p) => idx(p.head) === idx(cell))).map(idx));
    const fresh = now.filter((c) => own.has(idx(c)));
    popped = fresh;
    app.render();
    if (!(await lookWhole(app, fresh.length, alive))) return false;
  }
  if (S.phase === 'gameover') sound(S, 'win');
  else if (S.shotsLeftThisTurn > 0) await app.pop('tutu-wow', 'One more shot!');
  return alive();
}
function shoot(app) {
  const { S, root } = app;
  if (busy || !target) return;
  const cell = target;
  const result = fire(S, cell);
  if (!result) return;
  target = null;
  app.commit(); // saved before the animation, so closing the app can't undo a shot
  animate(app, async (alive) => {
    lock(root);
    const sq = root.querySelector(`.enemy [data-i="${idx(cell)}"]`);
    sq.insertAdjacentHTML('beforeend', '<img class="bomb" src="art/fx-bomb.webp" alt="">');
    sound(S, 'drop');
    await wait(800);
    if (!alive()) return false;
    sq.classList.remove('target');
    sq.innerHTML = `<i class="m ${result} boom"></i>`;
    return tell(app, { cell, result }, alive);
  });
}
// The phone was left before the player saw this result: the square pulses, then Tutu tells it.
const replay = (app) => animate(app, async (alive) => {
  lock(app.root);
  await wait(900);
  return alive() && tell(app, app.S.unseenResult, alive);
});

export default {
  cls: 'turn',
  open() { target = null; busy = false; run += 1; },
  close() { target = null; busy = false; run += 1; popped = []; },
  layout(app) {
    const { w, h } = room(app.root);
    // 44 top bar, 40 banner, 76 actions, 2 × 16 labels, 6 gap, 4 spare
    const both = Math.floor((h - 202) / SIZE);
    const e = Math.max(20, Math.min(44, Math.floor((w - 20) / SIZE), Math.ceil(both * 0.615)));
    const m = Math.max(14, Math.min(both - e, Math.floor((w - 150) / SIZE)));
    app.root.style.setProperty('--e', `${e}px`);
    app.root.style.setProperty('--m', `${m}px`);
  },
  html({ S }) {
    const p = me(S), o = foe(S), [pose, text, long] = banner(S), n = S.shotsLeftThisTurn;
    const mine = stillFlying(S, S.current), theirs = stillFlying(S, other(S.current));
    if (target && !canPick(S, target)) target = null;
    const main = n === 0
      ? `<button class="big green done" data-act="done"><span data-fit="28">Done: pass the phone ▶</span></button>`
      : `${p.role === 'kid' ? '<button class="big yellow hint" data-act="hint">💡 Hint</button>' : ''}
         <button class="big red fire" data-act="fire" ${target ? '' : 'disabled'}><span data-fit="28">${target ? `🔥 FIRE ${squareName(target)}` : 'Pick a square'}${n > 1 ? ` ×${n}` : ''}</span></button>`;
    return `
      <header class="top"><h2 data-fit="26">✈️ ${esc(p.name)}'s turn</h2>
        ${isGM(S) ? '<button class="gm" data-act="gm">✨ GM</button>' : ''}<button class="icon" data-act="settings" aria-label="Settings">⚙︎</button></header>
      <div class="banner"><img src="art/${pose}.webp" alt=""><p class="${long || ''}" data-fit="28">${text}</p></div>
      <div class="mine">${boardHTML({ planes: p.planes, colour: p.colour, shots: o.shots, revealed: o.revealed, mapped: mapped(S, other(S.current)), own: true, pulse: lastTurnShots(S).map((s) => s.cell), label: 'My sky' })}
        <div class="side"><div><h3>My sky</h3>${fleet(p.colour, mine, S.planeCount)}</div><div><h3>Enemy sky</h3>${fleet(o.colour, theirs, S.planeCount)}</div></div></div>
      <div class="enemy">${boardHTML({ planes: knownPlanes(S, S.current), colour: o.colour,
    shots: p.shots, revealed: p.revealed, mapped: mapped(S, S.current), grey: p.hintGrey, target, pulse: n === 0 ? thisTurnShots(S).map((s) => s.cell) : S.unseenResult ? [S.unseenResult.cell] : [], pop: popped, pickable: n > 0, label: 'Enemy sky' })}</div>
      <div class="actions${busy || filled ? ' off' : ''}">${main}</div>`;
  },
  ready(app) {
    const n = filled;
    popped = [];
    filled = 0;
    if (busy) return;
    if (app.S.unseenResult) replay(app);
    else if (n) animate(app, (alive) => lookWhole(app, n, alive));
  },
  act: {
    pick(app, el) {
      const cell = cellOf(Number(el.dataset.i));
      if (busy || !canPick(app.S, cell)) return;
      target = cell;
      app.render();
    },
    fire: shoot,
    async hint(app) {
      if (busy) return;
      const added = useHint(app.S);
      app.commit();
      app.render();
      const m = added ? 'hint' : 'nohint';
      await app.pop(POSE[m], line(m));
    },
    done(app) { if (!busy) { endTurn(app.S); app.commit(); app.render(); } },
    gm: (app) => { if (!busy && isGM(app.S)) app.sheet('gm'); },
    settings: (app) => { if (!busy) app.sheet('settings'); },
  },
};

import { boardHTML } from '../board.js';
import { esc, room, wait } from '../ui.js';
import { me, foe, fire, canPick, useHint, endTurn, isGM, lastTurnShots, stillFlying, other } from '../state.js';
import { squareName, cellOf, isDown, idx, SIZE } from '../rules.js';
import { line, POSE } from '../tutu.js';
import { sound, speak } from '../fx.js';

let target = null, busy = false, popped = [];
export const popNext = (cell) => popped.push(cell);

const SAY = { miss: 'Miss!', hit: 'Hit!', down: 'Plane down!' };
function banner(S) {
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
const fleet = (colour, left) => `<div class="fleet" aria-label="${left} planes flying">${[0, 1, 2].map((i) =>
  `<img src="art/plane-side-${colour}.webp" alt="" class="${i < left ? '' : 'gone'}">`).join('')}</div>`;

async function shoot(app) {
  const { S, root } = app;
  if (busy || !target) return;
  const cell = target, me0 = S.current;
  const result = fire(S, cell);
  if (!result) return;
  busy = true;
  target = null;
  app.commit(); // saved before the animation, so closing the app can't undo a shot
  const token = app.token;
  const alive = () => token === app.token;
  root.querySelector('.actions').classList.add('off');
  root.querySelectorAll('.enemy .sq').forEach((b) => { b.disabled = true; });
  const sq = root.querySelector(`.enemy [data-i="${idx(cell)}"]`);
  sq.insertAdjacentHTML('beforeend', '<img class="bomb" src="art/fx-bomb.webp" alt="">');
  sound(S, 'drop');
  await wait(800);
  if (!alive()) return;
  sq.classList.remove('target');
  sq.innerHTML = `<i class="m ${result} boom"></i>`;
  sound(S, result);
  speak(S, `${squareName(cell)}. ${SAY[result]}`);
  const left = stillFlying(S, other(me0));
  await wait(350);
  if (!alive()) return;
  await app.pop(POSE[result], line(result, left), { miss: 'Miss', hit: 'Hit!', down: 'Plane down!' }[result]);
  if (!alive()) return;
  if (S.phase === 'gameover') sound(S, 'win');
  else if (S.shotsLeftThisTurn > 0) await app.pop('tutu-wow', 'One more shot!');
  if (!alive()) return;
  busy = false;
  app.render();
}

export default {
  cls: 'turn',
  open() { target = null; busy = false; },
  close() { target = null; busy = false; popped = []; },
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
    const p = me(S), o = foe(S), [pose, text] = banner(S), n = S.shotsLeftThisTurn;
    const mine = stillFlying(S, S.current), theirs = stillFlying(S, other(S.current));
    if (target && !canPick(S, target)) target = null;
    const main = n === 0
      ? `<button class="big green done" data-act="done"><span data-fit="28">Done: pass the phone ▶</span></button>`
      : `${p.role === 'kid' ? '<button class="big yellow hint" data-act="hint">💡 Hint</button>' : ''}
         <button class="big red fire" data-act="fire" ${target ? '' : 'disabled'}><span data-fit="28">${target ? `🔥 FIRE ${squareName(target)}` : 'Pick a square'}${n > 1 ? ` ×${n}` : ''}</span></button>`;
    return `
      <header class="top"><h2 data-fit="26">✈️ ${esc(p.name)}'s turn</h2>
        ${isGM(S) ? '<button class="gm" data-act="gm">✨ GM</button>' : ''}<button class="icon" data-act="settings" aria-label="Settings">⚙︎</button></header>
      <div class="banner"><img src="art/${pose}.webp" alt=""><p data-fit="28">${text}</p></div>
      <div class="mine">${boardHTML({ planes: p.planes, colour: p.colour, shots: o.shots, revealed: o.revealed, pulse: lastTurnShots(S).map((s) => s.cell), label: 'My sky' })}
        <div class="side"><div><h3>My sky</h3>${fleet(p.colour, mine)}</div><div><h3>Enemy sky</h3>${fleet(o.colour, theirs)}</div></div></div>
      <div class="enemy">${boardHTML({ planes: S.settings.revealDowned ? o.planes.filter((x) => isDown(x, p.shots)) : [], colour: o.colour,
    shots: p.shots, revealed: p.revealed, grey: p.hintGrey, target, pop: popped, pickable: n > 0, label: 'Enemy sky' })}</div>
      <div class="actions">${main}</div>`;
  },
  ready() { popped = []; },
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

import { esc, tutu } from '../ui.js';
import { me, takePhone, turnFinished } from '../state.js';
import { sound } from '../fx.js';
import { offline } from '../offline.js';

const HOLD_MS = 600;
const begin = (app) => {
  takePhone(app.S);
  app.commit();
  if (app.S.phase === 'powerups') sound(app.S, 'gift');
  app.render();
};

// No board is ever rendered here (PRD §6.1).
export default {
  cls: 'handover',
  html({ S }) {
    const { name, colour } = me(S), fired = turnFinished(S);
    return `<button class="icon corner" data-act="home" aria-label="Home">⌂</button>
      ${offline.update ? '<button class="chip" data-act="update">Update ready</button>' : ''}
      <div class="sign">${tutu('tutu-sign')}<p data-fit="${fired ? 36 : 42}">${fired ? `${esc(name)}: finish<br>your turn` : `${esc(name)}'s<br>turn!`}</p></div>
      <p class="pass">Pass the phone to ${esc(name)}.<br>No peeking!</p>
      <button class="big hold ${colour}" data-hold><i></i><span data-fit="28">I'm ${esc(name)}:<br>${fired ? 'see my shot' : 'start my turn'}</span></button>
      <p class="tip">${S.settings.holdToStart ? 'Press and hold' : 'Tap to start'}</p>`;
  },
  ready(app) {
    const b = app.root.querySelector('[data-hold]');
    let timer;
    const stop = () => { clearTimeout(timer); b.classList.remove('holding'); };
    b.addEventListener('pointerdown', () => {
      if (!app.S.settings.holdToStart) return;
      b.classList.add('holding');
      timer = setTimeout(() => begin(app), HOLD_MS);
    });
    for (const e of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(e, stop);
    // detail 0 = VoiceOver or keyboard, which can't hold.
    b.addEventListener('click', (e) => { if (!app.S.settings.holdToStart || e.detail === 0) { stop(); begin(app); } });
  },
  act: { home: (app) => app.go('home'), update: (app) => app.sheet('update') },
};

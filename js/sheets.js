// Bottom sheets: the grown-up's ✨ GM help, and settings.
import { esc } from './ui.js';
import { foe, canHelp, sendHelp, cancelHelp, defaults, inGame, putAway } from './state.js';
import { MAX_EXTRA_SHOTS } from './powerups.js';
import { canSpeak } from './fx.js';
import { applyUpdate } from './offline.js';

const HELP = [
  ['extraShots', 'pu-ammo', 'One more shot', 'Your allies send more ammunition.', `That's the most for one turn (${MAX_EXTRA_SHOTS})`],
  ['spy', 'pu-spy', 'Airplane identified', 'Your spy shows one square of a plane. Never the head.', 'No plane trails left to find'],
  ['planeMap', 'pu-map', '🗺️ Plane map', 'She sees the whole of every plane she knocks down, for the rest of the game.',
    (S) => (foe(S).planeMap ? 'Already on' : foe(S).pending.planeMap ? 'On its way' : 'Already on in Settings')],
];
const gm = {
  html({ S }) {
    const kid = foe(S);
    const sent = HELP.flatMap(([kind, , title]) => Array.from({ length: kid.pending[kind] }, () =>
      `<li>${title}<button data-act="unsend" data-kind="${kind}" aria-label="Cancel ${title}">✕</button></li>`));
    return `<h2>Send help to ${esc(kid.name)}</h2>
      <div class="tiles">${HELP.map(([kind, art, title, text, full]) => {
    const ok = canHelp(S, kind);
    return `<button data-act="send" data-kind="${kind}" ${ok ? '' : 'disabled'}><img src="art/${art}.webp" alt=""><b>${title}</b><span>${ok ? text : typeof full === 'function' ? full(S) : full}</span></button>`;
  }).join('')}</div>
      <p class="note">${sent.length ? 'Arrives on the next turn:' : 'Help arrives at the start of the next turn.'}</p><ul>${sent.join('')}</ul>`;
  },
  act: {
    send(app, el) { sendHelp(app.S, el.dataset.kind); app.commit(); app.sheet('gm'); },
    unsend(app, el) { cancelHelp(app.S, el.dataset.kind); app.commit(); app.sheet('gm'); },
  },
};

let sure = false;
const row = (S, key, title) => `<button class="row" role="switch" data-act="toggle" data-key="${key}" aria-checked="${S.settings[key]}">${title}<i></i></button>`;
const settings = {
  open() { sure = false; },
  html: ({ S, screen }) => `<h2>Settings</h2>
    ${row(S, 'sound', 'Sound effects')}
    ${canSpeak() ? row(S, 'speak', 'Speak results') : ''}
    ${row(S, 'holdToStart', 'Hold to start a turn')}
    ${row(S, 'revealDowned', 'Show the whole plane when it goes down')}
    ${screen === 'home' ? '' : '<button class="row" data-act="leave">Save and go Home</button>'}
    ${screen === 'home' ? `<button class="row danger" data-act="reset">${sure ? 'Tap again to erase the game and names' : 'Reset everything'}</button>` : ''}
    <p class="note">Credits: pictures made with Recraft. Starring Tutu. Thank you for playing!</p>`,
  act: {
    toggle(app, el) { const k = el.dataset.key; app.S.settings[k] = !app.S.settings[k]; app.commit(); app.render(); app.sheet('settings', true); },
    leave(app) { if (inGame(app.S)) putAway(app.S); app.commit(); app.go('home'); },
    reset(app) {
      if (!sure) { sure = true; app.sheet('settings', true); return; }
      for (const k of Object.keys(app.S)) delete app.S[k];
      Object.assign(app.S, defaults());
      app.commit();
      app.go('home');
    },
  },
};
// "Keep playing" sits over the New game button on Home, so an accidental second tap is harmless.
const newgame = {
  html({ S }) {
    const over = S.phase === 'gameover';
    return `<h2>Start a new game?</h2><p class="ask">${over ? 'The last game' : 'The game in progress'} will be lost.</p>
      <button class="big green keep" data-act="keep">${over ? 'See last game' : 'Keep playing'}</button>
      <button class="startnew red" data-act="start">Start new</button>`;
  },
  act: { keep: (app) => app.go(null), start: (app) => app.go('setup') },
};
const update = {
  html: () => `<h2>Update now?</h2><p class="ask">Your game is saved.</p>
    <button class="big green" data-act="now">Update now</button>
    <button class="big white small" data-act="close-sheet">Later</button>`,
  act: { now: applyUpdate },
};
export const SHEETS = { gm, settings, newgame, update };

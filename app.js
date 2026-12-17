import { load, save, putAway, seed, inGame } from './js/state.js';
import { fitText, wait, tutu } from './js/ui.js';
import { keepAwake } from './js/fx.js';
import { startOffline } from './js/offline.js';
import { SHEETS } from './js/sheets.js';
import home from './js/screens/home.js';
import setup from './js/screens/setup.js';
import howto from './js/screens/howto.js';
import place from './js/screens/place.js';
import handover from './js/screens/handover.js';
import powerups from './js/screens/powerups.js';
import turn from './js/screens/turn.js';
import gameover from './js/screens/gameover.js';

const SCREENS = { home, setup, howto, place, handover, powerups, turn, gameover };
const S = load();
putAway(S); // mid-game always reopens on the hand-over screen

const app = {
  S,
  root: document.getElementById('app'),
  menu: inGame(S) ? null : 'home', // a menu screen, or null to follow the game
  screen: null,
  token: 0, // changes whenever the screen does, so old animations stop
  cleanup: [],
  commit: () => save(S),
  listen(type, fn) {
    window.addEventListener(type, fn);
    app.cleanup.push(() => window.removeEventListener(type, fn));
  },
  go(menu) { app.menu = menu; app.render(); },
  render() {
    const name = app.menu || S.phase;
    const scr = SCREENS[name];
    app.cleanup.splice(0).forEach((f) => f());
    app.token += 1;
    if (name !== app.screen) {
      SCREENS[app.screen]?.close?.(app);
      app.screen = name;
      scr.open?.(app);
      keepAwake(!app.menu);
    }
    app.root.className = scr.cls;
    scr.layout?.(app);
    app.root.innerHTML = `<main>${scr.html(app)}</main>`;
    fitText(app.root);
    scr.ready?.(app);
  },
  sheet(name, again) {
    if (!again) SHEETS[name].open?.(app);
    app.root.querySelector('.sheet')?.remove();
    app.root.insertAdjacentHTML('beforeend', `<div class="sheet" data-sheet="${name}"><div class="panel" role="dialog" aria-modal="true">
      <button class="icon close" data-act="close-sheet" aria-label="Close">✕</button>${SHEETS[name].html(app)}</div></div>`);
  },
  // Tutu pops up over the board. Goes away by itself or on a tap.
  async pop(pose, text, title = '') {
    app.root.querySelector('.pop')?.remove();
    app.root.insertAdjacentHTML('beforeend', `<div class="pop" role="status"><div>${tutu(pose)}${title ? `<h2>${title}</h2>` : ''}<p>${text}</p></div></div>`);
    const el = app.root.lastElementChild;
    await Promise.race([wait(title ? 1700 : 1500), new Promise((r) => el.addEventListener('click', r, { once: true }))]);
    el.remove();
  },
};

app.root.addEventListener('click', (e) => {
  const scr = SCREENS[app.screen];
  const sheet = e.target.closest('.sheet');
  if (e.target === sheet) { sheet.remove(); return; }
  const el = e.target.closest('[data-act], .enemy button.sq');
  if (!el || el.disabled) return;
  const act = el.dataset.act || 'pick';
  if (act === 'close-sheet') sheet.remove();
  else (sheet ? SHEETS[sheet.dataset.sheet] : scr).act[act]?.(app, el);
});
app.root.addEventListener('input', (e) => SCREENS[app.screen].input?.(app, e.target));
app.root.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('input')) e.target.blur(); });
app.root.addEventListener('focusout', (e) => { if (e.target.matches('input')) { window.scrollTo(0, 0); fitText(app.root); } });
// A picture that fails to load is dropped; the tinted squares still show the plane.
document.addEventListener('error', (e) => { if (e.target.matches?.('img')) e.target.remove(); }, true);
document.addEventListener('contextmenu', (e) => { if (!e.target.matches('input')) e.preventDefault(); });

// Leaving the app hides the boards at once, so the app switcher can't show them.
const hide = () => {
  if (app.menu) return;
  const before = S.phase;
  putAway(S);
  const winning = S.phase === 'gameover' && S.unseenResult && app.screen === 'turn';
  if (S.phase !== before || winning) { app.commit(); app.render(); }
};
document.addEventListener('visibilitychange', () => { if (document.hidden) hide(); else keepAwake(!app.menu); });
window.addEventListener('pagehide', hide);
let lastWidth = innerWidth;
window.addEventListener('resize', () => {
  if (document.activeElement?.matches('input') && innerWidth === lastWidth) return; // the keyboard opened
  lastWidth = innerWidth;
  const scr = SCREENS[app.screen];
  if (scr.layout) { scr.layout(app); fitText(app.root); }
});

window.__bp = { S, app, commit: app.commit, render: app.render, seed };
app.render();
startOffline(() => {
  const quiet = !app.root.querySelector('.sheet, .holding');
  if (quiet && (app.screen === 'home' || app.screen === 'handover')) app.render();
});

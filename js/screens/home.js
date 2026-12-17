import { tutu } from '../ui.js';
import { line, POSE } from '../tutu.js';
import { inGame } from '../state.js';
import { offline, applyUpdate } from '../offline.js';

export default {
  cls: 'home',
  html: ({ S }) => `
    <h1>Battle<br>Plane</h1>
    <div class="grow"></div>
    ${inGame(S) ? `<button class="big red" data-act="continue">${S.phase === 'gameover' ? 'See last game' : 'Continue'}</button>`
    : `<div class="hello">${tutu(POSE.home)}<p class="bubble">${line('home')}</p></div>`}
    <button class="big ${inGame(S) ? 'white' : 'red'}" data-act="setup">New game</button>
    <div class="pair"><button class="big white small" data-act="howto">How to play</button>
      <button class="big white small" data-act="settings">Settings</button></div>
    ${offline.update ? '<button class="badge update" data-act="update">Update available: tap to refresh</button>'
    : `<p class="badge" data-ready="${offline.ready}">${offline.ready ? 'Ready offline ✓' : 'Getting ready…'}</p>`}`,
  act: {
    continue: (app) => app.go(null),
    setup: (app) => (inGame(app.S) ? app.sheet('newgame') : app.go('setup')),
    howto: (app) => app.go('howto'),
    settings: (app) => app.sheet('settings'),
    update: applyUpdate,
  },
};

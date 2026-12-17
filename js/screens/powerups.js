import { tutu } from '../ui.js';
import { nextCard, mapped } from '../state.js';
import { squareName } from '../rules.js';
import { sound } from '../fx.js';
import { popNext, mapNext } from './turn.js';

export default {
  cls: 'powerups',
  html({ S }) {
    const c = S.cards[0];
    const spy = c.kind === 'spy', map = c.kind === 'planeMap';
    const text = map ? `Plane map!<br>See whole planes!${c.none ? '<br><small>Knock a plane down to see it!</small>' : ''}`
      : spy ? `Tutu sniffed out a plane!<br><b>Look at ${squareName(c.cell)}!</b>`
      : `More ammo!<br>${c.n === 1 ? 'One more shot!' : `${c.n} more shots!`}`;
    return `<img class="gift ${map ? 'map' : spy ? 'spy' : 'ammo'}" src="art/pu-${map ? 'map' : spy ? 'spy' : 'ammo'}.webp" alt="">
      ${tutu(spy || map ? 'tutu-sniff' : 'tutu-wow')}<p>${text}</p>
      <button class="big green" data-act="ok">OK!</button>`;
  },
  act: {
    ok(app) {
      const c = nextCard(app.S);
      if (c.kind === 'spy') popNext(c.cell);
      if (c.kind === 'planeMap') mapNext(mapped(app.S, app.S.current));
      if (app.S.phase === 'powerups') sound(app.S, 'gift');
      app.commit();
      app.render();
    },
  },
};

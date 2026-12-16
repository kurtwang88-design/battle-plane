import { tutu } from '../ui.js';
import { nextCard } from '../state.js';
import { squareName } from '../rules.js';
import { sound } from '../fx.js';
import { popNext } from './turn.js';

export default {
  cls: 'powerups',
  html({ S }) {
    const c = S.cards[0];
    const spy = c.kind === 'spy';
    const text = spy ? `Tutu sniffed out a plane!<br><b>Look at ${squareName(c.cell)}!</b>`
      : `More ammo!<br>${c.n === 1 ? 'One more shot!' : `${c.n} more shots!`}`;
    return `<img class="gift ${spy ? 'spy' : 'ammo'}" src="art/pu-${spy ? 'spy' : 'ammo'}.webp" alt="">
      ${tutu(spy ? 'tutu-sniff' : 'tutu-wow')}<p>${text}</p>
      <button class="big green" data-act="ok">OK!</button>`;
  },
  act: {
    ok(app) {
      const c = nextCard(app.S);
      if (c.kind === 'spy') popNext(c.cell);
      if (app.S.phase === 'powerups') sound(app.S, 'gift');
      app.commit();
      app.render();
    },
  },
};

import { boardHTML } from '../board.js';
import { esc, room, tutu } from '../ui.js';
import { playAgain, other, resultSeen } from '../state.js';
import { hasWon, SIZE } from '../rules.js';

const many = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const stats = (p) => {
  const n = (r) => p.shots.filter((s) => s.result === r).length;
  return [many(p.shots.length, 'shot'), many(n('hit') + n('down'), 'hit'), `${many(n('down'), 'plane')} down`, p.role === 'kid' && many(p.hintsUsed, 'hint')].filter(Boolean).join('<br>');
};
export default {
  cls: 'gameover',
  layout(app) {
    const { w } = room(app.root);
    app.root.style.setProperty('--sq', `${Math.min(26, Math.floor((w - 56) / 2 / SIZE))}px`);
  },
  html({ S }) {
    if (S.unseenResult) { // the phone was left before the winning shot was told, so no boards yet
      return `<div class="grow"></div>${tutu('tutu-cheer')}<h1>Game over!</h1><div class="grow"></div>
        <button class="big green cover" data-act="show"><span data-fit="28">Tap to see the boards</span></button>`;
    }
    const w = S.players.findIndex((p) => hasWon(p.shots, S.planeCount));
    const win = S.players[w], lose = S.players[other(w)];
    const bits = Array.from({ length: 40 }, (_, i) => `<i style="left:${(i * 37) % 100}%;animation-delay:${(i * 0.17) % 3}s;background:hsl(${i * 47} 90% 60%)"></i>`).join('');
    return `<div class="confetti" aria-hidden="true">${bits}</div>
      ${tutu('tutu-trophy')}
      <h1 data-fit="36">${esc(win.name)} wins!</h1><p class="best">Best pilot!</p>
      <p class="great" data-fit="22">Great battle, ${esc(lose.name)}!</p>
      <div class="both">${S.players.map((p, i) => `<section><h3 data-fit="20">${esc(p.name)}</h3>
        ${boardHTML({ planes: p.planes, colour: p.colour, shots: S.players[other(i)].shots, label: `${esc(p.name)}'s sky` })}
        <p>${stats(p)}</p></section>`).join('')}</div>
      <div class="grow"></div>
      <div class="pair"><button class="big white" data-act="home">Home</button><button class="big green wide" data-act="again">Play again</button></div>`;
  },
  act: {
    show(app) { resultSeen(app.S); app.commit(); app.render(); },
    home: (app) => app.go('home'), // the finished game stays saved until a new one starts,
    again(app) { playAgain(app.S); app.commit(); app.render(); },
  },
};

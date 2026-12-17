import { boardHTML } from '../board.js';

let page = 0;
const sky = (o) => `<div class="demo">${boardHTML({ colour: 'red', ...o })}</div>`;
const CARDS = [
  ['Hide your planes.', () => sky({ planes: [{ head: [0, 2], dir: 'U' }, { head: [4, 9], dir: 'R' }, { head: [9, 3], dir: 'D' }] })],
  ['Take turns shooting a square.', () => sky({ shots: [{ cell: [2, 3], result: 'miss' }, { cell: [5, 6], result: 'hit' }, { cell: [7, 1], result: 'miss' }], target: [5, 5], pickable: true })],
  ['Hit the head to knock it down!', () => sky({ planes: [{ head: [3, 5], dir: 'U' }], shots: [{ cell: [3, 5], result: 'down' }] })],
  ['The head is the glowing square.', () => sky({ planes: [{ head: [3, 5], dir: 'U' }], pulse: [[3, 5]] })],
];
export default {
  cls: 'howto',
  open() { page = 0; },
  html: () => `
    <header class="bar"><button class="icon" data-act="home" aria-label="Home">‹</button><h2>How to play</h2></header>
    ${CARDS[page][1]()}
    <p class="say">${CARDS[page][0]}</p>
    <p class="dots" aria-label="Card ${page + 1} of ${CARDS.length}">${CARDS.map((_, i) => (i === page ? '●' : '○')).join(' ')}</p>
    <div class="grow"></div>
    <button class="big green" data-act="next">${page < CARDS.length - 1 ? 'Next ▶' : "Let's play!"}</button>`,
  act: {
    home: (app) => app.go('home'),
    next: (app) => { if (++page < CARDS.length) app.render(); else app.go('home'); },
  },
};

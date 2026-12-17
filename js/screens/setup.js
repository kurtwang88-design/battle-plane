import { esc } from '../ui.js';
import { newGame, NAME_MAX } from '../state.js';

let draft, first, count;
const card = (p, i) => `
  <section class="player ${p.colour}">
    <button class="swap" data-act="colour" aria-label="${p.colour} plane. Tap to swap colours"><img src="art/plane-side-${p.colour}.webp" alt=""></button>
    <input data-name="${i}" value="${esc(p.name)}" maxlength="${NAME_MAX}" aria-label="Player ${i + 1} name" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done">
    <div class="roles">${[['kid', '🧒', 'Kid'], ['adult', '🧑', 'Grown-up']].map(([role, icon, label]) =>
    `<button data-act="role" data-i="${i}" data-role="${role}" aria-pressed="${p.role === role}"><b>${icon}</b>${label}</button>`).join('')}</div>
  </section>`;

export default {
  cls: 'setup',
  open({ S }) {
    draft = S.players.map(({ name, role, colour }) => ({ name, role, colour }));
    count = 3; // always starts at 3
    first = Math.max(0, draft.findIndex((p) => p.role === 'kid'));
  },
  html: () => `
    <header class="bar"><button class="icon" data-act="home" aria-label="Home">‹</button><h2>Who's playing?</h2></header>
    <div class="players">${draft.map(card).join('')}</div>
    <h2>How many planes?</h2>
    <div class="counts">${[1, 2, 3].map((n) => `<button data-act="count" data-n="${n}" aria-pressed="${count === n}" aria-label="${n} ${n === 1 ? 'plane' : 'planes'} each">
      <span>${Array.from({ length: n }, () => '<img src="art/plane-side-red.webp" alt="">').join('')}</span><b>${n}</b></button>`).join('')}</div>
    <h2>Who goes first?</h2>
    <div class="pair">${draft.map((p, i) =>
    `<button class="big first ${p.colour}" data-act="first" data-i="${i}" aria-pressed="${first === i}"><span data-fit="28">${esc(p.name)}</span></button>`).join('')}</div>
    <div class="grow"></div>
    <button class="big green" data-act="start">Start</button>`,
  input(app, el) {
    const i = Number(el.dataset.name);
    draft[i].name = el.value;
    app.root.querySelectorAll('.first span')[i].textContent = el.value;
  },
  act: {
    home: (app) => app.go('home'),
    colour(app) { for (const p of draft) p.colour = p.colour === 'red' ? 'blue' : 'red'; app.render(); },
    role(app, el) { draft[el.dataset.i].role = el.dataset.role; app.render(); },
    count(app, el) { count = Number(el.dataset.n); app.render(); },
    first(app, el) { first = Number(el.dataset.i); app.render(); },
    start(app) {
      const names = draft.map((p) => p.name.trim() || (p.role === 'kid' ? 'Kid' : 'Grown-up'));
      if (names[0] === names[1]) names[1] = `${names[1].slice(0, NAME_MAX - 2)} 2`;
      newGame(app.S, draft.map((p, i) => ({ ...p, name: names[i] })), first, count);
      app.commit();
      app.go(null);
    },
  },
};

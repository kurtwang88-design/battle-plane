import { boardHTML } from '../board.js';
import { esc, room } from '../ui.js';
import { me, placementDone, random } from '../state.js';
import { randomLayout, canPlace, rotate, planeCells, inBoard, idx, SIZE } from '../rules.js';

const LIFT = 3.6; // squares between the finger and the head, so the whole plane shows above the finger
const TAP_PX = 8;
let drag = null;

const boxOf = (p) => {
  const c = planeCells(p);
  const r = c.map((x) => x[0]), k = c.map((x) => x[1]);
  return [Math.min(...r), Math.max(...r), Math.min(...k), Math.max(...k)];
};
// Nudge a plane that sticks out a little back onto the board. Far outside means "put it back".
function settle(plane) {
  const [r0, r1, c0, c1] = boxOf(plane);
  if ((r0 + r1) / 2 < -0.5 || (r0 + r1) / 2 > SIZE - 0.5 || (c0 + c1) / 2 < -0.5 || (c0 + c1) / 2 > SIZE - 0.5) return null;
  const dr = Math.max(0, -r0) - Math.max(0, r1 - (SIZE - 1));
  const dc = Math.max(0, -c0) - Math.max(0, c1 - (SIZE - 1));
  return { dir: plane.dir, head: [plane.head[0] + dr, plane.head[1] + dc] };
}

export default {
  cls: 'place',
  layout(app) {
    const { w, h } = room(app.root);
    app.root.style.setProperty('--sq', `${Math.max(22, Math.min(44, Math.floor((w - 28) / SIZE), Math.floor((h - 322) / SIZE)))}px`);
  },
  html({ S }) {
    const p = me(S), n = S.planeCount, done = p.planes.length === n;
    return `
      <h2 data-fit="28">${esc(p.name)}, hide your ${n} ${n === 1 ? 'plane' : 'planes'}!</h2>
      <div class="stage">${boardHTML({ planes: p.planes, colour: p.colour, label: 'My sky' })}</div>
      <div class="tray">${done ? '<p>Tap a plane to turn it.</p>'
    : Array.from({ length: n - p.planes.length }, () => `<img data-tray src="art/plane-top-${p.colour}.webp" alt="Plane to place" draggable="false">`).join('')}</div>
      <div class="pair"><button class="big white" data-act="clear" ${p.planes.length ? '' : 'disabled'}>Clear</button>
        <button class="big yellow wide" data-act="shuffle">🔀 Shuffle</button></div>
      <button class="big green" data-act="done" ${done ? '' : 'disabled'}>Ready ✓</button>`;
  },
  ready(app) {
    const { root, S } = app, p = me(S);
    const grid = root.querySelector('.grid');
    const squares = [...grid.querySelectorAll('.sq')];
    const at = (e) => {
      const b = grid.getBoundingClientRect(), sq = b.width / SIZE;
      return [(e.clientY - b.top) / sq - 0.5, (e.clientX - b.left) / sq - 0.5];
    };
    const ghost = (plane, ok) => {
      for (const s of squares) s.classList.remove('good', 'bad');
      if (plane) for (const c of planeCells(plane).filter(inBoard)) squares[idx(c)].classList.add(ok ? 'good' : 'bad');
    };
    const down = (e) => {
      if (drag || e.button > 0) return;
      const pos = at(e);
      if (e.target.closest('[data-tray]')) drag = { from: -1, dir: 'U', off: [-LIFT, 0], el: e.target };
      else if (e.target.closest('.grid')) {
        const i = idx(pos.map(Math.round));
        const from = p.planes.findIndex((x) => planeCells(x).some((c) => idx(c) === i));
        if (from < 0) return;
        const { head, dir } = p.planes[from];
        drag = { from, dir, off: [head[0] - pos[0], head[1] - pos[1]], el: root.querySelectorAll('.plane')[from] };
      } else return;
      e.preventDefault();
      Object.assign(drag, { x: e.clientX, y: e.clientY, id: e.pointerId, moved: false });
    };
    const move = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < TAP_PX) return;
      if (!drag.moved) { drag.moved = true; drag.el.classList.add('lifted'); }
      const pos = at(e);
      drag.plane = settle({ dir: drag.dir, head: [Math.round(pos[0] + drag.off[0]), Math.round(pos[1] + drag.off[1])] });
      drag.ok = !!drag.plane && canPlace(drag.plane, p.planes.filter((_, i) => i !== drag.from));
      ghost(drag.plane, drag.ok);
      let fly = root.querySelector('.fly');
      if (!fly) {
        grid.insertAdjacentHTML('beforeend', `<img class="plane fly" alt="" src="art/plane-top-${p.colour}.webp">`);
        fly = grid.lastElementChild;
        fly.style.transform = `rotate(${{ U: 0, R: 90, D: 180, L: 270 }[drag.dir]}deg)`;
      }
      fly.style.top = `calc(var(--sq)*${pos[0] + drag.off[0]})`;
      fly.style.left = `calc(var(--sq)*${pos[1] + drag.off[1] - 2})`;
    };
    const up = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const d = drag;
      drag = null;
      if (e.type === 'pointercancel') return app.render();
      if (!d.moved) {
        if (d.from < 0) return;
        const turned = rotate(p.planes[d.from], p.planes.filter((_, i) => i !== d.from));
        if (!turned) { d.el.classList.remove('wobble'); void d.el.offsetWidth; d.el.classList.add('wobble'); return; }
        p.planes[d.from] = turned;
      } else if (d.ok) {
        if (d.from < 0) p.planes.push(d.plane); else p.planes[d.from] = d.plane;
      } else if (!d.plane && d.from >= 0) p.planes.splice(d.from, 1);
      app.commit();
      app.render();
    };
    const box = root.firstElementChild;
    box.addEventListener('pointerdown', down);
    app.listen('pointermove', move);
    app.listen('pointerup', up);
    app.listen('pointercancel', up);
  },
  close() { drag = null; },
  act: {
    clear(app) { me(app.S).planes = []; app.commit(); app.render(); },
    shuffle(app) { me(app.S).planes = randomLayout(app.S.planeCount, random); app.commit(); app.render(); },
    done(app) { if (placementDone(app.S)) { app.commit(); app.render(); } },
  },
};

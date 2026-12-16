// Draws one 10×10 board as an HTML string. Sizes come from the CSS variable --sq.
import { SIZE, idx, cellOf, planeCells, squareName } from './rules.js';

const TURN = { U: 0, R: 90, D: 180, L: 270 };
const MARK = { miss: 'Miss', hit: 'Hit', down: 'Plane down' };

const planeArt = ({ head: [r, c], dir }, colour) =>
  `<img class="plane" alt="" src="art/plane-top-${colour}.webp" onerror="this.remove()"
    style="left:calc(var(--sq)*${c - 2});top:calc(var(--sq)*${r});transform:rotate(${TURN[dir]}deg)">`;

// opts: planes, colour, shots [{cell,result}], revealed, grey, target, pulse (cells), pickable
export function boardHTML({ planes = [], colour = 'red', shots = [], revealed = [], grey = [],
  target = null, pulse = null, pickable = false, label = '' }) {
  const shotBy = new Map(shots.map((s) => [idx(s.cell), s.result]));
  const spotted = new Set(revealed.map(idx));
  const fog = new Set(grey.map(idx));
  const body = new Set(planes.flatMap((p) => planeCells(p).map(idx)));
  const heads = new Set(planes.map((p) => idx(p.head)));

  let squares = '';
  for (let i = 0; i < SIZE * SIZE; i++) {
    const shot = shotBy.get(i);
    const seen = spotted.has(i) && !shot;
    const open = pickable && !shot && !fog.has(i) && !seen;
    const cls = ['sq', body.has(i) && `body ${colour}`, heads.has(i) && 'head', fog.has(i) && !shot && 'fog',
      pulse && idx(pulse) === i && 'pulse', target && idx(target) === i && 'target'].filter(Boolean).join(' ');
    const mark = (shot ? `<i class="m ${shot}"></i>` : '')
      + (seen ? `<i class="${pickable ? 'm hit' : ''}"></i><b class="eye">👁</b>` : '');
    const name = squareName(cellOf(i)) + (shot ? `, ${MARK[shot]}` : '');
    squares += pickable
      ? `<button class="${cls}" data-i="${i}" aria-label="${name}" ${open ? '' : 'disabled'}>${mark}</button>`
      : `<div class="${cls}" data-i="${i}">${mark}</div>`;
  }
  const cols = [...'ABCDEFGHIJ'].map((x) => `<span>${x}</span>`).join('');
  const rows = Array.from({ length: SIZE }, (_, i) => `<span>${i + 1}</span>`).join('');
  return `<div class="board" role="group" aria-label="${label}">
    <div class="cols">${cols}</div><div class="rows">${rows}</div>
    <div class="grid">${squares}<div class="planes">${planes.map((p) => planeArt(p, colour)).join('')}</div></div></div>`;
}

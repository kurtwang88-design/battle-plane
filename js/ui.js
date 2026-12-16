// Small helpers shared by the screens.
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const wait = (ms) => new Promise((r) => setTimeout(r, window.__bp?.fast ? Math.min(ms, 20) : ms));
export const tutu = (pose, cls = '') => `<img class="tutu ${cls}" src="art/${pose}.webp" alt="Tutu the dog">`;

// Names vary in length, so one-line text shrinks until it fits.
export function fitText(root) {
  for (const el of root.querySelectorAll('[data-fit]')) {
    let size = Number(el.dataset.fit);
    el.style.fontSize = `${size}px`;
    while (size > 15 && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1)) el.style.fontSize = `${--size}px`;
  }
}
// Room inside the safe areas, in CSS pixels.
export function room(root) {
  const s = getComputedStyle(root);
  return { w: root.clientWidth, h: root.clientHeight - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom) };
}

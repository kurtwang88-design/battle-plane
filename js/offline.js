// Service worker: "Ready offline" badge and the update prompt.
export const offline = { ready: false, update: null };

export async function startOffline(changed) {
  if (!('serviceWorker' in navigator)) return;
  const check = async () => {
    const worker = navigator.serviceWorker.controller || (await navigator.serviceWorker.ready).active;
    const ch = new MessageChannel();
    ch.port1.onmessage = (e) => { offline.ready = e.data === true; changed(); };
    worker.postMessage('is-everything-saved', [ch.port2]);
  };
  try {
    const reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
    const found = () => { if (reg.waiting && navigator.serviceWorker.controller) { offline.update = reg.waiting; changed(); } };
    reg.addEventListener('updatefound', () => reg.installing?.addEventListener('statechange', found));
    found();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
    await check();
    navigator.storage?.persist?.().catch(() => {});
  } catch { /* the badge stays on "Getting ready" */ }
}
export function applyUpdate() {
  navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
  offline.update?.postMessage('use-new-version');
}

// Saves every file on first visit, then always answers from the phone. No network needed after that.
const CACHE_VERSION = '1.0.0';
const CACHE = `battle-plane-${CACHE_VERSION}`;
// ASSETS-START
const ASSETS = [
  "./",
  "./index.html",
  "./app.js",
  "./styles.css",
  "./manifest.webmanifest",
  "./js/board.js",
  "./js/fx.js",
  "./js/hint.js",
  "./js/offline.js",
  "./js/powerups.js",
  "./js/rules.js",
  "./js/screens/gameover.js",
  "./js/screens/handover.js",
  "./js/screens/home.js",
  "./js/screens/howto.js",
  "./js/screens/place.js",
  "./js/screens/powerups.js",
  "./js/screens/setup.js",
  "./js/screens/turn.js",
  "./js/sheets.js",
  "./js/state.js",
  "./js/tutu.js",
  "./js/ui.js",
  "./art/bg-board.webp",
  "./art/bg-sky.webp",
  "./art/cover-title.webp",
  "./art/fx-bomb.webp",
  "./art/fx-down.webp",
  "./art/fx-hit.webp",
  "./art/fx-miss.webp",
  "./art/plane-side-blue.webp",
  "./art/plane-side-red.webp",
  "./art/plane-top-blue.webp",
  "./art/plane-top-red.webp",
  "./art/pu-ammo.webp",
  "./art/pu-map.webp",
  "./art/pu-spy.webp",
  "./art/tutu-cheer.webp",
  "./art/tutu-shrug.webp",
  "./art/tutu-sign.webp",
  "./art/tutu-sniff.webp",
  "./art/tutu-trophy.webp",
  "./art/tutu-wave.webp",
  "./art/tutu-wow.webp",
  "./icons/icon-180.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];
// ASSETS-END

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS.map((a) => new Request(a, { cache: 'reload' })))));
});
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('battle-plane-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener('message', async (e) => {
  if (e.data === 'use-new-version') self.skipWaiting();
  if (e.data === 'is-everything-saved') {
    const c = await caches.open(CACHE);
    const found = await Promise.all(ASSETS.map((a) => c.match(a)));
    e.ports[0].postMessage(found.every(Boolean));
  }
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const hit = await c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true });
    return hit || fetch(e.request);
  })());
});

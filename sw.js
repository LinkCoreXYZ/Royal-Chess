/* Royal Chess - service worker: cache everything for offline play */
const CACHE = 'royal-chess-v1';
const FILES = [
  './', 'index.html', 'manifest.json', 'css/style.css',
  'js/storage.js', 'js/engine.js', 'js/ai.js', 'js/aiworker.js', 'js/sound.js',
  'js/tutor.js', 'js/game.js', 'js/board.js', 'js/ui.js', 'js/main.js',
  'icon-192.png', 'icon-512.png'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request).then(res => {
      if (res && res.ok && new URL(e.request.url).origin === location.origin) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy));
      }
      return res;
    }).catch(() => caches.match('index.html')))
  );
});

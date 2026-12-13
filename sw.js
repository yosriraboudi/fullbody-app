const CACHE = 'fullbody-v6';
const FILES = ['./', './index.html', './style.css?v=6', './app.js?v=6', './program.js?v=6', './exinfo.js?v=6', './motivation.js?v=6', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== 'fullbody-gifs').map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

// Réseau d'abord (pour recevoir les mises à jour), cache si hors ligne.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  // GIF des exercices : on prend la copie gardée sur le téléphone si elle existe.
  if (url.hostname === 'raw.githubusercontent.com' && url.pathname.endsWith('.gif')) {
    e.respondWith(
      caches.open('fullbody-gifs').then((c) => c.match(e.request.url).then((hit) => hit || fetch(e.request.url, { mode: 'cors' }).then((res) => {
        if (res.ok) c.put(e.request.url, res.clone());
        return res;
      })))
    );
    return;
  }
  if (url.origin !== self.location.origin) return;
  // Toujours demander la version la plus récente au serveur (pas le cache HTTP du navigateur).
  e.respondWith(
    fetch(e.request.url, { cache: 'no-cache' })
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});

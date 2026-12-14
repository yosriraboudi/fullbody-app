const CACHE = 'fullbody-v14';
const FILES = ['./', './index.html', './style.css?v=14', './app.js?v=14', './program.js?v=14', './exinfo.js?v=14', './motivation.js?v=14', './fx.js?v=14', './manifest.webmanifest', './icons/icon-v2-192.png', './icons/icon-v2-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('fullbody-') && k !== CACHE && k !== 'fullbody-gifs').map((k) => caches.delete(k))))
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

// Notifications de rappel envoyées par la tâche GitHub.
self.addEventListener('push', (e) => {
  let d = { title: 'Full Body', body: 'C’est l’heure de ta séance !' };
  try { d = e.data.json(); } catch (err) { /* message simple */ }
  e.waitUntil(self.registration.showNotification(d.title, {
    body: d.body, icon: 'icons/icon-v2-192.png', badge: 'icons/icon-v2-192.png', vibrate: [200, 100, 200], tag: 'rappel',
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) if ('focus' in c) return c.focus();
    return self.clients.openWindow('./');
  }));
});

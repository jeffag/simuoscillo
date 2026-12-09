/**
 * Service worker : met l'application en cache pour un usage hors connexion.
 * Tous les fichiers sont mis en cache à l'installation ; changer VERSION
 * lorsqu'on ajoute ou renomme un fichier.
 */
const VERSION = 'oscillo-ciel-v4';
const FICHIERS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/style.css',
  './js/app.js',
  './js/dial.js',
  './js/ecran.js',
  './js/exercice.js',
  './js/format.js',
  './js/signal.js',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FICHIERS)));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((cles) => Promise.all(cles.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  // Réseau d'abord (toujours la dernière version en ligne), cache si hors connexion.
  e.respondWith(
    caches.open(VERSION).then(async (cache) => {
      try {
        const rep = await fetch(req);
        if (rep.ok) cache.put(req, rep.clone());
        return rep;
      } catch {
        const enCache = await cache.match(req, { ignoreSearch: true });
        if (enCache) return enCache;
        if (req.mode === 'navigate') return cache.match('./index.html');
        return new Response('Hors connexion', { status: 503 });
      }
    })
  );
});

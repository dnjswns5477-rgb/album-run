const CACHE_NAME = 'album-run-cache-__BUILD_VERSION__';
const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './apple-touch-icon.png',
  './favicon.png',
  './icon-192.png',
  './icon-512.png',
  './covers/beenzino.jpg',
  './covers/changmo.jpg',
  './covers/kidmilli.jpg',
  './covers/bewhy.jpg',
  './covers/esens.jpg',
  './src/styles/tokens.css',
  './src/styles/app.css',
  './src/main.js',
  './src/store.js',
  './src/data/sampleAlbums.js',
  './src/utils/coverGenerator.js',
  './src/utils/format.js',
  './src/utils/itunes.js',
  './src/views/archiveView.js',
  './src/views/matchView.js',
  './src/views/addView.js',
  './src/views/sheets.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    // Always fetch cross-origin requests (e.g., iTunes Search API) directly
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((response) => {
          if (response && response.status === 200 && response.type === 'basic') {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(() => cached);

      return cached || networkFetch;
    })
  );
});

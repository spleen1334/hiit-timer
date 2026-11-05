const BASE_PATH = self.location.pathname.replace(/sw\.js$/, '');
importScripts(`${BASE_PATH}precache-manifest.js`);
const CACHE_PREFIX = `pulse-trainer:${BASE_PATH}:`;
const CACHE_NAME = `${CACHE_PREFIX}${self.__PRECACHE_VERSION}`;
const APP_SHELL = [
  BASE_PATH,
  `${BASE_PATH}index.html`,
  `${BASE_PATH}manifest.webmanifest`,
  `${BASE_PATH}icon.svg`,
  `${BASE_PATH}apple-touch-icon.png`,
  `${BASE_PATH}pwa-192.png`,
  `${BASE_PATH}pwa-512.png`,
  ...self.__PRECACHE_ASSETS.map((asset) => `${BASE_PATH}${asset}`),
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE_NAME && (
        key.startsWith(CACHE_PREFIX) || /^pulse-trainer-v\d+:/.test(key) && key.replace(/^pulse-trainer-v\d+:/, '') === BASE_PATH
      )).map((key) => caches.delete(key))),
    ),
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  if (request.method !== 'GET') {
    return;
  }

  const requestUrl = new URL(request.url);
  if (requestUrl.origin !== self.location.origin || !requestUrl.pathname.startsWith(BASE_PATH)) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() => caches.open(CACHE_NAME).then((cache) => cache.match(`${BASE_PATH}index.html`))),
    );
    return;
  }

  // Never cache Vite's development modules or its hot-reload runtime.
  if (/^\/(?:@vite\/|@react-refresh|@id\/|@fs\/|src\/|node_modules\/)/.test(requestUrl.pathname)) {
    return;
  }

  if (!APP_SHELL.includes(requestUrl.pathname) || requestUrl.search) return;

  event.respondWith(
    caches.open(CACHE_NAME).then((cache) => cache.match(request)).then((cached) => {
      if (cached) {
        return cached;
      }

      return fetch(request).then((response) => {
        if (response.ok && response.type === 'basic') {
          const responseClone = response.clone();
          event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put(request, responseClone)));
        }
        return response;
      });
    }),
  );
});

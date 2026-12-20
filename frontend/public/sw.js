const CACHE_NAME = 'agrivision-v3-cache-v2';
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/favicon.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS);
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    })
  );
  self.clients.claim();
});

const PRIVATE_API_PREFIXES = [
  '/api/v1/auth',
  '/api/v1/orders',
  '/api/v1/offers',
  '/api/v1/notifications',
  '/api/v1/admin',
  '/api/v1/dealer',
  '/api/v1/users',
  '/api/v1/farms',
  '/api/v1/farmer-profile',
  '/api/v1/requirements'
];

self.addEventListener('fetch', (event) => {
  // Only handle GET requests
  if (event.request.method !== 'GET') {
    return;
  }

  const url = new URL(event.request.url);

  // Never cache authenticated requests or user-specific API endpoints
  if (url.pathname.startsWith('/api/')) {
    const hasAuthHeader = event.request.headers.has('Authorization');
    const isPrivateEndpoint = PRIVATE_API_PREFIXES.some((prefix) =>
      url.pathname.startsWith(prefix)
    );
    if (hasAuthHeader || isPrivateEndpoint) {
      return;
    }

    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response && response.status === 200) {
            const responseToCache = response.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseToCache);
            });
          }
          return response;
        })
        .catch(() => {
          return caches.match(event.request);
        })
    );
    return;
  }

  // Only cache same-origin static UI assets
  if (url.origin !== self.location.origin) {
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      const fetchPromise = fetch(event.request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseToCache = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseToCache);
            });
          }
          return networkResponse;
        })
        .catch(() => cachedResponse);

      return cachedResponse || fetchPromise;
    })
  );
});

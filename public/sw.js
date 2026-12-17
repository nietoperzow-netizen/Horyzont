// Lightweight manual Service Worker for Horyzont PWA
// Versioned cache tied to app release to guarantee clean shell updates.
const CACHE_NAME = 'horyzont-shell-v0.47.0';
const IS_DEV_MODE =
  new URL(self.location.href).searchParams.get('env') === 'dev' ||
  self.location.hostname.startsWith('ais-dev-');

const PRECACHE_URLS = [
  '/',
  '/manifest.webmanifest',
  '/icon.svg',
  '/pwa-192x192.png',
  '/maplibre-gl-worker.mjs',
];

self.addEventListener('install', (event) => {
  if (!IS_DEV_MODE) {
    event.waitUntil(
      caches.open(CACHE_NAME).then(async (cache) => {
        await Promise.allSettled(
          PRECACHE_URLS.map((url) =>
            cache.add(new Request(url, { cache: 'reload' }))
          )
        );
      })
    );
  }
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) =>
              IS_DEV_MODE
                ? key.startsWith('horyzont-')
                : key !== CACHE_NAME && key.startsWith('horyzont-')
            )
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

function isHashedProductionNextAsset(pathname) {
  if (!pathname.startsWith('/_next/static/')) return false;
  if (pathname.startsWith('/_next/static/media/')) return true;
  if (pathname.startsWith('/_next/static/css/')) return true;
  return /[.-][0-9a-f]{8,}\.(?:js|mjs|css|woff2?)$/i.test(pathname);
}

function isStaticAssetPath(url) {
  const { pathname, searchParams } = url;
  if (pathname.startsWith('/plugins/')) return false;
  if (pathname.startsWith('/_next/')) {
    if (searchParams.has('v')) return false;
    return isHashedProductionNextAsset(pathname);
  }
  return (
    pathname.startsWith('/pwa-') ||
    pathname === '/apple-touch-icon.png' ||
    pathname === '/icon.svg' ||
    pathname === '/manifest.webmanifest' ||
    pathname === '/maplibre-gl-worker.mjs' ||
    /\.(?:woff2?|css|js|mjs|svg|png|ico)$/i.test(pathname)
  );
}

self.addEventListener('fetch', (event) => {
  if (IS_DEV_MODE) return;
  const { request } = event;
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  // Only handle http(s) same-origin requests; external tile/API/webhook traffic stays untouched.
  if (url.origin !== self.location.origin) return;

  // Never intercept or cache API routes, telemetry webhooks, or Next.js dev HMR/unhashed chunks.
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/_next/webpack-hmr') ||
    (url.pathname.startsWith('/_next/') && !isStaticAssetPath(url))
  ) {
    return;
  }

  // Runtime external plugins (/plugins/*): Network-First with offline cache fallback so newly dropped plugins take effect immediately.
  if (url.pathname.startsWith('/plugins/')) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          return cached || Response.error();
        })
    );
    return;
  }

  // Document navigations: Network-First with offline fallback to cached app shell.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('/', copy));
          }
          return response;
        })
        .catch(async () => {
          const cachedPage = await caches.match(request);
          if (cachedPage) return cachedPage;
          const cachedShell = await caches.match('/');
          return cachedShell || Response.error();
        })
    );
    return;
  }

  // Immutable Next static chunks, fonts, icons, and MapLibre worker: Cache-First with background fill.
  if (isStaticAssetPath(url)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request)
          .then((response) => {
            if (response && response.ok && response.type === 'basic') {
              const copy = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            return response;
          })
          .catch(() => Response.error());
      })
    );
    return;
  }
});

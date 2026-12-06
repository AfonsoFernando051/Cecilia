/* global self, caches, fetch, Request, Response, URL */

const offlinePath = '/offline';
const staticPrefix = '/_next/static/';
const cachePrefix = 'missa-offline-shell-';
const release = new URL(self.location.href).searchParams.get('release');
const cacheName = cachePrefix + release;

async function installShell() {
  const document = await fetch(offlinePath, {
    cache: 'reload',
    credentials: 'omit',
    redirect: 'error',
  });
  if (!document.ok || !document.headers.get('content-type')?.startsWith('text/html')) {
    throw new Error('Offline page unavailable');
  }

  const html = await document.clone().text();
  const assets = new Set(
    Array.from(html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+)"/g), (match) => match[1]),
  );
  if (assets.size === 0) throw new Error('Offline page assets unavailable');

  const cache = await caches.open(cacheName);
  await cache.addAll([...assets].map((asset) => new Request(asset, { credentials: 'omit' })));
  await cache.put(offlinePath, document);
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    installShell().catch(async (error) => {
      await caches.delete(cacheName);
      throw error;
    }),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((name) => name.startsWith(cachePrefix) && name !== cacheName)
          .map((name) => caches.delete(name)),
      );
      await self.clients.claim();
    })(),
  );
});

async function navigate(request, pathname) {
  try {
    return await fetch(request);
  } catch (error) {
    const cache = await caches.open(cacheName);
    const document = await cache.match(offlinePath);
    if (!document) throw error;

    return pathname === offlinePath
      ? document
      : Response.redirect(new URL(offlinePath, self.location.origin));
  }
}

async function loadStatic(request) {
  const cache = await caches.open(cacheName);
  return (await cache.match(request)) ?? fetch(request);
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  if (request.mode === 'navigate' && (url.pathname === '/' || url.pathname === offlinePath)) {
    event.respondWith(navigate(request, url.pathname));
  } else if (url.pathname.startsWith(staticPrefix)) {
    event.respondWith(loadStatic(request));
  }
});

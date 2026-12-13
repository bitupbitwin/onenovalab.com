// This file is compiled by pwa/build.mjs. Only anonymous, preselected resources enter this cache.
const { version, paths } = /* BUILD */null;
const prefix = 'onenova-public-';
const current = prefix + version;
const assets = new Set(paths);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(current);
    // Limit concurrent requests on the small origin. Discard incomplete installations.
    const queue = paths.slice();
    const fill = async () => {
      while (queue.length) {
        const path = queue.shift();
        const response = await fetch(path, { credentials: 'omit', cache: 'no-cache', redirect: 'error' });
        if (response.status !== 200 || /private|no-store/i.test(response.headers.get('cache-control') || '')) {
          throw Error('Offline resource unavailable: ' + path);
        }
        await cache.put(path, response);
      }
    };
    const results = await Promise.allSettled(Array.from({ length: 4 }, fill));
    if (results.some(r => r.status === 'rejected')) {
      await caches.delete(current);
      throw Error('Incomplete offline kit');
    }
  })());
});

// Allow open pages to finish with their own build before retiring it.
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== current) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin ||
      request.headers.has('authorization') || request.headers.has('range') || request.headers.has('rsc')) return;
  const path = url.pathname;
  const included = !url.search && assets.has(path);
  const publicPage = request.mode === 'navigate' && /^\/(?:community|questions|life|products|tools|about|learn|downloads)(?:\/|$)/.test(path)
    && !path.startsWith('/learn/') && !path.startsWith('/tools/stock') && !path.endsWith('/process');
  if (!included && !publicPage) return;

  event.respondWith((async () => {
    const cached = async () => (await caches.open(current)).match(included ? path : '/pwa/offline.html', { ignoreVary: true });
    if (included && path.startsWith('/_next/static/')) return (await cached()) || fetch(request);
    try {
      return await fetch(request);
    } catch (error) {
      const backup = await cached();
      if (backup) return backup;
      throw error;
    }
  })());
});

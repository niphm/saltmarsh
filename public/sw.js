/*
 * Retires the service worker that the old proof of concept installed at this address.
 *
 * That worker (a Workbox precache) keeps serving the old app from its cache. When it checks for an
 * update and finds this file instead, the browser installs this one, which deletes the old cache,
 * removes itself and reloads any open page, so the page then comes from the network: the new app.
 *
 * Keep this file. Browsers that haven't opened the site since the old app was replaced still have
 * the old worker. The new app never registers a service worker, so this only ever runs for them.
 */
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      await self.clients.claim();
      const keys = await caches.keys();
      // Only the old app's caches. The new app keeps downloaded portraits in its own cache.
      await Promise.all(keys.filter((key) => key.startsWith('workbox-')).map((key) => caches.delete(key)));
      await self.registration.unregister();
      const pages = await self.clients.matchAll({ type: 'window' });
      await Promise.all(pages.map((page) => page.navigate(page.url).catch(() => undefined)));
    })(),
  );
});

'use strict';

// Only public static assets from this Pages project are cached. Firebase SDK,
// authentication, Firestore, payment requests and all non-GET traffic pass through.
// No localStorage/IndexedDB access, queue processing, or cache deletion is performed.
const CACHE = 'csk-admin-smart-paste-plate-hotfix-v1.0.0';
const ROOT = new URL('./', self.location.href);
const SHELL = ROOT.href;
const ASSETS = [
  './', './manifest.webmanifest', './favicon.ico', './vendor/lucide.min.js',
  './vendor/pdf-lib.min.js', './vendor/csk-document-pdf.js',
  './icons/csk-admin-192.png', './icons/csk-admin-512.png',
  './icons/csk-admin-maskable-192.png', './icons/csk-admin-maskable-512.png',
  './icons/apple-touch-icon.png', './icons/favicon-32.png'
].map(path => new URL(path, ROOT).href);
const STATIC_PATHS = new Set(ASSETS.slice(1).map(url => new URL(url).pathname));

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(ASSETS.map(url => new Request(url, {cache:'reload'})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  // Do not delete other applications' caches or any stored business records.
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== ROOT.origin) return;

  const isAdminNavigation = request.mode === 'navigate'
    && (url.pathname === ROOT.pathname || url.pathname === ROOT.pathname + 'index.html');
  const isManifest = url.pathname === new URL('manifest.webmanifest', ROOT).pathname;
  if (isAdminNavigation || isManifest) {
    event.respondWith((async () => {
      try {
        // Always prefer the current production HTML; never pin an old release.
        const response = await fetch(request, {cache:'no-cache'});
        if (response.ok && response.type === 'basic' && (isManifest || response.headers.get('content-type')?.includes('text/html'))) {
          const cache = await caches.open(CACHE);
          await cache.put(isManifest ? request : SHELL, response.clone());
        }
        return response;
      } catch (error) {
        const cached = await caches.match(isManifest ? request : SHELL, {cacheName:CACHE});
        if (cached) return cached;
        return new Response('CSK Admin is offline. Reconnect and reopen the app. Existing records remain on this device.', {
          status:503, headers:{'Content-Type':'text/plain; charset=utf-8'}
        });
      }
    })());
  } else if (STATIC_PATHS.has(url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(request);
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok && response.type === 'basic') await cache.put(request, response.clone());
      return response;
    })());
  }
});

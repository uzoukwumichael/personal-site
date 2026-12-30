import { createHash } from 'node:crypto';
import type { APIContext } from 'astro';
import { listPublishedPosts } from '../lib/server/posts';
import { listFeed } from '../lib/server/feed';

export function GET(_context: APIContext) {
  const posts = listPublishedPosts();
  const feed = listFeed({ limit: 6 });
  const stamps = [
    ...posts.map((p) => `${p.slug}:${p.updatedAt}`),
    ...feed.map((f) => `${f.id}:${f.updatedAt}`),
  ].join('|');
  const version = createHash('sha1').update(stamps || 'empty').digest('hex').slice(0, 10);

  const body = `/* Uzoukwu Michael — service worker (generated; version changes when content changes) */
const VERSION = 'um-${version}';
const OFFLINE_URL = '/offline/';
const PRECACHE = ['/offline/', '/', '/writing/', '/signal/', '/search/', '/privacy/', '/terms/', '/manifest.webmanifest', '/favicon.svg', '/icons/icon-192.png', '/icons/icon-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(VERSION)
      .then((cache) => Promise.allSettled(PRECACHE.map((url) => cache.add(new Request(url, { cache: 'reload' })))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith('um-') && key !== VERSION).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

function isStaticAsset(pathname) {
  return pathname.startsWith('/_astro/') || pathname.startsWith('/icons/') || /\\.(?:woff2?|png|jpe?g|webp|gif|svg|ico|css|js|json)$/.test(pathname);
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/admin') || url.pathname === '/sw.js') return;
  // Uploaded media: let the browser handle streaming and range requests directly.
  if (url.pathname.startsWith('/media/')) return;

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(request);
        if (fresh && fresh.ok) {
          const cache = await caches.open(VERSION);
          cache.put(request, fresh.clone()).catch(() => {});
        }
        return fresh;
      } catch {
        const cache = await caches.open(VERSION);
        const cached = await cache.match(request, { ignoreSearch: true });
        if (cached) return cached;
        const offline = await cache.match(OFFLINE_URL);
        return offline || new Response('You are offline.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
      }
    })());
    return;
  }

  if (isStaticAsset(url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(VERSION);
      const cached = await cache.match(request);
      if (cached) return cached;
      try {
        const fresh = await fetch(request);
        if (fresh && fresh.ok) cache.put(request, fresh.clone()).catch(() => {});
        return fresh;
      } catch {
        return cached || Response.error();
      }
    })());
  }
});
`;

  return new Response(body, {
    headers: {
      'Content-Type': 'application/javascript; charset=utf-8',
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      'Service-Worker-Allowed': '/',
    },
  });
}

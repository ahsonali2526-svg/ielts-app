import type { Plugin } from 'vite';
import { createHash } from 'node:crypto';

/**
 * Emits dist/sw.js: a small offline service worker that precaches every file of the build.
 * The cache name carries a hash of the file list, so a new build replaces the old cache on activation.
 */
export function offlineServiceWorker(): Plugin {
  return {
    name: 'c9-offline-sw',
    apply: 'build',
    generateBundle(_options, bundle) {
      const files = Object.keys(bundle).filter((f) => !f.endsWith('.map') && f !== 'sw.js');
      const all = ['./', ...files.map((f) => `./${f}`), './manifest.webmanifest', './favicon.svg', './icon.svg'];
      const version = createHash('sha256').update(all.join('\n')).digest('hex').slice(0, 12);
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: swSource(version, all) });
    },
  };
}

function swSource(version: string, files: string[]): string {
  return `/* Cloud Nine offline worker (generated at build time). */
const CACHE = 'c9-${version}';
const FILES = ${JSON.stringify(files)};

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then(async (cache) => {
      // Shell first so the app opens offline straight away; the rest one by one so one failure never blocks install.
      await cache.addAll(['./', './index.html']);
      for (const f of FILES) {
        try { if (!(await cache.match(f))) await cache.add(f); } catch (e) { /* retried on next visit */ }
      }
    }).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('c9-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    // Network first for the page itself, so a new build is picked up; the cached shell when offline.
    event.respondWith(fetch(req).catch(() => caches.match('./index.html').then((r) => r || caches.match('./'))));
    return;
  }
  event.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    })),
  );
});
`;
}

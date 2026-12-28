// Keeps the whole app on the device. Change VERSION whenever any file changes.
const VERSION = 'v5';
const CACHE = 'chess-study-' + VERSION;
const FILES = ['./', 'app.css', 'app.js', 'board.js', 'content.js', 'opponents.js', 'scout.js', 'analyze.js', 'engine.js', 'store.js', 'train.js', 'bot.js', 'traits.js', 'play.js', 'openings.js', 'repertoire.js',
  'engine/stockfish-19-lite-single.js', 'engine/stockfish-19-lite-single.wasm', 'vendor/chess.js', 'manifest.webmanifest',
  'fonts/figtree.woff2', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
  'data/puzzles.json', 'data/wrong.json', 'data/wrong2.json', 'data/my-games.json', 'data/punish.json'];

self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('chess-study-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // chess.com goes straight to the network
  e.respondWith(caches.open(CACHE).then(async c =>
    (await c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })) || fetch(e.request)));
});

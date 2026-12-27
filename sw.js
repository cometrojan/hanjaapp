// 오프라인 실행용. 파일을 고치면 CACHE 숫자를 올린다.
const CACHE = 'hanhoek-0.2.0';
const FILES = ['./', 'index.html', 'manifest.json', 'css/style.css', 'js/hanzi-writer.min.js', 'js/voice.js', 'js/recognize.js', 'js/board.js', 'js/stage.js', 'js/app.js',
  'data/hanja.json', 'data/words.json', 'data/strokes.json', 'data/items.json', 'data/lines.json', 'data/art.json',
  'data/voice/g8.json', 'data/voice/g7.json', 'data/voice/g6.json', 'data/voice/g5.json', 'data/voice/foe.json', 'data/voice/guide.json',
  'fonts/blackhan.woff2', 'fonts/notosanskr.woff2',
  'img/icon-180.png', 'img/icon-192.png', 'img/icon-512.png',
  'img/hero.png', 'img/hero-attack.png', 'img/foe-mask.png', 'img/foe-mask-hit.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('hanhoek-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { if (e.request.method === 'GET') e.respondWith(caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request))); });

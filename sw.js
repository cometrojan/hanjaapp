// 오프라인 실행용. 파일을 고치면 CACHE 숫자를 올린다(js/app.js 의 VERSION 과 같게). 올리지 않으면 이미 설치한 기기에는 옛 파일이 그대로 남는다.
const CACHE = 'hanhoek-0.5.2';
const FILES = ['./', 'index.html', 'manifest.json', 'css/style.css', 'js/hanzi-writer.min.js', 'js/voice.js', 'js/recognize.js', 'js/board.js', 'js/magic.js', 'js/stage.js', 'js/map.js', 'js/exam.js', 'js/app.js',
  'data/hanja.json', 'data/words.json', 'data/examples.json', 'data/strokes.json', 'data/items.json', 'data/lines.json', 'data/art.json', 'data/quests.json', 'data/exam.json', 'data/recog.json',
  'data/voice/g8.json', 'data/voice/g7.json', 'data/voice/g6.json', 'data/voice/g5.json', 'data/voice/x8.json', 'data/voice/x7.json', 'data/voice/x6.json', 'data/voice/x5.json', 'data/voice/foe.json', 'data/voice/guide.json', 'data/voice/exam.json', 'data/voice/q1.json', 'data/voice/q2.json', 'data/voice/q3.json', 'data/voice/q4.json', 'data/voice/q5.json', 'data/voice/q6.json',
  'data/music/home.mp3', 'data/music/battle.mp3', 'data/music/boss.mp3',
  'fonts/blackhan.woff2', 'fonts/notosanskr.woff2',
  'img/icon-180.png', 'img/icon-192.png', 'img/icon-512.png',
  'img/hero.png', 'img/hero-attack.png', 'img/hero-stone.png', 'img/hero-fire.png', 'img/hero-ice.png', 'img/hero-thunder.png', 'img/hero-dragon.png', 'img/foe-dark.png', 'img/foe-dark-hit.png', 'img/foe-ice.png', 'img/foe-ice-hit.png', 'img/foe-fire.png', 'img/foe-fire-hit.png', 'img/foe-gold.png', 'img/foe-gold-hit.png', 'img/item-wisp.png', 'img/item-crow.png', 'img/item-tiger.png', 'img/item-turtle.png', 'img/item-azure.png',
  'img/foe-honse.webp', 'img/foe-honse-attack.webp', 'img/foe-mask.png', 'img/foe-mask-hit.png', 'img/foe-gold.webp', 'img/foe-gold-hit.webp', 'img/foe-rock.webp', 'img/foe-rock-hit.webp', 'img/foe-twin.webp', 'img/foe-twin-hit.webp', 'img/foe-swamp.webp', 'img/foe-swamp-hit.webp', 'img/foe-ghost.webp', 'img/foe-ghost-hit.webp', 'img/foe-imp-blue.webp', 'img/foe-imp-blue-hit.webp', 'img/foe-imp-red.webp', 'img/foe-imp-red-hit.webp'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f + '?v=' + CACHE, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('hanhoek-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { if (e.request.method === 'GET') e.respondWith(caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request))); });

// 모험 지도: 여섯 지역을 한 장에 그린다. 되찾은 곳은 색이 돌아오고, 아직인 곳은 잿빛으로 남는다.
// 지역 그림을 새로 받으면 data/art.json 의 maps 에 { "village": "img/map-village.webp" } 처럼 적는다. 길과 악당은 그 위에 그려진다.
(() => {
const RW = 1200, RH = 760, TAU = Math.PI * 2, SC = Math.min(1.5, Math.max(1, devicePixelRatio || 1)), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const LAND = {
  village: { sky: ['#7cc9d2', '#fdf0cf'], sun: '#fffbe8', road: '#f7e6ba', hills: [['#a9d8cb', '#e4efd0'], ['#7fc3a4', '#cbe5b2'], ['#5bab84', '#a5d28f'], ['#3f9472', '#82bf7b'], ['#2d7c63', '#5fa974']] },
  forest: { sky: ['#4f9d86', '#eaf5c2'], sun: '#fbffdc', road: '#ecdcae', hills: [['#86c196', '#cbe4a6'], ['#58a373', '#9fcb80'], ['#38875d', '#74b26a'], ['#246b4b', '#4e9658'], ['#17523b', '#36794b']] },
  ice: { sky: ['#6aaee4', '#f3fbff'], sun: '#ffffff', road: '#fdfbf0', hills: [['#c9e3f4', '#ffffff'], ['#9fc9e8', '#e6f4ff'], ['#77afda', '#cbe6f7'], ['#5493c8', '#a6d0ed'], ['#3b78af', '#80b7de']] },
  city: { sky: ['#241850', '#f58fb0'], sun: '#ffe9c9', road: '#ffe2a8', hills: [['#8a63b0', '#eab4c6'], ['#6b4a9c', '#b485bd'], ['#523787', '#8c65ad'], ['#3c276c', '#6b4b96'], ['#2b1c54', '#50387e']] },
  desert: { sky: ['#ee9f55', '#fff1c6'], sun: '#fffbe0', road: '#fff0cc', hills: [['#f1cb8d', '#fff0c8'], ['#e7b168', '#f9db9c'], ['#d7974d', '#f0c37e'], ['#c07c3a', '#e1a760'], ['#a1642d', '#ca8b48']] },
  castle: { sky: ['#190f22', '#c25a50'], sun: '#ffcf9f', road: '#ecc79a', hills: [['#8f5058', '#d99a80'], ['#6b3a48', '#ad6860'], ['#4f2b3b', '#844b4f'], ['#3a2030', '#623941'], ['#2a1725', '#4a2b36']] }
};
// 길: 한 지역을 S 자로 지나간다. 아랫줄 지역은 좌우를 뒤집어 길이 이어지게 한다
const PATH = [[0, .7], [.14, .8], [.34, .845], [.53, .775], [.47, .635], [.25, .6], [.235, .425], [.48, .37], [.745, .415], [.725, .62], [.83, .785], [1, .7]];
const mix = (a, b, t) => a + (b - a) * t, lim = (v, a, b) => Math.max(a, Math.min(b, v)), ease = p => 1 - (1 - p) ** 3, soft = p => p * p * (3 - 2 * p);
const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
let box, world, token, ring, D, S = { road: {}, open: 1, sel: 1 }, cols = 0, rows = 0, R = [], N = [], route = [], cam = { x: 0, y: 0, z: 1 }, all = false, job = 0, onPick = () => {}, sprites = {}, tmp;

// ---------- 자리 잡기 ----------
function curve(pts) { const out = []; for (let i = 0; i < pts.length - 1; i++) { const [a, b, c, d] = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)]]; for (let k = 0; k < 14; k++) { const t = k / 14, f = j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3); out.push([f(0), f(1)]); } } out.push(pts.at(-1)); return out; }
function layout() {
  const k = innerHeight > innerWidth * 1.05 ? 2 : 3; if (k === cols) return false; cols = k; rows = Math.ceil(D.chapters.length / cols); N = [null]; route = []; let dist = 0;
  R = D.chapters.map((c, i) => { const row = Math.floor(i / cols), flip = row % 2, col = flip ? cols - 1 - i % cols : i % cols, r = R[i] || { i, c }; Object.assign(r, { ox: col * RW, oy: row * RH, flip });
    r.pts = curve(PATH.map(([x, y]) => [(flip ? 1 - x : x) * RW, y * RH])); let l = 0; const cum = r.pts.map((p, j) => l += j ? Math.hypot(p[0] - r.pts[j - 1][0], p[1] - r.pts[j - 1][1]) : 0), n = c.to - c.from + 1; r.nodes = [];
    for (let j = 0; j < n; j++) { const d = l * (.075 + .87 * (n > 1 ? j / (n - 1) : .5)), m = cum.findIndex(v => v >= d), t = (d - cum[m - 1]) / (cum[m] - cum[m - 1]), q = { n: c.from + j, r: i, x: mix(r.pts[m - 1][0], r.pts[m][0], t), y: mix(r.pts[m - 1][1], r.pts[m][1], t), d: dist + d, boss: c.from + j === c.to }; q.wx = q.x + r.ox; q.wy = q.y + r.oy; r.nodes.push(q); N.push(q); }
    r.pts.forEach((p, j) => route.push([p[0] + r.ox, p[1] + r.oy, dist + cum[j]])); dist += l + 1; return r; });
  world.style.width = cols * RW + 'px'; world.style.height = rows * RH + 'px'; for (const r of R) { r.base = null; for (const e of [r.cv, r.name]) { e.style.left = r.ox + 'px'; e.style.top = r.oy + 'px'; } for (const q of r.nodes) { const b = r.btn[q.n]; b.style.left = q.wx - 75 + 'px'; b.style.top = q.wy - 125 + 'px'; } }
  return true;
}
const along = d => { let i = route.findIndex(p => p[2] >= d); if (i < 1) i = 1; const a = route[i - 1], b = route[i], t = lim((d - a[2]) / (b[2] - a[2] || 1), 0, 1); return [mix(a[0], b[0], t), mix(a[1], b[1], t)]; };

// ---------- 지역 그림 ----------
const poly = (c, pts, fill) => { c.beginPath(); pts.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.closePath(); c.fillStyle = fill; c.fill(); };
function hill(c, base, amp, seed, [top, bottom]) { const g = c.createLinearGradient(0, base - amp, 0, base + amp * 1.5); g.addColorStop(0, top); g.addColorStop(1, bottom); c.beginPath(); c.moveTo(0, RH); for (let x = 0; x <= RW; x += 6) { const u = x / RW * 5 + seed; c.lineTo(x, base - (Math.abs(Math.sin(u * .8)) ** 1.5 * .7 + Math.sin(u * 2.1 + seed) * .16 + Math.sin(u * 7) * .03) * amp); } c.lineTo(RW, RH); c.fillStyle = g; c.fill(); }
// 두 가지 색 면으로 나눈 단순한 모양들. s: 크기
const DECO = {
  pine(c, x, y, s, [a, b]) { c.fillStyle = '#5a4028'; c.fillRect(x - s * .05, y - s * .2, s * .1, s * .2); for (const [t, w, h] of [[.12, .32, .42], [.36, .26, .38], [.6, .18, .4]]) { poly(c, [[x - s * w, y - s * t], [x, y - s * (t + h)], [x, y - s * t]], a); poly(c, [[x + s * w, y - s * t], [x, y - s * (t + h)], [x, y - s * t]], b); } },
  house(c, x, y, s, [roof, wall]) { c.fillStyle = wall; c.fillRect(x - s * .36, y - s * .36, s * .72, s * .36); c.fillStyle = '#7a4a2c'; for (const d of [-.36, -.13, .1, .32]) c.fillRect(x + s * d, y - s * .36, s * .045, s * .36); c.fillStyle = '#ffcf6a'; c.fillRect(x - s * .07, y - s * .27, s * .16, s * .27);
    c.fillStyle = roof; c.beginPath(); c.moveTo(x - s * .6, y - s * .38); c.quadraticCurveTo(x - s * .34, y - s * .42, x - s * .28, y - s * .68); c.lineTo(x + s * .28, y - s * .68); c.quadraticCurveTo(x + s * .34, y - s * .42, x + s * .6, y - s * .38); c.quadraticCurveTo(x, y - s * .28, x - s * .6, y - s * .38); c.fill(); c.fillStyle = '#ffffff30'; c.fillRect(x - s * .3, y - s * .71, s * .6, s * .05); },
  berg(c, x, y, s, [a, b, d]) { poly(c, [[x - s * .5, y], [x - s * .22, y - s * .62], [x, y - s * .3], [x - s * .05, y]], a); poly(c, [[x - s * .05, y], [x, y - s * .3], [x + s * .16, y - s], [x + s * .24, y]], d); poly(c, [[x + s * .24, y], [x + s * .16, y - s], [x + s * .52, y - s * .25], [x + s * .56, y]], b); },
  tower(c, x, y, s, [a, b, lit], r) { const w = s * (.2 + r() * .14), h = s * (.75 + r() * .75); c.fillStyle = a; c.fillRect(x - w, y - h, w, h); c.fillStyle = b; c.fillRect(x, y - h, w, h); if (r() < .5) poly(c, [[x - w, y - h], [x, y - h - s * .34], [x + w, y - h]], b); for (let i = 0; i < 2; i++) for (let j = 0; j < h / (s * .15) - 1; j++) if (r() < .62) { c.fillStyle = lit; c.fillRect(x - w * .72 + i * w * .95, y - h + s * .08 + j * s * .15, w * .42, s * .07); } },
  dune(c, x, y, s, [a, b]) { poly(c, [[x - s * .8, y], [x - s * .05, y - s * .85], [x + s * .1, y]], a); poly(c, [[x + s * .1, y], [x - s * .05, y - s * .85], [x + s * .8, y]], b); },
  cactus(c, x, y, s) { c.strokeStyle = '#4f8f56'; c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = s * .16; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - s * .8); c.stroke(); c.lineWidth = s * .12; c.beginPath(); c.moveTo(x, y - s * .3); c.lineTo(x - s * .26, y - s * .34); c.lineTo(x - s * .26, y - s * .58); c.moveTo(x, y - s * .42); c.lineTo(x + s * .25, y - s * .46); c.lineTo(x + s * .25, y - s * .7); c.stroke(); },
  spike(c, x, y, s, [a, b]) { poly(c, [[x - s * .26, y], [x - s * .04, y - s], [x + s * .03, y]], a); poly(c, [[x + s * .03, y], [x - s * .04, y - s], [x + s * .3, y]], b); },
  light(c, x, y, s) { const g = c.createLinearGradient(x, 0, x + s * 2.2, 0); g.addColorStop(0, '#fff6c4cc'); g.addColorStop(1, '#fff6c400'); poly(c, [[x, y - s * 1.02], [x + s * 2.2, y - s * 1.5], [x + s * 2.2, y - s * .66]], g); poly(c, [[x - s * .2, y], [x - s * .12, y - s * .92], [x + s * .12, y - s * .92], [x + s * .2, y]], '#ffffff'); for (const t of [.12, .46]) poly(c, [[x - s * (.19 - t * .08), y - s * t], [x - s * (.17 - t * .08), y - s * (t + .17)], [x + s * (.17 - t * .08), y - s * (t + .17)], [x + s * (.19 - t * .08), y - s * t]], '#e2513c'); c.fillStyle = '#ffd95e'; c.fillRect(x - s * .09, y - s * 1.1, s * .18, s * .18); poly(c, [[x - s * .15, y - s * 1.1], [x, y - s * 1.28], [x + s * .15, y - s * 1.1]], '#a83324'); },
  palace(c, x, y, s) { const gold = '#e9ab2f', deep = '#b9781d'; for (const [d, w, h] of [[-.62, .13, .8], [.62, .13, .8], [0, .4, .62]]) { c.fillStyle = '#f7dd9c'; c.fillRect(x + s * (d - w), y - s * h, s * w, s * h); c.fillStyle = '#dfb665'; c.fillRect(x + s * d, y - s * h, s * w, s * h); c.fillStyle = gold; c.beginPath(); c.moveTo(x + s * (d - w * 1.1), y - s * h); c.bezierCurveTo(x + s * (d - w * 1.7), y - s * (h + w * 1.3), x + s * d, y - s * (h + w * 1.4), x + s * d, y - s * (h + w * 2.3)); c.lineTo(x + s * d, y - s * h); c.fill(); c.fillStyle = deep; c.beginPath(); c.moveTo(x + s * (d + w * 1.1), y - s * h); c.bezierCurveTo(x + s * (d + w * 1.7), y - s * (h + w * 1.3), x + s * d, y - s * (h + w * 1.4), x + s * d, y - s * (h + w * 2.3)); c.lineTo(x + s * d, y - s * h); c.fill(); } c.fillStyle = '#7a4416'; c.beginPath(); c.arc(x, y - s * .26, s * .13, Math.PI, 0); c.lineTo(x + s * .13, y); c.lineTo(x - s * .13, y); c.fill(); },
  castle(c, x, y, s) { const a = '#4a3246', b = '#2c1c2e', lit = '#ff9d4a'; for (const [d, w, h] of [[-.72, .12, .8], [.72, .12, .8], [-.4, .15, 1.15], [.4, .15, 1.15], [0, .26, 1.5]]) { c.fillStyle = a; c.fillRect(x + s * (d - w), y - s * h, s * w, s * h); c.fillStyle = b; c.fillRect(x + s * d, y - s * h, s * w, s * h); poly(c, [[x + s * (d - w * 1.3), y - s * h], [x + s * d, y - s * (h + w * 3)], [x + s * d, y - s * h]], '#8c3238'); poly(c, [[x + s * (d + w * 1.3), y - s * h], [x + s * d, y - s * (h + w * 3)], [x + s * d, y - s * h]], '#5c1f2a'); c.fillStyle = lit; for (let j = 0; j < h / .3 - 1; j++) c.fillRect(x + s * (d - .025), y - s * (h - .14 - j * .3), s * .05, s * .1); } c.fillStyle = a; c.fillRect(x - s * .72, y - s * .4, s * 1.44, s * .4); c.fillStyle = '#150a14'; c.beginPath(); c.arc(x, y - s * .2, s * .13, Math.PI, 0); c.lineTo(x + s * .13, y); c.lineTo(x - s * .13, y); c.fill(); }
};
const SET = {
  village: [['house', 15, 74, [['#2f5d68', '#fff3da'], ['#8c3b2c', '#fff3da'], ['#3d4f7a', '#fbeed2']]], ['pine', 34, 62, [['#4d9e78', '#2f7a5f'], ['#66b184', '#3f8d6a']]]], forest: [['pine', 120, 88, [['#2f7f58', '#1c5a40'], ['#3f9366', '#26694a'], ['#5aa86f', '#357a52']]]],
  ice: [['berg', 40, 84, [['#ffffff', '#8dc0e6', '#d3ecfb'], ['#f2fbff', '#74afdc', '#bfe0f5']]], ['pine', 16, 54, [['#e8f6ff', '#9cc6e3']]]], city: [['tower', 70, 78, [['#6a4aa0', '#432d74', '#ffd77a'], ['#8257ae', '#553784', '#ffe7a4'], ['#4d4a9a', '#322f6e', '#a8e4ff']]]],
  desert: [['dune', 9, 110, [['#fbdf9f', '#c98a45'], ['#f6d08a', '#b87838']]], ['cactus', 26, 48, [[]]]], castle: [['spike', 52, 78, [['#6e4552', '#38202f'], ['#855562', '#452937']]], ['tower', 8, 66, [['#4a3246', '#2c1c2e', '#ff9d4a']]]]
};
const BIG = { ice: [['light', .06, .4, 105]], desert: [['palace', .9, .5, 165]], castle: [['castle', .9, .5, 170]] };
function base(r) { // 색이 온전한 모습. 한 번 그려 두고 쓴다
  if (r.base) return r.base; const cv = document.createElement('canvas'), c = cv.getContext('2d'), P = LAND[r.c.land], q = rng(r.i * 97 + 11), fx = x => r.flip ? 1 - x : x; cv.width = RW * SC; cv.height = RH * SC; c.scale(SC, SC);
  if (r.img) { const k = Math.max(RW / r.img.width, RH / r.img.height); c.drawImage(r.img, (RW - r.img.width * k) / 2, (RH - r.img.height * k) / 2, r.img.width * k, r.img.height * k); }
  else {
    const g = c.createLinearGradient(0, 0, 0, RH * .45); g.addColorStop(0, P.sky[0]); g.addColorStop(1, P.sky[1]); c.fillStyle = g; c.fillRect(0, 0, RW, RH); const sx = fx(.62) * RW, h = c.createRadialGradient(sx, 120, 40, sx, 120, 230); h.addColorStop(0, P.sun + 'cc'); h.addColorStop(1, P.sun + '00'); c.fillStyle = h; c.fillRect(0, 0, RW, RH); c.fillStyle = P.sun; c.beginPath(); c.arc(sx, 120, 62, 0, TAU); c.fill();
    if (r.c.land === 'city') for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(255,255,255,${.3 + q() * .7})`; c.beginPath(); c.arc(q() * RW, q() * 210, .8 + q() * 1.7, 0, TAU); c.fill(); }
    [[.3, .15], [.42, .13], [.56, .12], [.72, .11], [.9, .1]].forEach(([b, a], i) => hill(c, RH * b, RH * a, r.i * 2.7 + i * 1.9, P.hills[i]));
    const hit = (x, y, w, h) => r.pts.some(p => Math.abs(p[0] - x) < w + 20 && p[1] > y - h && p[1] < y + 30) || r.nodes.some(p => Math.abs(p.x - x) < w + 52 && p.y > y - h - 70 && p.y < y + 60), L = [];
    for (const [k, x, y, s] of BIG[r.c.land] || []) L.push([k, fx(x) * RW, y * RH, s, []]);
    for (const [k, n, s, cs] of SET[r.c.land]) for (let i = 0, t = 0; i < n && t < 900; t++) { const y = mix(.36, .99, q() ** .85) * RH, z = s * mix(.55, 1.1, y / RH) * (.8 + q() * .4), x = q() * RW, w = z * .42; if (hit(x, y, w, z) || L.some(o => Math.abs(o[1] - x) < (o[3] + z) * .27 && Math.abs(o[2] - y) < 24)) continue; L.push([k, x, y, z, cs[Math.floor(q() * cs.length)]]); i++; }
    for (const [k, x, y, s, cs] of L.sort((a, b) => a[2] - b[2])) { c.fillStyle = '#00000022'; c.beginPath(); c.ellipse(x + s * .1, y, s * .42, s * .08, 0, 0, TAU); c.fill(); DECO[k](c, x, y, s, cs, q); }
  }
  c.lineCap = c.lineJoin = 'round'; for (const [w, col, dy] of [[40, '#00000030', 6], [34, '#8a6a42', 2], [28, P.road, 0]]) { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); r.pts.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y + dy)); c.stroke(); } c.setLineDash([2, 22]); c.lineWidth = 6; c.strokeStyle = '#b08d5c'; c.stroke(); c.setLineDash([]);
  return r.base = cv;
}
function sprite(id, shade) { const k = id + (shade ? '-' : ''), im = D.pics[id]; if (sprites[k]) return sprites[k]; if (!im?.width) return null; const h = 270, w = Math.round(h * im.width / im.height), c = document.createElement('canvas'), x = c.getContext('2d'); c.width = w; c.height = h; x.drawImage(im, 0, 0, w, h); if (shade) { x.globalCompositeOperation = 'source-atop'; x.fillStyle = '#1b2730e0'; x.fillRect(0, 0, w, h); } return sprites[k] = c; }
function star(c, x, y, s, on) { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, d = i % 2 ? s * .45 : s; c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * d, y + Math.sin(a) * d); } c.closePath(); c.lineJoin = 'round'; c.lineWidth = s * .42; c.strokeStyle = '#17282d'; c.stroke(); c.fillStyle = on ? '#ffcf3f' : '#6d7b80'; c.fill(); }
function paint(r, grow) { // grow: { n, k } 막 되찾은 곳의 색이 퍼지는 정도
  const c = r.cv.getContext('2d'), b = base(r), done = r.nodes.every(q => S.road[q.n] && q.n !== grow?.n), shut = r.c.from > S.open; if (r.cv.width !== RW * SC) { r.cv.width = RW * SC; r.cv.height = RH * SC; } c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.drawImage(b, 0, 0);
  if (!done && !S.full) {
    c.globalCompositeOperation = 'saturation'; c.fillStyle = '#7f7f7f'; c.fillRect(0, 0, b.width, b.height); c.globalCompositeOperation = 'multiply'; c.fillStyle = shut ? '#58626c' : '#8b97a1'; c.fillRect(0, 0, b.width, b.height); c.globalCompositeOperation = 'source-over';
    tmp ||= document.createElement('canvas'); tmp.width = b.width; tmp.height = b.height; const t = tmp.getContext('2d'); t.scale(SC, SC); let any = 0;
    for (const q of N) if (q && S.road[q.n]) { const k = q.n === grow?.n ? grow.k : 1, x = q.wx - r.ox, y = q.wy - r.oy, d = (q.boss ? 330 : 250) * k; if (k <= 0 || x < -d || y < -d || x > RW + d || y > RH + d) continue; any = 1; const g = t.createRadialGradient(x, y - 30, 0, x, y - 30, d); g.addColorStop(0, '#fff'); g.addColorStop(.6, '#fff'); g.addColorStop(1, '#fff0'); t.fillStyle = g; t.fillRect(x - d, y - 30 - d, d * 2, d * 2); }
    if (any) { t.setTransform(1, 0, 0, 1, 0, 0); t.globalCompositeOperation = 'source-in'; t.drawImage(b, 0, 0); c.drawImage(tmp, 0, 0); }
  }
  c.setTransform(SC, 0, 0, SC, 0, 0); if (S.full) { r.name.classList.remove('shut'); r.name.lastChild.textContent = ''; return; }
  if (shut) { const z = rng(r.i * 71 + 3); for (let i = 0; i < 46; i++) { const x = z() * RW, y = z() * RH, s = 90 + z() * 130, g = c.createRadialGradient(x, y, 0, x, y, s); g.addColorStop(0, 'rgba(14,20,28,.5)'); g.addColorStop(1, 'rgba(14,20,28,0)'); c.fillStyle = g; c.fillRect(x - s, y - s, s * 2, s * 2); } }
  c.textAlign = 'center'; c.textBaseline = 'middle';
  for (const q of [...r.nodes].sort((a, b) => a.y - b.y)) { // 받침, 악당 또는 되찾은 글자, 이름
    const Q = D.quests[q.n - 1], won = S.road[q.n], can = q.n <= S.open, k = q.boss ? 1.25 : 1, [top, side] = won ? ['#ffd458', '#b27a16'] : can ? ['#ef4a33', '#8f1b0d'] : ['#5d6b73', '#323e45']; c.globalAlpha = shut ? .55 : 1;
    c.fillStyle = '#00000040'; c.beginPath(); c.ellipse(q.x, q.y + 16, 54 * k, 21 * k, 0, 0, TAU); c.fill(); c.fillStyle = side; c.beginPath(); c.ellipse(q.x, q.y + 9, 46 * k, 19 * k, 0, 0, TAU); c.fill(); c.fillStyle = top; c.beginPath(); c.ellipse(q.x, q.y, 46 * k, 19 * k, 0, 0, TAU); c.fill(); c.strokeStyle = '#ffffff66'; c.lineWidth = 3; c.beginPath(); c.ellipse(q.x, q.y, 38 * k, 14 * k, 0, 0, TAU); c.stroke();
    if (won && !(grow?.n === q.n && grow.k < .5)) { const h = D.by[Q.key]; c.font = `900 ${62 * k}px "Han Text",sans-serif`; c.lineJoin = 'round'; c.lineWidth = 13; c.strokeStyle = '#10262b'; c.strokeText(Q.key, q.x, q.y - 44 * k); c.fillStyle = h?.light || '#fff'; c.fillText(Q.key, q.x, q.y - 44 * k); for (let i = 0; i < 3; i++) star(c, q.x + (i - 1) * 29, q.y - 92 * k - (i === 1 ? 7 : 0), 12, i < won); }
    else { const s = sprite(Q.foes.at(-1), !can); if (s) { const h = (q.boss ? 178 : 124), w = h * s.width / s.height; c.drawImage(s, q.x - w / 2, q.y - h + 10, w, h); } }
    if (can) { const t = `${q.n}. ${Q.place}`; c.font = '700 21px "Han Text",sans-serif'; const w = c.measureText(t).width + 26; c.fillStyle = '#07242be6'; c.beginPath(); c.roundRect(lim(q.x, w / 2 + 6, RW - w / 2 - 6) - w / 2, q.y + 26 * k, w, 34, 12); c.fill(); c.fillStyle = won ? '#ffe08a' : '#ffffff'; c.fillText(t, lim(q.x, w / 2 + 6, RW - w / 2 - 6), q.y + 26 * k + 18); }
  }
  c.globalAlpha = 1; const got = r.nodes.reduce((s, q) => s + (S.road[q.n] || 0), 0); r.name.classList.toggle('shut', shut); r.name.lastChild.textContent = shut ? `${D.chapters[r.i - 1].name}을 되찾으면 열려요` : `별 ${got} / ${r.nodes.length * 3}`;
}
// 지역 사이를 덮는 구름. 한쪽이라도 닫혀 있으면 먹구름, 아니면 흰 구름
let seams = []; function clouds() {
  seams.forEach(e => e.remove()); seams = []; for (const a of R) for (const b of R) { const dx = Math.round((b.ox - a.ox) / RW), dy = Math.round((b.oy - a.oy) / RH); if (!(dx === 1 && !dy) && !(dy === 1 && !dx)) continue;
    const dark = !S.full && Math.max(a.c.from, b.c.from) > S.open, w = dx ? 300 : RW + 200, h = dx ? RH + 120 : 260, e = document.createElement('canvas'), c = e.getContext('2d'), z = rng(a.i * 17 + b.i * 5 + 40), joined = Math.abs(a.i - b.i) === 1, col = dark ? '21,28,37' : '255,250,238'; e.width = w; e.height = h; e.style.cssText = `width:${w}px;height:${h}px;left:${b.ox - (dx ? w / 2 : 100)}px;top:${b.oy - (dx ? 0 : h / 2 - (dark ? 46 : 18))}px;z-index:${dark ? 1 : 0}`;
    const puff = (x, y, s) => { const g = c.createRadialGradient(x, y, 0, x, y, s); g.addColorStop(0, `rgba(${col},.95)`); g.addColorStop(.45, `rgba(${col},.72)`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(x - s, y - s, s * 2, s * 2); };
    if (dx) for (let y = 30; y < RH + 40; y += 30) { const s = 62 + z() * 42; if (dark || !joined || Math.abs(y - .7 * RH) > 74) puff(w / 2 + (z() - .5) * 42, y, s); } else for (let x = 60; x < w - 60; x += 34) puff(x, h / 2 + (z() - .5) * 30, 56 + z() * 34);
    seams.push(e); R.at(-1).cv.after(e); }
}
let painting = 0; function paintAll(first = 0) { const my = ++painting, L = [...R].sort((a, b) => Math.abs(a.i - first) - Math.abs(b.i - first)); paint(L.shift()); clouds(); const next = () => { if (my !== painting || !L.length) return; paint(L.shift()); setTimeout(next, 0); }; setTimeout(next, 0); }

// ---------- 화면 움직이기 ----------
function area() { const T = document.getElementById('tale'), p = (T.hidden ? document.getElementById('quest') : T).getBoundingClientRect(); return { t: 84, b: p.height ? p.top - 6 : innerHeight, w: innerWidth }; }
const zAll = a => Math.min(a.w / (cols * RW), (a.b - a.t) / (rows * RH)), zNear = a => Math.max(.7, (a.b - a.t) / RH * 1.12);
function clamp(v) { const a = area(), w = cols * RW * v.z, h = rows * RH * v.z; v.x = w > a.w ? lim(v.x, a.w - w, 0) : (a.w - w) / 2; v.y = h > a.b - a.t ? lim(v.y, a.b - h, all ? a.t : 0) : a.t + (a.b - a.t - h) / 2; return v; }
function put(v) { Object.assign(cam, v); world.style.transform = `translate(${cam.x}px,${cam.y}px) scale(${cam.z})`; world.style.setProperty('--k', 1 / cam.z); }
const spotAt = (x, y, z) => { const a = area(); return clamp({ z, x: a.w / 2 - x * z, y: (a.t + a.b) / 2 - (y - 50) * z }); };
function tween(ms, f) { const my = ++job; if (calm) ms = 1; return new Promise(res => { const t0 = performance.now(), go = t => { if (my !== job) return res(false); const p = lim((t - t0) / ms, 0, 1); f(p); p < 1 ? requestAnimationFrame(go) : res(true); }; requestAnimationFrame(go); }); }
function fly(to, ms = 700) { const a = { ...cam }; return tween(ms, p => { const e = soft(p); put({ x: mix(a.x, to.x, e), y: mix(a.y, to.y, e), z: mix(a.z, to.z, e) }); }); }
function zoom(whole, ms) { all = whole; box.classList.toggle('all', all); box.dispatchEvent(new Event('zoomed')); const q = N[S.sel], a = area(); return fly(all ? clamp({ x: 0, y: 0, z: zAll(a) }) : spotAt(q.wx, q.wy, zNear(a)), ms); }
function stand(n) { const q = N[n]; token.style.transform = `translate(${q.wx - 122}px,${q.wy - 114}px) scale(var(--s))`; }
function mark(n) { S.sel = n; const q = N[n]; ring.style.transform = `translate(${q.wx}px,${q.wy}px) scale(var(--s))`; ring.classList.toggle('boss', q.boss); for (const r of R) for (const p of r.nodes) r.btn[p.n].setAttribute('aria-pressed', p.n === n); }
function pick(n, still) { mark(n); if (n <= S.open) { token.hidden = false; stand(n); } onPick(n); if (!still && !all) { const q = N[n]; fly(spotAt(q.wx, q.wy, cam.z), 420); } }
function hands() { // 끌어서 옮기기, 두 손가락으로 벌리고 오므리기
  const P = new Map(); let moved = 0, wide = 0;
  box.addEventListener('pointerdown', e => { if (e.target.closest('.quest,.bar')) return; if (!P.size) moved = 0; P.set(e.pointerId, [e.clientX, e.clientY]); if (P.size === 2) { const [a, b] = [...P.values()]; wide = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
  addEventListener('pointermove', e => { const p = P.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; if (P.size === 1) { if (!moved && Math.hypot(dx, dy) < 9) return; if (!moved) { moved = 1; job++; } put(clamp({ x: cam.x + dx, y: cam.y + dy, z: cam.z })); } p[0] = e.clientX; p[1] = e.clientY;
    if (P.size === 2 && wide) { moved = 1; const [a, b] = [...P.values()], k = Math.hypot(a[0] - b[0], a[1] - b[1]) / wide; if (k < .8 && !all) { wide = 0; api.whole(true); } else if (k > 1.25 && all) { wide = 0; api.whole(false); } } });
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => P.delete(e.pointerId));
  box.addEventListener('click', e => { if (moved) { moved = 0; e.stopPropagation(); return; } if (!all || e.target.closest('.quest,.bar')) return; const x = (e.clientX - cam.x) / cam.z, y = (e.clientY - cam.y) / cam.z, r = R.find(r => x >= r.ox && x < r.ox + RW && y >= r.oy && y < r.oy + RH); if (!r) return; const q = r.nodes.find(q => q.n <= S.open && !S.road[q.n]) || r.nodes[0]; pick(q.n, true); api.whole(false); }, true);
}
const api = window.Road = {
  async init(d) { // d: { chapters, quests, by: 한자 자료, art }
    D = d; D.pics = {}; box = document.getElementById('map'); world = document.getElementById('world'); const load = (u, f) => { if (!u) return Promise.resolve(); const i = new Image(); i.src = u; return i.decode().then(() => f(i)).catch(() => {}); };
    ring = document.createElement('div'); ring.className = 'ring'; token = new Image(); token.className = 'token'; token.alt = ''; token.draggable = false; token.hidden = true;
    R = D.chapters.map((c, i) => { const r = { i, c, btn: {} }; r.cv = document.createElement('canvas'); r.name = document.createElement('div'); r.name.className = 'rname'; const b = document.createElement('b'), s = document.createElement('span'); b.textContent = `${i + 1}장 ${c.name}`; r.name.append(b, s); world.append(r.cv); for (let n = c.from; n <= c.to; n++) { const e = r.btn[n] = document.createElement('button'); e.className = 'node'; e.setAttribute('aria-label', `${n}번 퀘스트 ${D.quests[n - 1].place}`); e.onclick = () => pick(n); } return r; });
    for (const r of R) world.append(r.name); world.append(ring); for (const r of R) world.append(...Object.values(r.btn)); world.append(token); hands();
    addEventListener('resize', () => { if (!box.hidden) setTimeout(() => { if (layout()) paintAll(N[S.sel].r); pick(S.sel, true); zoom(all, 1); }, 60); });
    api.ready = Promise.all([load(D.art.foe, i => D.pics.dark = i), ...Object.entries(D.art.bosses).map(([k, b]) => load(b.img, i => D.pics[k] = i)), ...R.map(r => load(D.art.maps?.[r.c.land], i => r.img = i))]);
  },
  // s: { road: {번호: 별}, open: 열린 곳, sel: 고른 곳, hero: 주인공 그림 }
  async open(s, pickFn) { onPick = pickFn; const my = ++job; S = { ...s, road: { ...s.road } }; token.src = s.hero; await api.ready; await document.fonts?.load('900 40px "Han Text"', D.quests.map(q => q.key).join('')).catch(() => {}); if (my !== job && box.hidden) return; layout(); paintAll(N[S.sel].r); pick(S.sel, true); zoom(false, 1); },
  // 되찾은 곳에서 색이 퍼지고, 다음 곳까지 걸어간다
  async won(n, stars, next) {
    const q = N[n], r = R[q.r], end = q.boss; S.road[n] = stars; pick(n, true); await zoom(false, 1); paint(r, { n, k: 0 }); await new Promise(f => setTimeout(f, 250)); const near = R.filter(o => o !== r && Math.abs(q.wx - o.ox - RW / 2) < RW / 2 + 330 && Math.abs(q.wy - o.oy - RH / 2) < RH / 2 + 330);
    if (!await tween(1000, p => paint(r, { n, k: ease(p) }))) return false; S.open = Math.max(S.open, Math.min(D.quests.length, n + 1)); paint(r); near.forEach(o => paint(o)); if (end) { clouds(); if (R[q.r + 1]) paint(R[q.r + 1]); if (!await zoom(true, 900)) return false; await new Promise(f => setTimeout(f, 1500)); }
    if (next && next !== n) { const t = N[next], a = area(), z = zNear(a); if (end && !await fly(spotAt(q.wx, q.wy, z), 700)) return false; all = false; box.classList.remove('all'); box.dispatchEvent(new Event('zoomed')); if (!await tween(lim(Math.abs(t.d - q.d) * 4.2, 700, 2600), p => { const [x, y] = along(mix(q.d, t.d, soft(p))), hop = Math.abs(Math.sin(p * 18)) * 9; token.style.transform = `translate(${x - mix(122, p > .9 ? mix(46, 122, (p - .9) * 10) : 46, Math.min(1, p * 8))}px,${y - 114 - hop}px) scale(var(--s))`; put(spotAt(x, y, z)); })) return false; pick(next); } return true;
  },
  whole: on => zoom(on, 700), get isWhole() { return all; }, pic: id => D.pics[id], select: n => pick(n),
  // 처음 이야기: 온 나라에 색이 있다가 잿빛이 된다
  async full(on) { S.full = on; await api.ready; layout(); for (const r of R) paint(r); clouds(); }, fade(ms = 1500) { box.classList.add('fading'); return new Promise(f => setTimeout(f, ms / 2)).then(() => api.full(false)).then(() => { box.classList.remove('fading'); }); }, over() { all = true; box.classList.add('all'); put(clamp({ x: 0, y: 0, z: zAll(area()) })); }
};
})();

// 뜻에 맞는 한자 공격: 불은 태우고, 흙은 던지고, 산은 떨어지고, 소는 달려간다.
// 어떤 글자가 어떤 공격을 쓰는지는 tools/attacks.txt 에 적는다. T 는 stage.js 가 넘겨 주는 도구 모음
window.Magic = T => {
const { g, rnd, mix, lim, ease, TAU, puff, burst, run, glow, poly, glyph, head, body, hand, ground, calm } = T;
const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), dir = (A, B) => Math.sign(body(B).x - body(A).x) || 1, few = n => calm ? Math.ceil(n / 4) : n;
const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };

// ---------- 마법 형상: 기기에 있는 그림 문자를 그 한자 색의 빛나는 금속 모양으로 바꾼다 ----------
const FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif', S = 256, spirits = {}; let none;
function print(e) { const [c, x] = sheet(S, S); x.font = `${S * .7}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(e, S / 2, S * .53); return [c, x, x.measureText(e).width]; }
function spirit(h) { // 기기에 없는 그림이면 한자 자체를 쓴다
  const key = h.pic + h.color; if (key in spirits) return spirits[key];
  if (h.pic === '산' || h.pic === '섬') return spirits[key] = peak(h.pic === '섬'); let [c, x, w] = print(h.pic); if (w > S * 1.15) [c, x] = print([...h.pic][0]); const d = x.getImageData(0, 0, S, S), p = d.data; if (!none) none = print('\u{1FFFE}')[1].getImageData(0, 0, S, S).data;
  let same = true, n = 0, lo = 0, hi = 255, s = 0; const H = new Array(256).fill(0), lum = i => p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11; for (let i = 0; i < p.length; i += 4) { if (same && p[i + 3] !== none[i + 3]) same = false; if (p[i + 3] > 128) { H[lum(i) | 0]++; n++; } } if (same || !n) return spirits[key] = null;
  while (s < n * .04) s += H[lo++]; s = 0; while (s < n * .04) s += H[hi--];
  const C = hex(h.color), D = C.map(v => v * .26), L = hex(h.light), W = [255, 255, 255];
  for (let i = 0; i < p.length; i += 4) { if (!p[i + 3]) continue; const v = lim((lum(i) - lo) / Math.max(30, hi - lo)), [a, b, t] = v < .4 ? [D, C, v / .4] : v < .8 ? [C, L, (v - .4) / .4] : [L, W, (v - .8) / .2]; for (let k = 0; k < 3; k++) p[i + k] = a[k] + (b[k] - a[k]) * t; }
  x.putImageData(d, 0, 0); const [o, y] = sheet(S, S); y.shadowColor = '#04161c'; y.shadowBlur = S * .03; y.drawImage(c, 0, 0); y.shadowColor = h.light; y.shadowBlur = S * .06; y.drawImage(c, 0, 0); return spirits[key] = o;
}
function peak(isle) { // 바위산과 섬은 직접 그린다
  const [c, x] = sheet(S, S), P = (pts, col) => { x.fillStyle = col; x.beginPath(); pts.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](a * S, b * S)); x.closePath(); x.fill(); }, u = isle ? .1 : 0; x.shadowColor = '#04161c'; x.shadowBlur = 10;
  P([[.04, .9], [.16, .66], [.24, .7], [.36, .4 + u], [.42, .45 + u], [.54, .1 + u], [.63, .27 + u], [.68, .24 + u], [.79, .52], [.85, .5], [.97, .9]], '#47564f'); x.shadowColor = 'transparent';
  P([[.54, .1 + u], [.63, .27 + u], [.68, .24 + u], [.79, .52], [.85, .5], [.97, .9], [.6, .9], [.66, .6], [.57, .44 + u]], '#2b3835'); P([[.36, .4 + u], [.42, .45 + u], [.45, .37 + u], [.5, .62], [.4, .9], [.2, .9], [.32, .62]], '#6f8177'); P([[.54, .1 + u], [.57, .44 + u], [.5, .62], [.45, .37 + u]], '#93a597'); P([[.68, .24 + u], [.79, .52], [.74, .56], [.69, .42]], '#4a5b55');
  if (isle) { P([[.02, .9], [.14, .74], [.3, .8], [.46, .72], [.62, .8], [.82, .73], [.98, .9]], '#3f9a55'); P([[0, .9], [.5, .86], [1, .9], [.9, .97], [.1, .97]], '#f0d9a0'); } else { P([[.54, .1], [.63, .27], [.6, .33], [.565, .27], [.53, .35], [.5, .28], [.465, .34]], '#ffffff'); P([[.63, .27], [.68, .24], [.715, .33], [.66, .36]], '#dfeaf0'); P([[.04, .9], [.13, .72], [.24, .82], [.36, .76], [.5, .85], [.66, .77], [.8, .84], [.88, .7], [.97, .9]], '#35603f'); }
  return c;
}
function shape(h, x, y, size, o = {}) { // flip: -1 이면 좌우를 뒤집는다
  const im = spirit(h); g.save(); g.globalAlpha *= o.alpha ?? 1; g.translate(x, y); g.rotate(o.turn || 0); g.scale((o.flip || 1) * (o.sx || 1), o.sy || 1); if (im) g.drawImage(im, -size / 2, -size / 2, size, size); else { g.scale(o.flip || 1, 1); glyph(h.char, 0, 0, size * .8, h.color, h.light); } g.restore();
}
function halo(col, x, y, r, a) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = a; g.drawImage(glow(col), x - r, y - r, r * 2, r * 2); g.restore(); }
const dust = (x, y, R, n = 14) => { for (let i = 0; i < few(n); i++) puff(x + rnd(-1, 1) * R, y, { vx: rnd(-3.4, 3.4) * R, vy: rnd(-1.6, -.1) * R, r: rnd(.14, .36) * R, life: rnd(.4, .9), col: i % 3 ? '#d8c39a' : '#ffffff', kind: 'smoke', grow: R * .3 }); };

// ---------- 불꽃과 흙덩이 ----------
const flame = (x, y, w, h, sway) => { g.moveTo(x - w, y); g.bezierCurveTo(x - w * 1.1, y - h * .3, x - w * .55 + sway * .2, y - h * .42, x - w * .3 + sway * .5, y - h * .62); g.quadraticCurveTo(x - w * .05 + sway * .7, y - h * .8, x + sway, y - h); g.bezierCurveTo(x + w * .3 + sway * .6, y - h * .72, x + w * .35 + sway * .3, y - h * .56, x + w * .7, y - h * .4); g.quadraticCurveTo(x + w * 1.15, y - h * .2, x + w, y); };
function blaze(x, y, R, k, n, tall = 1) { // 타오르는 불. 크기가 제각각인 불길이 겹쳐서 너울거린다. k: 세기 0~1
  if (k <= .02) return; g.save(); halo('#ff6a14', x, y - R * tall * .4, R * (1 + tall * .6), k * .55); const T0 = T.now, m = n * 2 + 1;
  for (const [s, top, mid, a] of [[1, '#c81e06', '#ff4a10', .82], [.74, '#ff5a10', '#ff9a24', .88], [.46, '#ffae2a', '#ffe26a', .95], [.24, '#ffe98a', '#fffbe0', 1]]) {
    const gr = g.createLinearGradient(0, y - R * tall * s, 0, y + R * .2); gr.addColorStop(0, top); gr.addColorStop(.62, mid); gr.addColorStop(1, mid + '00'); g.fillStyle = gr; g.globalAlpha = a * Math.min(1, k * 1.5); g.beginPath();
    for (let i = 0; i < m; i++) { const u = (i / (m - 1) - .5) * 2, q = (i * .618) % 1, f = .62 + .24 * Math.sin(T0 * (7 + q * 6) + i * 2.4) + .14 * Math.sin(T0 * (17 + q * 5) + i), h = R * tall * (1.15 - .72 * u * u) * (.5 + q * .62) * f * k * s; flame(x + u * R * .95 * (.75 + .25 * s), y + R * .2, R * (.17 + q * .17) * (.45 + .55 * s), h + R * .2, Math.sin(T0 * 5 + i * 1.7) * R * .16); } g.fill(); }
  g.restore();
}
const lumps = Array.from({ length: 5 }, () => Array.from({ length: 11 }, () => rnd(.76, 1.12)));
function clod(x, y, r, turn, i) { // 울퉁불퉁한 흙덩이
  const n = lumps[i % 5], P = k => n.map((m, j) => [Math.cos(j * TAU / 11) * m * r * k, Math.sin(j * TAU / 11) * m * r * k]); g.save(); g.translate(x, y); g.rotate(turn); poly(P(1.08), '#2f1a0a'); poly(P(1), '#7a4a22'); g.save(); g.translate(-r * .14, -r * .16); poly(P(.74), '#a56a35'); g.translate(-r * .1, -r * .12); poly(P(.4), '#c98f55'); g.restore();
  g.fillStyle = '#4a2a12'; for (let k = 0; k < 5; k++) { const a = k * 1.3 + i; g.beginPath(); g.arc(Math.cos(a) * r * .55, Math.sin(a) * r * .5, r * (.07 + .04 * (k % 2)), 0, TAU); g.fill(); } g.fillStyle = '#5fae45'; for (let k = 0; k < 3; k++) { const a = -2 + k * .35; g.beginPath(); g.ellipse(Math.cos(a) * r, Math.sin(a) * r, r * .05, r * .2, a + TAU / 4, 0, TAU); g.fill(); } g.restore();
}

// ---------- 여럿이 날아가는 공격의 공통 틀 ----------
const many = (n, gap, fly, start, draw, land) => (h, A, B) => { const N = n(h), list = Array.from({ length: N }, (_, i) => ({ i, o: rnd(-.55, .55), q: rnd(-.6, .5), sp: rnd(5, 9) * (i % 2 ? 1 : -1), up: rnd(.7, 1.7), done: 0 })), step = gap(N);
  return run(fly + step * N + 220, (p, t) => { for (const k of list) { const q = (t - k.i * step) / fly; if (q <= 0 || k.done) continue; const a = start(A, B, k), b = body(B), R = B.r, x1 = b.x + k.o * R, y1 = b.y + k.q * R; if (q >= 1) { k.done = 1; B.knock = Math.max(B.knock, .3); land(h, x1, y1, R, k, B); continue; } draw(h, a, { x: x1, y: y1 }, q, R, k); } }); };
const hitAt = (gap, fly, n) => h => fly + gap(n(h)) * Math.max(0, Math.floor(n(h) * .6) - 1), cnt = h => +h.arg || 5, tick = n => Math.min(110, 520 / n);

const FX = {
  burn: { hit: 420, after: 'burn', go: (h, A, B) => run(1250, p => { // 불길이 날아가 악당을 통째로 태운다
    const a = hand(A), b = body(B), R = B.r, dx = b.x - a.x, dy = b.y - a.y, cols = ['#ff3d12', '#ff8a1f', '#ffc93d'];
    if (p < .5) { const e = Math.min(1, p * 3); g.save(); g.lineCap = 'round'; g.globalAlpha = p > .38 ? (.5 - p) / .12 : 1; for (const [w, c] of [[.62, '#e42a08'], [.4, '#ff8a1f'], [.17, '#ffe27a']]) { g.strokeStyle = c; g.beginPath(); for (let i = 0; i <= 20 * e; i++) { const u = i / 20; g[i ? 'lineTo' : 'moveTo'](a.x + dx * u, a.y + dy * u + Math.sin(u * 9 - T.now * 26) * R * .17 * Math.sin(u * Math.PI)); } g.lineWidth = R * w * (.7 + .3 * Math.sin(T.now * 40)); g.stroke(); } g.restore();
      for (let i = 0; i < few(6); i++) puff(a.x + rnd(-8, 8), a.y + rnd(-14, 14), { vx: dx * rnd(1.9, 2.6), vy: dy * rnd(1.9, 2.6) + rnd(-90, 60), r: rnd(.14, .36) * R, life: rnd(.34, .5), col: cols[i % 3], grow: R * .7, kind: 'fire' }); }
    if (p > .3) { const k = lim((p - .3) / .12) * (1 - lim((p - .82) / .18)); blaze(b.x, b.y + R * 1.15, R * 1.15, k, 7, 2.9); for (let i = 0; i < few(3); i++) puff(b.x + rnd(-1, 1) * R, b.y + rnd(-.4, 1) * R, { vy: -R * rnd(1.6, 3.4), vx: rnd(-.5, .5) * R, r: rnd(.03, .08) * R, life: rnd(.5, 1), col: cols[i % 3], kind: 'fire' }); }
  }) },
  dirt: { hit: 640, after: 'mud', go(h, A, B) { const pile = Array.from({ length: 16 }, (_, i) => ({ x: (i % 8 / 7 - .5) * 2.3, y: i > 7 ? .26 : 0, r: rnd(.24, .38), i })); return Promise.all([ // 흙덩이가 쏟아져 발밑에 수북이 쌓인다
    many(() => 9, () => 75, 420, A => hand(A), (h, a, b, q, R, k) => { const x = mix(a.x, b.x, q), y = mix(a.y, b.y, q) - Math.sin(q * Math.PI) * R * k.up; clod(x, y, R * (.2 + k.i % 3 * .07), q * k.sp, k.i); if (!calm) puff(x, y, { r: R * .1, life: .4, col: '#8a5a2a', kind: 'smoke' }); }, (h, x, y, R, k) => { burst(x, y, 9, ['#8a5a2a', '#5c3716', '#c9915a'], R * 3.2, { kind: 'dot', r: R * rnd(.03, .07), g: 1100, life: rnd(.4, .8) }); dust(x, y, R * .4, 3); })(h, A, B),
    run(1500, (p, t) => { const k = lim((t - 420) / 700), out = 1 - lim((p - .86) / .14), R = B.r, y = ground(B); g.save(); g.globalAlpha = out; for (const c of pile) { const e = lim(k * 2.2 - Math.abs(c.x) * .5); if (e > 0) clod(B.x + c.x * R * .62, y + R * .1 - c.y * R - (1 - e) * R * .5, R * c.r * ease(e), c.i, c.i); } g.restore(); })]); } },
  flood: { hit: 560, after: 'wet', go: (h, A, B) => run(1500, p => { // 옆에서 밀려오는 커다란 물결
    const s = dir(A, B), R = B.r, big = h.arg === 'big' ? 1.45 : 1, a = body(A), gy = ground(B) + R * .15, x = mix(a.x - s * R * .6, body(B).x + s * R * 3.4, p < .5 ? p * 1.15 : .575 + (p - .5) * .85), tall = R * 2.3 * big * Math.sin(Math.min(1, p * 3.2) * Math.PI / 2) * (1 - lim((p - .72) / .28)), tail = x - s * R * 5.2; g.save(); g.lineJoin = 'round';
    for (const [k, c, o] of [[1, '#0f6fd0', 0], [.84, '#1f93ee', .35], [.62, '#5cc4ff', .7]]) { const H = tall * k, sw = Math.sin(T.now * 9 + o * 4) * R * .06, gr = g.createLinearGradient(0, gy - R * .35, 0, gy + R * .5); gr.addColorStop(0, c); gr.addColorStop(1, c + '00'); g.globalAlpha = .9; g.fillStyle = gr; g.beginPath(); g.moveTo(x + s * R * .3, gy); g.lineTo(x + s * R * .1, gy + R * .5); g.lineTo(tail, gy + R * .5); g.lineTo(tail, gy); g.quadraticCurveTo(mix(tail, x, .55), gy - H * .28, x - s * R * .55, gy - H * .86 + sw); g.quadraticCurveTo(x - s * R * .05, gy - H * 1.14, x + s * R * .62, gy - H * .82 + sw); g.quadraticCurveTo(x + s * R * .72, gy - H * .5, x + s * R * .36, gy - H * .6); g.quadraticCurveTo(x - s * R * .12, gy - H * .52, x + s * R * .3, gy); g.closePath(); g.fill(); }
    g.lineCap = 'round'; g.strokeStyle = '#ffffff'; for (let i = 0; i < 6; i++) { const u = i / 5; g.globalAlpha = .75; g.lineWidth = R * (.03 + .02 * (i % 2)); g.setLineDash([R * .5, R * .3]); g.lineDashOffset = -T.now * R * 6 * 1; g.beginPath(); g.moveTo(mix(tail, x, .3 + u * .2), gy - tall * (.1 + u * .1)); g.quadraticCurveTo(mix(tail, x, .75), gy - tall * (.26 + u * .3), x - s * R * (.1 + u * .2), gy - tall * (.4 + u * .5)); g.stroke(); } g.restore();
    if (Math.abs(x - body(B).x) < R * 2.4) B.wet = 2.8; if (!calm && tall > R * .4) for (let i = 0; i < 6; i++) puff(x + s * rnd(-.5, .6) * R, gy - tall * rnd(.75, 1.05), { vx: s * rnd(.5, 3.4) * R, vy: rnd(-2.4, .4) * R, g: R * 9, r: rnd(.03, .09) * R, life: rnd(.4, .9), col: i % 2 ? '#ffffff' : '#8bd6ff', kind: i % 3 ? 'drop' : 'snow' });
  }) },
  ice: { hit: 330, after: 'ice', go: (h, A, B) => run(1150, p => { // 얼음 기둥이 솟아 가둔다
    const R = B.r, base = ground(B) + R * .1, out = 1 - lim((p - .82) / .18); for (const i of [-4, 4, -3, 3, -2, 2, -1, 1, 0]) { const n = Math.abs(i), q = ease(lim(p * 4 - n * .22)); if (q <= 0) continue; const x = B.x + i * R * .34, w = R * (.24 - n * .018), tip = base - q * R * (2.4 - n * .36) * (.88 + .12 * Math.sin(i * 7)), lean = i * R * .16 * q; g.save(); g.globalAlpha = .86 * out;
      poly([[x - w, base], [x - w * .8 + lean * .7, mix(base, tip, .72)], [x + lean, tip], [x + w * .1 + lean * .5, mix(base, tip, .5)], [x + w * .1, base]], '#d9f7ff'); poly([[x + w * .1, base], [x + w * .1 + lean * .5, mix(base, tip, .5)], [x + lean, tip], [x + w * .85 + lean * .7, mix(base, tip, .66)], [x + w, base]], '#58b9ea'); poly([[x - w * .55, base], [x - w * .3 + lean * .8, mix(base, tip, .8)], [x - w * .2, base]], '#ffffff'); g.restore(); }
    if (!calm && p < .7) for (let i = 0; i < 3; i++) puff(B.x + rnd(-1.5, 1.5) * R, base - rnd(0, 2.4) * R, { vx: rnd(-40, 40), vy: rnd(-60, 30), r: rnd(.02, .07) * R, life: .8, col: '#ffffff', kind: i ? 'snow' : 'glow' });
  }) },
  night: { hit: 620, go: (h, A, B) => run(1300, p => { // 온 세상이 깜깜해지고 어둠이 벤다
    const k = lim(p * 4.5) * (1 - lim((p - .74) / .26)), b = body(B), R = B.r; g.save(); g.globalAlpha = k * .84; g.fillStyle = '#05030f'; g.fillRect(-40, -40, T.W + 80, T.H + 80); g.fillStyle = '#ffffff'; for (let i = 0; i < 40; i++) { g.globalAlpha = k * (.4 + .6 * Math.abs(Math.sin(T.now * 3 + i))); g.fillRect((i * 173.3) % T.W, (i * 97.7) % (T.H * .6), 2.4, 2.4); } g.restore();
    halo('#7a4dff', b.x, b.y, R * 2, k * .5); for (let i = 0; i < 4; i++) { const q = lim((p - .34 - i * .08) / .13); if (q <= 0 || q >= 1) continue; const t = -.8 + i * 1.7, l = R * 2.3; g.save(); g.translate(b.x, b.y); g.rotate(t); for (const [w, c] of [[.2, '#7a4dff'], [.1, '#d9c8ff'], [.045, '#ffffff']]) { g.fillStyle = c; g.globalAlpha = 1 - q * q; g.beginPath(); g.moveTo(-l * ease(q), 0); g.quadraticCurveTo(0, -R * w * 1.6, l * ease(q), 0); g.quadraticCurveTo(0, R * w * 1.6, -l * ease(q), 0); g.fill(); } g.restore(); }
    if (p > .3 && p < .42) for (const [x, y] of [[-.25, -1], [.12, -1]]) halo('#ff2a2a', B.x + x * R, B.y + y * R, R * .2, 1);
  }) },
  shrink: { hit: 520, after: 'small', go: (h, A, B) => run(1000, p => { // 빛고리가 조여들어 악당이 작아진다
    const b = body(B), R = B.r; g.save(); for (let i = 0; i < 4; i++) { const q = lim(p * 1.7 - i * .2); if (q <= 0 || q >= 1) continue; g.globalAlpha = 1 - q * .4; g.strokeStyle = i % 2 ? h.light : h.color; g.lineWidth = R * .1; g.beginPath(); g.ellipse(b.x, b.y, R * mix(2.3, .3, ease(q)), R * mix(2.3, .3, ease(q)) * .9, 0, 0, TAU); g.stroke(); } g.restore();
    if (!calm && p < .7) for (let i = 0; i < 4; i++) { const t = rnd(0, TAU); puff(b.x + Math.cos(t) * R * 1.9, b.y + Math.sin(t) * R * 1.9, { vx: -Math.cos(t) * R * 4, vy: -Math.sin(t) * R * 4, r: rnd(.04, .1) * R, life: .42, col: i % 2 ? h.light : h.color }); }
  }) },
  toss: { hit: hitAt(tick, 400, cnt), go: many(cnt, tick, 400, A => hand(A), (h, a, b, q, R, k) => { // 여러 개를 던져 맞힌다
    const x = mix(a.x, b.x, q), y = mix(a.y, b.y, q) - Math.sin(q * Math.PI) * R * k.up, z = R * (cnt(h) < 5 ? .95 : .74); halo(h.color, x, y, z * .7, .5); shape(h, x, y, z * (.6 + .4 * Math.min(1, q * 3)), { turn: q * k.sp * .8 }); if (!calm) puff(x, y, { r: R * .16, life: .3, col: h.color });
  }, (h, x, y, R, k) => { burst(x, y, 8, [h.color, h.light, '#ffffff'], R * 3); const s = rnd(-1, 1); run(420, p => shape(h, x + s * R * 1.3 * p, y - Math.sin(p * 2.4) * R * .7 + p * p * R * 1.6, R * .55, { turn: p * k.sp, alpha: 1 - p })); }) },
  shower: { sky: 1, hit: 520, go: many(h => +h.arg || 14, () => 42, 480, (A, B, k) => ({ x: body(B).x + (k.o * 3 - .5) * B.r, y: -40 }), (h, a, b, q, R, k) => { // 하늘에서 쏟아진다
    const e = q * q, x = mix(a.x, b.x, e), y = mix(a.y, b.y, e); if (!calm) puff(x, y, { r: R * .13, life: .35, col: h.light }); shape(h, x, y, R * .52, { turn: q * k.sp * .5 }); }, (h, x, y, R) => burst(x, y, 6, [h.color, h.light], R * 2.6)) },
  ram: { hit: 430, go: (h, A, B) => run(980, p => { // 커다란 마법 형상이 달려가 들이받고 지나간다
    const s = dir(A, B), a = body(A), b = body(B), R = B.r, q = p < .44 ? (p / .44) ** 1.7 : 1, k = lim((p - .5) / .5), z = R * 2.15 * mix(.45, 1, Math.min(1, q * 1.6)) * (1 + k * .25), hop = Math.abs(Math.sin(p * 17)) * R * .13 * (1 - k), aim = '🚀✈️'.includes(h.pic), tilt = aim ? s * .72 : s * -.05 + Math.sin(p * 17) * .05;
    const at = u => [mix(a.x, b.x - s * R * .45, u) + s * R * 2.6 * ease(k) * (k > 0 ? 1 : 0), mix(a.y, b.y, u) - hop], al = 1 - lim((p - .74) / .26); if (!k) for (let i = 3; i > 0; i--) { const u = q - i * .1; if (u > 0) { const [x, y] = at(u); shape(h, x, y, z * (1 - i * .06), { flip: aim ? s : -s, turn: tilt, alpha: .3 - i * .07 }); } }
    const [x, y] = at(q); halo(h.color, x, y, z * .75, .6 * al); shape(h, x, y, z, { flip: aim ? s : -s, turn: tilt, alpha: al, sx: p > .42 && p < .52 ? .86 : 1 }); if (!calm && p < .6) for (let i = 0; i < 3; i++) puff(x - s * z * .35, y + rnd(-.1, .5) * z, { vx: -s * R * rnd(1, 3), vy: rnd(-1, .2) * R, r: rnd(.08, .2) * R, life: .45, col: i ? h.light : '#d8c39a', kind: i ? 'glow' : 'smoke' });
  }) },
  fall: { sky: 1, hit: 400, after: 'flat', go(h, A, B) { let land = 0; return run(1200, p => { // 커다란 것이 하늘에서 떨어져 덮친다
    const b = body(B), R = B.r, z = R * 2.6, q = p < .34 ? (p / .34) ** 2.6 : 1, wob = p > .34 && p < .6 ? Math.sin((p - .34) / .26 * Math.PI * 2) * .1 * (1 - (p - .34) / .26) : 0, y1 = b.y - R * .34, al = 1 - lim((p - .8) / .2), gy = ground(B); g.save(); g.globalAlpha = .45 * q * al; g.fillStyle = '#02161b'; g.beginPath(); g.ellipse(b.x, gy, R * 1.5 * q, R * .24 * q, 0, 0, TAU); g.fill(); g.restore();
    if (q < 1 && !calm) for (let i = 0; i < 3; i++) puff(b.x + rnd(-.9, .9) * R, mix(-z, y1, q) - z * .4, { vy: -R * 2, r: rnd(.05, .14) * R, life: .35, col: i ? h.light : h.color }); shape(h, b.x, mix(-z, y1, q), z, { sx: 1 + wob, sy: 1 - wob, alpha: al }); if (q === 1 && !land) { land = 1; dust(b.x, gy, R, 26); run(420, u => { g.save(); g.globalAlpha = 1 - u; g.strokeStyle = h.light; g.lineWidth = R * .14 * (1 - u); g.beginPath(); g.ellipse(b.x, gy, R * (1 + ease(u) * 2), R * (.2 + ease(u) * .4), 0, 0, TAU); g.stroke(); g.restore(); }); }
  }); } },
  grow: { hit: 380, go: (h, A, B) => run(1250, p => { // 땅에서 쑥쑥 솟아 튕겨 올린다
    const n = cnt(h), R = B.r, y = ground(B) + R * .12, out = lim((p - .82) / .18); if (p > .24 && p < .5) B.knock = Math.max(B.knock, .3); const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => Math.abs(b - (n - 1) / 2) - Math.abs(a - (n - 1) / 2));
    for (const i of order) { const u = n > 1 ? i / (n - 1) - .5 : 0, q = lim(p * 4.2 - Math.abs(u) * 1.5), e = q < 1 ? 1 + 2.4 * (q - 1) ** 3 + 1.4 * (q - 1) ** 2 : 1; if (q <= 0) continue; const z = R * (n < 4 ? 2.1 : 1.65) * (1 - Math.abs(u) * .5) * Math.max(0, e); shape(h, B.x + u * R * 2.7, y - z * .43 + out * R * .8, z, { turn: u * .5 + Math.sin(T.now * 3 + i) * .03, alpha: 1 - out }); }
    if (p < .4 && !calm) for (let i = 0; i < 4; i++) puff(B.x + rnd(-1.4, 1.4) * R, y, { vx: rnd(-90, 90), vy: rnd(-3.4, -1) * R, g: R * 6, r: rnd(.05, .15) * R, col: i ? h.light : '#8a5a2a', kind: i ? 'petal' : 'smoke', life: rnd(.5, .9) });
  }) },
  shine: { sky: 1, hit: 420, after: h => '日陽晝午夏曜'.includes(h.char) ? 'burn' : '', go: (h, A, B) => run(1250, p => { // 머리 위에 떠올라 빛을 쏘아 내린다
    const b = body(B), R = B.r, up = ease(lim(p * 4)), al = 1 - lim((p - .82) / .18), z = R * 1.35 * up, y = Math.max(z * .5 + 6, head(B).y - R * 1.05), k = lim((p - .24) / .1) * (1 - lim((p - .74) / .16)), gy = ground(B); g.save(); g.translate(b.x, y); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 12; i++) { g.save(); g.rotate(i * TAU / 12 + T.now * .7); g.globalAlpha = al * .4 * up; g.fillStyle = h.light; g.beginPath(); g.moveTo(-R * .05, 0); g.lineTo(-R * .16, -R * (1.25 + .15 * Math.sin(T.now * 5 + i * 2))); g.lineTo(R * .16, -R * (1.25 + .15 * Math.sin(T.now * 5 + i * 2))); g.lineTo(R * .05, 0); g.fill(); g.restore(); } g.restore();
    if (k > 0) { g.save(); for (const [w, c, a] of [[1.15, h.color, .45], [.8, h.light, .55], [.4, '#ffffff', .75]]) { g.globalAlpha = a * k; g.fillStyle = c; g.beginPath(); g.moveTo(b.x - R * .2 * w, y); g.lineTo(b.x + R * .2 * w, y); g.lineTo(b.x + R * 1.1 * w, gy); g.quadraticCurveTo(b.x, gy + R * .22 * w, b.x - R * 1.1 * w, gy); g.fill(); } g.restore(); if (!calm) for (let i = 0; i < 3; i++) puff(b.x + rnd(-1, 1) * R, rnd(b.y - R, gy), { vx: rnd(-1.4, 1.4) * R, vy: rnd(-2.6, -.4) * R, r: rnd(.05, .16) * R, col: i ? h.light : h.color }); }
    halo(h.light, b.x, y, z * .95, al * .7); shape(h, b.x, y, z, { alpha: al });
  }) },
  sing: { hit: 470, go: (h, A, B) => run(1150, p => { // 소리 물결에 실려 날아간다
    const a = hand(A), b = body(B), D = Math.hypot(b.x - a.x, b.y - a.y), R = B.r, n = cnt(h); g.save(); g.translate(a.x, a.y); g.rotate(Math.atan2(b.y - a.y, b.x - a.x)); g.lineCap = 'round'; for (let i = 0; i < 8; i++) { const q = lim(p * 2 - i * .13); if (q <= 0 || q >= 1) continue; const d = q * D * 1.1; for (const [w, c] of [[.18, h.color], [.07, '#ffffff']]) { g.globalAlpha = Math.min(1, (1 - q) * 2.5) * .8; g.strokeStyle = c; g.lineWidth = R * w; g.beginPath(); g.arc(d * .42, 0, d * .58 + 8, -.7, .7); g.stroke(); } } g.restore();
    for (let i = 0; i < n; i++) { const q = lim(p * 1.9 - i * .1); if (q <= 0 || q >= 1) continue; shape(h, mix(a.x, b.x, q), mix(a.y, b.y, q) + Math.sin(q * 8 + i * 1.6) * R * .6 * Math.sin(q * Math.PI), R * .72, { turn: Math.sin(q * 9 + i) * .3, alpha: Math.min(1, (1 - q) * 5) }); }
  }) },
  clone: { hit: h => 380 + (cnt(h) - 1) * 80, go(h, A, B) { const n = +h.arg || 1, im = A === T.hero ? T.img.heroAtk || T.img.hero : T.img.foe; if (!im) return run(400, () => {}); // 분신이 달려가 들이받는다
    return run(620 + n * 130, (p, t) => { const s = dir(A, B), b = body(B), R = B.r, z = A.r * (n > 1 ? 1.9 : 2.5), w = z * im.width / im.height; for (let i = 0; i < n; i++) { const q = lim((t - i * 105) / 400); if (q <= 0) continue; const e = q ** 1.8, k = lim((t - i * 105 - 400) / 260); if (k >= 1) continue; const lane = n > 1 ? (i % 3 - 1) * R * .5 : 0;
      for (let j = 2; j >= 0; j--) { const u = Math.max(0, e - j * .1); if (j && (k || !u)) continue; const x = mix(A.x, b.x - s * R * .3, u) + s * k * R * 1.7, y = mix(A.y, b.y + lane, u) - Math.sin(u * Math.PI) * R * .35; if (!j) halo(h.color, x, y, z * .62, .75 * (1 - k)); g.save(); g.globalAlpha = (j ? .22 : .94) * (1 - k); g.translate(x, y); g.rotate(s * .16 * u); g.drawImage(im, -w / 2, -z / 2, w, z); g.restore(); if (!j && !calm) puff(x - s * w * .3, y + rnd(-.3, .4) * z, { vx: -s * R * 2, r: rnd(.06, .18) * R, life: .35, col: i % 2 ? h.light : h.color }); } if (q > .97 && !k) B.knock = Math.max(B.knock, .5); } }); } }
};

// ---------- 맞은 뒤의 모습: 불타기, 흙투성이, 얼음, 감전 ----------
const coats = new Map();
function coat(im, kind) { // 그림에 덧입힐 것을 한 번만 만들어 둔다
  let m = coats.get(im); if (!m) { if (coats.size > 8) coats.delete(coats.keys().next().value); coats.set(im, m = {}); } if (m[kind]) return m[kind];
  const w = im.width >> 1, h = im.height >> 1, [c, x] = sheet(w, h); x.drawImage(im, 0, 0, w, h); x.globalCompositeOperation = 'source-atop';
  if (kind === 'shade') { x.fillStyle = '#04141c'; x.globalAlpha = .5; x.fillRect(0, 0, w, h); }
  if (kind === 'burn') { x.fillStyle = '#120806'; x.globalAlpha = .72; x.fillRect(0, 0, w, h); x.globalAlpha = .9; const gr = x.createLinearGradient(0, h * .3, 0, h); gr.addColorStop(0, '#ff5a1400'); gr.addColorStop(1, '#ff6a14c0'); x.fillStyle = gr; x.fillRect(0, 0, w, h); }
  if (kind === 'ice') { x.globalAlpha = .55; x.fillStyle = '#9fe4ff'; x.fillRect(0, 0, w, h); x.globalAlpha = .75; x.strokeStyle = '#ffffff'; x.lineWidth = w * .012; for (let i = 0; i < 16; i++) { const a = (i * .618 % 1) * w, b = (i * .37 % 1) * h; x.beginPath(); x.moveTo(a, b); x.lineTo(a + w * .12, b + h * .05); x.lineTo(a + w * .09, b + h * .15); x.stroke(); } }
  if (kind === 'mud') { x.clearRect(0, 0, w, h); x.globalCompositeOperation = 'source-over'; for (let i = 0; i < 34; i++) { const a = (i * .618 % 1) * w, b = (.12 + (i * .37 % 1) * .8) * h, r = w * (.035 + .06 * (i * .77 % 1)); for (const [k, col] of [[1.12, '#3a200c'], [1, '#7a4a22'], [.55, '#a56a35']]) { x.fillStyle = col; x.beginPath(); x.ellipse(a - (1 - k) * r * .3, b - (1 - k) * r * .4, r * k, r * k * .78, i, 0, TAU); x.fill(); if (k === 1) x.fillRect(a - r * .16, b, r * .32, r * 1.7); } } x.globalCompositeOperation = 'destination-in'; x.drawImage(im, 0, 0, w, h); }
  return m[kind] = c;
}
const SECS = { burn: 3.4, mud: 4, ice: 3, shock: 1.8, small: 3.2, flat: .5 };
return {
  FX, spirit, coat,
  ready(h) { if (h.pic) spirit(h); },
  hit(B, h) { const f = FX[h.fx]?.after, k = typeof f === 'function' ? f(h) : f || (h.fx === 'bolt' ? 'shock' : h.arg === 'snow' ? 'ice' : ''); if (!k || k === 'wet') return; if (k === 'burn') B.after.ice = B.wet = 0; if (k === 'ice') B.after.burn = 0; B.after[k] = SECS[k]; },
  tick(c, dt) { for (const k in c.after) c.after[k] = Math.max(0, c.after[k] - dt); if (c.wet > 0) c.after.burn = 0; },
  size: c => { const t = c.after.small || 0, k = t > 0 ? Math.min(1, t / .4, (SECS.small - t) / .2 + .1) : 0; return 1 - .52 * lim(k); },
  squash: c => { const t = c.after.flat || 0; return t > 0 ? 1 - .34 * Math.sin(Math.min(1, t / SECS.flat) * Math.PI) : 1; },
  still: c => c.after.ice > 0,             // 얼어 있으면 움직이지 않는다
  behind(c) { const b = body(c), t = c.after.burn || 0; if (t > 0) blaze(b.x, b.y + c.r * 1.1, c.r * 1.05, Math.min(1, t / .8) * .85, 6, 2.5); },
  skin(c, im, draw) { const a = c.after; for (const k of ['burn', 'mud', 'ice']) if (a[k] > 0) { g.save(); g.globalAlpha *= Math.min(1, a[k] / .7) * (k === 'mud' ? 1 : .86); draw(coat(im, k)); g.restore(); } },
  front(c) { const b = body(c), R = c.r, a = c.after;
    if (a.burn > 0) { const k = Math.min(1, a.burn / .8); blaze(b.x - R * .1, b.y + R * 1.12, R * .8, k * .75, 5, 1.1); if (!calm && Math.random() < .5) puff(b.x + rnd(-.8, .8) * R, b.y + rnd(-1.2, .6) * R, { vy: -R * rnd(.8, 1.8), r: rnd(.1, .26) * R, life: rnd(.6, 1.1), col: Math.random() < .5 ? '#20140f' : '#ff8a1f', kind: Math.random() < .5 ? 'smoke' : 'fire', grow: 16 }); }
    if (a.mud > 0 && !calm && Math.random() < .3) puff(b.x + rnd(-.8, .8) * R, b.y + rnd(-.6, .8) * R, { vy: 30, g: 900, r: rnd(.02, .05) * R, life: .6, col: '#7a4a22', kind: 'dot' });
    if (a.ice > 0) { const k = Math.min(1, a.ice / .5); g.save(); g.globalAlpha = .3 * k; for (let i = 0; i < 7; i++) { const t = i * TAU / 7 + .3, x = b.x + Math.cos(t) * R * .7, y = b.y + Math.sin(t) * R * .85, z = R * (.5 + .12 * (i % 3)); poly([[x, y - z], [x + z * .62, y - z * .1], [x + z * .3, y + z * .8], [x - z * .45, y + z * .62], [x - z * .62, y - z * .3]], i % 2 ? '#bff0ff' : '#7fd3f7'); } g.restore(); if (!calm && Math.random() < .25) halo('#ffffff', b.x + rnd(-1, 1) * R, b.y + rnd(-1.2, 1) * R, R * .16, k); }
    if (a.shock > 0 && !calm) { g.save(); g.lineCap = g.lineJoin = 'round'; for (let i = 0; i < 4; i++) { let x = b.x + rnd(-1, 1) * R, y = b.y + rnd(-1.2, .9) * R; const P = [[x, y]]; for (let k = 0; k < 5; k++) P.push([x += rnd(-.28, .28) * R, y += rnd(-.28, .28) * R]); for (const [w, cc] of [[.09, '#ffd21f'], [.035, '#ffffff']]) { g.globalAlpha = Math.min(1, a.shock) * .9; g.strokeStyle = cc; g.lineWidth = R * w; g.beginPath(); P.forEach(([u, v], j) => g[j ? 'lineTo' : 'moveTo'](u, v)); g.stroke(); } } g.restore(); }
  }
};
};

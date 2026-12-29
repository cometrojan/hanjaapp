// 전투 무대: 배경, 캐릭터, 한자 마법 연출을 캔버스에 그린다.
// 캐릭터와 아이템 그림은 data/art.json 에 파일 이름을 적으면 바뀐다.
(() => {
const cv = document.getElementById('stage'), g = cv.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const rnd = (a, b) => a + Math.random() * (b - a), mix = (a, b, t) => a + (b - a) * t, lim = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = p => 1 - (1 - p) ** 3, TAU = Math.PI * 2;
let W = 0, H = 0, dpr = 1, topDpr = 1.75, bg = null, mode = 'home', skin = 'dark', now = 0, last = 0, slow = 0, shake = 0, flash = 0;
let parts = [], anims = [], tops = [], art = {}, img = {}, strokes = {}, gear = { weapon: null, allies: [] }, charge = null, line = [], foeId = '';   // line: 뒤에서 기다리는 악당들
// x, y: 자리, r: 크기, t로 시작하는 값은 옮겨 갈 자리. side: 바라보는 쪽
const actor = side => ({ side, x: 0, y: 0, r: 0, tx: 0, ty: 0, tr: 0, show: 1, hit: 0, knock: 0, sink: 0, away: 0, lunge: 0, wet: 0, after: {} });   // after: 불타기, 흙투성이 같은 상태가 남은 시간
const foe = actor(-1), hero = Object.assign(actor(1), { swing: 0, aura: '#2fb4ff' });
const at = (c, x, y) => ({ x: c.x + x * c.r, y: c.y + y * c.r });
const head = c => c === foe ? at(c, -.12, -1.02) : at(c, 0, -1.2), body = c => c === foe ? at(c, -.05, -.08) : at(c, -.02, -.3), hand = c => c === foe ? at(c, -.97, -.15) : at(c, .92, -1.05);
const ground = c => c.y + c.r * 1.28;

// ---------- 배경 (크기나 악당이 바뀔 때 한 번만 그림) ----------
const PAL = {
  dark: { sky: ['#0b5a68', '#4bb0a9', '#fbe3b0'], sun: '#fff1c9', hills: [['#7cc3ba', '#d9e6c4'], ['#3f938f', '#a9d2bd'], ['#1b626a', '#5fa79f'], ['#0b3f4a', '#176069']], floor: ['#0a3943', '#041d23'] },
  ice: { sky: ['#123a6b', '#4f93c9', '#dff3ff'], sun: '#ffffff', hills: [['#a9cfe6', '#e9f7ff'], ['#6fa6cf', '#cfe8f7'], ['#2f6696', '#8fc0de'], ['#143f6b', '#3a78a8']], floor: ['#103457', '#071a2e'] },
  fire: { sky: ['#3b0f1c', '#b23a24', '#ffd08a'], sun: '#ffe9b0', hills: [['#d77a4f', '#f7c489'], ['#a3432f', '#e59a68'], ['#5e1f22', '#a8503a'], ['#341016', '#6b2a24']], floor: ['#2c0c12', '#14060a'] },
  gold: { sky: ['#14143a', '#574a8c', '#ffdf9a'], sun: '#ffd45e', hills: [['#8f82b5', '#f0d7a8'], ['#5c5190', '#b7a2b4'], ['#2e2a5c', '#6f6398'], ['#17153a', '#3a3468']], floor: ['#121030', '#080716'] },
  rock: { sky: ['#4a2a1a', '#c08a4c', '#ffe9bd'], sun: '#fff3cf', hills: [['#d9b27c', '#f6e2b8'], ['#a97a48', '#dcb98a'], ['#6b4527', '#b18552'], ['#3c2414', '#75502f']], floor: ['#33200f', '#160c05'] },
  swamp: { sky: ['#0c2f22', '#3c8c5a', '#e4f0a8'], sun: '#f4ffc4', hills: [['#86b878', '#dbe9a6'], ['#47885a', '#a4c987'], ['#1d5640', '#5f9a68'], ['#0b3326', '#276048']], floor: ['#0a2a1e', '#04140e'] },
  twin: { sky: ['#1c0d3d', '#7b3fb0', '#ffc9e6'], sun: '#ffe3f4', hills: [['#b98ad0', '#f3cfe6'], ['#7f52a8', '#cb9fd0'], ['#45276f', '#8a5aa8'], ['#231242', '#533078']], floor: ['#1a0c33', '#0a0418'] },
  violet: { sky: ['#160a2e', '#5b2a86', '#ff9fb4'], sun: '#ffd9dc', hills: [['#a06a9e', '#f0b8c4'], ['#6b3b80', '#b9789c'], ['#3b1d58', '#77457f'], ['#1d0d33', '#46265c']], floor: ['#170a2a', '#090312'] },
  honse: { sky: ['#1a1420', '#6e3a3c', '#f2c9a0'], sun: '#ffe2c0', hills: [['#b07a68', '#efcba6'], ['#784845', '#bb8468'], ['#42282f', '#80504a'], ['#20131b', '#4c2f34']], floor: ['#1b1017', '#0a0509'] },
  ghost: { sky: ['#0a1230', '#33508c', '#c6d6f2'], sun: '#f4f8ff', hills: [['#7f95c2', '#d3def2'], ['#4c639a', '#9db1d8'], ['#26386c', '#6076a8'], ['#101d42', '#32467a']], floor: ['#0d1836', '#050a1a'] }
};
const MIST = { dark: '#08181d', ice: '#8fdcff', fire: '#ff7a2a', gold: '#ffd24a', rock: '#a57c4c', swamp: '#5fd06a', twin: '#b06aff', violet: '#8a4dff', honse: '#2a1a1e', mask: '#08181d', ghost: '#dfe9ff', 'imp-blue': '#4fc4e0', 'imp-red': '#ff5a5a' };
function ridge(c, base, amp, seed, [top, bottom]) {
  const step = Math.max(6, W / 160), gr = c.createLinearGradient(0, base - amp, 0, base + amp * 1.3);
  gr.addColorStop(0, top); gr.addColorStop(1, bottom); c.beginPath(); c.moveTo(0, H);
  for (let x = 0; x <= W + step; x += step) {
    const u = x / W * 6 + seed;
    c.lineTo(x, base - (Math.abs(Math.sin(u * .9)) ** 1.6 * .62 + Math.abs(Math.sin(u * 2.3 + seed)) * .26 + Math.sin(u * 9) * .045 + Math.sin(u * 21) * .02) * amp);
  }
  c.lineTo(W, H); c.fillStyle = gr; c.fill();
}
function paintBg() {
  const P = PAL[skin] || PAL.dark, L = place(); bg = document.createElement('canvas'); bg.width = cv.width; bg.height = cv.height;
  const c = bg.getContext('2d'); c.scale(dpr, dpr);
  const sky = c.createLinearGradient(0, 0, 0, H * .75); P.sky.forEach((s, i) => sky.addColorStop([0, .45, 1][i], s)); c.fillStyle = sky; c.fillRect(0, 0, W, H);
  const sx = L.foe[0], sy = L.foe[1] - L.foe[2] * .2, sr = L.foe[2] * 1.75, halo = c.createRadialGradient(sx, sy, sr * .7, sx, sy, sr * 2.2);
  halo.addColorStop(0, P.sun + 'aa'); halo.addColorStop(1, P.sun + '00'); c.fillStyle = halo; c.fillRect(0, 0, W, H);
  c.fillStyle = P.sun; c.beginPath(); c.arc(sx, sy, sr, 0, 7); c.fill();
  [[.66, .34, 1.2], [.74, .3, 3.7], [.83, .27, 5.1], [.95, .2, 8.4]].forEach(([b, a, s], i) => ridge(c, H * b, H * a, s, P.hills[i]));
  const fl = c.createLinearGradient(0, H * .84, 0, H); fl.addColorStop(0, P.floor[0]); fl.addColorStop(1, P.floor[1]);
  c.fillStyle = fl; c.beginPath(); c.moveTo(0, H * .9); c.quadraticCurveTo(W * .5, H * .82, W, H * .9); c.lineTo(W, H); c.lineTo(0, H); c.fill();
}
function place() { // 쓰기판을 뺀 빈 곳에 두 캐릭터를 세운다 → {foe: [x, y, 크기], hero: [...]}
  if (mode === 'home') {
    const tall = H > W * 1.05, m = Math.min(W, H);
    return tall ? { hero: [W * .42, H * .37, Math.min(W * .36, H * .185)], foe: [W * .82, H * .2, m * .15] } : { hero: [W * .6, H * .555, m * .305], foe: [W * .885, H * .3, m * .18] };
  }
  if (mode === 'story') { const tall = H > W, r = tall ? Math.min(W * .21, H * .15) : Math.min(W * .17, H * .235), y = H * (tall ? .37 : .39); return { foe: [W * .73, y, r], hero: [W * .27, y + r * .06, r * .98] }; }   // 이야기 장면: 아래는 대사 칸
  const p = document.getElementById('panel')?.getBoundingClientRect(), top = 92, side = p && p.width && p.left > W * .2 && p.height > H * .55;
  const w = side ? p.left - 6 : W, h = (side ? H : p && p.height ? p.top - 6 : H) - top;
  if (w > h * 1.15) { const r = Math.min(w * .2, h * .37); return { foe: [w * .72, top + h * .5, r], hero: [w * .26, top + h * .52, r * .94] }; }
  const r = Math.min(w * .255, h * .2); return { foe: [w * .66, top + h * .33, r], hero: [w * .27, top + h * .75, r * .84] };
}
function settle(jump) { const L = place(); for (const [c, v] of [[foe, L.foe], [hero, L.hero]]) { [c.tx, c.ty, c.tr] = v; if (jump || !c.r) { c.x = c.tx; c.y = c.ty; c.r = c.tr; } } }
function layout() {
  const w = innerWidth, h = innerHeight; if (!w || !h) return;
  dpr = Math.min(devicePixelRatio || 1, topDpr); W = w; H = h; cv.width = W * dpr; cv.height = H * dpr; settle(true); paintBg();
}

// ---------- 입자 ----------
const sprites = {};
function glow(col) {
  if (sprites[col]) return sprites[col];
  const s = document.createElement('canvas'); s.width = s.height = 64; const c = s.getContext('2d'), r = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, col); r.addColorStop(.35, col + 'b0'); r.addColorStop(1, col + '00'); c.fillStyle = r; c.fillRect(0, 0, 64, 64); return sprites[col] = s;
}
// kind: glow 빛, fire 불(밝은 배경에서도 색이 보임), smoke 연기, drop 물방울, petal 꽃잎과 잎, snow 눈
function puff(x, y, o) { if (parts.length < 460) parts.push({ x, y, vx: 0, vy: 0, g: 0, life: .7, age: 0, r: 14, col: '#ffffff', kind: 'glow', grow: 0, turn: rnd(0, 6), ...o }); }
function burst(x, y, n, cols, sp, o = {}) { for (let i = 0; i < (calm ? n / 4 : n); i++) { const a = rnd(0, TAU), v = rnd(.2, 1) * sp; puff(x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: rnd(6, 26), life: rnd(.35, .95), col: cols[i % cols.length], g: 260, ...o }); } }
function drawPart(p) {
  const k = 1 - p.age / p.life, r = Math.max(.1, p.r + p.grow * p.age);
  if (p.kind === 'glow' || p.kind === 'smoke' || p.kind === 'fire') { g.globalAlpha = p.kind === 'smoke' ? k * .5 : k; g.drawImage(glow(p.col), p.x - r, p.y - r, r * 2, r * 2); return; }
  g.save(); g.globalAlpha = Math.min(1, k * 2.4); g.translate(p.x, p.y); g.fillStyle = p.col;
  if (p.kind === 'drop') { const v = Math.hypot(p.vx, p.vy); g.rotate(Math.atan2(p.vy, p.vx)); g.beginPath(); g.ellipse(0, 0, r * (1 + Math.min(1.6, v / 420)), r * .8, 0, 0, TAU); g.fill(); g.fillStyle = '#ffffff'; g.globalAlpha *= .85; g.beginPath(); g.arc(-r * .2, -r * .25, r * .28, 0, TAU); g.fill(); }
  else if (p.kind === 'petal') { g.rotate(p.turn + p.age * 5); g.scale(1, .45 + .4 * Math.sin(p.age * 9 + p.turn)); g.beginPath(); g.moveTo(-r, 0); g.quadraticCurveTo(0, -r * 1.1, r, 0); g.quadraticCurveTo(0, r * 1.1, -r, 0); g.fill(); }
  else { g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); }
  g.restore();
}
const run = (ms, draw, top) => new Promise(res => (top ? tops : anims).push({ t: 0, ms, draw, res }));   // top: 맨 앞에 그림
const wait = ms => run(ms, () => {});

// ---------- 캐릭터 ----------
function dye(im, col, a) { // 그림의 모양과 명암은 두고 색만 바꾼다
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d');
  x.drawImage(im, 0, 0); x.globalCompositeOperation = 'color'; x.globalAlpha = a; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height);
  x.globalCompositeOperation = 'soft-light'; x.globalAlpha = a * .5; x.fillRect(0, 0, c.width, c.height); x.globalCompositeOperation = 'destination-in'; x.globalAlpha = 1; x.drawImage(im, 0, 0); return c;
}
const drawImg = (im, h) => { const w = h * im.width / im.height; g.drawImage(im, -w / 2, -h / 2, w, h); };
function shadow(c, w, a) { g.save(); g.globalAlpha = a; g.translate(c.x, ground(c)); g.scale(1, .2); g.drawImage(glow('#02161b'), -c.r * w, -c.r * w, c.r * w * 2, c.r * w * 2); g.restore(); }
function drawFoe() {
  if (foe.show <= 0) return; const r = foe.r, bob = calm ? 0 : Math.sin(now * 1.7) * r * .045, c = MIST[foeId] || MIST.dark, stiff = magic.still(foe);
  if (!calm && Math.random() < .6 && foe.show > .5) puff(foe.x + rnd(-.5, .7) * r, foe.y + rnd(.5, 1.25) * r, { vx: rnd(-20, 20), vy: rnd(-70, -25), r: rnd(.14, .34) * r, life: rnd(.8, 1.4), col: c, kind: !['fire', 'violet', 'twin'].includes(foeId) ? 'smoke' : 'glow', grow: 14 });
  drawLine(); shadow(foe, 1.05, .45 * foe.show); magic.behind(foe);
  const x = foe.x + (foe.knock * .34 - foe.lunge * .34) * r + foe.away * W * .6, y = foe.y + (stiff ? 0 : bob) + foe.sink * r * 1.5 + foe.lunge * r * .12, im = foe.hit > .05 && img.foeHit || foe.lunge > .25 && img.foeAtk || img.foe; if (!im) return;
  g.save(); g.translate(x, y); g.rotate(foe.knock * .13 - foe.lunge * .1 + foe.sink * .6); const s = (1 + (calm || stiff ? 0 : Math.sin(now * 2.3) * .012) + foe.lunge * .1) * magic.size(foe), q = magic.squash(foe); if (q < 1) g.translate(0, r * 1.3 * (1 - q)); g.scale(s * (2 - q), s * q); g.globalAlpha = foe.show; drawImg(im, r * 2.7); magic.skin(foe, img.foe, c => drawImg(c, r * 2.7));
  if (foe.wet > 0 && img.foeWet) { g.globalAlpha = foe.show * Math.min(1, foe.wet) * .62; drawImg(img.foeWet, r * 2.7); }
  if (foe.hit > 0) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = foe.hit * .7; g.drawImage(glow('#ffffff'), -1.6 * r, -1.6 * r, 3.2 * r, 3.2 * r); }
  g.restore(); if (foe.show > .5) magic.front(foe);
  if (foe.wet > 0 && !calm && Math.random() < .5) { const h = head(foe); puff(h.x + rnd(-.6, .7) * r, h.y + rnd(.2, 1.3) * r, { vy: 60, g: 700, r: rnd(3, 6), life: .6, col: '#3fb6ff', kind: 'drop' }); }
}
function drawLine() { // 다음 차례를 기다리는 악당들은 뒤에 작고 어둡게 보인다
  if (mode !== 'battle') return; line.forEach((id, i) => { const im = pics[id]?.img; if (!im?.width) return; const r = foe.r, h = r * (1.15 - i * .15), w = h * im.width / im.height, x = foe.tx + r * (.98 - i * .62), y = foe.ty - r * (1 + i * .12) + (calm ? 0 : Math.sin(now * 1.9 + i * 2) * r * .05); g.save(); g.globalAlpha = .92; g.drawImage(magic.coat(im, 'shade'), x - w / 2, y - h / 2, w, h); g.restore(); });
}
const heroTints = {};
const heroTint = (im, col) => { const k = (im.src || '') + col; return heroTints[k] ||= dye(im, col, 1); };
function drawHero() {
  if (!img.hero) return; const r = hero.r, bob = calm ? 0 : Math.sin(now * 2.1 + 1) * r * .022;
  if (gear.allies.length >= 2) drawAlly(0);   // 좌(왼쪽) 부하는 주인공 뒤편 왼쪽에 선다
  shadow(hero, 1, .5); g.save(); g.translate(hero.x, ground(hero) - r * .06); g.scale(1, .24); g.lineWidth = r * .06;
  for (const [k, sp] of [[1.05, .5], [.8, -.8]]) { g.strokeStyle = k > 1 ? hero.aura : '#ffffff'; g.globalAlpha = .8; g.setLineDash([r * .42 * k, r * .16]); g.lineDashOffset = -now * r * sp; g.beginPath(); g.arc(0, 0, r * k, 0, 7); g.stroke(); }
  g.restore(); magic.behind(hero);
  const wIm = gear.weapon && img.heroByWeapon?.[gear.weapon.id];
  const atk = !wIm && hero.swing > .05 && img.heroAtk, im = wIm || atk || img.hero, hs = magic.size(hero) * (wIm ? 1 + Math.max(0, hero.swing) * .05 : 1), hq = magic.squash(hero);
  g.save(); g.translate(hero.x + (Math.max(0, hero.swing) * (wIm ? .32 : .24) - hero.knock * .3) * r, hero.y + bob); g.rotate(hero.swing * (wIm ? .16 : .1) - hero.knock * .14); g.translate(0, r * 1.3 * (1 - hs * hq)); g.scale(hs * (2 - hq), hs * hq); drawImg(im, r * 2.6); if (!atk) magic.skin(hero, im, c => drawImg(c, r * 2.6));
  if (hero.wet > 0) { g.globalAlpha = Math.min(1, hero.wet) * .55; drawImg(heroTint(im, '#1d9bff'), r * 2.6); g.globalAlpha = 1; }
  if (hero.hit > 0) { g.globalAlpha = hero.hit * .8; drawImg(heroTint(im, '#ff1f0a'), r * 2.6); g.globalAlpha = 1; }
  g.restore(); magic.front(hero);
  if (!calm && Math.random() < .3) { const h = hand(hero); puff(h.x + hero.swing * r * .1, h.y, { vy: rnd(-46, -14), vx: rnd(-14, 14), r: rnd(6, 14), col: gear.weapon && !gear.weapon.plain ? gear.weapon.color : hero.aura }); }
}

// ---------- 무기와 부하: 무기는 주인공이 직접 들고, 부하는 좌·우 최대 2명까지 함께 선다 ----------
const medals = {};
function drawDragonGlaive() { // 청룡도 고디테일 아이콘(별도 이미지 전까지 사용)
  const S = 240, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
  x.save(); x.translate(S / 2, S / 2); x.rotate(-Math.PI / 4);
  const gr = x.createRadialGradient(36, 0, 6, 20, 0, 96); gr.addColorStop(0, '#7dffdb88'); gr.addColorStop(.5, '#159a7a44'); gr.addColorStop(1, '#159a7a00'); x.fillStyle = gr; x.fillRect(-120, -120, 240, 240);
  // 붉은 옻칠 자루 + 금색 장식
  const pole = x.createLinearGradient(0, -6, 0, 6); pole.addColorStop(0, '#c83424'); pole.addColorStop(.45, '#8e1b10'); pole.addColorStop(1, '#430904');
  x.fillStyle = pole; x.strokeStyle = '#240705'; x.lineWidth = 2.5; x.beginPath(); x.roundRect(-105, -5.5, 130, 11, 5); x.fill(); x.stroke();
  const gold = x.createLinearGradient(0, -12, 0, 12); gold.addColorStop(0, '#fff2b0'); gold.addColorStop(.45, '#e2ac38'); gold.addColorStop(1, '#7c4d0e');
  x.fillStyle = gold; for (const rx of [-106, -55, 8]) { x.beginPath(); x.roundRect(rx, -7, 10, 14, 3); x.fill(); x.stroke(); }
  x.strokeStyle = '#e2ac38'; x.lineWidth = 4; x.beginPath(); x.arc(-113, 0, 7, 0, TAU); x.stroke();
  // 붉은 술
  x.fillStyle = '#d92f22'; x.beginPath(); x.moveTo(14, 6); x.quadraticCurveTo(22, 26, 6, 36); x.quadraticCurveTo(10, 22, 6, 6); x.fill();
  // 옥빛 청룡도 날
  const blade = x.createLinearGradient(18, -32, 110, 20); blade.addColorStop(0, '#0a4a3f'); blade.addColorStop(.38, '#19a884'); blade.addColorStop(.78, '#7fffe0'); blade.addColorStop(1, '#eafff8');
  x.fillStyle = blade; x.strokeStyle = '#072a24'; x.lineWidth = 3; x.beginPath(); x.moveTo(18, -7); x.quadraticCurveTo(68, -26, 110, -8); x.quadraticCurveTo(96, 18, 56, 22); x.quadraticCurveTo(32, 22, 18, 9); x.closePath(); x.fill(); x.stroke();
  x.strokeStyle = '#d6fff4cc'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(28, 12); x.quadraticCurveTo(68, 18, 104, -5); x.stroke();
  // 금색 용머리 코등이
  x.fillStyle = gold; x.strokeStyle = '#3b2104'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(8, -14); x.quadraticCurveTo(26, -20, 36, -6); x.lineTo(28, 13); x.quadraticCurveTo(16, 18, 8, 12); x.closePath(); x.fill(); x.stroke();
  x.fillStyle = '#48f5ff'; x.beginPath(); x.arc(23, -5, 3, 0, TAU); x.fill();
  x.restore(); return c;
}
function medal(it) {
  if (medals[it.id]) return medals[it.id]; if (it.im) return medals[it.id] = it.im;
  if (it.kind === 'weapon') {
    const wIm = it.id === 'brush' ? img.hero : img.heroByWeapon?.[it.id];
    if (wIm) return medals[it.id] = wIm;
    if (it.id === 'dragon') return medals[it.id] = drawDragonGlaive();
  }
  const s = it.pic && magic.spirit({ pic: it.pic, color: it.color, light: it.light }); if (s) { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 200; if (it.kind === 'ally') { x.translate(200, 0); x.scale(-1, 1); } x.drawImage(s, 28, 28, 200, 200, 0, 0, 200, 200); return medals[it.id] = c; }   // 부하는 악당 쪽(오른쪽)을 본다
  const S = 240, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), m = S / 2;
  const shape = k => { x.beginPath(); if (it.kind === 'ally') x.arc(m, m, m * k, 0, TAU); else for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + TAU / 16; x[i ? 'lineTo' : 'moveTo'](m + Math.cos(a) * m * k * 1.04, m + Math.sin(a) * m * k * 1.04); } x.closePath(); };
  const metal = (...cs) => { const gr = x.createLinearGradient(S * .15, 0, S * .85, S); cs.forEach((v, i) => gr.addColorStop(i / (cs.length - 1), v)); return gr; };
  x.shadowColor = '#000a'; x.shadowBlur = 10; x.shadowOffsetY = 5; shape(.9); x.fillStyle = metal('#fff7d8', '#e0ae3b', '#8f5d13', '#f3cf6b', '#7a4d0e'); x.fill(); x.shadowColor = 'transparent';
  shape(.79); x.fillStyle = metal('#7a4d0e', '#f6dc8d', '#a8731c'); x.fill();
  shape(.73); const gr = x.createRadialGradient(m * .75, m * .6, S * .04, m, m, m * .8); gr.addColorStop(0, it.light); gr.addColorStop(.3, it.color); gr.addColorStop(1, it.dark || '#0b1c24'); x.fillStyle = gr; x.fill();
  x.save(); shape(.73); x.clip(); x.fillStyle = '#ffffff2e'; x.beginPath(); x.ellipse(m * .8, m * .35, m * .9, m * .42, -.35, 0, TAU); x.fill(); x.restore();
  x.font = `900 ${S * .43}px "Han Text",sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = S * .045; x.strokeStyle = '#07161c'; x.fillStyle = '#fff8e2'; x.strokeText(it.face, m, m * 1.03); x.fillText(it.face, m, m * 1.03);
  return medals[it.id] = c;
}
function allySpot(idx, n) { // 1명이면 오른쪽 옆, 2명이면 좌(왼쪽)·우(오른쪽)에 나란히 선다
  if (n <= 1) return at(hero, 1.2, .62);
  return idx === 0 ? { x: Math.max(hero.r * .62, hero.x - hero.r * 1.18), y: hero.y + hero.r * .26 } : { x: hero.x + hero.r * 1.2, y: hero.y + hero.r * .62 };
}
function drawAlly(idx) {
  const n = gear.allies.length, it = gear.allies[idx]; if (!it || it.busy) return;
  const p = allySpot(idx, n), s = hero.r * (n >= 2 ? 1.18 : 1.32), y = p.y + (calm ? 0 : Math.sin(now * 2.4 + idx * 2.3 + 1) * hero.r * .055);
  g.save(); g.globalAlpha = .34; g.translate(p.x, p.y + s * .46); g.scale(1, .2); g.drawImage(glow('#02161b'), -s * .45, -s * .45, s * .9, s * .9); g.restore();
  g.save(); g.globalAlpha = .48; g.globalCompositeOperation = 'lighter'; g.drawImage(glow(it.color), p.x - s * .85, y - s * .85, s * 1.7, s * 1.7); g.restore();
  g.drawImage(medal(it), p.x - s / 2, y - s / 2, s, s);
}
function drawGear() {
  const n = gear.allies.length; if (n === 1) drawAlly(0); else if (n >= 2) drawAlly(1);   // 좌(0)는 drawHero 전에, 우(1)는 drawHero 뒤에 그린다
}
async function fling(k, dmg, onHit) { // 무기는 주인공이 직접 휘둘러 검기를 날리고, 부하는 좌·우 자리에서 달려가 때린다
  if (k === 'weapon') {
    const it = gear.weapon; if (!it) return; const a = hand(hero), b = body(foe), R = foe.r;
    run(180, p => { hero.swing = ease(p) * 1.05; }).then(() => run(260, p => { hero.swing = 1.05 * (1 - p); }));
    await run(260, p => {
      const q = ease(p), x = mix(a.x, b.x, q), y = mix(a.y, b.y, q) - Math.sin(p * Math.PI) * R * .25;
      g.save(); g.translate(x, y); g.rotate(-.25 + q * .35); g.globalAlpha = Math.min(1, (1 - p * .35) * 1.5);
      for (const [sc, col] of [[1.1, it.color], [.78, it.light], [.45, '#ffffff']]) { g.fillStyle = col; g.beginPath(); g.moveTo(0, -R * .95 * sc); g.quadraticCurveTo(R * .85 * sc, 0, 0, R * .95 * sc); g.quadraticCurveTo(R * .42 * sc, 0, 0, -R * .95 * sc); g.fill(); }
      g.restore(); if (!calm) puff(x, y + rnd(-R * .3, R * .3), { r: R * .22, life: .28, col: it.color });
    });
    onHit?.(dmg, k); slash(b, R, it, -1); slash(b, R * .85, it, 1); burst(b.x, b.y, 20, [it.color, it.light, '#ffffff'], R * 3.8); pop(foe, '-' + dmg, .7, .08, .44, it.light);
    run(240, p => { foe.hit = Math.max(foe.hit, (1 - p) * .7); foe.knock = Math.max(foe.knock, Math.sin(p * Math.PI) * .5); }); return;
  }
  const idx = k.includes(':') ? +k.split(':')[1] : 0, n = gear.allies.length, it = gear.allies[idx]; if (!it) return;
  const p0 = allySpot(idx, n), arc = idx === 0 ? -.85 : .75, s = foe.r * 1.42, baseS = hero.r * (n >= 2 ? 1.18 : 1.32), m = medal(it); it.busy = true;
  await run(300, p => { const b = body(foe), q = p * p, x = mix(p0.x, b.x, q), y = mix(p0.y, b.y, q) + arc * Math.sin(p * Math.PI) * foe.r * .7; g.save(); g.translate(x, y); g.rotate(-.32 * Math.sin(p * Math.PI)); g.drawImage(m, -s / 2, -s / 2, s, s); g.restore(); if (!calm) puff(x, y, { r: s * .3, life: .3, col: it.color }); });
  onHit?.(dmg, k); const b = body(foe); slash(b, foe.r, it, idx === 0 ? -1 : 1); burst(b.x, b.y, 16, [it.color, it.light], foe.r * 3.4); pop(foe, '-' + dmg, idx === 0 ? -.65 : .65, .15, .42, it.light); run(240, p => { foe.hit = Math.max(foe.hit, (1 - p) * .7); foe.knock = Math.max(foe.knock, Math.sin(p * Math.PI) * .5); });
  run(360, p => { const q = ease(p), t = allySpot(idx, gear.allies.length), z = mix(s, baseS, q); g.drawImage(m, mix(b.x, t.x, q) - z / 2, mix(b.y, t.y, q) - Math.sin(p * Math.PI) * foe.r * .45 - z / 2, z, z); }).then(() => it.busy = false);
}
const slash = (b, R, h, up = 1) => run(260, p => { g.save(); g.translate(b.x, b.y); g.rotate(-.7 * up); g.globalAlpha = 1 - p * p; for (const [k, c] of [[1, h.color], [.5, '#ffffff']]) { g.fillStyle = c; g.beginPath(); const w = R * .2 * k * (1 - p), l = R * 1.7 * ease(Math.min(1, p * 2.6)); g.moveTo(-l, 0); g.quadraticCurveTo(0, -w * 2, l, 0); g.quadraticCurveTo(0, w, -l, 0); g.fill(); } g.restore(); });

// ---------- 글자 ----------
const paths = {}, path = ch => paths[ch] ||= strokes[ch].strokes.map(s => new Path2D(s));
function glyph(ch, x, y, size, fill, edge, alpha = 1, turn = 0) {
  const p = path(ch), k = size / 1024; g.save(); g.globalAlpha *= alpha; g.translate(x, y); g.rotate(turn); g.translate(-size / 2, 388 * k); g.scale(k, -k);
  g.lineJoin = 'round'; g.lineWidth = 56; g.strokeStyle = edge; p.forEach(q => g.stroke(q)); g.fillStyle = fill; p.forEach(q => g.fill(q)); g.restore();
}
const lens = {};
function drawCharge() { // 악당이 손 위에 한자를 한 획씩 써 나간다. 다 쓰면 공격한다
  if (!charge || foe.show < .9 || mode !== 'battle') return; const { h, q } = charge, r = foe.r, s = r * 1.02, x = Math.max(s * .62 + 4, foe.x - r * 1.06), y = Math.max(92 + s * .62, foe.y - r * .82), P = path(h.char), M = strokes[h.char].medians, hot = q > .75 ? .5 + .5 * Math.sin(now * 14) : 0;
  const L = lens[h.char] ||= M.map(m => m.reduce((l, p, i) => i ? l + Math.hypot(p[0] - m[i - 1][0], p[1] - m[i - 1][1]) : 0, 0)), sum = L.reduce((a, b) => a + b, 0); let left = q * sum;
  g.save(); g.globalAlpha = .82; g.fillStyle = '#0a0d14'; g.beginPath(); g.arc(x, y, s * .6, 0, TAU); g.fill(); g.globalAlpha = 1; g.lineWidth = s * .055; g.strokeStyle = '#3a2530'; g.stroke(); g.strokeStyle = hot > .5 ? '#ffd24a' : '#ff4a2e'; g.lineCap = 'round'; g.beginPath(); g.arc(x, y, s * .6, -TAU / 4, -TAU / 4 + TAU * q); g.stroke();
  const k = s * .86 / 1024; g.translate(x - s * .43, y + 388 * k); g.scale(k, -k);
  P.forEach((p, i) => { g.fillStyle = '#ffffff26'; g.fill(p); if (left <= 0) return; g.fillStyle = g.strokeStyle = '#ff8a5c'; if (left >= L[i]) g.fill(p); else { g.save(); g.clip(p); g.lineWidth = 190; g.lineCap = 'butt'; g.setLineDash([left, 9999]); g.beginPath(); M[i].forEach((m, j) => g[j ? 'lineTo' : 'moveTo'](m[0], m[1])); g.stroke(); g.restore(); } left -= L[i]; });
  g.restore(); label(`${h.hun} ${h.eum}`, x, y + s * .74, s * .25, '#ffd9c9', '#0a0d14');
}
function label(t, x, y, size, fill, back) { g.save(); g.font = `${size}px "Han Display",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = g.measureText(t).width + size * 1.1; g.globalAlpha = .88; g.fillStyle = back; g.beginPath(); g.roundRect(x - w / 2, y - size * .72, w, size * 1.44, size * .5); g.fill(); g.globalAlpha = 1; g.fillStyle = fill; g.fillText(t, x, y + size * .06); g.restore(); }
function pop(c, text, dx, dy, k, col = '#ffffff', ms = 1050) { // 숫자나 글이 튀어 올랐다 사라진다
  return run(ms, p => { const e = ease(Math.min(1, p * 3.4)), h = head(c); g.save(); g.globalAlpha = p > .72 ? (1 - p) / .28 : 1; g.font = `${c.r * k * (.5 + .5 * e)}px "Han Display",sans-serif`; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = c.r * k * .24; g.strokeStyle = '#07222b'; g.fillStyle = col; const x = lim(h.x + dx * c.r, 50, W - 50), y = Math.max(130, h.y + (dy + .35 - p * .55) * c.r); g.strokeText(text, x, y); g.fillText(text, x, y); g.restore(); }, true);
}
const poly = (pts, fill) => { g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); g.fillStyle = fill; g.fill(); };

// ---------- 한자 마법 ----------
// 저마다 go(한자, 쏘는 쪽, 맞는 쪽) 으로 그리고, hit 밀리초 뒤에 맞는다. sky: 글자가 먼저 하늘로 올라간다
const FX = {
  pour: { sky: 1, hit: 300, go(h, A, B) { // 하늘에서 물이 쏟아져 머리를 적시고 양옆으로 갈라져 흐른다
    const R = B.r, rain = h.arg === 'rain', w = R * (h.arg === 'big' ? 1.3 : .9), deep = '#0f6fd0', mid = '#38aefc', pale = '#dcf6ff';
    return run(1700, p => {
      const hd = head(B), y1 = hd.y + R * .1, gy = ground(B), full = lim((p - .17) / .1), dry = lim((p - .8) / .2);
      if (p > .17 && p < .92) B.wet = 2.6;
      g.save(); g.lineCap = 'round';
      const pool = lim((p - .25) / .35) * (1 - dry * .6); if (pool > 0) { g.globalAlpha = .75 * (1 - dry); g.fillStyle = mid; g.beginPath(); g.ellipse(B.x, gy, R * 1.5 * pool, R * .2 * pool, 0, 0, TAU); g.fill(); g.strokeStyle = pale; g.lineWidth = R * .03; for (let i = 0; i < 3; i++) { const q = (now * 1.3 + i / 3) % 1; g.globalAlpha = (1 - q) * (1 - dry); g.beginPath(); g.ellipse(B.x + (i - 1) * R * .5, gy, R * .7 * q, R * .1 * q, 0, 0, TAU); g.stroke(); } }
      if (rain) { // 먹구름과 소나기
        const k = lim(p * 6) * (1 - dry), cy = Math.max(120, hd.y - R * .95); g.strokeStyle = mid;
        for (let i = 0; i < 44; i++) { const u = (i * .618) % 1, q = (now * 2.6 + i * .37) % 1, x = hd.x + (u - .5) * R * 2.9, y = mix(cy, gy, q); g.globalAlpha = k * .9; g.strokeStyle = i % 4 ? mid : pale; g.lineWidth = R * .03; g.beginPath(); g.moveTo(x, y); g.lineTo(x - R * .03, y + R * .3); g.stroke(); }
        for (let i = 0; i < 9; i++) { const x = hd.x + (i - 4) * R * .34, rr = R * (.5 + .16 * Math.sin(i * 2.4)); g.globalAlpha = k * .95; g.drawImage(glow(i % 2 ? '#5b7690' : '#36495e'), x - rr, cy - rr * .8 + Math.sin(now * 3 + i) * 3, rr * 2, rr * 1.5); }
      } else {
        const y = mix(-80, y1, lim(p / .17) ** 2), y0 = mix(-80, y1, dry * dry), edge = (yy, s) => hd.x + s * w * (.5 + .04 * Math.sin(yy * .034 - now * 25 + s * 2) + .03 * Math.sin(yy * .012 - now * 16));
        for (const s of [-1, 1]) if (full > 0 && dry < 1) { // 머리에 부딪혀 갈라진 물
          const X = hd.x + s * R * 1.16 * full, E = mix(hd.y + R * .4, gy, lim((p - .22) / .14)), sw = Math.sin(now * 17 + s) * R * .03, gr = g.createLinearGradient(0, hd.y - R * .3, 0, gy); gr.addColorStop(0, pale); gr.addColorStop(.3, mid); gr.addColorStop(1, deep + '66');
          g.globalAlpha = (1 - dry) * .84; g.fillStyle = gr; g.beginPath(); g.moveTo(hd.x, hd.y - R * .24); g.bezierCurveTo(hd.x + s * R * .8 * full, hd.y - R * .42, X + s * R * .1, hd.y + R * .1, X + s * R * .2 + sw, E); g.lineTo(X - s * R * .2 + sw, E); g.bezierCurveTo(X - s * R * .16, hd.y + R * .5, hd.x + s * R * .5 * full, hd.y + R * .06, hd.x, hd.y + R * .16); g.fill();
          g.strokeStyle = '#ffffff'; for (let i = 0; i < 4; i++) { g.globalAlpha = (1 - dry) * .7; g.lineWidth = R * (.018 + .012 * (i % 3)); g.setLineDash([R * (.3 + i * .1), R * .26]); g.lineDashOffset = -now * R * (9 + i); const o = (i - 1.5) * R * .09; g.beginPath(); g.moveTo(hd.x + s * R * .1, hd.y - R * .16); g.bezierCurveTo(hd.x + s * R * .75 * full, hd.y - R * .28 + o, X + o * s, hd.y + R * .2, X + o + sw, E); g.stroke(); }
        }
        if (y > y0) { // 물기둥
          g.setLineDash([]); const gr = g.createLinearGradient(hd.x - w * .56, 0, hd.x + w * .56, 0); [[0, deep], [.16, mid], [.42, pale], [.6, '#8bd6ff'], [.84, mid], [1, deep]].forEach(([o, c]) => gr.addColorStop(o, c));
          g.globalAlpha = .95; g.fillStyle = gr; g.beginPath(); g.moveTo(edge(y0, -1), y0); for (let yy = y0; yy < y; yy += 14) g.lineTo(edge(yy, -1), yy); g.quadraticCurveTo(hd.x, y + R * .3, edge(y, 1), y); for (let yy = y; yy > y0; yy -= 14) g.lineTo(edge(yy, 1), yy); g.closePath(); g.fill();
          for (let i = 0; i < 11; i++) { const x = hd.x + ((i + .5) / 11 - .5) * w * .94, wh = i % 3; g.strokeStyle = wh ? '#ffffff' : deep; g.globalAlpha = wh ? .8 : .4; g.lineWidth = R * (.018 + .03 * ((i * 7) % 5) / 5); g.setLineDash([R * (.3 + (i % 4) * .24), R * (.18 + (i % 3) * .2)]); g.lineDashOffset = -now * R * (12 + (i % 4) * 2.4); g.beginPath(); g.moveTo(x, y0); g.quadraticCurveTo(x + Math.sin(now * 13 + i) * R * .05, (y0 + y) / 2, x, y); g.stroke(); }
        }
        if (full > 0 && dry < .6) { g.setLineDash([]); g.globalAlpha = .9; for (let i = 0; i < 6; i++) { const a = now * 9 + i * 1.9, rr = R * (.13 + .08 * Math.sin(a)); g.drawImage(glow('#ffffff'), hd.x + (i / 5 - .5) * w * 1.15 - rr, hd.y - R * .06 + Math.sin(a) * R * .05 - rr, rr * 2, rr * 2); } }
      }
      g.restore();
      if (p > .17 && p < .84 && !calm) for (let i = 0; i < (rain ? 2 : 4); i++) puff(hd.x + rnd(-.5, .5) * w, hd.y, { vx: rnd(-1, 1) * R * 3.6, vy: rnd(-3.4, -.8) * R, g: R * 9, r: rnd(.02, .055) * R, life: rnd(.5, .9), col: i % 2 ? mid : '#8bd6ff', kind: 'drop' });
    });
  } },
  stream: { hit: 380, go: (h, A, B) => run(820, p => { // 불길
    const a = hand(A), b = body(B), cols = ['#ff3d12', '#ff8a1f', '#ffc93d'], dx = b.x - a.x, dy = b.y - a.y;
    if (p < .76) for (let i = 0; i < (calm ? 2 : 8); i++) puff(a.x + rnd(-8, 8), a.y + rnd(-14, 14), { vx: dx * rnd(1.9, 2.5), vy: dy * rnd(1.9, 2.5) + rnd(-90, 60), r: rnd(.14, .36) * B.r, life: rnd(.36, .52), col: cols[i % 3], grow: B.r * .7, kind: 'fire' });
    if (p > .4) for (let i = 0; i < (calm ? 1 : 4); i++) puff(b.x + rnd(-.8, .8) * B.r, b.y + rnd(.2, 1.1) * B.r, { vy: -B.r * rnd(1.2, 2.8), r: rnd(.16, .38) * B.r, life: rnd(.3, .6), col: cols[i % 3], grow: -10, kind: 'fire' });
    const q = Math.min(1, p * 1.9); g.save(); g.globalAlpha = p > .75 ? (1 - p) * 4 : 1; g.lineCap = 'round';
    for (const [w, c] of [[.5, '#f0330c'], [.32, '#ff8a1f'], [.13, '#ffe27a']]) { g.strokeStyle = c; g.lineWidth = B.r * w; g.beginPath(); for (let i = 0; i <= 20 * q; i++) { const u = i / 20; g[i ? 'lineTo' : 'moveTo'](a.x + dx * u, a.y + dy * u + Math.sin(u * 9 - now * 24) * B.r * .16 * Math.sin(u * Math.PI)); } g.stroke(); } g.restore();
  }) },
  spikes: { hit: 300, go: (h, A, B) => run(800, p => { // 땅에서 솟는 창
    const R = B.r, base = ground(B) + R * .1, sink = lim((p - .78) / .22);
    for (const i of [-3, 3, -2, 2, -1, 1, 0]) { const n = Math.abs(i), q = ease(lim(p * 3.2 - n * .2)) * (1 - sink); if (q <= 0) continue; const x = B.x + i * R * .4, w = R * (.27 - n * .025), tip = base - q * R * (2.15 - n * .38), lean = i * R * .2 * q;
      poly([[x - w, base], [x + lean, tip], [x + w * .15, base]], h.light); poly([[x + w * .15, base], [x + lean, tip], [x + w, base]], h.color); poly([[x - w * .5, base], [x + lean, tip], [x - w * .15, base]], '#ffffff'); }
    if (p < .4 && !calm) for (let i = 0; i < 3; i++) puff(B.x + rnd(-1.4, 1.4) * R, base, { vx: rnd(-90, 90), vy: rnd(-3, -1) * R, g: R * 6, r: rnd(.06, .18) * R, col: i ? h.light : h.color });
  }) },
  blades: { hit: 330, go: (h, A, B) => run(820, p => { // 초승달 칼날 셋
    const a = hand(A), b = body(B), R = B.r, s = Math.sign(b.x - a.x) || 1;
    for (let i = 0; i < 3; i++) { const q = lim(p * 2.2 - i * .34); if (q <= 0 || q >= 1) continue; const e = q * q * (3 - 2 * q), x = mix(a.x, b.x + s * R * .8, e), y = mix(a.y, b.y, e); g.save(); g.translate(x, y); g.scale(s, 1); g.rotate([-.6, .6, 0][i]); g.globalAlpha = Math.min(1, (1 - q) * 4);
      for (const [k, c] of [[1, h.color], [.86, h.light], [.6, '#ffffff']]) { g.fillStyle = c; g.beginPath(); g.moveTo(0, -R * 1.2 * k); g.quadraticCurveTo(R * .95 * k, 0, 0, R * 1.2 * k); g.quadraticCurveTo(R * .52 * k, 0, 0, -R * 1.2 * k); g.fill(); } g.restore(); if (!calm) puff(x, y + rnd(-1, 1) * R, { vx: -s * 60, r: rnd(.05, .14) * R, col: h.light, life: .4 }); }
  }) },
  rocks: { hit: 430, go(h, A, B) { const rs = Array.from({ length: 7 }, (_, i) => ({ d: i * .07, s: rnd(.2, .42), o: rnd(-.6, .6), sp: rnd(4, 9), n: Array.from({ length: 7 }, () => rnd(.78, 1.05)) }));
    return run(950, p => rs.forEach(k => { const q = lim((p - k.d) * 2.1); if (q <= 0 || q >= 1) return; const a = hand(A), b = body(B), R = B.r * k.s, x = mix(a.x, b.x + k.o * B.r * .6, q), y = mix(a.y, b.y + k.o * B.r, q) - Math.sin(q * Math.PI) * B.r * 1.5; g.save(); g.translate(x, y); g.rotate(q * k.sp); const P = k.n.map((m, i) => [Math.cos(i * TAU / 7) * m * R, Math.sin(i * TAU / 7) * m * R]); poly(P, h.color); poly([P[4], P[5], P[6], P[0], [0, 0]], h.light); poly([P[1], P[2], P[3], [0, 0]], '#00000040'); g.restore(); if (!calm && Math.random() < .5) puff(x, y, { r: R * .4, life: .35, col: h.color, kind: 'smoke' }); })); } },
  beam: { sky: 1, hit: 260, go: (h, A, B) => run(900, p => { // 하늘에서 내리꽂는 빛
    const R = B.r, b = body(B), q = ease(lim(p * 3.4)), f = p > .68 ? (1 - p) / .32 : 1, y = ground(B) * q; g.save(); g.globalAlpha = f * .9;
    for (const [w, c] of [[1.25, h.color], [.85, h.light], [.4, '#ffffff']]) { const ww = w * f * (1 + .05 * Math.sin(now * 40)); g.fillStyle = c; g.beginPath(); g.moveTo(b.x - R * ww * .4, -20); g.lineTo(b.x + R * ww * .4, -20); g.lineTo(b.x + R * ww * .7, y); g.ellipse(b.x, y, R * ww * .7, R * ww * .16, 0, 0, Math.PI); g.fill(); g.globalAlpha = f * .75; } g.restore();
    if (!calm && p < .8) for (let i = 0; i < 3; i++) puff(b.x + rnd(-1, 1) * R, rnd(b.y - R, ground(B)), { vx: rnd(-1.4, 1.4) * R, vy: rnd(-2.6, -.4) * R, r: rnd(.05, .18) * R, col: i ? h.light : h.color });
  }) },
  stamp: { hit: 350, go: (h, A, B) => run(850, p => { // 거대한 글자가 내려찍는다
    const R = B.r, b = body(B), q = p < .41 ? (p / .41) ** 3 : 1, sq = p > .41 && p < .6 ? Math.sin((p - .41) / .19 * Math.PI) * .12 : 0; g.save(); g.translate(b.x, mix(-R * 1.6, b.y, q)); g.scale(1 + sq, 1 - sq); glyph(h.char, 0, 0, R * 2.6, h.color, h.light, p > .76 ? (1 - p) / .24 : 1); g.restore();
    if (q === 1 && p < .6 && !calm) for (let i = 0; i < 5; i++) puff(b.x + rnd(-1.4, 1.4) * R, ground(B), { vx: rnd(-3, 3) * R, vy: rnd(-1.4, 0) * R, r: rnd(.12, .3) * R, col: i % 2 ? h.light : '#e8dcc0', kind: i % 2 ? 'glow' : 'smoke' });
  }) },
  bolt: { sky: 1, hit: 120, go(h, A, B) { let t0 = -1, zs = [], n = 0; // 번개
    const zig = (x0, y0, x1, y1) => { const P = [[x0, y0]], k = 9; for (let i = 1; i < k; i++) P.push([mix(x0, x1, i / k) + rnd(-.22, .22) * B.r, mix(y0, y1, i / k)]); return [...P, [x1, y1]]; };
    return run(900, p => { const b = head(B), R = B.r; if (now - t0 > .085 && p < .72) { t0 = now; zs = [0, 1, 2].map(i => zig(b.x + (i - 1) * R * 1.1 + rnd(-.3, .3) * R, -20, b.x + (i - 1) * R * .3, i === 1 ? ground(B) : b.y + rnd(.2, .8) * R)); if (++n % 4 === 1 && !calm) flash = .3; }
      g.save(); g.lineJoin = 'round'; g.lineCap = 'round'; const f = p > .72 ? (1 - p) / .28 : 1; for (const [w, c, a] of [[.24, h.color, .35], [.1, h.color, 1], [.04, '#ffffff', 1]]) zs.forEach((z, i) => { g.globalAlpha = a * f; g.strokeStyle = c; g.lineWidth = R * w * (i === 1 ? 1.4 : .8); g.beginPath(); z.forEach(([x, y], j) => g[j ? 'lineTo' : 'moveTo'](x, y)); g.stroke(); }); g.restore();
      if (!calm && p < .75) for (let i = 0; i < 3; i++) puff(b.x + rnd(-.9, .9) * R, b.y + rnd(0, 1.8) * R, { vx: rnd(-3, 3) * R, vy: rnd(-3, 1) * R, r: rnd(.04, .12) * R, life: .3, col: h.color }); }); } },
  gust: { hit: 480, go: (h, A, B) => run(1350, p => { // 회오리. 눈, 꽃잎, 나뭇잎이 함께 돈다
    const R = B.r, q = ease(lim(p / .34)), a = hand(A), b = body(B), x = mix(a.x, b.x, q), base = mix(a.y + A.r * .5, ground(B), q), k = lim(p * 5) * (1 - lim((p - .8) / .2)); g.save(); g.lineCap = 'round';
    for (let i = 0; i < 14; i++) { const u = i / 13, rr = R * (.2 + u * 1.1), ph = now * (16 - u * 5) + i * 1.3; g.globalAlpha = k * (.4 + .5 * Math.abs(Math.sin(ph * .5))); g.strokeStyle = ['#ffffff', h.color, h.light][i % 3]; g.lineWidth = R * (.045 + u * .08); g.beginPath(); g.ellipse(x + Math.sin(now * 7 + u * 4) * R * .12, base - u * R * 2.7, rr, rr * .24, 0, ph, ph + 3.7); g.stroke(); } g.restore();
    if (!calm && k > .3) for (let i = 0; i < 4; i++) { const t = rnd(0, TAU), rr = R * rnd(.4, 1.3); puff(x + Math.cos(t) * rr, base - rnd(.1, 2.6) * R, { vx: -Math.sin(t) * R * 4, vy: rnd(-2, -.4) * R, r: R * rnd(.035, .1), life: rnd(.4, .8), col: h.arg === 'snow' ? '#ffffff' : i % 2 ? h.color : h.light, kind: h.arg === 'snow' ? 'snow' : h.arg ? 'petal' : 'glow' }); }
  }) },
  orbs: { hit: h => 330 + (Math.min(16, h.arg) - 1) * Math.min(120, 700 / h.arg), go(h, A, B) { // 숫자만큼 날아가 때린다
    const n = Math.min(16, h.arg), gap = Math.min(120, 700 / h.arg), list = Array.from({ length: n }, (_, i) => ({ s: (i % 2 ? 1 : -1) * rnd(.3, 1.1), done: 0 }));
    return run(330 + gap * n + 160, (p, t) => { const a = hand(A), b = body(B), R = B.r, big = R * (n < 3 ? .3 : n < 11 ? .2 : .14); list.forEach((o, i) => { const q = (t - i * gap) / 330; if (o.done) return;
      if (q >= 1) { o.done = 1; burst(b.x + rnd(-.4, .4) * R, b.y + rnd(-.5, .5) * R, 7, [h.color, h.light], R * 3); B.knock = Math.max(B.knock, .35); if (n > 1 && n < 11) pop(B, String(i + 1), rnd(-.9, .9), rnd(.2, .9), .34, h.light); return; }
      const u = Math.max(0, q), an = i / n * TAU + now * 5, x = q < 0 ? a.x + Math.cos(an) * R * .55 : mix(a.x, b.x, u * u), y = q < 0 ? a.y + Math.sin(an) * R * .55 : mix(a.y, b.y, u * u) + o.s * Math.sin(u * Math.PI) * R; g.drawImage(glow(h.color), x - big * 2, y - big * 2, big * 4, big * 4); g.fillStyle = h.light; g.beginPath(); g.arc(x, y, big * .72, 0, TAU); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x - big * .2, y - big * .22, big * .3, 0, TAU); g.fill(); if (!calm && q > 0) puff(x, y, { r: big, life: .26, col: h.color }); }); }); } },
  arrows: { hit: 400, go(h, A, B) { // 뜻에 맞는 방향에서 날아오는 화살. 지도처럼 위가 북쪽, 오른쪽이 동쪽
    const d = h.arg, R = B.r, one = { E: [1, 0], W: [-1, 0], N: [0, -1], S: [0, 1], R: [1, 0], L: [-1, 0], up: [0, 1], down: [0, -1] }[d], shots = [];
    if (one) for (let i = 0; i < 6; i++) shots.push({ f: one, o: (i - 2.5) * .36, t: (i * 3 % 6) * .035 });
    else if (d === 'in' || d === 'out') for (let i = 0; i < 8; i++) shots.push({ f: [Math.cos(i * TAU / 8), Math.sin(i * TAU / 8)], o: 0, t: 0 });
    else for (let i = 0; i < 4; i++) shots.push({ f: null, o: (i - 1.5) * .3, t: i * .07 });
    const big = h.char === '長' ? 1.7 : 1;
    return run(900, p => { const a = hand(A), b = body(B), th = Math.atan2(a.y - b.y, a.x - b.x) + (d === 'back' ? Math.PI : 0); for (const s of shots) { const q = lim((p - s.t) / .42), f = s.f || [Math.cos(th), Math.sin(th)], D = (s.f ? 3.1 : Math.hypot(a.x - b.x, a.y - b.y) / R) * R, e = d === 'out' ? ease(q) : 1 - q * q, gone = lim((p - .62) / .3); if (q <= 0 || gone >= 1) continue;
      const x = b.x + f[0] * D * e + -f[1] * s.o * R, y = b.y + f[1] * D * e + f[0] * s.o * R; g.save(); g.globalAlpha = 1 - gone; g.translate(x, y); g.rotate(Math.atan2(-f[1], -f[0]) + (d === 'out' ? Math.PI : 0)); g.scale(R * big, R * big); poly([[-.72, -.028], [-.05, -.028], [-.05, .028], [-.72, .028]], '#5a3a20'); poly([[.14, 0], [-.12, -.12], [-.06, 0]], h.light); poly([[.14, 0], [-.12, .12], [-.06, 0]], h.color); poly([[-.78, 0], [-.88, -.1], [-.66, -.1], [-.56, 0], [-.66, .1], [-.88, .1]], h.color); g.restore(); if (!calm && q < 1) puff(x, y, { r: R * .12, life: .25, col: h.color }); } }); } },
  dash: { hit: 400, go: (h, A, B) => run(900, p => { // 글자가 몸으로 들이받는다
    const a = hand(A), b = body(B), R = B.r, s = Math.sign(b.x - a.x) || 1, q = p < .44 ? (p / .44) ** 2.2 : 1, k = p > .44 ? (p - .44) / .56 : 0;
    for (let i = 4; i >= 0; i--) { const u = Math.max(0, q - i * .08), x = mix(a.x, b.x, u) - s * ease(k) * R * 1.3, y = mix(a.y, b.y, u) - Math.sin(k * Math.PI) * R * .8; if (i && (k || !u)) continue; glyph(h.char, x, y, R * 1.5, h.color, h.light, (i ? .14 : 1) * (k > .6 ? (1 - k) / .4 : 1), s * (.14 - k * 2.2)); if (!i && !k && !calm) for (let j = 0; j < 3; j++) puff(x - s * R * .4, y + rnd(-.6, .6) * R, { vx: -s * R * 2, r: rnd(.08, .22) * R, life: .35, col: j ? h.color : h.light }); }
  }) },
  wave: { hit: 420, go: (h, A, B) => run(950, p => { // 퍼져 나가는 소리 물결
    const a = hand(A), b = body(B), D = Math.hypot(b.x - a.x, b.y - a.y); g.save(); g.translate(a.x, a.y); g.rotate(Math.atan2(b.y - a.y, b.x - a.x)); g.lineCap = 'round';
    for (let i = 0; i < 7; i++) { const q = lim(p * 2.1 - i * .15); if (q <= 0 || q >= 1) continue; const d = q * D * 1.1; for (const [w, c] of [[.22, h.color], [.12, h.light], [.04, '#ffffff']]) { g.globalAlpha = Math.min(1, (1 - q) * 2.5); g.strokeStyle = c; g.lineWidth = B.r * w; g.beginPath(); g.arc(d * .42, 0, d * .58 + 8, -.72, .72); g.stroke(); } } g.restore();
  }) }
};

const magic = Magic({ g, rnd, mix, lim, ease, TAU, puff, burst, run, glow, poly, glyph, head, body, hand, ground, calm, img, hero, foe, get now() { return now; }, get W() { return W; }, get H() { return H; } });
Object.assign(FX, magic.FX);

function strike(B, h, dmg, final) {
  const b = body(B); shake = calm ? 0 : final ? 24 : B === hero ? 12 : 7 + Math.min(12, dmg * 1.4);
  burst(b.x, b.y, final ? 110 : 20 + Math.min(50, dmg * 6), h.fx === 'pour' ? ['#8bd6ff', '#38aefc', '#ffffff'] : [h.color, h.light, '#ffffff'], B.r * (final ? 7 : 4.4), h.fx === 'pour' ? { kind: 'drop', r: B.r * .045, g: 900 } : {});
  magic.hit(B, h); run(460, p => { B.hit = 1 - p; B.knock = Math.sin(p * Math.PI); });
  if (!['pour', 'flood'].includes(h.fx)) run(480, p => { g.save(); g.globalAlpha = 1 - p; g.strokeStyle = h.light; g.lineWidth = B.r * .2 * (1 - p); g.beginPath(); g.arc(b.x, b.y, B.r * (.5 + ease(p) * 1.7), 0, 7); g.stroke(); g.restore(); });
  pop(B, '-' + dmg, 0, 0, .62 + Math.min(.5, dmg * .035), B === hero ? '#ff8a6b' : '#ffffff');
}
// by: 'hero' | 'foe', hs: 한자 한 개나 두 개, o: { hits: [글자마다 피해], word: 단어 읽기, extra: [[무기나 부하, 피해]], final, onHit(피해, 종류) }
async function cast(by, hs, o) {
  const A = by === 'hero' ? hero : foe, B = A === hero ? foe : hero, n = hs.length, s = (A === hero ? foe.r * (n > 1 ? 1.35 : 1.75) : foe.r * 1.3), spotOf = i => A === hero ? { x: hero.x + hero.r * .35 + (n > 1 ? (i - .5) * s * 1.02 : 0), y: hero.y - hero.r * 1.55 } : { x: Math.max(s * .5, foe.x - foe.r * 1.06), y: foe.y - foe.r * .85 };
  if (A === hero) hero.aura = hs[0].color; else charge = null; hs.forEach(magic.ready);
  if (o.shout) pop(hero, o.shout + '!', .4, -.35 - (s * .5 + hero.r * .35) / hero.r, n > 1 ? .62 : .4, '#ffe27a', 1500);
  await run(n > 1 ? 620 : 440, p => { const e = ease(lim(p * 1.7)); hs.forEach((h, i) => { const c = spotOf(i); glyph(h.char, c.x, c.y, s * (.45 + e * .55), h.light, h.color); }); if (A === hero) hero.swing = -p * .55; else foe.lunge = -p * .35; });
  const act = A === hero ? 'swing' : 'lunge', from = A[act]; run(200, p => { A[act] = mix(from, .95, ease(p)); }).then(() => run(420, p => { A[act] = .95 * (1 - p); }));
  let done;
  for (let i = 0; i < n; i++) {
    const h = hs[i], F = FX[h.fx], c = spotOf(i), rest = hs.slice(i + 1), to = F.sky ? { x: body(B).x, y: 40 } : hand(A), last = i === n - 1;
    const fly = run(F.sky ? 260 : 150, p => { const q = p * p; glyph(h.char, mix(c.x, to.x, q), mix(c.y, to.y, q) - (F.sky ? Math.sin(p * Math.PI) * 30 : 0), s * mix(1, F.sky ? .5 : .3, q), h.light, h.color, 1 - q * .7); });
    if (rest.length) run(F.sky ? 700 : 560, () => rest.forEach((r, j) => { const k = spotOf(i + 1 + j); glyph(r.char, k.x, k.y, s, r.light, r.color); }));
    await fly; o.onFx?.(h); done = F.go(h, A, B); await wait(typeof F.hit === 'function' ? F.hit(h) : F.hit);
    const end = last && o.final && !o.extra?.length; o.onHit?.(o.hits[i], h); strike(B, h, o.hits[i], end);
    if (!last) await wait(260);
  }
  const more = (o.extra || []).map(([k, d], i) => wait(150 + i * 210).then(() => fling(k, d, o.onHit)));
  await Promise.all(more); if (o.final && more.length) { const b = body(foe); shake = 22; burst(b.x, b.y, 90, ['#ffcf4a', '#ffffff', '#ff7a4a'], foe.r * 6.5); }
  await Promise.race([done, wait(o.final ? 500 : 900)]); await wait(o.final ? 150 : 60);
}
function coins(n, to, tick) { // 악당에게서 코인이 쏟아져 나와 코인 표시로 날아간다
  const b = body(foe), gy = Math.min(H - 20, ground(foe) + 30), list = Array.from({ length: Math.min(34, n) }, (_, i) => ({ x: b.x, y: b.y, vx: rnd(-1.8, 1.8) * foe.r, vy: rnd(-6.4, -3) * foe.r, ph: rnd(0, 6), t: 900 + i * 45, in: 0 })), R = Math.max(13, foe.r * .15); let prev = 0;
  return run(900 + list.length * 45 + 520, (p, t) => { const dt = (t - prev) / 1000; prev = t; for (const c of list) { if (c.in === 2) continue;
    if (t < c.t) { c.vy += foe.r * 13 * dt; c.x += c.vx * dt; c.y += c.vy * dt; if (c.y > gy) { c.y = gy; c.vy *= -.45; c.vx *= .7; } c.x0 = c.x; c.y0 = c.y; } else { const q = lim((t - c.t) / 480), e = q * q; c.x = mix(c.x0, to.x, e); c.y = mix(c.y0, to.y, e) - Math.sin(q * Math.PI) * 60; if (q >= 1) { c.in = 2; tick?.(); burst(to.x, to.y, 5, ['#ffd84a', '#ffffff'], 120, { r: 7 }); continue; } }
    const w = Math.abs(Math.cos(now * 9 + c.ph)) * .85 + .15; g.save(); g.translate(c.x, c.y); g.scale(w, 1); g.fillStyle = '#8f5d13'; g.beginPath(); g.arc(0, R * .12, R, 0, TAU); g.fill(); g.fillStyle = '#ffcf3f'; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill(); g.strokeStyle = '#fff0b0'; g.lineWidth = R * .14; g.beginPath(); g.arc(0, 0, R * .78, 0, TAU); g.stroke(); g.fillStyle = '#a8701a'; g.fillRect(-R * .26, -R * .26, R * .52, R * .52); g.restore(); } }, true);
}

function frame(ts) {
  const gapMs = ts - last, dt = Math.min(.05, gapMs / 1000 || 0); last = ts; now += dt;
  if (gapMs > 26 && gapMs < 200) slow++; else slow = Math.max(0, slow - .4); if (slow > 90 && topDpr > 1) { slow = 0; topDpr = topDpr > 1.3 ? 1.25 : 1; layout(); } // 느린 기기에서는 그림을 조금 거칠게
  const on = !document.hidden && !['cards', 'shop', 'map'].includes(document.body.dataset.screen), k = 1 - .002 ** dt;
  for (const c of [foe, hero]) { c.x += (c.tx - c.x) * k; c.y += (c.ty - c.y) * k; c.r += (c.tr - c.r) * k; if (c.wet > 0) c.wet = Math.max(0, c.wet - dt); magic.tick(c, dt); }
  g.setTransform(1, 0, 0, 1, 0, 0); if (on && bg) g.drawImage(bg, 0, 0);
  shake *= .001 ** dt; g.setTransform(dpr, 0, 0, dpr, rnd(-shake, shake) * dpr, rnd(-shake, shake) * dpr);
  if (on) { for (const p of parts) if (p.kind === 'smoke') drawPart(p); g.globalAlpha = 1; drawFoe(); drawHero(); drawGear(); }
  const step = list => { const next = []; for (const a of list) { a.t += dt * 1000; const p = Math.min(1, a.t / a.ms); g.globalAlpha = 1; a.draw(p, Math.min(a.t, a.ms)); if (p < 1) next.push(a); else a.res(); } return next; };
  const A = anims; anims = []; anims = step(A).concat(anims); if (on) drawCharge();
  parts = parts.filter(p => (p.age += dt) < p.life);
  for (const p of parts) { p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (on && p.kind !== 'smoke') { g.globalCompositeOperation = p.kind === 'glow' ? 'lighter' : 'source-over'; drawPart(p); } }
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; const T = tops; tops = []; tops = step(T).concat(tops);
  if (flash > .01) { g.globalAlpha = flash; g.fillStyle = '#ffffff'; g.fillRect(-40, -40, W + 80, H + 80); flash *= .0004 ** dt; }
  g.globalAlpha = 1; requestAnimationFrame(frame);
}
const load = src => new Promise(r => { if (!src) return r(null); const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
const pics = {};
function dress(s) { // 악당 그림을 바꾼다
  foeId = s; const p = pics[s] || pics.dark; img.foe = p.img?.width ? p.img : pics.dark.img; img.foeHit = p.hit?.width ? p.hit : img.foe; img.foeAtk = p.atk?.width ? p.atk : null; img.foeWet = dye(img.foe, '#1d9bff', 1);
  if (!p.img?.width) p.ready?.then(() => { if (foeId === s && p.img?.width) dress(s); });   // 아직 내려받는 중이면 다 받은 뒤 바꾼다
}
const reset = c => Object.assign(c, { show: 1, hit: 0, knock: 0, sink: 0, away: 0, lunge: 0, wet: 0, after: {} });
const enter = () => run(520, p => { foe.show = p; foe.away = (1 - ease(p)) * .5; });
const api = window.Stage = {
  async init(a, s, items) {
    art = a; strokes = s; const d = pics.dark = {}; [img.hero, img.heroAtk, d.img, d.hit] = await Promise.all([a.hero, a.heroAttack, a.foe, a.foeHit].map(load)); img.heroByWeapon = {}; for (const [id, b] of Object.entries(a.bosses || {})) { const p = pics[id] = {}; p.ready = Promise.all([load(b.img).then(i => p.img = i), load(b.hitImg).then(i => p.hit = i), load(b.atkImg).then(i => p.atk = i)]); } img.heroHurt = dye(img.hero, '#ff1f0a', 1); img.heroWet = dye(img.hero, '#1d9bff', 1);
    await Promise.all([...Object.entries(a.heroWeapons || {}).map(([id, src]) => load(src).then(i => { if (i) { img.heroByWeapon[id] = i; delete medals[id]; } })), ...items.map(it => load(a.items?.[it.id]).then(i => it.im = i)), document.fonts?.load('900 40px "Han Text"', items.map(i => i.face).join('')).catch(() => {})]);
    dress('dark'); layout(); addEventListener('resize', layout); requestAnimationFrame(frame);
  },
  // 악당 이름을 차례대로 준다. 맨 뒤가 우두머리이고, sk 를 주지 않으면 배경도 우두머리를 따른다. alone: 악당 없이 시작
  scene(m, ids = ['dark'], sk, alone) { mode = m; charge = null; line = ids.slice(1); skin = sk || ids[ids.length - 1]; for (const c of [foe, hero]) reset(c); hero.swing = 0; if (ids[0] !== foeId) dress(ids[0]); settle(true); paintBg(); if (alone) foe.show = 0; else if (m !== 'home') return enter(); },
  talk(who) { // 이야기에서 말하는 쪽이 움직인다
    if (pics[who]) { if (who !== foeId || foe.show < .5) { reset(foe); dress(who); enter(); } run(300, p => { foe.lunge = Math.sin(p * Math.PI) * .22; }); } else if (who === 'brush') { const h = hand(hero); burst(h.x, h.y, 16, ['#8bd6ff', '#ffffff'], hero.r * 1.3, { g: 0, r: 9 }); }
  },
  async next(id) { // 쓰러진 악당이 물러나고 다음 악당이 앞으로 나온다
    charge = null; const b = body(foe); for (let i = 0; i < 2; i++) { burst(b.x + rnd(-.6, .6) * foe.r, b.y + rnd(-.6, .6) * foe.r, 34, ['#ffcf4a', '#ffffff', MIST[foeId] || '#ff7a4a'], foe.r * 4.4); foe.hit = 1; shake = calm ? 0 : 8; await wait(120); }
    await run(480, p => { foe.sink = p; foe.show = 1 - p; }); reset(foe); foe.show = 0; line = line.slice(1); await pics[id]?.img?.decode?.().catch(() => {}); dress(id); await enter();
  },
  settle: () => settle(false), cast, coins, medal,
  aura(c) { hero.aura = c; }, after: () => ({ ...foe.after, wet: foe.wet }), gear(w, a) { const list = Array.isArray(a) ? a.filter(Boolean).slice(0, 2) : a ? [a] : []; gear = { weapon: w, allies: list }; for (const i of [w, ...list]) if (i) i.busy = false; },
  charge(h, q) { charge = h ? { h, q } : null; },
  heal(n) { const b = body(hero); burst(b.x, b.y, 26, ['#7dffb0', '#ffffff'], hero.r * 2, { g: -200 }); return pop(hero, '+' + n, 0, 0, .55, '#8dffb4'); },
  block(n) { const b = body(hero); run(520, p => { g.save(); g.globalAlpha = 1 - p; g.strokeStyle = '#8fe3ff'; g.fillStyle = '#8fe3ff33'; g.lineWidth = hero.r * .08; g.beginPath(); g.arc(b.x, b.y, hero.r * (1.1 + p * .2), 0, TAU); g.fill(); g.stroke(); g.restore(); }); return pop(hero, `${n} 막음`, .3, .5, .34, '#bff0ff'); },
  bubble() { const p = document.getElementById('panel').getBoundingClientRect(), right = p.left > W * .2 ? p.left - 12 : W - 12; return { x: Math.max(150, Math.min(foe.tx + foe.tr * .1, right - 140)), y: foe.ty + foe.tr * .72 }; },
  async defeat() { charge = null; for (let i = 0; i < 4; i++) { burst(foe.x + rnd(-1, 1) * foe.r, foe.y + rnd(-1, 1) * foe.r, 30, ['#ffcf4a', '#ffffff', '#ff7a4a'], foe.r * 4); foe.hit = 1; shake = calm ? 0 : 9; await wait(150); } foe.hit = .2; await run(850, p => { foe.sink = p; foe.show = 1 - p; }); foe.show = 0; },
  async beaten() { charge = null; run(500, p => { foe.lunge = Math.sin(p * Math.PI) * .6; }); await run(700, p => { hero.knock = ease(p) * .8; }); }
};
})();

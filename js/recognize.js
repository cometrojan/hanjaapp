// 손글씨 알아보기: 삐뚤빼뚤한 글씨 22만 개로 학습한 작은 신경망이 후보를 고르고, 획 하나하나를 견주어 가장 가까운 글자를 정한다.
// 좌표는 [x, y], y는 아래로 갈수록 커진다. 크기와 위치는 상관없다. 인터넷 없이 기기 안에서만 돈다.
(root => {
const K = 12, N = 56;                      // 획마다 찍는 점 수, 글자 전체에 찍는 점 수
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const length = s => { let l = 0; for (let i = 1; i < s.length; i++) l += dist(s[i - 1], s[i]); return l; };
function resample(s, k) {
  const L = length(s); if (s.length < 2 || L < 1e-9) return Array.from({ length: k }, () => [s[0][0], s[0][1]]);
  const out = [s[0]], step = L / (k - 1); let need = step, i = 1, a = s[0];
  while (out.length < k - 1 && i < s.length) {
    const d = dist(a, s[i]);
    if (d && d >= need) { const t = need / d; a = [a[0] + (s[i][0] - a[0]) * t, a[1] + (s[i][1] - a[1]) * t]; out.push(a); need = step; }
    else { need -= d; a = s[i++]; }                      // 같은 점이 이어지면(d = 0) 0÷0 이 되지 않게 건너뛴다
  }
  while (out.length < k) out.push(s[s.length - 1]);
  return out;
}
function norm(strokes) { // 글자를 감싸는 네모를 같은 크기로 맞춘다. 一 처럼 납작한 글자는 납작한 채로 둔다
  let a = 1e9, b = 1e9, c = -1e9, d = -1e9;
  for (const s of strokes) for (const [x, y] of s) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); }
  const w = c - a, h = d - b, L = Math.max(w, h, 1e-6), sx = 1 / Math.max(w, L * .5), sy = 1 / Math.max(h, L * .5), cx = (a + c) / 2, cy = (b + d) / 2;
  return strokes.map(s => s.map(([x, y]) => [(x - cx) * sx, (y - cy) * sy]));
}
function cloud(strokes) { // [x, y, 방향x, 방향y] 점 구름
  const len = strokes.map(s => length(s) + .06), T = len.reduce((p, q) => p + q, 0), out = [];
  strokes.forEach((s, i) => { const k = Math.max(3, Math.round(N * len[i] / T)), r = resample(s, k); for (let j = 0; j < k; j++) { const p = r[Math.max(0, j - 1)], q = r[Math.min(k - 1, j + 1)], l = dist(p, q) || 1; out.push([r[j][0], r[j][1], (q[0] - p[0]) / l, (q[1] - p[1]) / l]); } });
  return out;
}
function near(A, B) { // A의 점마다 B에서 가장 가까운 점까지의 거리(방향이 다르면 멀게 본다)의 평균
  let sum = 0;
  for (const p of A) { let m = 1e9; for (const q of B) { const dx = p[0] - q[0], dy = p[1] - q[1], c = p[2] * q[2] + p[3] * q[3], v = dx * dx + dy * dy + .035 * (1 - c * c); if (v < m) m = v; } sum += Math.sqrt(m); }
  return sum / A.length;
}
const pair = (a, b) => { let f = 0, r = 0; for (let i = 0; i < K; i++) { f += dist(a[i], b[i]); r += dist(a[i], b[K - 1 - i]); } return Math.min(f, r + K * .05) / K; };
const prep = strokes => { const s = norm(strokes), c = cloud(s); return { raw: s, s: s.map(x => resample(x, K)), c, n: s.length }; };

function inOrder(U, T) { let c = 0; for (let i = 0; i < T.n; i++) c += pair(U.s[i], T.s[i]); return c / T.n; }
function anyOrder(U, T) { // 획순이 틀려도 짝을 바꿔 가며 가장 잘 맞는 짝짓기를 찾는다
  const n = T.n, m = U.s.map(u => T.s.map(t => pair(u, t))), p = Array.from({ length: n }, (_, i) => i);
  for (let go = true, k = 0; go && k < 12; k++) { go = false; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (m[i][p[j]] + m[j][p[i]] < m[i][p[i]] + m[j][p[j]] - 1e-6) { [p[i], p[j]] = [p[j], p[i]]; go = true; } }
  return p.reduce((c, q, i) => c + m[i][q], 0) / n;
}
function joined(U, T) { // 획수가 다를 때: 두 획을 이어 쓰거나 한 획을 나눠 쓴 경우를 견준다
  const m = U.n, n = T.n, D = Array.from({ length: m + 1 }, () => Array(n + 1).fill(1e9)), two = (S, i) => resample([...S.raw[i], ...S.raw[i + 1]], K); D[0][0] = 0;
  for (let i = 0; i <= m; i++) for (let j = 0; j <= n; j++) { const d = D[i][j]; if (d > 1e8) continue;
    if (i < m && j < n) D[i + 1][j + 1] = Math.min(D[i + 1][j + 1], d + pair(U.s[i], T.s[j]));
    if (i + 1 < m && j < n) D[i + 2][j + 1] = Math.min(D[i + 2][j + 1], d + pair(two(U, i), T.s[j]) + .06);
    if (i < m && j + 1 < n) D[i + 1][j + 2] = Math.min(D[i + 1][j + 2], d + pair(U.s[i], two(T, j)) + .06); }
  return D[m][n] / Math.max(m, n);
}

// ---------- 학습한 작은 신경망(data/recog.json)에 넣을 값 ----------
const GR = 8, DIM = GR * GR * 10 + 12;     // 8x8 칸마다 여덟 방향의 획 길이, 획의 시작점과 끝점, 획수
function feature(strokes) {
  const st = strokes.map(s => { const n = Math.max(4, Math.min(24, Math.ceil(s.length * .8))); return resample(s.length > 1 ? s : [s[0], s[0]], n); });
  let W = 0, mx = 0, my = 0, xx = 0, yy = 0; const seg = [];
  for (const s of st) for (let i = 1; i < s.length; i++) { const dx = s[i][0] - s[i - 1][0], dy = s[i][1] - s[i - 1][1], l = Math.hypot(dx, dy) + 1e-6, x = (s[i][0] + s[i - 1][0]) / 2, y = (s[i][1] + s[i - 1][1]) / 2; seg.push([x, y, dx / l, dy / l, l]); W += l; mx += x * l; my += y * l; }
  mx /= W; my /= W; for (const [x, y, , , l] of seg) { xx += (x - mx) ** 2 * l; yy += (y - my) ** 2 * l; }
  const vx = Math.sqrt(xx / W), vy = Math.sqrt(yy / W), m = Math.max(vx, vy, 1e-6), kx = 1 / (4.4 * Math.max(vx, m * .42)), ky = 1 / (4.4 * Math.max(vy, m * .42)), f = new Float32Array(DIM);
  const put = (x, y, ch, w) => { const u = Math.max(0, Math.min(GR - 1.001, ((x - mx) * kx + .5) * GR - .5)), v = Math.max(0, Math.min(GR - 1.001, ((y - my) * ky + .5) * GR - .5)), i = u | 0, j = v | 0, a = u - i, b = v - j, o = ch * GR * GR; f[o + j * GR + i] += w * (1 - a) * (1 - b); f[o + j * GR + i + 1] += w * a * (1 - b); f[o + (j + 1) * GR + i] += w * (1 - a) * b; f[o + (j + 1) * GR + i + 1] += w * a * b; };
  const k = (kx + ky) / 2 * GR * .8; for (const [x, y, dx, dy, l] of seg) { const d = ((Math.atan2(dy, dx) / Math.PI * 4) + 8) % 8, i = d | 0, a = d - i; put(x, y, i % 8, l * k * (1 - a)); put(x, y, (i + 1) % 8, l * k * a); }
  for (const s of st) { put(s[0][0], s[0][1], 8, .7); put(s[s.length - 1][0], s[s.length - 1][1], 9, .7); }
  for (let i = 0; i < DIM - 12; i++) f[i] = Math.sqrt(f[i]); for (let i = 0; i < 12; i++) f[DIM - 12 + i] = Math.exp(-(((st.length - 1) * (st.length < 8 ? 1 : .5) + (st.length < 8 ? 0 : 3.5) - i) ** 2) / 1.6);
  return f;
}

let DB = [], NET = null;
function unpack(s) { const b = typeof atob === 'function' ? Uint8Array.from(atob(s), c => c.charCodeAt(0)) : Buffer.from(s, 'base64'); return new Int8Array(b.buffer, b.byteOffset, b.length); }
function think(f) { // 신경망: 글자마다 그럴듯한 정도(로그 확률)
  const { hid, out, mean, w1, w2, b1, b2 } = NET, h = new Float32Array(hid), z = new Float32Array(out);
  h.set(b1); for (let i = 0; i < DIM; i++) { const v = f[i] - mean[i]; if (v) for (let j = 0, o = i * hid; j < hid; j++) h[j] += v * w1[o + j]; }
  z.set(b2); for (let i = 0; i < hid; i++) { const v = h[i]; if (v > 0) for (let j = 0, o = i * out; j < out; j++) z[j] += v * w2[o + j]; }
  return z;
}
// ---------- 정해진 획 하나를 채점 ----------
// u: 아이가 그은 획, meds: 글자의 모든 획(둘 다 쓰기판 크기를 1로 본 좌표), i: 지금 그을 차례. → 'ok' | 'back'(반대 방향) | 'no'
function closeness(u, m) { // 자리는 조금 어긋나도 되고, 크기와 기울기와 모양을 본다. 작을수록 비슷하다
  const cut = m.length > 3 && length(m.slice(-2)) < length(m) * .28 ? [m, m.slice(0, -1)] : [m]; let best = 9;   // 끝의 갈고리는 없어도 된다
  for (const t of cut) { const a = resample(u, K), b = resample(t, K), mid = s => [s.reduce((p, q) => p + q[0], 0) / K, s.reduce((p, q) => p + q[1], 0) / K], [ax, ay] = mid(a), [bx, by] = mid(b), la = length(u) + .03, lb = length(t) + .03, off = Math.hypot(ax - bx, ay - by), k = lb / la; let shape = 0;
    for (let j = 0; j < K; j++) shape += Math.hypot((a[j][0] - ax) * k - (b[j][0] - bx), (a[j][1] - ay) * k - (b[j][1] - by)); shape /= K * lb; best = Math.min(best, shape * 1.5 + Math.max(0, off - .05) * 1.2 + Math.abs(Math.log(k)) * .13); }
  return best;
}
function judge(u, meds, i, easy = 1) {
  if (length(u) < .012) u = [u[0], [u[0][0] + .01, u[0][1] + .012]]; const c = closeness(u, meds[i]), r = closeness([...u].reverse(), meds[i]); if (r < c - .12 && r < .5) return 'back';
  if (c > (.5 + (i ? 0 : .08)) * easy) return 'no'; for (let j = i + 1; j < meds.length; j++) if (closeness(u, meds[j]) < c - Math.max(.11, c * .36)) return 'no'; return 'ok';   // 다른 획에 훨씬 가까우면 순서가 틀린 것
}

const span = st => { const x = st.flat().map(p => p[0]), y = st.flat().map(p => p[1]); return Math.max(Math.max(...x) - Math.min(...x), Math.max(...y) - Math.min(...y)); };
function wipe(st) { const l = st.map(length), top = Math.max(...l), L = span(st.filter((_, i) => l[i] > top * .25)), out = st.filter((_, i) => l[i] > L * .05); return out.length ? out : st; }   // 글자 크기에 견주어 아주 작은 점을 뺀다
const turn = (st, d) => { const c = Math.cos(d), s = Math.sin(d); return st.map(q => q.map(([x, y]) => [x * c - y * s, x * s + y * c])); };
const TILT = [.17, -.17, .32, -.32];
const flat = s => { const a = s[0], b = s[s.length - 1], w = Math.abs(b[0] - a[0]), h = Math.abs(b[1] - a[1]); return w > 0 && h < w * .85 && Math.hypot(w, h) > length(s) * .75; };

const api = {
  judge, closeness, feature, DIM, SURE: .35, FAR: .2, TIGHT: .16,        // 이만큼 그럴듯하고 모양도 FAR 안으로 비슷하면 그 글자로 본다
  build(strokes, prior = () => 0) { // {글자: {medians, alt}}, 중심선은 y가 위로 커지는 좌표. prior: 자주 쓸 글자일수록 큰 값
    DB = {}; for (const [char, d] of Object.entries(strokes)) DB[char] = { prior: prior(char), forms: [d.medians, ...(d.alt || [])].map(m => prep(m.map(s => s.map(([x, y]) => [x, -y])))) };
    return Object.keys(DB).length;
  },
  load(m) { // data/recog.json
    const n = m.hid, chars = [...m.chars], out = chars.length + 1, big = (s, k, c) => { const q = unpack(s), w = new Float32Array(q.length); for (let i = 0; i < q.length; i++) w[i] = q[i] * k[i % c]; return w; };
    NET = { hid: n, out, chars, mean: m.mean, w1: big(m.w1, m.s1, n), w2: big(m.w2, m.s2, out), b1: m.b1, b2: m.b2 };
  },
  fit(U, char) { // 획 하나하나를 견준 거리와 획순
    let best = null; for (const T of DB[char].forms) { const gap = Math.abs(T.n - U.n); let st, order = false;
      if (!gap) { const a = inOrder(U, T), b = T.n > 1 ? anyOrder(U, T) : a; order = a < b + .03; st = Math.min(a, b + .012); } else st = gap > 3 ? .5 : joined(U, T);
      const ch = (near(U.c, T.c) + near(T.c, U.c)) / 2 + gap * .012, cost = Math.min(.5 * ch + .5 * st, ch * 1.12 + .03); if (!best || cost < best.cost) best = { cost, order }; }
    return best;
  },
  MIX: 24,
  read(strokes) { // 화면에서 쓰는 결과: {best, sure, p, list: [{char, p, cost, order}]}
    if (!strokes.length || !NET) return { list: [], best: null, sure: false, p: 0 };
    let r = api.look(strokes); const clean = wipe(strokes), better = (q, by, most = api.FAR, p = 0) => { if (q.sure && q.best.cost < most && q.p > p && (!r.sure || q.best.cost < r.best.cost - by)) r = q; };
    if (clean.length < strokes.length) better(api.look(clean), .04);          // 손이 스쳐 찍힌 점을 빼고도 읽어 본다
    if (clean.length > 1 && (!r.sure || r.best.cost > .13)) for (const d of TILT) better(api.look(turn(clean, d)), .03, api.TIGHT, .7);   // 종이를 돌려 놓고 쓴 듯 기운 글씨는 바로 세워 본다
    return r;
  },
  look(strokes) { // 한 번 읽기
    const st = strokes.map(s => s.length > 1 ? s : [s[0], s[0]]), z = think(feature(st)), U = prep(st), m = Math.max(...z), none = z[NET.out - 1] - m;
    const l = NET.chars.map((char, i) => ({ char, s: z[i] - m + (DB[char]?.prior || 0) })).sort((a, b) => b.s - a.s).slice(0, 10).map(x => ({ ...x, ...api.fit(U, x.char) })); for (const x of l) { if (!(x.cost < 9)) x.cost = 9; x.s -= api.MIX * x.cost; }
    if (st.length === 1) for (const x of l) if (x.char === '一' && flat(st[0])) { x.s += 40; x.cost = Math.min(x.cost, .1); } else if (Math.hypot(st[0][0][0] - st[0].at(-1)[0], st[0][0][1] - st[0].at(-1)[1]) > length(st[0]) * .9) x.cost += .2;   // 옆으로 그은 획 하나는 기울어도 一
    l.sort((a, b) => b.s - a.s); const top = l[0].s, t = l.map(x => Math.exp(x.s - top)), sum = t.reduce((a, b) => a + b, 0) + Math.exp(Math.min(50, none - api.MIX * .16 - top)); l.forEach((x, i) => x.p = t[i] / sum);
    return { list: l.slice(0, 5), best: l[0], sure: l[0].p > api.SURE && l[0].cost < api.FAR, p: l[0].p };
  }
};
root.Recognizer = api; if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);

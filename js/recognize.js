// 손글씨 알아보기: 아이가 쓴 획들을 한자마다의 획 중심선과 견주어 가장 가까운 글자를 찾는다.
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
    if (d >= need) { const t = need / d; a = [a[0] + (s[i][0] - a[0]) * t, a[1] + (s[i][1] - a[1]) * t]; out.push(a); need = step; }
    else { need -= d; a = s[i++]; }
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
const G = 6;                              // 글자를 6x6 칸으로 나눠 먹의 양과 방향을 어림한 값. 후보를 빠르게 추릴 때만 쓴다
function rough(c) {
  const f = new Float32Array(G * G * 3);
  for (const [x, y, dx, dy] of c) { const u = Math.max(0, Math.min(G - 1.001, (x + .5) * G - .5)), v = Math.max(0, Math.min(G - 1.001, (y + .5) * G - .5)), i = u | 0, j = v | 0, a = u - i, b = v - j, c2 = dx * dx - dy * dy, s2 = 2 * dx * dy;
    for (const [p, q, w] of [[i, j, (1 - a) * (1 - b)], [i + 1, j, a * (1 - b)], [i, j + 1, (1 - a) * b], [i + 1, j + 1, a * b]]) { const k = (Math.min(G - 1, q) * G + Math.min(G - 1, p)) * 3; f[k] += w; f[k + 1] += w * c2 * .8; f[k + 2] += w * s2 * .8; } }
  let n = 0; for (const x of f) n += x * x; n = Math.sqrt(n) || 1; return f.map(x => x / n);
}
const pair = (a, b) => { let f = 0, r = 0; for (let i = 0; i < K; i++) { f += dist(a[i], b[i]); r += dist(a[i], b[K - 1 - i]); } return Math.min(f, r + K * .05) / K; };
const prep = strokes => { const s = norm(strokes), c = cloud(s); return { raw: s, s: s.map(x => resample(x, K)), c, f: rough(c), n: s.length }; };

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

let DB = [];
const api = {
  OK: .15, SURE: .1, MARGIN: .012,         // OK보다 가까우면 알아본 것, SURE보다 가깝고 둘째 후보와 MARGIN만큼 떨어지면 확실한 것
  build(strokes, bias = () => 0) { // {글자: {medians, alt}}, 중심선은 y가 위로 커지는 좌표. bias: 어려운 글자일수록 살짝 불리하게
    DB = Object.entries(strokes).flatMap(([char, d]) => [d.medians, ...(d.alt || [])].map(m => ({ char, bias: bias(char), ...prep(m.map(s => s.map(([x, y]) => [x, -y]))) })));
    return DB.length;
  },
  match(strokes, top = 5) { // → [{char, cost, order}] 가까운 순서. order: 획순까지 맞았는지
    const U = prep(strokes.map(s => s.length > 1 ? s : [s[0], s[0]])), first = [], pool = [];
    for (const T of DB) { const gap = Math.abs(T.n - U.n); if (gap > Math.max(1, Math.round(T.n * .25))) continue; let d = 0; for (let i = 0; i < T.f.length; i++) d += T.f[i] * U.f[i]; pool.push({ T, gap, d }); }
    pool.sort((a, b) => b.d - a.d);
    for (const { T, gap } of pool.slice(0, 48)) { first.push({ T, gap, ch: (near(U.c, T.c) + near(T.c, U.c)) / 2 + gap * .012 }); }
    first.sort((a, b) => a.ch - b.ch); const best = {};
    for (const { T, gap, ch } of first.slice(0, 14)) {
      let st, order = false;
      if (!gap) { const a = inOrder(U, T), b = T.n > 1 ? anyOrder(U, T) : a; order = a < b + .03; st = Math.min(a, b + .012); }
      else st = joined(U, T);
      const cost = Math.min(.5 * ch + .5 * st, ch * 1.12 + .03) + T.bias;
      if (!best[T.char] || cost < best[T.char].cost) best[T.char] = { char: T.char, cost, order };
    }
    return Object.values(best).sort((a, b) => a.cost - b.cost).slice(0, top);
  },
  read(strokes) { // 화면에서 쓰는 결과: {best, sure, list}
    const list = strokes.length ? api.match(strokes) : [], b = list[0], ok = !!b && b.cost < api.OK;
    return { list, best: ok ? b : null, sure: ok && b.cost < api.SURE && (!list[1] || list[1].cost - b.cost > api.MARGIN) };
  }
};
root.Recognizer = api; if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);

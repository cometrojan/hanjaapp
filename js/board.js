// 쓰기판. 두 가지로 쓴다: 정해진 한자를 획순대로 채점(quiz), 아무 한자나 자유롭게 쓰기(free)
(() => {
const NS = 'http://www.w3.org/2000/svg', INK = '#10262b';
let penSeen = false;                       // 펜을 한 번이라도 쓰면 손바닥 터치를 무시한다
const STILL = .02, SLIP = .06, TAP = 260, REST = 600;  // 판의 2%도 안 움직이면 가만히 있는 손, 6%까지는 손바닥이 미끄러진 것일 수 있다. 톡 찍는 시간, 올려놓은 시간(1000분의 1초)
const palm = e => e.pointerType === 'touch' && Math.max(e.width || 0, e.height || 0) > 70;
class Board {
  constructor(el, strokes, penOnly = () => false) {
    this.el = el; this.data = strokes; this.mode = 'off'; this.strokes = []; this.onStroke = null;
    el.innerHTML = `<svg class="grid" viewBox="0 0 100 100"><g fill="none" stroke="#eebfb4" stroke-width=".5" stroke-dasharray="2 1.6"><path d="M50 4V96M4 50H96M6 6 94 94M94 6 6 94"/></g><rect x="3" y="3" width="94" height="94" rx="4" fill="none" stroke="#e23a26" stroke-width=".8"/></svg><svg class="faint"><g></g></svg><div class="ink"></div><canvas class="freeink"></canvas><div class="pad"></div>`;
    this.faint = el.querySelector('.faint g'); this.ink = el.querySelector('.ink'); this.cv = el.querySelector('.freeink'); const pad = el.querySelector('.pad');
    let id = null; const side = new Map(), pt = e => { const b = pad.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top, t: e.timeStamp }; };
    pad.addEventListener('pointerdown', e => {
      if (e.pointerType === 'pen') { if (id !== null && this.kind === 'touch') { this.quit(); id = null; } penSeen = true; }
      if (this.mode === 'off' || palm(e) || (e.pointerType === 'touch' && (penSeen || penOnly()))) return;
      e.preventDefault(); if (id !== null && e.isPrimary && e.pointerType === this.kind) { this.quit(); id = null; }   // 손을 뗀 신호를 놓쳤을 때: 첫 손가락이 새로 닿았으면 앞의 것은 이미 떨어진 것
      if (id !== null) { if (this.travel < SLIP) side.set(e.pointerId, { kind: e.pointerType, pts: [pt(e)], far: 0 }); return; }   // 둘이 닿으면 움직이는 쪽이 글씨다(손바닥은 가만히 있다)
      side.clear(); begin(e.pointerId, e.pointerType, [pt(e)]);
    });
    const begin = (n, kind, pts) => { id = n; this.kind = kind; this.travel = 0; this.since = pts[0].t; try { pad.setPointerCapture(id); } catch {} const p = pts[0], s = this.size(); this.raw = [[p.x / s, p.y / s]]; if (this.mode === 'free') this.down(p); else this.w?._quiz?.startUserStroke(p); pts.slice(1).forEach(go); };
    const go = p => { const s = this.size(), q = this.raw[this.raw.length - 1], x = p.x / s, y = p.y / s, d = Math.hypot(x - q[0], y - q[1]); if (d > .003) { this.travel += d; this.raw.push([x, y]); } if (this.mode === 'free') this.move(p); else this.w?._quiz?.continueUserStroke(p); };
    pad.addEventListener('pointermove', e => {
      const o = side.get(e.pointerId); if (e.pointerId !== id && !o) return; e.preventDefault(); const l = e.getCoalescedEvents?.() || [], ps = (l.length ? l : [e]).map(pt); if (!o) return ps.forEach(go);
      if (this.travel >= SLIP || this.mode === 'off') return side.clear(); for (const p of ps) { const q = o.pts[o.pts.length - 1]; o.far += Math.hypot(p.x - q.x, p.y - q.y) / this.size(); o.pts.push(p); }
      if (o.far > Math.max(STILL, this.travel)) { side.clear(); this.quit(); begin(e.pointerId, o.kind, o.pts); }
    });
    pad.addEventListener('pointerup', e => {
      const o = side.get(e.pointerId); side.delete(e.pointerId); if (o && this.mode !== 'off' && e.timeStamp - o.pts[0].t < TAP && o.pts[0].t - this.since > TAP) { this.quit(); begin(e.pointerId, o.kind, o.pts); }   // 손바닥을 댄 채 톡 찍은 점
      if (e.pointerId !== id) return; id = null; side.clear(); if (this.kind === 'touch' && this.travel < STILL && e.timeStamp - this.since > REST) return this.quit();   // 가만히 대고 있던 손은 획이 아니다
      if (this.mode === 'free') this.up(); else this.mark();
    });
    pad.addEventListener('pointercancel', e => { side.delete(e.pointerId); if (e.pointerId === id) { id = null; this.quit(); } });
    for (const t of ['touchstart', 'touchmove']) pad.addEventListener(t, e => e.preventDefault(), { passive: false });
    new ResizeObserver(() => this.fit()).observe(el);
  }
  mark() { // 정해진 획을 채점한다. 아이 글씨에 맞춘 기준은 recognize.js 의 judge
    const q = this.w?._quiz; if (!q?._userStroke) return; const v = this.verdict = Recognizer.judge(this.raw, this.meds, q._currentStrokeIndex, this.easy || 1); q._options.leniency = v === 'ok' ? 9 : .001; if (v === 'ok') this.wrote.push(this.raw); q.endUserStroke();
  }
  quit() { this.cur = null; if (this.mode === 'free') { if (this.kept) { this.strokes = this.kept; this.kept = null; this.fade(); } this.el.classList.remove('writing'); this.paint(); if (this.strokes.length && !this.old) this.onStroke?.(); return; } const q = this.w?._quiz; if (q?._userStroke) { q._userStroke.points.length = 1; q.endUserStroke(); } } // 채점하지 않고 지운다
  size() { return this.el.clientWidth || 300; }
  fit() {
    const s = this.size(), pad = s * .09, d = Math.min(devicePixelRatio || 1, 2); this.w?.updateDimensions({ width: s, height: s, padding: pad }); this.faint.setAttribute('transform', HanziWriter.getScalingTransform(s, s, pad).transform);
    if (this.cv.width !== Math.round(s * d)) { this.cv.width = this.cv.height = Math.round(s * d); this.paint(); }
  }
  fade() { this.old = true; this.el.classList.add('old'); }        // 못 읽은 글씨는 흐려지고, 새로 쓰기 시작하면 사라진다. 되돌리기를 누르면 다시 살아난다
  fresh() { this.old = false; this.el.classList.remove('old'); }
  off() { this.w?.cancelQuiz(); this.mode = 'off'; this.cur = null; }
  clear() { this.off(); this.fresh(); this.kept = null; this.w = null; this.ink.innerHTML = ''; this.faint.innerHTML = ''; this.strokes = []; this.guess = null; this.paint(); this.el.classList.remove('on', 'done'); delete this.el.dataset.char; }

  // ---------- 정해진 한자 ----------
  set(ch, opt = {}) {
    this.clear(); this.char = this.el.dataset.char = ch; const s = this.size(); this.wrote = []; this.meds = this.data[ch].medians.map(m => m.map(([x, y]) => [.09 + x / 1024 * .82, .09 + (900 - y) / 1024 * .82]));
    this.w = HanziWriter.create(this.ink, ch, { width: s, height: s, padding: s * .09, showCharacter: false, showOutline: false, strokeColor: INK, drawingColor: INK, outlineColor: '#d8d3c2', drawingWidth: Math.max(14, s * .036), drawingFadeDuration: 220, strokeAnimationSpeed: 1.1, delayBetweenStrokes: 220, charDataLoader: (c, ok) => ok(this.data[c]), ...opt });
    this.fit();
  }
  quiz(o) { this.mode = 'quiz'; this.el.classList.add('on'); this.w.quiz(o); }
  hintStroke(i) { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', this.data[this.char].strokes[i]); this.faint.append(p); }
  shake() { this.el.classList.remove('miss'); void this.el.offsetWidth; this.el.classList.add('miss'); }

  // ---------- 자유롭게 쓰기 ----------
  free() { this.clear(); this.mode = 'free'; this.el.classList.add('on'); this.fit(); }
  down(p) { if (this.old) { this.kept = this.strokes; this.strokes = []; this.guess = null; this.fresh(); this.paint(); } const s = this.size(); this.cur = [{ x: p.x / s, y: p.y / s, w: .034, t: p.t }]; this.el.classList.add('writing'); this.dot(this.cur[0]); }
  move(p) { // 빨리 그으면 가늘게, 천천히 그으면 굵게. 붓 느낌을 낸다
    if (!this.cur) return; const s = this.size(), a = this.cur[this.cur.length - 1], b = { x: p.x / s, y: p.y / s, t: p.t }, d = Math.hypot(b.x - a.x, b.y - a.y); if (d < .004) return;
    const v = d / Math.max(4, b.t - a.t), want = Math.max(.021, Math.min(.043, .046 - v * 9)); b.w = a.w + (want - a.w) * .3; this.cur.push(b); this.seg(a, b);
  }
  up() { const c = this.cur; this.cur = null; this.el.classList.remove('writing'); if (!c) return; let l = 0; for (let i = 1; i < c.length; i++) l += Math.hypot(c[i].x - c[i - 1].x, c[i].y - c[i - 1].y); if (l < .018 && !this.strokes.length) { if (this.kept) { this.strokes = this.kept; this.kept = null; this.fade(); } return this.paint(); } this.kept = null; this.strokes.push(c); this.onStroke?.(); }
  undo() { if (this.old) this.fresh(); else this.strokes.pop(); this.paint(); this.onStroke?.(); }
  dot(p) { const x = this.cv.getContext('2d'), k = this.cv.width; x.fillStyle = INK; x.beginPath(); x.arc(p.x * k, p.y * k, p.w * k / 2, 0, 7); x.fill(); }
  seg(a, b) { const x = this.cv.getContext('2d'), k = this.cv.width; x.strokeStyle = INK; x.lineCap = 'round'; x.lineWidth = b.w * k; x.beginPath(); x.moveTo(a.x * k, a.y * k); x.lineTo(b.x * k, b.y * k); x.stroke(); }
  paint() { this.cv.getContext('2d').clearRect(0, 0, this.cv.width, this.cv.height); for (const s of [...this.strokes, this.cur || []]) s.forEach((p, i) => i ? this.seg(s[i - 1], p) : this.dot(p)); }
  points() { return this.strokes.map(s => s.map(p => [p.x, p.y])); }
}
window.Board = Board;
})();

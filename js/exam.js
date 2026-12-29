// 급수 시험: 실제 시험과 같은 유형과 문항 수(data/exam.json 의 spec)로 문제를 만들고, 채점하고, 틀린 글자를 모은다
(() => {
const $ = id => document.getElementById(id), any = a => a[Math.floor(Math.random() * a.length)], LV = ['8급', '7급', '6급', '5급'], MIN50 = 3000, QUICK = 15, QPASS = 11;
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
let H, X, MAIN, BY, WBY, WORDS, STROKES, P = null, heard = {}, inks = new Map(), warned = {}, B = [], t0 = 0, tick = 0;   // H: app.js 가 넘겨준 함수, P: 풀고 있는 시험지, inks: 쓰기 문제의 글씨
const both = c => `${BY[c].hun} ${BY[c].eum}`, lvOf = c => LV.indexOf(BY[c]?.level), top = w => Math.max(...[...w].map(lvOf)), within = (w, i) => [...w].every(c => { const l = lvOf(c); return l >= 0 && l <= i; });
const pairOf = (L, c) => L.filter(p => p.includes(c)).map(p => [...p].find(x => x !== c));

// ---------- 문제 만들기 ----------
const TYPE = { read: '소리는 무엇일까요?', hun: '뜻과 소리는 무엇일까요?', pick: '어떤 한자일까요?', anti: '뜻이 반대인 한자는?', fill: '빈칸에 들어갈 한자는?', syn: '뜻이 비슷한 한자는?', homo: '소리가 같은 한자는?', mean: '무슨 뜻일까요?', short: '획을 줄여 쓴 약자는?', write: '한자로 써 보세요', order: '빨간 획은 몇 번째로 쓸까요?' };
const syl = c => [...(BY[c].hun + BY[c].eum).replace(/\s/g, '')];
function tiles(ans, pool, n, ban = []) { // 정답 글자 조각에 다른 조각을 섞는다. 다른 답도 맞게 되는 조각(ban)은 넣지 않는다
  const out = [...ans]; for (const s of pool) { if (out.length >= n) break; if (!out.includes(s) && !ban.includes(s)) out.push(s); } return shuffle(out);
}
const others = c => [...(X.alt[c] || ''), ...[...(BY[c].note || '').matchAll(/‘([^’]+)’/g)].map(m => m[1].replace(/\s/g, '')).join('')].filter(s => !syl(c).includes(s));   // 이 글자의 다른 뜻과 소리에 쓰이는 조각
function options(c, pool, n, ok) { const out = [c]; for (const x of pool) { if (out.length >= n) break; if (!out.includes(x) && ok(x)) out.push(x); } return shuffle(out); }
function build(lv, full) {
  const L = LV.indexOf(lv), C = MAIN.filter(h => lvOf(h.char) <= L).map(h => h.char), W = Object.values(WBY).filter(w => within(w.w, L)), used = new Set(), qs = [];
  const rank = (list, key, own) => list.map(x => ({ x, r: Math.random() + (top(key(x)) === own ? .45 : 0) + ([...key(x)].some(c => H.stat(c).again) ? .35 : 0) })).sort((a, b) => b.r - a.r).map(o => o.x);   // 이 급수에서 새로 나온 글자와 약한 글자를 조금 더 자주
  const take = (list, n, key, make) => { for (const x of list) { if (n <= 0) break; const k = key(x); if (used.has(k)) continue; const q = make(x); if (!q) continue; used.add(k); qs.push(q); n--; } if (n > 0) throw Error(`${lv} 문제 부족 ${n}`); };
  const id = x => x, word = w => w.w, eums = () => shuffle(C).map(c => BY[c].eum), pairs = list => rank(list.filter(p => within(p, L)), id, L);
  const near = c => { const s = shuffle(C), e = s.filter(x => BY[x].eum === BY[c].eum && x !== c), n = s.filter(x => Math.abs(BY[x].n - BY[c].n) < 2); return [...e.slice(0, 1), ...n.slice(0, 2), ...s]; };   // 소리가 같거나 획수가 비슷한 글자를 먼저
  const make = {
    read: n => take(rank(W.filter(w => w.w.length < 5), word, L), n, word, w => { const a = [...w.read]; return { t: 'read', w: w.w, r: w.read, s: tiles(a, [...shuffle([...w.w].map(c => BY[c].eum)), ...eums()], a.length > 3 ? 10 : 8) }; }),
    hun: n => take(rank(C, id, L), n, id, c => { const a = syl(c); return { t: 'hun', c, s: tiles(a, shuffle(shuffle(C).filter(x => x !== c).slice(0, 5).flatMap(syl)), Math.max(10, a.length + 5), others(c)) }; }),
    pick: n => take(rank(C, id, L), n, id, c => ({ t: 'pick', c, o: options(c, near(c), 4, x => both(x) !== both(c)) })),
    anti: n => take(pairs(X.anti), n, p => 'anti' + p, p => { const [c, k] = shuffle([...p]), no = new Set([...pairOf(X.anti, c), ...pairOf(X.mix, c), ...pairOf(X.syn, k)]); return { t: 'anti', c, k, o: options(k, shuffle(C), 4, x => x !== c && !no.has(x)) }; }),
    syn: n => take(pairs(X.syn), n, p => 'syn' + p, p => { const [c, k] = shuffle([...p]), a = pairOf(X.syn, c), no = new Set([...a, ...a.flatMap(x => pairOf(X.syn, x)), ...pairOf(X.mix, c)]); return { t: 'syn', c, k, o: options(k, shuffle(C), 4, x => x !== c && !no.has(x)) }; }),
    homo: n => take(rank(C, id, L), n, c => 'homo' + c, c => { const e = BY[c].eum, k = shuffle(C).find(x => x !== c && BY[x].eum === e && !X.alt[x]); if (!k || X.alt[c]) return null; return { t: 'homo', c, k, o: options(k, shuffle(C), 4, x => BY[x].eum !== e && !(X.alt[x] || '').includes(e)) }; }),
    fill: n => take(rank(X.idiom.filter(x => within(x.w, L)), word, L), n, word, x => { const at = Math.floor(Math.random() * x.w.length), k = [...x.w][at]; return { t: 'fill', w: x.w, r: x.read, m: x.mean, at, k, o: options(k, shuffle(C), 4, y => !x.w.includes(y)) }; }),
    mean: n => take(rank(W.filter(w => w.w.length < 4), word, L), n, word, w => { // 뜻풀이가 닮은 단어는 보기에 넣지 않는다
      const bits = s => new Set([...s.replace(/[\s.,]/g, '')].map((_, i, a) => a[i] + (a[i + 1] || ''))), a = bits(w.mean), like = m => { const b = bits(m); let k = 0; for (const x of a) if (b.has(x)) k++; return k / Math.min(a.size, b.size); }, o = [w.w]; for (const x of shuffle(W)) { if (o.length > 3) break; if (!o.includes(x.w) && ![...x.w].some(c => w.w.includes(c)) && like(x.mean) < .2) o.push(x.w); } return o.length === 4 ? { t: 'mean', w: w.w, o: shuffle(o) } : null; }),
    short: n => take(rank(Object.keys(X.short).filter(c => within(c, L)), id, L), n, c => 'short' + c, c => ({ t: 'short', c, k: X.short[c], o: options(X.short[c], shuffle(Object.values(X.short)), 4, () => true) })),
    write: n => take(rank(Object.values(WBY).filter(w => w.w.length === 2 && within(w.w, L - 1)), word, L - 1), n, word, w => ({ t: 'write', w: w.w })),   // 쓰기는 한 급수 아래 글자까지만 나온다
    order: n => take(rank(C.filter(c => BY[c].n > 2 && BY[c].n <= [9, 10, 12, 14][L]), id, L), n, c => 'order' + c, c => ({ t: 'order', c, k: Math.floor(Math.random() * BY[c].n) }))
  };
  for (const [t, n] of Object.entries(X.spec[lv][full ? 'full' : 'quick'])) make[t](n);
  return { lv, full, i: 0, left: full ? MIN50 : 0, qs, a: qs.map(() => null) };
}

// ---------- 정답 ----------
const need = q => q.t === 'read' ? [...q.r] : syl(q.c), given = (q, a) => (a || []).map(i => q.s[i]).join('');
function right(q, a) {
  if (a == null) return false; if (q.t === 'read' || q.t === 'hun') return given(q, a) === need(q).join(''); if (q.t === 'write') return a.ok;
  if (q.t === 'order') return a === q.k; return q.o[a] === (q.t === 'pick' ? q.c : q.t === 'mean' ? q.w : q.k);
}
const filled = (q, a) => q.s ? a?.length === need(q).length : a != null, focus = q => q.t === 'fill' ? [q.k] : q.w ? [...q.w] : ['anti', 'syn', 'homo'].includes(q.t) ? [q.c, q.k] : [q.c];
function reads(bd, ch) { // 시험에서는 획순을 채점하지 않는다. 알아본 글자가 맞거나, 아주 근소한 차이로 둘째일 때도 맞은 것으로 본다
  const g = Recognizer.read(bd.points()), t = g.list.find(x => x.char === ch), n = bd.strokes.length, near = !!t && t.s > g.best.s - 1.2 && !(BY[g.best.char]?.n === n && BY[ch].n !== n);   // 획수까지 맞는 다른 글자를 썼다면(目과 日) 봐주지 않는다
  return { ok: !!t && t.cost < .21 && (t === g.best || near), char: g.sure ? g.best.char : '', sure: g.sure };
}

// ---------- 화면 ----------
const vChar = c => H.vChar(BY[c]), vWord = w => WBY[w] ? H.vWord(WBY[w]) : ['exam', w, X.idiom.find(x => x.w === w)?.read || ''], tell = (k, o) => H.say([['exam', k, H.lines[k]]], o);
const state = s => { $('exam').dataset.state = s; $('exPick').hidden = s !== 'pick'; $('exSheet').hidden = s !== 'run'; $('exEnd').hidden = s !== 'end'; clearInterval(tick); if (s !== 'run') for (const b of B) b.off(); };
const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, D = () => H.db.exam, keep = () => { if (!H.db.test) { D().sheet = P; H.save(); } };
function open() { // 급수 고르기
  P = null; state('pick'); $('exTitle').textContent = '급수 시험'; const now = H.level(), s = H.db.test ? null : D().sheet, box = $('exPick'); box.replaceChildren();
  if (s) { const go = el('button', 'big', '이어서 풀기'), no = el('button', 'tile', '그만두기'); go.onclick = () => start(s); no.onclick = () => { if (!no.dataset.sure) { no.dataset.sure = 1; no.textContent = '정말 그만둘래요'; return; } D().sheet = null; H.save(); open(); }; box.append(el('div', 'exresume', el('p', '', el('b', '', `풀던 ${s.lv} 시험이 있어요`), `${s.qs.length}문제 가운데 ${s.a.filter((a, i) => filled(s.qs[i], a)).length}문제를 풀었어요`), go, no)); }
  box.append(el('div', 'exlevels', ...LV.map((lv, i) => {
    const sp = X.spec[lv], r = D().lv[lv] || {}, card = el('article', 'exlv' + (lv === now ? ' now' : '')), a = el('button', 'big blue', '연습', el('small', '', `${QUICK}문제`)), b = el('button', 'big', '진짜처럼', el('small', '', `${sp.total}문제 · 50분`)); a.onclick = () => start(build(lv, false)); b.onclick = () => start(build(lv, true));
    card.append(el('h3', '', lv), el('p', '', `한자 ${[50, 150, 300, 500][i]}자`), el('p', 'best', r.best != null ? `최고 ${r.best} / ${sp.total}` : r.quick != null ? `연습 최고 ${r.quick} / ${QUICK}` : `${sp.pass}개 맞히면 합격`), a, b); if (r.pass) card.append(el('i', 'seal', '합격')); if (lv === now) card.append(el('em', '', '지금 도전!')); return card;
  })), el('p', 'exnote', '문제 수와 합격 기준은 한국어문회 시험에 맞췄어요. 문제는 앱에서 새로 만들어요.'));
}
function start(sheet) { P = sheet; heard = {}; inks = new Map(); warned = {}; keep(); state('run'); H.load('exam'); H.log('급수 시험', P.lv, P.full ? '진짜처럼' : '연습', P.i ? '이어서' : '시작', 0); if (!P.i) tell(P.full ? 'start_full' : 'start_quick', { now: true }); let n = 0; tick = setInterval(() => { if (document.hidden || document.querySelector('dialog[open]')) return; if (P.full && --P.left <= 0) { P.left = 0; note('시간이 다 되었어요'); return grade(); } time(); if (++n % 10 === 0) keep(); }, 1000); paint(); }
function time() { $('exTime').hidden = !P.full; $('exTime').textContent = clock(P.left); $('exTime').classList.toggle('late', P.left < 300); }
let noteT; function note(t) { $('exMsg').textContent = t; clearTimeout(noteT); noteT = setTimeout(() => $('exMsg').textContent = '', 3200); }
const glyph = (c, cls = 'han') => el('span', cls, c);
function strokes(c, k) { const s = STROKES[c].strokes, tf = HanziWriter.getScalingTransform(100, 100, 6).transform, b = el('div', 'exstroke'); b.innerHTML = `<svg viewBox="0 0 100 100"><g transform="${tf}">${s.map((d, i) => `<path d="${d}" fill="${i === k ? '#e23a26' : '#10262b'}"/>`).join('')}</g></svg>`; return b; }
function paint() { // 지금 문제를 그린다
  if (P.i >= P.qs.length) return last(); const q = P.qs[P.i], a = P.a[P.i], ask = $('exAsk'), ans = $('exAns'), wr = q.t === 'write'; t0 = Date.now(); time(); $('exSheet').dataset.t = q.t; $('exTitle').textContent = `${P.lv} ${P.full ? '시험' : '연습'}`; $('exNo').textContent = `${P.i + 1} / ${P.qs.length}`; $('exProg').firstElementChild.style.width = P.i / P.qs.length * 100 + '%'; $('exType').textContent = TYPE[q.t]; $('exSay').hidden = false; $('exPrev').disabled = !P.i; note('');
  ask.replaceChildren(...(q.t === 'read' ? [glyph(q.w, 'han w' + q.w.length)] : q.t === 'pick' ? [el('span', 'say2', both(q.c))] : q.t === 'fill' ? [el('div', 'idiom', ...[...q.w].map((c, i) => el('span', i === q.at ? 'hole' : '', el('b', '', i === q.at ? '' : c), el('small', '', i === q.at ? '?' : [...q.r][i])))), el('p', 'exmean', q.m)] : q.t === 'mean' ? [glyph(q.w, 'han w' + q.w.length)] : wr ? [el('span', 'say2', WBY[q.w].read), el('p', 'exmean', WBY[q.w].mean)] : q.t === 'order' ? [strokes(q.c, q.k)] : [glyph(q.c)]));
  for (const b of B) b.clear(); $('exBoards').hidden = !wr; ans.hidden = wr; ans.className = 'exa ' + (q.s ? 'tiles' : q.t === 'mean' ? 'long' : q.t === 'order' ? 'nums' : 'pics'); ans.replaceChildren();
  if (q.s) slots(q); else if (wr) B.forEach((b, i) => { b.free(); const k = inks.get(P.i)?.[i]; if (k) { b.strokes = k.map(s => [...s]); b.paint(); } }); else {
    const list = q.t === 'order' ? Array.from({ length: BY[q.c].n }, (_, i) => String(i + 1)) : q.t === 'mean' ? q.o.map(w => WBY[w].mean) : q.o;
    ans.append(...list.map((t, i) => { const b = el('button', '', t); b.setAttribute('aria-pressed', a === i); b.onclick = () => { P.a[P.i] = i; H.sfx.tap(); for (const [k, x] of [...ans.children].entries()) x.setAttribute('aria-pressed', P.a[P.i] === k); next(); }; return b; }));
  }
  next(); if (!heard[q.t]) { heard[q.t] = 1; tell(q.t, { now: P.i > 0 }); }
}
function slots(q) { // 글자 조각을 눌러 답을 채운다. 채운 칸을 누르면 빠진다
  const ans = $('exAns'), want = need(q), cut = q.t === 'hun' ? want.length - 1 : 0, a = () => P.a[P.i] || [], row = el('div', 'slots'), bag = el('div', 'bag');
  const draw = () => {
    const v = a(); row.replaceChildren(...want.map((_, i) => { const b = el('button', (v[i] != null ? 'on' : '') + (cut && i === cut ? ' eum' : ''), v[i] != null ? q.s[v[i]] : ''); b.setAttribute('aria-label', v[i] != null ? q.s[v[i]] + ' 빼기' : '빈칸'); b.onclick = () => { if (v[i] == null) return; P.a[P.i] = v.filter((_, k) => k !== i); H.sfx.tap(); draw(); }; return b; }));
    [...bag.children].forEach((b, i) => b.disabled = v.includes(i) || v.length >= want.length); next();
  };
  bag.append(...q.s.map((s, i) => { const b = el('button', '', s); b.onclick = () => { if (a().length >= want.length || a().includes(i)) return; P.a[P.i] = [...a(), i]; H.sfx.tap(); draw(); }; return b; })); ans.append(row, bag); draw();
}
function next() { const q = P.qs[P.i], ok = q.t === 'write' ? B.every(b => b.strokes.length) : filled(q, P.a[P.i]), b = $('exNext'); b.className = ok ? 'big' : 'tile'; b.textContent = ok ? '다음' : '건너뛰기'; if (q.t === 'write') $('exUndo').disabled = $('exWipe').disabled = !B.some(b => b.strokes.length); }
function go(d) { // 답을 적고 앞뒤로 옮긴다
  const q = P.qs[P.i]; if (d > 0 && q && $('exNext').textContent !== '다음' && Date.now() - t0 < 600) return;   // 두 번 눌러 다음 문제까지 건너뛰지 않게
  if (q?.t === 'write') { const has = B.map(b => b.strokes.length > 0); if (has.some(Boolean)) inks.set(P.i, B.map(b => b.strokes)); if (has.every(Boolean)) { const r = B.map((b, i) => reads(b, [...q.w][i])); if (d > 0 && !r.every(x => x.sure || x.ok) && !warned[P.i]) { warned[P.i] = 1; note('조금 더 또박또박 써 볼까요?'); return H.guide('unknown', { now: true }); } P.a[P.i] = { ok: r.every(x => x.ok), g: r.map(x => x.char || '?').join('') }; } else if (has.some(Boolean)) P.a[P.i] = null; }
  if (q && q.s && !filled(q, P.a[P.i])) P.a[P.i] = P.a[P.i]?.length ? P.a[P.i] : null; if (q) H.log('시험 문제', `${P.lv} ${P.i + 1}번 ${q.t} ${q.w || q.c}`, mine(q, P.a[P.i]) || '빈칸', right(q, P.a[P.i]) ? '맞음' : '틀림', Date.now() - t0, ''); if (q?.t === 'write') B.forEach((b, i) => b.strokes.length && H.ink('시험' + [...q.w][i], b.points()));
  H.sfx.tap(); P.i = Math.max(0, Math.min(P.qs.length, P.i + d)); keep(); paint();
}
function last() { // 마지막: 빈 문제를 알려 주고 채점한다
  const left = P.qs.map((q, i) => filled(q, P.a[i]) ? -1 : i).filter(i => i >= 0), back = el('button', 'tile', '빈 문제로 가기'), ok = el('button', 'big', '채점하기'); for (const b of B) b.clear(); $('exSheet').dataset.t = 'last'; $('exProg').firstElementChild.style.width = '100%'; $('exNo').textContent = `${P.qs.length - left.length} / ${P.qs.length}`; $('exType').textContent = '다 풀었어요!'; $('exSay').hidden = true; $('exBoards').hidden = true; $('exAns').hidden = false; $('exAns').className = 'exa done'; $('exPrev').disabled = false; note('');
  $('exAsk').replaceChildren(el('p', 'exmean', left.length ? `아직 안 푼 문제가 ${left.length}개 있어요.` : '모든 문제에 답했어요.')); back.onclick = () => { P.i = left[0]; paint(); }; ok.onclick = grade; $('exAns').replaceChildren(...(left.length ? [back] : []), ok); $('exNext').className = 'gone'; if (!heard.check) { heard.check = 1; tell('check'); }
}
const mine = (q, a) => a == null ? '' : q.s ? given(q, a) : q.t === 'write' ? a.g : q.t === 'order' ? `${a + 1}번째` : q.t === 'mean' ? WBY[q.o[a]].mean : BY[q.o[a]] ? `${q.o[a]} ${both(q.o[a])}` : q.o[a];
function grade() {
  if (!P) return; const S = P, sp = X.spec[S.lv], bad = S.qs.map((q, i) => i).filter(i => !right(S.qs[i], S.a[i])), n = S.qs.length, ok = n - bad.length, pass = ok >= (S.full ? sp.pass : QPASS), r = { ...(D().lv[S.lv] || {}) }, first = S.full && pass && !r.pass, gain = Math.max(3, ok + (S.full ? pass ? first ? 100 : 30 : 0 : pass ? 10 : 0)), chars = [...new Set(bad.flatMap(i => focus(S.qs[i])))];
  if (!H.db.test) { if (S.full) { r.best = Math.max(r.best || 0, ok); if (pass) r.pass ||= H.today(); } else r.quick = Math.max(r.quick || 0, ok); r.n = (r.n || 0) + 1; D().lv[S.lv] = r; D().sheet = null; } H.earn(gain, chars); H.log('시험 끝', S.lv, S.full ? '진짜처럼' : '연습', `${ok}/${n} ${pass ? '합격' : '불합격'}`, 0, `코인 ${gain}`);
  P = null; state('end'); $('exTitle').textContent = `${S.lv} ${S.full ? '시험' : '연습'} 결과`; $('exEnd').scrollTo?.(0, 0); const num = el('b', '', '0'), msg = !bad.length ? '모두 맞혔어요!' : S.full ? pass ? '합격이에요!' : sp.pass - ok > 10 ? '조금 더 연습하고 다시 도전해요' : `${sp.pass - ok}개만 더 맞히면 합격이에요` : pass ? '잘했어요! 합격할 실력이에요' : '조금만 더 연습해요', acts = el('div', 'row'), coin = el('span', 'stat coin', `+${gain}`), seal = el('i', 'seal big', '합격');
  if (chars.length) { const f = el('button', 'big', '틀린 글자로 싸우기'); f.onclick = () => H.fight(chars); acts.append(f); } const again = el('button', chars.length ? 'tile' : 'big', '시험 고르기'); again.onclick = open; acts.append(again);
  $('exEnd').replaceChildren(el('div', 'exscore', el('p', 'pts', num, el('span', '', ` / ${n}`)), el('h2', '', msg), el('p', 'gain', coin, H.db.test ? '테스트 모드라서 저장하지 않았어요.' : first ? '처음 합격한 선물도 받았어요!' : ''), acts), el('div', 'exwrong', el('h3', '', bad.length ? `틀린 문제 ${bad.length}개` : '틀린 문제가 없어요'), ...bad.map(i => card(S.qs[i], S.a[i], inks.get(i)))));
  let k = 0; const step = Math.max(1, Math.ceil(ok / 30)), my = H.session(), run = setInterval(() => { if (my !== H.session() || !num.isConnected) return clearInterval(run); k = Math.min(ok, k + step); num.textContent = k; if (ok) H.sfx.coin(); if (k >= ok) { clearInterval(run); if (pass) { if (S.full) $('exEnd').firstElementChild.append(seal); H.sfx.stamp(); H.sfx.win(); } tell(!bad.length ? 'perfect' : pass ? S.full ? 'pass' : 'good' : 'fail', { now: true }); } }, 55);
}
function card(q, a, ink) { // 틀린 문제: 정답을 크게, 내 답을 작게. 누르면 읽어 준다
  const big = { anti: `${q.c} ↔ ${q.k}`, syn: `${q.c} · ${q.k}`, homo: `${q.c} · ${q.k}`, short: `${q.c} → ${q.k}` }[q.t] || q.w || q.c, two = () => `${both(q.c)} · ${both(q.k)}`, tx = { read: () => q.r, hun: () => both(q.c), pick: () => both(q.c), anti: two, syn: () => two() + ' (비슷한 뜻)', homo: () => two(), fill: () => `${q.r}: ${q.m}`, mean: () => `${WBY[q.w].read}: ${WBY[q.w].mean}`, short: () => `${both(q.c)}의 약자`, write: () => `${WBY[q.w].read}: ${WBY[q.w].mean}`, order: () => `${both(q.c)} · 빨간 획은 ${q.k + 1}번째` }[q.t]();
  const e = el('button', 'miss1', q.t === 'order' ? strokes(q.c, q.k) : el('b', '', big), el('strong', '', tx)); if (q.t === 'write' && ink) { const m = el('small', '', '내가 쓴 글씨 '); for (const st of ink) { const cv = el('canvas'), x = cv.getContext('2d'); cv.width = cv.height = 96; x.lineWidth = 4; x.lineCap = x.lineJoin = 'round'; x.strokeStyle = '#10262b'; for (const s of st) { x.beginPath(); s.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](p.x * 96, p.y * 96)); x.stroke(); } m.append(cv); } e.append(m); } else e.append(el('small', '', a == null ? '답을 쓰지 않았어요' : '내 답: ' + mine(q, a)));
  e.onclick = () => H.say(['anti', 'syn', 'homo'].includes(q.t) ? [vChar(q.c), vChar(q.k)] : q.w ? [vWord(q.w)] : [vChar(q.c)], { now: true }); return e;
}

window.Exam = {
  init(o) {
    H = o; ({ exam: X, MAIN, BY, WBY, STROKES } = o); B = [new Board($('board3'), STROKES, o.penOnly), new Board($('board4'), STROKES, o.penOnly)]; for (const b of B) b.onStroke = next;
    $('exNext').onclick = () => go(1); $('exPrev').onclick = () => go(-1); $('exSay').onclick = () => tell(P.qs[P.i].t, { now: true }); $('exWipe').onclick = () => { for (const b of B) b.free(); next(); }; $('exUndo').onclick = () => { const b = B[1].strokes.length ? B[1] : B[0]; b.undo(); };
  },
  open, leave() { clearInterval(tick); if (P) { const q = P.qs[P.i]; if (q?.t === 'write' && !filled(q, P.a[P.i])) inks.delete(P.i); keep(); P = null; } for (const b of B) b.off(); }, build, right, get sheet() { return P; }, set sheet(p) { P = p; paint(); }
};
})();

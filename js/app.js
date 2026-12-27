// 화면 전환, 전투 규칙, 채점, 복습, 상점, 기록
(() => {
const VERSION = '0.2.0', KEY = 'hanhoek.v1', ME = 20;   // ME: 주인공 체력
const $ = id => document.getElementById(id), sleep = ms => new Promise(r => setTimeout(r, ms)), any = a => a[Math.floor(Math.random() * a.length)];
const today = (add = 0) => { const d = new Date(); d.setDate(d.getDate() + add); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const sfx = Voice.sfx;
let HANJA = [], MAIN = [], BY = {}, WORDS = [], WBY = {}, STROKES = {}, ITEMS = [], LINES = {}, session = 0, battle = null, B1, B2, cBoard;

// ---------- 저장 ----------
// total: 모은 코인 전체(줄지 않음), wallet: 쓸 수 있는 코인, lv: 모드별 난이도 단계, lost: 이어서 진 횟수
const db = { name: '', pin: '', total: 0, wallet: 0, stamps: [], secs: {}, chars: {}, words: {}, log: [], test: false, penOnly: false, lv: { lesson: 1, free: 1 }, lost: { lesson: 0, free: 0 }, plays: 0, items: ['brush'], weapon: 'brush', ally: '' };
try { Object.assign(db, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch {} };
const testBag = { wallet: 9999, items: ['brush'], weapon: 'brush', ally: '' }, bag = () => db.test ? testBag : db;   // 테스트 모드에서는 가짜 지갑을 쓴다
const NEW = { seen: 0, writeWeak: 0, streak: 0, again: false, due: '', last: '' }, stat = ch => db.chars[ch] || NEW;
function log(act, id, ans, verdict, ms, err = '') {
  const t = new Date().toLocaleTimeString('ko-KR', { hour12: false });
  db.log.push([today() + ' ' + t, act + (db.test ? '(테스트)' : ''), id, ans, verdict, (ms / 1000).toFixed(1) + '초', err].join(' | ')); db.log = db.log.slice(-600); save();
}
addEventListener('error', e => log('오류', '-', '-', '-', 0, e.message)); addEventListener('unhandledrejection', e => log('오류', '-', '-', '-', 0, String(e.reason?.message || e.reason)));

// ---------- 말하기 ----------
const PACK = { '8급': 'g8', '7급': 'g7', '6급': 'g6', '5급': 'g5', '마법': 'g5' }, RANK = ['g8', 'g7', 'g6', 'g5'], both = h => `${h.hun} ${h.eum}`;
const vChar = h => [PACK[h.level], h.char, both(h)], vWord = w => [RANK[Math.max(...[...w.w].map(c => RANK.indexOf(PACK[BY[c].level])))], w.w, w.read];
const guide = (key, o) => Voice.say([['guide', key, LINES.guide[key]]], o);
let bubT; function placeBubble() { // 악당 바로 아래. 쓰기 판 뒤로 숨지 않게 한다
  const b = $('bubble'), p = Stage.bubble(), q = $('panel').getBoundingClientRect(), side = q.left > innerWidth * .2, w = b.offsetWidth / 2 + 10; b.style.left = Math.max(w, Math.min((side ? q.left : innerWidth) - w, p.x)) + 'px'; b.style.top = Math.min((side ? innerHeight : q.top) - b.offsetHeight - 12, p.y) + 'px';
}
function bubble(t, ms = 1800) { const b = $('bubble'); clearTimeout(bubT); if (!t) return b.classList.remove('on'); b.textContent = t; placeBubble(); b.classList.add('on'); bubT = setTimeout(() => b.classList.remove('on'), ms); }
function foeSay(key, o = {}) { const t = LINES.foe[key] || LINES.attack[key]; if (!t || !battle || (o.skip && Voice.busy())) return Promise.resolve(); bubble(t, 1100 + t.length * 110); return Voice.say([['foe', key, t]], { foe: true, rate: battle.boss.rate, ...o }); }

// ---------- 화면 ----------
function show(name) {
  session++; Voice.hush(); for (const b of [B1, B2]) b?.off(); $('picks').hidden = true; bubble('');
  for (const id of ['home', 'battle', 'result', 'shop', 'cards']) $(id).hidden = id !== name; document.body.dataset.screen = name;
  if (name === 'home') { battle = null; Stage.scene('home', rule(db.lv.lesson).boss.id); paintHome(); } else if (!history.state?.sub) try { history.pushState({ sub: 1 }, ''); } catch {}
}
addEventListener('popstate', () => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); show('home'); });
const goHome = () => history.state?.sub ? history.back() : show('home');
function paintHome() {
  $('coinStat').textContent = bag().wallet; $('stampStat').textContent = `도장 ${db.stamps.length}개`; $('hello').textContent = db.name ? `${db.name}, 한자를 써서 마왕을 물리쳐요` : '한자를 써서 마왕을 물리쳐요';
  for (const [id, m] of [['lvLesson', 'lesson'], ['lvFree', 'free']]) $(id).textContent = `${db.lv[m]}단계 ${rule(db.lv[m]).boss.name}`; wear();
}
const wear = () => Stage.gear(ITEMS.find(i => i.id === bag().weapon) || null, ITEMS.find(i => i.id === bag().ally) || null), gearOf = k => ITEMS.find(i => i.id === bag()[k]) || {};
function fit(el) { el.style.fontSize = ''; const k = el.clientWidth / el.scrollWidth; if (k < 1) el.style.fontSize = parseFloat(getComputedStyle(el).fontSize) * k * .97 + 'px'; }
// 하루 5분을 채우면 도장 하나. 손을 대고 있을 때만 시간을 센다.
let touched = 0; document.addEventListener('pointerdown', () => touched = Date.now(), true);
setInterval(() => { const s = document.body.dataset.screen; if (db.test || document.hidden || !['battle', 'cards'].includes(s) || Date.now() - touched > 30000) return; const d = today(); db.secs = { [d]: (db.secs[d] || 0) + 5 }; if (db.secs[d] >= 300 && !db.stamps.includes(d)) db.stamps.push(d); save(); }, 5000);

// ---------- 난이도와 문제 ----------
const BOSS = [
  { id: 'dark', name: '검은 마왕', rate: 1, intro: ['intro_dark_1', 'intro_dark_2'], chars: '火水木金土月山大夜黑' }, { id: 'ice', name: '얼음 마왕', rate: 1.06, intro: ['intro_ice_1'], chars: '氷雪水雨風月石' },
  { id: 'fire', name: '불꽃 마왕', rate: .97, intro: ['intro_fire_1'], chars: '火炎石山刀角虎' }, { id: 'gold', name: '황금 마왕', rate: .92, intro: ['intro_gold_1'], chars: '雷電金王力手大' }];
// 단계가 오르면 악당 체력(max)이 늘고, 더 자주(gap초) 더 세게(power) 공격하고, 새 글자가 나온다
const rule = (L, m) => ({ max: 24 + 3 * (L - 1), gap: Math.max(1.25, 2.6 * .95 ** (L - 1)) * (m === 'free' ? 11 : pace(L)), power: Math.min(7, 3 + Math.floor((L - 1) / 8)), boss: BOSS[Math.min(3, Math.floor((L - 1) / 3))] });
const pool = L => MAIN.slice(0, MAIN.filter(h => h.level === '8급' && h.step <= L).length + Math.max(0, L - 7) * 10);
const pace = L => { const P = pool(L).slice(-30); return 3.5 + 1.1 * P.reduce((s, h) => s + h.n, 0) / P.length; };   // 이 단계 글자 하나를 쓰는 데 걸리는 시간(초) 어림. 획이 많은 단계에서는 악당도 느려진다
function order(L) { // 지난번에 약했던 글자 → 복습 날짜가 된 글자 → 처음 보는 글자(배우는 순서) → 오래전에 본 글자
  const d = today(); return pool(L).map((h, i) => { const s = stat(h.char), k = s.again ? 0 : s.due && s.due <= d ? 1 : !s.seen ? 2 : 3; return { h, k, r: k === 2 ? i + Math.random() * 2 * !!i : (Date.parse(s.last) || 0) / 864e5 + Math.random() }; }).sort((a, b) => a.k - b.k || a.r - b.r).map(x => x.h);
}
function pickWord(b) { // 첫 단어는 東海. 그다음은 이 단계에서 배운 글자로 된 단어를 적게 써 본 것부터
  const d = db.words; if (!d['東海'] && !b.word) return b.word = WBY['東海']; const P = new Set(pool(b.L + 1).map(h => h.char)), n = w => [...w.w].reduce((s, c) => s + BY[c].n, 0);
  return b.word = WORDS.filter(w => w !== b.word && [...w.w].every(c => P.has(c))).map(w => ({ w, k: (d[w.w]?.n || 0) * 60 + n(w) * .5 + Math.random() * 12 })).sort((x, y) => x.k - y.k)[0].w;
}

// ---------- 전투 ----------
let msgT; function msg(t, ms = 1900) { $('msg').textContent = t; $('txt').classList.toggle('saying', !!t); clearTimeout(msgT); msgT = setTimeout(() => $('txt').classList.remove('saying'), ms); }
function paintHp() { const b = battle; $('hpBar').style.width = Math.max(0, b.hp) / b.max * 100 + '%'; $('hpNum').textContent = `${Math.max(0, b.hp)} / ${b.max}`; $('meBar').style.width = b.me / ME * 100 + '%'; $('meNum').textContent = `${b.me} / ${ME}`; }
function paintScore() { const p = battle.task.points; $('score').innerHTML = [1, 2, 3, 4, 5].map(i => `<i class="${i > p ? 'off' : ''}"></i>`).join('') + `<span>${p}점</span>`; }
function startBattle(mode) {
  show('battle'); const L = db.lv[mode], r = rule(L, mode), b = battle = { mode, L, ...r, hp: r.max, me: ME, two: false, over: false, acting: 0, line: Promise.resolve(), score: 0, got: [], used: {}, retry: {}, said: {}, i: 0, queue: mode === 'lesson' ? order(L) : [] };
  $('battle').dataset.mode = mode; $('foeName').textContent = r.boss.name; $('meName').textContent = db.name || '나'; $('purse').classList.remove('on'); $('panel').classList.remove('two'); $('cap1').textContent = $('cap2').textContent = ''; wear(); Stage.scene('battle', r.boss.id); paintHp(); touched = Date.now();
  foeSay(db.plays ? any(r.boss.intro) : r.boss.intro[0]); if (db.plays < 3) guide(mode === 'free' ? 'start_free' : 'start_lesson'); ask(); newCharge(b, .4); if (mode === 'lesson') for (const p of ['g8', 'foe', 'g7']) Voice.load(p);
}
// 연출은 한 번에 하나씩 차례대로 한다. 그동안 악당의 마법은 멈춘다
function turn(fn) { const b = battle, me = session; b.acting++; b.line = b.line.then(async () => { if (me === session && !b.over) await fn(b, me); }).catch(e => log('오류', '-', '-', '-', 0, e.message)).finally(() => b.acting--); }
function ask() {
  const b = battle; if (!b || b.over) return; $('panel').classList.toggle('two', b.two); $('wordBtn').setAttribute('aria-pressed', b.two); $('wordBtn').textContent = b.two ? '한 글자로' : '단어 마법'; $('picks').hidden = true; $('cap1').textContent = $('cap2').textContent = ''; requestAnimationFrame(() => { if (battle === b) { Stage.settle(); placeBubble(); } });
  if (b.mode === 'free') { b.task = { free: true, t0: Date.now() }; for (const [i, x] of [B1, B2].entries()) if (i && !b.two) x.clear(); else x.free(); return paintGuess(); }
  if (b.i >= b.queue.length) b.queue.push(...order(b.L)); const w = b.two ? pickWord(b) : null, hs = w ? [...w.w].map(c => BY[c]) : [b.queue[b.i]];
  b.task = { hs, w, i: 0, pts: [] }; if (hs.includes(b.charge?.h)) newCharge(b, b.charge.t / b.gap);   // 악당이 문제와 같은 글자를 쓰면 답이 보이므로 바꾼다
  $('hun').textContent = w ? w.read : both(hs[0]); $('mean').textContent = w ? w.mean : hs[0].note || ''; if (w) { $('cap1').textContent = both(hs[0]); $('cap2').textContent = both(hs[1]); } $('hun').classList.remove('dim'); fit($('hun'));
  B1.set(hs[0].char); if (w) B2.set(hs[1].char); else B2.clear(); Voice.say(w ? [...hs.map(vChar), vWord(w)] : [vChar(hs[0])]); step();
}
function step() { // 지금 칸을 쓰기 시작한다
  const b = battle, t = b.task, h = t.hs[t.i], bd = t.bd = t.i ? B2 : B1, n = h.n, me = session; Object.assign(t, { points: 5, hints: 0, shown: 0, stroke: 0, miss: 0, t0: Date.now() });
  $('hint').disabled = false; paintScore(); Stage.aura(h.color); nudge();
  bd.quiz({
    showHintAfterMisses: false, leniency: 1.15, highlightOnComplete: true, highlightCompleteColor: h.color, strokeHighlightDuration: 140,
    onCorrectStroke: d => { t.stroke = d.strokeNum + 1; t.shown = Math.max(t.shown, t.stroke); if (t.shown >= n) $('hint').disabled = true; sfx.stroke(d.strokeNum); nudge(); },
    onMistake: d => {
      t.miss++; sfx.miss(); bd.shake(); nudge(); log('획', h.char + (d.strokeNum + 1), d.isBackwards ? '반대 방향' : '다른 획', '틀림', Date.now() - t.t0, bd.kind);
      if (d.mistakesOnStroke >= 2 && t.shown <= d.strokeNum) hint(true); else msg(d.isBackwards ? '반대 방향으로 그어 봐요' : '이 획이 아니에요. 다시 한번!');
    },
    onComplete: () => done(me)
  });
}
let nudgeT; function nudge() { $('hint').classList.remove('nudge'); clearTimeout(nudgeT); nudgeT = setTimeout(() => { if (battle?.task) $('hint').classList.add('nudge'); }, 9000); }
function hint(auto) { // 힌트 한 번에 흐린 획 하나, 점수 1점 감소(최소 1점)
  const t = battle?.task; if (!t?.hs) return; const i = Math.max(t.shown, t.stroke), n = t.hs[t.i].n; if (i >= n) return;
  t.bd.hintStroke(i); t.shown = i + 1; t.hints++; t.points = Math.max(1, 5 - t.hints); paintScore(); sfx.hint(); nudge(); if (t.shown >= n) $('hint').disabled = true; if (auto) msg('흐린 획을 따라 그어 봐요');
}
function done(me) {
  if (me !== session) return; const b = battle, t = b.task, h = t.hs[t.i], p = t.points; t.pts.push(p); b.got.push({ h, p }); b.score += p; t.bd.mode = 'off'; t.bd.el.classList.remove('on'); t.bd.el.classList.add('done');
  log(t.w ? '단어 쓰기' : '쓰기', h.char, `힌트 ${t.hints}, 실수 ${t.miss}`, p + '점', Date.now() - t.t0, t.bd.kind); learn(h, p);
  if (t.i + 1 < t.hs.length) { t.i++; sfx.tap(); return step(); }
  if (!t.w) { if (p <= 2 && (b.retry[h.char] = (b.retry[h.char] || 0) + 1) <= 2) b.queue.splice(b.i + 3, 0, h); b.i++; } // 두 문제 뒤에 다시
  const hits = [...t.pts]; if (t.w) { hits[1] += 3; learnWord(t.w); } attack({ hs: t.hs, w: t.w, hits, perfect: t.pts.every(x => x === 5) });
}
function attack(a) { battle.task = null; $('hint').disabled = $('fire').disabled = true; $('hint').classList.remove('nudge'); clearTimeout(nudgeT); turn((b, me) => heroTurn(b, me, a)); }
async function heroTurn(b, me, a) {
  await sleep(180); if (me !== session) return; const W = gearOf('weapon'), A = gearOf('ally'), main = a.hits.reduce((x, y) => x + y, 0), extra = []; if (main < b.hp) { if (W.atk) extra.push(['weapon', W.atk]); if (A.atk && main + (W.atk || 0) < b.hp) extra.push(['ally', A.atk]); }
  const final = main + extra.reduce((s, x) => s + x[1], 0) >= b.hp, name = a.w ? a.w.read : a.hs[0].move; bubble(''); Voice.say(a.w ? [vWord(a.w)] : [vChar(a.hs[0])], { now: true, rate: 1.05 });
  await Stage.cast('hero', a.hs, { hits: a.hits, shout: name, extra, final, onFx: h => sfx[h.fx]?.(), onHit: (d, k) => { if (me !== session) return; const over = b.hp - d <= 0; typeof k === 'string' ? sfx.clang() : sfx.hit(over); b.hp -= d; paintHp(); if (typeof k !== 'string' && !over) react(b, k, a); } });
  if (me !== session) return; b.charge.t = Math.max(0, b.charge.t - b.gap * .15); if (A.heal && a.perfect && b.me < ME && b.hp > 0) { b.me = Math.min(ME, b.me + A.heal); paintHp(); sfx.heal(); Stage.heal(A.heal); }
  if (b.hp <= 0) return end(true); ask();
}
function react(b, h, a) { // 맞은 마법에 어울리는 악당의 말
  const once = k => !b.said[k] && (b.said[k] = 1), f = h.fx, cold = h.arg === 'snow' || '氷雪冬寒冷'.includes(h.char); if (b.hp < b.max * .35 && once('angry')) return foeSay('angry_1', { skip: true });
  if (a.w && a.hs[1] !== h) return; const k = a.w ? any(['word_1', 'word_2']) : f === 'pour' ? (once('wet') ? 'wet_1' : 'wet_2') : f === 'stream' ? 'burn_1' : cold ? 'cold_1' : f === 'bolt' ? 'shock_1' : any(['hurt_1', 'hurt_2', 'hurt_3', 'hurt_4']); if (f === 'pour' || Math.random() < .7) foeSay(k, { skip: true });
}
function newCharge(b, t = 0) { const now = b.task?.hs?.map(h => h.char) || [], c = any([...b.boss.chars].filter(c => c !== b.charge?.h.char && !now.includes(c))); b.charge = { h: BY[c], t: b.gap * t }; }
setInterval(() => { // 악당이 한자를 써 나간다. 다 쓰면 공격한다
  const b = battle; if (!b || b.over || b.acting || document.hidden || !$('picks').hidden || document.querySelector('dialog[open]')) return; b.charge.t += .1; Stage.charge(b.charge.h, Math.min(1, b.charge.t / b.gap));
  if (b.charge.t >= b.gap) return turn(foeTurn); if (Date.now() - touched > 14000 && !b.said.idle) { b.said.idle = 1; foeSay('idle_1', { skip: true }); }
}, 100);
async function foeTurn(b, me) {
  const h = b.charge.h, guard = gearOf('ally').guard || 0, d = Math.max(1, b.power - guard); foeSay(h.char);
  await Stage.cast('foe', [h], { hits: [d], onFx: h => sfx[h.fx]?.(), onHit: () => { if (me !== session) return; b.me = Math.max(0, b.me - d); paintHp(); sfx.hurt(); if (guard) Stage.block(b.power - d); navigator.vibrate?.(40); } });
  if (me !== session) return; log('악당 공격', h.char, '-', `체력 ${b.me}`, 0); newCharge(b); if (b.me <= 0) return end(false); if (Math.random() < .35) foeSay(any(['laugh_1', 'laugh_2']), { skip: true });
}
function learn(h, p) { // 두 번 연속 잘 쓰면 복습 졸업, 그 뒤 1일 → 3일 → 7일 간격
  if (db.test) return; const s = db.chars[h.char] = { ...stat(h.char) }; s.seen++; s.last = today();
  if (p >= 4) { s.streak++; if (s.streak >= 2) s.again = false; s.due = today([1, 1, 3, 7][Math.min(3, s.streak)]); } else { s.streak = 0; s.writeWeak++; s.due = today(1); if (p <= 2) s.again = true; } save();
}
function learnWord(w) { if (db.test) return; const s = db.words[w.w] ||= { n: 0 }; s.n++; s.last = today(); save(); }
async function end(win) {
  const b = battle, me = session, m = b.mode; b.over = true; b.task = null; for (const x of [B1, B2]) x.off(); $('hint').disabled = $('fire').disabled = true; Stage.charge(null); bubble('');
  const gain = win ? Math.round(b.score) + 10 + 2 * b.L : Math.max(3, Math.round(b.score / 2)), had = bag().wallet, to = win ? b.L + 1 : Math.max(1, b.L - (db.lost[m] || b.L > 5 ? 2 : 1));   // 높은 단계에서 지거나 이어서 지면 두 단계 쉽게
  if (!db.test) { db.wallet += gain; db.total += gain; db.lost[m] = win ? 0 : db.lost[m] + 1; db.lv[m] = to; db.plays++; save(); } log('전투 끝', m === 'free' ? '자유 대결' : '수업', `${b.L}단계, ${b.got.length}글자`, win ? '승리' : '패배', 0, `코인 ${gain}`);
  if (win) {
    foeSay(`lose_${b.boss.id}_1`, { now: true }); sfx.win(); await Stage.defeat(); if (me !== session) return;
    const p = $('purse'), n = Math.min(34, gain); let k = 0; p.textContent = had; p.classList.add('on'); await sleep(60); const r = p.getBoundingClientRect(); await Stage.coins(n, { x: r.left + 22, y: r.top + r.height / 2 }, () => { k++; sfx.coin(); p.textContent = Math.round(had + gain * k / n); }); await sleep(350);
  } else { foeSay('win_1', { now: true }); sfx.lose(); await Stage.beaten(); await sleep(1500); }
  if (me !== session) return; finish(b, win, gain, to);
}
function finish(b, win, gain, to) {
  show('result'); $('resTitle').textContent = win ? `${b.boss.name}을 물리쳤어요!` : '아쉬워요! 다시 도전해요'; $('resCoin').textContent = `+${gain}`; const next = rule(to).boss.name;
  $('resSub').textContent = db.test ? '테스트 모드라서 저장하지 않았어요.' : win ? `다음은 ${to}단계 ${next}이에요. 조금 더 강해져요.` : to < b.L ? `다음 판은 ${to}단계예요. 조금 쉬워져요.` : '이번에는 꼭 이길 수 있어요.'; $('again').dataset.mode = b.mode; guide(win ? 'win' : 'lose');
  const best = new Map(); for (const { h, p } of b.got) best.set(h.char, { h, p: Math.max(p, best.get(h.char)?.p || 0) });
  $('resList').replaceChildren(...[...best.values()].map(({ h, p }) => { const li = document.createElement('li'), c = document.createElement('b'); c.textContent = h.char; li.append(c, `${both(h)} · ${p}점`); return li; }));
}

// ---------- 자유 대결: 아무 한자나 써서 공격 ----------
const power = h => Math.min(10, 2 + Math.ceil(h.n / 2)), seen = bd => bd.picked ? BY[bd.picked.char] : bd.guess?.best ? BY[bd.guess.best.char] : null;
function recog(bd) { clearTimeout(bd.timer); bd.guess = bd.strokes.length ? Recognizer.read(bd.points()) : null; paintGuess(); }
function onInk(bd) { bd.picked = null; $('picks').hidden = true; clearTimeout(bd.timer); bd.timer = setTimeout(() => battle?.task?.free && recog(bd), 80); }
function paintGuess() {
  const b = battle, a = seen(B1), c = b.two ? seen(B2) : null, some = B1.strokes.length || (b.two && B2.strokes.length), name = (h, bd) => h ? both(h) + (bd.picked || bd.guess?.sure ? '' : '?') : bd.strokes.length ? '…' : '';
  if (b.two) { const w = a && c && WBY[a.char + c.char]; $('cap1').textContent = name(a, B1) || '첫째 글자'; $('cap2').textContent = name(c, B2) || '둘째 글자'; $('hun').textContent = w ? w.read : '단어를 써요'; $('mean').textContent = w ? w.mean : '두 글자로 된 한자어를 써서 공격해요'; }
  else { $('hun').textContent = name(a, B1) || '한자를 써요'; $('mean').textContent = a ? `힘 ${power(a)}` + (b.used[a.char] ? ' · 같은 글자를 또 쓰면 약해져요' : '') : some ? '아직 모르겠어요. 끝까지 써 봐요' : '아는 한자를 마음껏 써서 공격해요'; }
  $('hun').classList.toggle('dim', b.two ? !(a && c) : !a); fit($('hun')); $('fire').disabled = !some; $('undo').disabled = $('wipe').disabled = !some; if (a) Stage.aura(a.color);
}
function choose(bd) { // 확실하지 않으면 비슷한 글자를 보여 주고 고르게 한다
  const l = (bd.guess?.list || []).filter(x => x.cost < .24).slice(0, 3); if (!l.length) { msg('잘 모르겠어요. 조금 더 크게 써 볼까요?', 2600); guide('unknown', { now: true }); return; }
  const p = $('picks'), q = document.createElement('p'), none = document.createElement('button'); q.textContent = '어떤 글자를 썼나요?'; none.textContent = '여기 없어요'; none.className = 'tile'; none.onclick = () => { p.hidden = true; log('자유', '-', l.map(x => x.char).join(''), '목록에 없음', 0); bd.free(); paintGuess(); };
  p.replaceChildren(q, ...l.map(x => { const e = document.createElement('button'), c = document.createElement('b'); c.textContent = x.char; e.append(c, both(BY[x.char])); e.onclick = () => { p.hidden = true; bd.picked = x; sfx.tap(); paintGuess(); fire(); }; return e; }), none); p.hidden = false; guide('which', { now: true });
}
function fire() {
  const b = battle, t = b?.task; if (!t?.free) return; const bs = b.two ? [B1, B2] : [B1];
  for (const x of bs) { if (!x.strokes.length) return msg(b.two ? '두 칸을 모두 채워요' : '한자를 먼저 써요'); if (x.picked) continue; recog(x); if (!x.guess.sure) return choose(x); }
  const hs = bs.map(seen), w = b.two ? WBY[hs[0].char + hs[1].char] : null; if (b.two && !w && WBY[hs[1].char + hs[0].char] && !t.swap) { t.swap = 1; msg('두 글자의 순서를 바꾸면 단어가 돼요', 2600); return guide('swap_word', { now: true }); }
  const id = w ? w.w : '', again = id && (b.used[id] = (b.used[id] || 0) + 1);
  const hits = hs.map((h, i) => { const x = bs[i], right = (x.picked || x.guess.best).order; let p = power(h) + (right ? 1 : 0); const n = b.used[h.char] = (b.used[h.char] || 0) + 1; if (w) p *= again > 1 ? .75 : 1.5; else if (n > 1) p /= n; p = Math.max(1, Math.round(p));
    log('자유', h.char, `${x.picked ? '고름' : '알아봄'} ${x.guess.list.slice(0, 3).map(l => l.char + l.cost.toFixed(3)).join(' ')}`, `${p}점${right ? '' : ', 획순 다름'}`, Date.now() - t.t0, x.kind); learn(h, right ? 5 : 4); b.got.push({ h, p }); b.score += p; x.mode = 'off'; x.el.classList.remove('on'); x.el.classList.add('done'); return p; });
  if (w) learnWord(w); else if (b.two) { msg('단어장에 없는 말이라 따로따로 공격해요', 2200); guide('not_word', { skip: true }); } $('undo').disabled = $('wipe').disabled = true; attack({ hs, w, hits, perfect: true });
}
function idea() { // 생각이 안 날 때: 뜻과 소리만 알려 준다
  const b = battle, P = pool(Math.max(3, b.L + 2)), pick = a => a.sort(() => Math.random() - .5).slice(0, 3); if (b.two) { const S = new Set(P.map(h => h.char)); return msg('이런 단어는 어때요? ' + pick(WORDS.filter(w => [...w.w].every(c => S.has(c)) && !b.used[w.w])).map(w => w.read).join(', '), 5000); }
  msg('이런 글자는 어때요? ' + pick(P.filter(h => !b.used[h.char])).map(both).join(', '), 5000);
}
function toggleWord() { const b = battle; if (!b || b.over) return; b.two = !b.two; sfx.tap(); bubble(''); msg(''); if (b.two && !b.said.word) { b.said.word = 1; if (!Object.keys(db.words).length) guide(b.mode === 'free' ? 'word_free' : 'word_lesson', { now: true }); } if (b.task) ask(); else { $('wordBtn').setAttribute('aria-pressed', b.two); $('wordBtn').textContent = b.two ? '한 글자로' : '단어 마법'; } }

// ---------- 무기와 부하 ----------
function paintShop() {
  const g = bag(); $('shopCoin').textContent = g.wallet;
  for (const [id, kind, words] of [['weapons', 'weapon', ['들고 있어요', '들기']], ['allies', 'ally', ['함께 가요', '데려가기']]]) $(id).replaceChildren(...ITEMS.filter(i => i.kind === kind).map(it => {
    const own = g.items.includes(it.id), on = g[kind] === it.id, el = document.createElement('article'), btn = document.createElement('button'), pic = document.createElement('canvas'), m = Stage.medal(it); pic.width = pic.height = 240; const k = 240 / Math.max(m.width, m.height); pic.getContext('2d').drawImage(m, 120 - m.width * k / 2, 120 - m.height * k / 2, m.width * k, m.height * k);
    el.className = 'item' + (on ? ' on' : own ? ' own' : ''); const h = document.createElement('b'), s = document.createElement('small'), p = document.createElement('p'); h.textContent = it.name; s.textContent = `${it.hanja} ${it.read}`; p.textContent = it.about; const lack = it.price - g.wallet;
    btn.className = on ? 'tile' : own ? 'hint' : 'buy'; btn.textContent = on ? words[0] : own ? words[1] : lack > 0 ? `${lack}개 더 모으면` : it.price; if (!own && lack <= 0) btn.classList.add('coin'); btn.disabled = on || (!own && lack > 0);
    btn.onclick = () => { if (!own && !btn.dataset.sure) { btn.dataset.sure = 1; btn.classList.remove('coin'); btn.textContent = `${it.price}개로 살래요!`; sfx.tap(); setTimeout(() => btn.isConnected && paintShop(), 4000); return; }
      if (!own) { g.wallet -= it.price; g.items.push(it.id); sfx.buy(); guide('bought', { now: true }); log('상점', it.name, `${it.price}개`, '샀음', 0, `남은 코인 ${g.wallet}`); } else sfx.tap(); g[kind] = it.id; if (!db.test) save(); paintShop(); if (!own) $(id).children[ITEMS.filter(i => i.kind === kind).indexOf(it)].classList.add('new'); };
    el.append(pic, h, s, p, btn); return el;
  }));
}
function openShop() { show('shop'); paintShop(); }

// ---------- 글자 카드 ----------
let card, tab = '8급'; const LEVELS = ['8급', '7급', '6급', '5급', '마법'];
function paintDeck() { for (const b of $('tabs').children) b.setAttribute('aria-pressed', b.textContent === tab); $('deck').replaceChildren(...HANJA.filter(h => h.level === tab).map(h => { const b = document.createElement('button'), c = document.createElement('b'); b.dataset.c = h.char; c.textContent = h.char; b.append(c, both(h)); b.onclick = () => openCard(h); return b; })); $('deck').scrollTo(0, 0); }
function openCard(h) {
  card = h; for (const b of $('deck').children) b.setAttribute('aria-pressed', b.dataset.c === h.char); $('cHun').textContent = both(h); fit($('cHun')); const lv = c => LEVELS.indexOf(BY[c].level), ws = WORDS.filter(w => w.w.includes(h.char)).sort((a, b) => Math.max(...[...a.w].map(lv)) - Math.max(...[...b.w].map(lv))).slice(0, 2);
  $('cWord').textContent = [...ws.map(w => `${w.w}(${w.read}): ${w.mean}`), h.note].filter(Boolean).join('\n'); Voice.say([vChar(h)], { now: true }); playCard();
}
function playCard() { cBoard.set(card.char, { showOutline: true }); cBoard.w.animateCharacter(); }
function trace() { cBoard.set(card.char, { showOutline: true }); cBoard.quiz({ showHintAfterMisses: 2, highlightColor: '#1477d4', leniency: 1.3, highlightCompleteColor: card.color, onCorrectStroke: d => sfx.stroke(d.strokeNum), onMistake: () => { sfx.miss(); cBoard.shake(); }, onComplete: () => { log('따라 쓰기', card.char, '-', '완료', 0, cBoard.kind); cBoard.off(); Voice.say([vChar(card)], { now: true }); } }); }

// ---------- 설정 ----------
function openPin() { $('pinTitle').textContent = db.pin ? '비밀번호를 넣어 주세요' : '부모님이 쓸 비밀번호 네 자리를 정해 주세요'; $('pinInput').value = ''; $('pinErr').textContent = ''; $('pin').showModal(); $('pinInput').focus(); }
function openSettings() { $('logText').value = db.log.join('\n'); $('heroName').value = db.name; $('testMode').checked = db.test; $('penOnly').checked = db.penOnly; $('setLesson').value = db.lv.lesson; $('setFree').value = db.lv.free; $('ver').textContent = `앱 ${VERSION} · 한자 ${HANJA.length}자 · 단어 ${WORDS.length}개`; if (!$('orders').children.length) paintOrders('8급'); $('settings').showModal(); }
function paintOrders(lv) {
  const tf = HanziWriter.getScalingTransform(58, 58, 4).transform; $('orderLevel').value = lv;
  $('orders').innerHTML = HANJA.filter(h => h.level === lv).map(h => { const s = STROKES[h.char].strokes; return `<div class="order"><span>${h.char} ${both(h)}</span>${s.map((_, i) => `<svg viewBox="0 0 58 58"><g transform="${tf}">${s.slice(0, i + 1).map((d, k) => `<path d="${d}" fill="${k === i ? '#e23a26' : '#10262b'}"/>`).join('')}</g></svg>`).join('')}</div>`; }).join('');
}

async function boot() {
  const get = u => fetch(u).then(r => { if (!r.ok) throw Error(u + ' ' + r.status); return r.json(); }); let art; [HANJA, WORDS, STROKES, ITEMS, LINES, art] = await Promise.all(['hanja', 'words', 'strokes', 'items', 'lines', 'art'].map(n => get(`data/${n}.json`)));
  MAIN = HANJA.filter(h => h.level !== '마법'); BY = Object.fromEntries(HANJA.map(h => [h.char, h])); WBY = Object.fromEntries(WORDS.map(w => [w.w, w]));
  B1 = new Board($('board'), STROKES, () => db.penOnly); B2 = new Board($('board2'), STROKES, () => db.penOnly); cBoard = new Board($('cBoard'), STROKES, () => db.penOnly); for (const b of [B1, B2]) b.onStroke = () => onInk(b);
  Recognizer.build(STROKES, c => ({ '8급': 0, '7급': .002, '마법': .004, '6급': .007, '5급': .01 })[BY[c].level]);
  $('tabs').replaceChildren(...LEVELS.map(l => { const b = document.createElement('button'); b.textContent = l; b.onclick = () => { tab = l; paintDeck(); openCard(HANJA.find(h => h.level === l)); }; return b; })); $('orderLevel').replaceChildren(...LEVELS.map(l => new Option(l, l))); $('orderLevel').onchange = e => paintOrders(e.target.value);
  await Stage.init(art, STROKES, ITEMS); show('home');
  $('play').onclick = () => startBattle('lesson'); $('playFree').onclick = () => startBattle('free'); $('again').onclick = e => startBattle(e.target.dataset.mode); $('toShop').onclick = $('resShop').onclick = openShop;
  $('hint').onclick = () => hint(false); $('fire').onclick = fire; $('wordBtn').onclick = toggleWord; $('idea').onclick = idea; $('wipe').onclick = () => { if (!battle?.task?.free) return; for (const b of battle.two ? [B1, B2] : [B1]) b.free(); $('picks').hidden = true; msg(''); paintGuess(); };
  $('undo').onclick = () => { if (!battle?.task?.free) return; const b = battle.two && B2.strokes.length ? B2 : B1; b.undo(); };
  $('say').onclick = () => { const t = battle?.task; if (t?.hs) Voice.say(t.w ? [...t.hs.map(vChar), vWord(t.w)] : [vChar(t.hs[0])], { now: true }); else if (t?.free && seen(B1)) Voice.say([vChar(seen(B1))], { now: true }); };
  $('cSay').onclick = () => Voice.say([vChar(card)], { now: true }); $('toCards').onclick = () => { show('cards'); paintDeck(); openCard(card?.level === tab ? card : HANJA.find(h => h.level === tab)); }; $('cShow').onclick = playCard; $('cTrace').onclick = trace; for (const b of document.querySelectorAll('.goHome')) b.onclick = goHome;
  $('gear').onclick = openPin; $('pinCancel').onclick = () => $('pin').close();
  $('pinForm').onsubmit = e => { e.preventDefault(); const v = $('pinInput').value; if (!/^\d{4}$/.test(v)) return $('pinErr').textContent = '숫자 네 자리를 넣어 주세요'; if (!db.pin) { db.pin = v; save(); } else if (db.pin !== v) return $('pinErr').textContent = '비밀번호가 달라요'; $('pin').close(); openSettings(); };
  $('heroName').oninput = e => { db.name = e.target.value.trim(); save(); }; $('testMode').onchange = e => { db.test = e.target.checked; save(); }; $('penOnly').onchange = e => { db.penOnly = e.target.checked; save(); }; for (const [id, m] of [['setLesson', 'lesson'], ['setFree', 'free']]) $(id).onchange = e => { db.lv[m] = Math.max(1, Math.min(60, Math.round(+e.target.value) || 1)); db.lost[m] = 0; e.target.value = db.lv[m]; save(); };
  $('logCopy').onclick = async e => { try { await navigator.clipboard.writeText($('logText').value); e.target.textContent = '복사했어요'; } catch { $('logText').select(); e.target.textContent = '직접 복사해 주세요'; } };
  $('logShare').hidden = !navigator.share; $('logShare').onclick = () => navigator.share({ text: $('logText').value }).catch(() => {}); $('logClear').onclick = () => { db.log = []; save(); $('logText').value = ''; }; $('setClose').onclick = () => $('settings').close(); $('settings').onclose = () => { if (document.body.dataset.screen === 'home') show('home'); };
  document.addEventListener('contextmenu', e => { if (!e.target.closest('textarea,input')) e.preventDefault(); }); addEventListener('resize', () => setTimeout(() => { if (battle) { Stage.settle(); fit($('hun')); } }, 60));
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.__t = { db, save, get battle() { return battle; }, get boards() { return [B1, B2]; }, get data() { return { HANJA, WORDS, BY, WBY, ITEMS }; }, rule, pool, order, cast: (...a) => Stage.cast(...a) }; // 자동 시험용
  document.body.dataset.ready = '1'; Voice.load('g8'); Voice.load('foe'); Voice.load('guide');
  if ('serviceWorker' in navigator && window.top === window && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(e => log('오류', 'sw', '-', '-', 0, e.message));
}
boot().catch(e => { $('hello').textContent = '자료를 불러오지 못했어요: ' + e.message; });
})();

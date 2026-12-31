// 화면 전환, 전투 규칙, 채점, 복습, 상점, 기록
(() => {
const VERSION = '0.5.3', KEY = 'hanhoek.v1', ME = 20;   // ME: 주인공 체력
const $ = id => document.getElementById(id), sleep = ms => new Promise(r => setTimeout(r, ms)), any = a => a[Math.floor(Math.random() * a.length)];
const today = (add = 0) => { const d = new Date(); d.setDate(d.getDate() + add); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const sfx = Voice.sfx;
let HANJA = [], MAIN = [], BY = {}, WORDS = [], WBY = {}, EX = {}, STROKES = {}, ITEMS = [], LINES = {}, Q = null, ART = {}, session = 0, battle = null, B1, B2, cBoard;

// ---------- 저장 ----------
// total: 모은 코인 전체(줄지 않음), wallet: 쓸 수 있는 코인, lv: lesson 은 모험에서 열린 퀘스트 번호, free 는 자유 대결 단계, lost: 이어서 진 횟수
// road: 퀘스트마다 얻은 별, tales: 본 이야기, heat: 잘하면 오르고 지면 내려가는 모험 난이도(-4~8)
const db = { name: '', pin: '', total: 0, wallet: 0, stamps: [], secs: {}, chars: {}, words: {}, log: [], ink: [], music: 2, road: {}, tales: {}, heat: 0, beaten: 0, test: false, penOnly: false, lv: { lesson: 1, free: 1 }, lost: { lesson: 0, free: 0 }, speed: { lesson: 1, free: 1 }, plays: 0, items: ['brush'], weapon: 'brush', ally: '', allies: [], exam: { lv: {}, sheet: null } };   // exam.lv: 급수마다 최고 점수와 합격한 날, sheet: 풀다 만 시험지
try { Object.assign(db, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch {}
if (!Array.isArray(db.allies)) db.allies = db.ally ? [db.ally] : [];
db.allies = [...new Set(db.allies)].filter(Boolean).slice(0, 2);
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch {} };
const testBag = { wallet: 9999, items: ['brush'], weapon: 'brush', ally: '', allies: [] }, bag = () => db.test ? testBag : db;   // 테스트 모드에서는 가짜 지갑을 쓴다
const NEW = { seen: 0, writeWeak: 0, streak: 0, again: false, due: '', last: '' }, stat = ch => db.chars[ch] || NEW;
function log(act, id, ans, verdict, ms, err = '') {
  const t = new Date().toLocaleTimeString('ko-KR', { hour12: false });
  db.log.push([today() + ' ' + t, act + (db.test ? '(테스트)' : ''), id, ans, verdict, (ms / 1000).toFixed(1) + '초', err].join(' | ')); db.log = db.log.slice(-600); save();
}
// 실제 아이 글씨. 로그를 공유할 때만 함께 나가고, 인식을 고치는 데 쓴다. 좌표를 두 글자로 줄여 최근 80개만 둔다
function ink(tag, strokes) { const c = v => '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_'[Math.max(0, Math.min(63, Math.round(v * 63)))]; db.ink.push(tag + ' ' + strokes.map(s => { const k = Math.min(14, s.length), r = []; for (let i = 0; i < k; i++) { const p = s[Math.round(i * (s.length - 1) / Math.max(1, k - 1))]; r.push(c(p[0]) + c(p[1])); } return r.join(''); }).join('.')); db.ink = db.ink.slice(-80); save(); }
const report = () => db.log.join('\n') + (db.ink.length ? '\n[글씨]\n' + db.ink.join('\n') : '');
addEventListener('error', e => log('오류', '-', '-', '-', 0, e.message)); addEventListener('unhandledrejection', e => log('오류', '-', '-', '-', 0, String(e.reason?.message || e.reason)));

// ---------- 말하기 ----------
const PACK = { '8급': 'g8', '7급': 'g7', '6급': 'g6', '5급': 'g5', '마법': 'g5' }, RANK = ['g8', 'g7', 'g6', 'g5'], both = h => `${h.hun} ${h.eum}`;
const vChar = h => [PACK[h.level], h.char, both(h)], vWord = w => [w.x || RANK[Math.max(...[...w.w].map(c => RANK.indexOf(PACK[BY[c].level])))], w.w, w.read];   // x: 글자 카드에만 나오는 단어의 묶음
const guide = (key, o) => Voice.say([['guide', key, LINES.guide[key]]], o);
let bubT; function placeBubble() { // 악당 바로 아래. 쓰기 판 뒤로 숨지 않게 한다
  const b = $('bubble'), p = Stage.bubble(), q = $('panel').getBoundingClientRect(), side = q.left > innerWidth * .2, w = b.offsetWidth / 2 + 10; b.style.left = Math.max(w, Math.min((side ? q.left : innerWidth) - w, p.x)) + 'px'; b.style.top = Math.min((side ? innerHeight : q.top) - b.offsetHeight - 12, p.y) + 'px';
}
function bubble(t, ms = 1800) { const b = $('bubble'); clearTimeout(bubT); if (!t) return b.classList.remove('on'); b.textContent = t; placeBubble(); b.classList.add('on'); bubT = setTimeout(() => b.classList.remove('on'), ms); }
function foeSay(key, o = {}) { const t = LINES.foe[key] || LINES.attack[key]; if (!t || !battle || (o.skip && Voice.busy())) return Promise.resolve(); bubble(t, 1100 + t.length * 110); return Voice.say([['foe', key, t]], { foe: true, rate: battle.boss.rate, ...o }); }

// ---------- 화면 ----------
let fresh = false; const renew = () => { if (fresh && document.body.dataset.screen === 'home' && !document.querySelector('dialog[open]')) location.reload(); };   // 새 버전을 다 받았으면 홈 화면에서 다시 연다
function show(name) {
  session++; Voice.hush(); taleEnd?.('gone'); $('tale').hidden = true; if (name !== 'exam') Exam.leave(); for (const b of [B1, B2]) b?.off(); bubble('');
  for (const id of ['home', 'map', 'battle', 'result', 'shop', 'cards', 'exam']) $(id).hidden = id !== name; document.body.dataset.screen = name;
  if (name !== 'battle') Voice.music(name === 'cards' || name === 'exam' ? '' : 'home'); if (name === 'home') { battle = null; Stage.scene('home', [rule(here()).boss.id], skinOf(here())); paintHome(); renew(); } else if (!history.state?.sub) try { history.pushState({ sub: 1 }, ''); } catch {}
}
addEventListener('popstate', () => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); show('home'); });
const goHome = () => history.state?.sub ? history.back() : show('home');
function paintHome() {
  $('coinStat').textContent = bag().wallet; $('stampStat').textContent = `도장 ${db.stamps.length}개`; $('hello').textContent = (db.name ? db.name + ', ' : '') + '한 획씩 써서 마왕을 물리쳐요';
  $('lvLesson').textContent = `${here()}. ${quest(here()).place}`; $('lvFree').textContent = `${db.lv.free}단계 ${rule(db.lv.free, 'free').boss.name}`; wear();
}
const gearAllies = () => (bag().allies || []).map(id => ITEMS.find(i => i.id === id)).filter(Boolean).slice(0, 2);
const wear = () => Stage.gear(ITEMS.find(i => i.id === bag().weapon) || null, gearAllies()), gearOf = k => ITEMS.find(i => i.id === bag()[k]) || {};
function fit(el) { el.style.fontSize = ''; const k = el.clientWidth / el.scrollWidth; if (k < 1) el.style.fontSize = parseFloat(getComputedStyle(el).fontSize) * k * .97 + 'px'; }
// 하루 5분을 채우면 도장 하나. 손을 대고 있을 때만 시간을 센다.
let touched = 0; document.addEventListener('pointerdown', () => touched = Date.now(), true);
setInterval(() => { const s = document.body.dataset.screen; if (db.test || document.hidden || !['battle', 'cards', 'exam'].includes(s) || Date.now() - touched > 30000) return; const d = today(); db.secs = { [d]: (db.secs[d] || 0) + 5 }; if (db.secs[d] >= 300 && !db.stamps.includes(d)) db.stamps.push(d); save(); }, 5000);

// ---------- 난이도와 문제 ----------
// rate: 목소리 높이, hp: 체력 비중, quick: 쓰는 빠르기(작을수록 빠름), hard: 공격력 더하기
const FOE = {
  dark: { name: '흑마왕', rate: 1, hp: 1.2, intro: ['intro_dark_1', 'intro_dark_2'], chars: '火水木金土月山大夜黑' }, ice: { name: '얼음 마왕', rate: 1.06, hp: 1.2, chars: '氷雪水雨風月石' },
  fire: { name: '불꽃 마왕', rate: .97, hp: 1.2, chars: '火炎石山刀角虎' }, violet: { name: '보라 마왕', rate: 1.03, hp: 1.25, chars: '夜雷刀王風黑月' }, gold: { name: '황금 마왕', rate: .92, hp: 1.3, chars: '雷電金王力手大' },
  honse: { name: '혼세마왕', rate: 1.02, hp: 1.2, chars: '風火黑刀力夜大' },
  mask: { name: '가면 도깨비', rate: .95, hp: 1, chars: '火土月山角力石' }, rock: { name: '바위 거인', rate: .84, hp: 1.15, quick: 1.12, hard: 1, chars: '石土山大力手' }, twin: { name: '쌍둥이 도깨비', rate: 1.08, hp: 1, chars: '電雷風月火氷' },
  swamp: { name: '외뿔 도깨비', rate: .9, hp: .9, chars: '木水角土雨虎' }, ghost: { name: '하얀 도깨비', rate: 1.14, hp: .8, quick: .92, chars: '風夜月雪氷雨' },
  'imp-blue': { name: '파란 도깨비', rate: 1.2, hp: .6, quick: .85, hard: -1, chars: '水雨風月' }, 'imp-red': { name: '빨간 도깨비', rate: 1.24, hp: .6, quick: .85, hard: -1, chars: '火刀木土' }
};
for (const [id, f] of Object.entries(FOE)) { f.id = id; f.intro ||= [`intro_${id}_1`]; }
// 단계마다 차례로 나오는 악당. 맨 뒤가 우두머리. 정해 둔 단계가 끝나면 우두머리와 졸개를 돌려 가며 짠다
const TEAMS = [['dark'], ['imp-blue', 'honse'], ['imp-red', 'ice'], ['mask', 'dark'], ['imp-blue', 'swamp', 'fire'], ['imp-red', 'twin', 'violet'], ['ghost', 'rock', 'gold']], KINGS = ['honse', 'dark', 'ice', 'fire', 'violet', 'gold'], CREW = ['imp-red', 'swamp', 'ghost', 'twin', 'imp-blue', 'mask', 'rock'];
const team = L => (TEAMS[L - 1] || [CREW[L * 2 % 7], CREW[(L * 2 + 3) % 7], KINGS[(L - 8) % 6]]).map(id => FOE[id]);
// 단계가 오르면 악당 체력이 늘고, 더 자주(gap초) 더 세게(power) 공격하고, 새 글자가 나온다. db.speed: 아이가 실제로 쓰는 빠르기(1이 보통, 작을수록 빠름)
function rule(L, m) { // 모험에서는 퀘스트마다 정해 둔 악당이 나오고, heat 만큼 조금 더 어렵거나 쉬워진다
  const free = m === 'free', foes = free ? team(L) : quest(L).foes.map(id => FOE[id]), h = free ? 0 : db.heat;
  const kit = Math.min(8, L / 5);   // 이쯤이면 가지고 있을 무기와 부하의 힘 어림. 이만큼은 획수와 상관없이 늘 더해지므로 체력을 덜 올린다
  if (!free) return { max: Math.round(Math.min(110, 30 + 4.2 * (L - 1)) * (might(pool(L).slice(-30)) + kit) / (5 + kit) * (h < 0 ? 1 + h * .05 : 1)), gap: quest(L).ease * pace(L) * Math.max(.6, Math.min(1.6, db.speed[m] || 1)) * (h > 0 ? .94 ** h : 1.15 ** -h), power: L < 18 ? 3 : L < 43 ? 4 : 5, foes, boss: foes.at(-1) }; // ease: 보통 아이가 첫판에 열에 일곱여덟 번 이기도록 퀘스트마다 맞춘 여유
  return { max: Math.round(Math.min(130, 30 + 6 * (L - 1))), gap: Math.max(1.05, 1.6 * .965 ** (L - 1)) * 9.5 * Math.max(.6, Math.min(1.25, db.speed[m] || 1)), power: Math.min(7, 3 + Math.floor((L - 1) / 7)), foes, boss: foes.at(-1) };
}
// ---------- 모험: 퀘스트 번호가 곧 배우는 단계다 ----------
const testRoad = {}, road = () => db.test ? testRoad : db.road, quest = n => Q.quests[n - 1], LAST = 52, openTo = () => db.test ? LAST : Math.min(LAST, db.lv.lesson), chapOf = n => Q.chapters.findIndex(c => n <= c.to), skinOf = n => quest(n).foes.length > 2 && n !== 7 ? undefined : Q.chapters[chapOf(n)].skin;   // 우두머리 퀘스트는 우두머리의 배경
function here() { const o = openTo(); for (let n = 1; n <= o; n++) if (!road()[n]) return n; return o; }   // 다음에 갈 곳: 열린 곳 가운데 아직 별이 없는 첫째
const newOf = n => pool(n).slice(n > 1 ? pool(n - 1).length : 0), chaptersWon = () => Q.chapters.filter(c => { for (let n = c.from; n <= c.to; n++) if (!road()[n]) return false; return true; }).length;   // newOf: 이 퀘스트에서 되찾는 글자
const TITLE = ['견습 붓잡이', '샘골 지킴이', '숲의 지킴이', '바다의 지킴이', '도시의 지킴이', '사막의 지킴이', '글자 나라의 영웅'];
const pool = L => MAIN.slice(0, MAIN.filter(h => h.level === '8급' && h.step <= L).length + Math.max(0, L - 7) * 10);
const pace = L => { return paceOf(pool(L).slice(-30)); };   // 이 단계 글자 하나를 쓰는 데 걸리는 시간(초) 어림. 획이 많은 단계에서는 악당도 느려진다
function order(L) { // 지난번에 약했던 글자 → 복습 날짜가 된 글자 → 처음 보는 글자(배우는 순서) → 오래전에 본 글자
  const F = new Set(newOf(L).map(h => h.char)), d = today(), all = pool(L).map((h, i) => { const s = stat(h.char), k = s.again ? 0 : s.due && s.due <= d ? 1 : !s.seen ? 2 : 3; return { h, k, r: k === 2 ? i + Math.random() * 2 * !!i : (Date.parse(s.last) || 0) / 864e5 + Math.random() }; }).sort((a, b) => a.k - b.k || a.r - b.r).map(x => x.h);
  const now = all.filter(h => F.has(h.char)), old = all.filter(h => !F.has(h.char)), out = []; while (now.length || old.length) out.push(...now.splice(0, 2), ...old.splice(0, 1)); return out;   // 이 퀘스트의 새 글자 둘에 복습 하나
}
function pickWord(b) { // 첫 단어는 東海. 그다음은 이 단계에서 배운 글자로 된 단어를 적게 써 본 것부터
  const d = db.words; if (!d['東海'] && !b.word) return b.word = WBY['東海']; const P = new Set(pool(b.L + 1).map(h => h.char)), n = w => [...w.w].reduce((s, c) => s + BY[c].n, 0);
  return b.word = WORDS.filter(w => w !== b.word && [...w.w].every(c => P.has(c))).map(w => ({ w, k: (d[w.w]?.n || 0) * 60 + n(w) * .5 + Math.random() * 12 })).sort((x, y) => x.k - y.k)[0].w;
}

// ---------- 전투 ----------
let msgT; function msg(t, ms = 1900) { $('msg').textContent = t; $('txt').classList.toggle('saying', !!t); clearTimeout(msgT); msgT = setTimeout(() => $('txt').classList.remove('saying'), ms); }
function paintHp() { const b = battle; $('hpBar').style.width = Math.max(0, b.hp) / b.max * 100 + '%'; $('hpNum').textContent = `${Math.max(0, b.hp)} / ${b.max}`; $('foeName').textContent = b.boss.name; $('foeOrder').textContent = b.foes.length > 1 ? `${b.wave + 1}/${b.foes.length}` : ''; $('meBar').style.width = b.me / ME * 100 + '%'; $('meNum').textContent = `${b.me} / ${ME}`; }
function paintScore() { const t = battle.task, p = t.hit, n = 5 + plus(t.hs[t.i]); $('score').style.setProperty('--n', n); $('score').innerHTML = Array.from({ length: n }, (_, i) => `<i class="${i >= 5 ? 'more' : ''}${i >= p ? ' off' : ''}"></i>`).join('') + `<span>${p}점</span>`; }
// 획이 많은 글자일수록 공격이 세다: 5점에서 시작해 3획마다 1점 더. might: 이 글자들을 힌트 없이 썼을 때의 평균 공격 점수(악당 체력을 여기에 맞춘다)
const plus = h => Math.floor(h.n / 3), might = P => 5 + P.reduce((s, h) => s + plus(h), 0) / P.length;
const paceOf = P => 3.5 + 1.1 * P.reduce((s, h) => s + h.n, 0) / P.length;
function drillRule(L) { // 틀린 글자(열여섯 자까지)를 한 번씩은 다 쓰도록 체력을, 그 글자들의 획수에 맞춰 빠르기를 정한다
  const r = rule(L, 'lesson'), hit = might(drill) + (gearOf('weapon').atk || 0) + gearAllies().reduce((s, a) => s + (a.atk || 0), 0); return { ...r, max: Math.max(25, Math.round(Math.min(16, drill.length) * hit)), gap: r.gap / pace(L) * paceOf(drill) };
}
let drill = []; function startBattle(mode, n) { // mode 'review': 시험에서 틀린 글자(drill)로 싸운다. 별과 난이도는 바뀌지 않는다
  show('battle'); const review = mode === 'review'; if (review) { mode = 'lesson'; n = here(); } const L = mode === 'lesson' ? n || here() : db.lv.free, r = review ? drillRule(L) : rule(L, mode), b = battle = { mode, L, ...r, base: r, total: r.max, wave: -1, me: ME, two: false, over: false, acting: 0, line: Promise.resolve(), score: 0, got: [], used: {}, retry: {}, said: {}, i: 0, queue: review ? [...drill] : mode === 'lesson' ? order(L) : [], review };
  $('battle').dataset.mode = mode; meet(b); $('meName').textContent = db.name || '나'; $('purse').classList.remove('on'); $('panel').classList.remove('two'); $('cap1').textContent = $('cap2').textContent = ''; wear(); Stage.scene('battle', r.foes.map(f => f.id), mode === 'lesson' ? skinOf(L) : undefined); paintHp(); touched = Date.now();
  foeSay(db.plays ? any(b.boss.intro) : b.boss.intro[0]); Voice.music(b.foes.length > 1 ? 'battle' : 'boss'); if (db.plays < 3) guide(mode === 'free' ? 'start_free' : 'start_lesson'); ask(); newCharge(b, .4); if (mode === 'lesson') for (const p of ['g8', 'foe', 'g7']) Voice.load(p);
}
function meet(b) { // 다음 악당의 체력, 빠르기, 공격력을 정한다
  b.wave++; const f = b.boss = b.foes[b.wave], sum = b.foes.reduce((s, x) => s + x.hp, 0); b.hp = b.max = Math.round(b.total * f.hp / sum); b.gap = b.base.gap * (f.quick || 1); b.power = Math.max(2, b.base.power + (f.hard || 0)); b.said = { ...b.said, angry: 0, wet: 0 };
}
// 상대가 여럿인 판을 이기면 그 판의 코인이 커진다(many: 둘이면 1.5배, 셋이면 2배). 처음 깬 선물과 쌓인 선물에는 곱하지 않는다
// 악당을 많이 물리칠수록 코인을 더 준다. 한 판에서는 5, 10, 15로 커지고, 지금까지 물리친 수(db.beaten)가 쌓이면 선물을 준다
const GIFTS = [[10, 50], [30, 100], [60, 200], [100, 300], [150, 400]], bounty = n => 5 * n * (n + 1) / 2, many = n => (n + 1) / 2, nextGift = n => GIFTS.find(g => g[0] > n) || [n - n % 50 + 50, 400];
function giftsFor(from, to) { let sum = 0; for (let g = nextGift(from); g[0] <= to; g = nextGift(g[0])) sum += g[1]; return sum; }
const eul = w => w + ((w.charCodeAt(w.length - 1) - 0xac00) % 28 ? '을' : '를');
async function nextFoe(b, me) { // 앞의 악당이 쓰러지면 뒤에서 기다리던 악당이 나온다
  foeSay(`lose_${b.boss.id}_1`, { now: true }); sfx.down(); log('악당 쓰러짐', b.boss.name, '-', `${b.wave + 1}/${b.foes.length}`, 0); msg(`${eul(b.boss.name)} 물리쳤어요! 코인 +${5 * (b.wave + 1)}`, 1700); const id = b.foes[b.wave + 1].id, go = Stage.next(id); await sleep(700); if (me !== session) return; meet(b); paintHp(); Voice.music(b.wave === b.foes.length - 1 ? 'boss' : 'battle'); await go; if (me !== session) return;
  b.charge = null; newCharge(b, .15); foeSay(any(b.boss.intro)); ask();
}
// 연출은 한 번에 하나씩 차례대로 한다. 그동안 악당의 마법은 멈춘다
function turn(fn) { const b = battle, me = session; b.acting++; b.line = b.line.then(async () => { if (me === session && !b.over) await fn(b, me); }).catch(e => log('오류', '-', '-', '-', 0, e.message)).finally(() => b.acting--); }
function ask() {
  const b = battle; if (!b || b.over) return; $('panel').classList.toggle('two', b.two); $('wordBtn').setAttribute('aria-pressed', b.two); $('wordBtn').textContent = b.two ? '한 글자로' : '단어 마법'; $('cap1').textContent = $('cap2').textContent = ''; requestAnimationFrame(() => { if (battle === b) { Stage.settle(); placeBubble(); } });
  if (b.mode === 'free') { b.task = { free: true, t0: Date.now() }; for (const [i, x] of [B1, B2].entries()) if (i && !b.two) x.clear(); else x.free(); return paintGuess(); }
  if (b.i >= b.queue.length) b.queue.push(...(b.review && !b.said.drill && (b.said.drill = 1) ? [...drill] : order(b.L))); const w = b.two ? pickWord(b) : null, hs = w ? [...w.w].map(c => BY[c]) : [b.queue[b.i]];
  b.task = { hs, w, i: 0, pts: [], hits: [] }; if (hs.includes(b.charge?.h)) newCharge(b, b.charge.t / b.gap);   // 악당이 문제와 같은 글자를 쓰면 답이 보이므로 바꾼다
  $('hun').textContent = w ? w.read : both(hs[0]); $('mean').textContent = w ? w.mean : hs[0].note || ''; if (w) { $('cap1').textContent = both(hs[0]); $('cap2').textContent = both(hs[1]); } $('hun').classList.remove('dim'); fit($('hun'));
  B1.set(hs[0].char); if (w) B2.set(hs[1].char); else B2.clear(); Voice.say(w ? [...hs.map(vChar), vWord(w)] : [vChar(hs[0])]); step();
}
function step() { // 지금 칸을 쓰기 시작한다
  const b = battle, t = b.task, h = t.hs[t.i], bd = t.bd = t.i ? B2 : B1, n = h.n, me = session; Object.assign(t, { points: 5, hit: 5 + plus(h), hints: 0, shown: 0, stroke: 0, miss: 0, t0: Date.now() });
  $('hint').disabled = false; paintScore(); Stage.aura(h.color); nudge();
  bd.quiz({
    showHintAfterMisses: false, highlightOnComplete: true, highlightCompleteColor: h.color, strokeHighlightDuration: 140,
    onCorrectStroke: d => { t.stroke = d.strokeNum + 1; t.shown = Math.max(t.shown, t.stroke); if (t.shown >= n) $('hint').disabled = true; sfx.stroke(d.strokeNum); nudge(); },
    onMistake: d => {
      t.miss++; sfx.miss(); bd.shake(); nudge(); const back = bd.verdict === 'back'; log('획', h.char + (d.strokeNum + 1), back ? '반대 방향' : '다른 획', '틀림', Date.now() - t.t0, bd.kind); ink(h.char + '!' + (d.strokeNum + 1), [bd.raw]);
      if (d.mistakesOnStroke >= 2 && t.shown <= d.strokeNum) hint(true); else msg(back ? '반대 방향으로 그어 봐요' : '이 획이 아니에요. 다시 한번!');
    },
    onComplete: () => done(me)
  });
}
let nudgeT; function nudge() { $('hint').classList.remove('nudge'); clearTimeout(nudgeT); nudgeT = setTimeout(() => { if (battle?.task) $('hint').classList.add('nudge'); }, 9000); }
function hint(auto) { // 힌트 한 번에 흐린 획 하나, 공격 1점 감소(최소 1점). points 는 5점 기준으로, 복습 날짜와 코인에 쓴다
  const t = battle?.task; if (!t?.hs) return; const i = Math.max(t.shown, t.stroke), n = t.hs[t.i].n; if (i >= n) return;
  t.bd.hintStroke(i); t.shown = i + 1; t.hints++; t.points = Math.max(1, 5 - t.hints); t.hit = Math.max(1, 5 + plus(t.hs[t.i]) - t.hints); paintScore(); sfx.hint(); nudge(); if (t.shown >= n) $('hint').disabled = true; if (auto) msg('흐린 획을 따라 그어 봐요');
}
function done(me) {
  if (me !== session) return; const b = battle, t = b.task, h = t.hs[t.i], p = t.points, d = t.hit; t.pts.push(p); t.hits.push(d); b.got.push({ h, p: d }); b.score += p; t.bd.mode = 'off'; t.bd.el.classList.remove('on'); t.bd.el.classList.add('done');
  log(t.w ? '단어 쓰기' : '쓰기', h.char, `힌트 ${t.hints}, 실수 ${t.miss}`, d + '점', Date.now() - t.t0, t.bd.kind); ink(h.char, t.bd.wrote); learn(h, p); tempo('lesson', (Date.now() - t.t0) / 1000 / (3.5 + 1.1 * h.n));
  if (t.i + 1 < t.hs.length) { t.i++; sfx.tap(); return step(); }
  if (!t.w) { if (p <= 2 && (b.retry[h.char] = (b.retry[h.char] || 0) + 1) <= 2) b.queue.splice(b.i + 3, 0, h); b.i++; } // 두 문제 뒤에 다시
  if (!t.w && d >= 8 && !b.said.big) { b.said.big = 1; msg('획이 많은 글자라 더 세게 때려요!', 2000); }
  const hits = t.hits; if (t.w) { hits[1] += 3; learnWord(t.w); } attack({ hs: t.hs, w: t.w, hits, perfect: t.pts.every(x => x === 5) });
}
// 아이가 쓰는 빠르기를 천천히 따라간다. 빨리 쓰면 악당도 빨라지고, 느리면 조금 기다려 준다
function tempo(m, r) { if (!db.test) db.speed[m] = (db.speed[m] || 1) * .8 + Math.max(.4, Math.min(1.8, r)) * .2; }
function attack(a) { battle.task = null; $('hint').disabled = $('fire').disabled = true; $('hint').classList.remove('nudge'); clearTimeout(nudgeT); turn((b, me) => heroTurn(b, me, a)); }
async function heroTurn(b, me, a) {
  await sleep(180); if (me !== session) return; const W = gearOf('weapon'), AL = gearAllies(), main = a.hits.reduce((x, y) => x + y, 0), extra = []; let sum = main;
  if (sum < b.hp && W.atk) { extra.push(['weapon', W.atk]); sum += W.atk; }
  AL.forEach((al, idx) => { if (al.atk && sum < b.hp) { extra.push(['ally:' + idx, al.atk]); sum += al.atk; } });
  const final = sum >= b.hp, name = a.w ? a.w.read : a.hs[0].move; bubble(''); Voice.say(a.w ? [vWord(a.w)] : [vChar(a.hs[0])], { now: true, rate: 1.05 });
  await Stage.cast('hero', a.hs, { hits: a.hits, shout: name, extra, final, onFx: magicSound, onHit: (d, k) => { if (me !== session) return; const over = b.hp - d <= 0; typeof k === 'string' ? sfx.clang() : sfx.hit(over); b.hp -= d; paintHp(); if (typeof k !== 'string' && !over) react(b, k, a); } });
  if (me !== session) return; b.charge.t = Math.max(0, b.charge.t - b.gap * (.08)); const heal = AL.reduce((s, al) => s + (al.heal || 0), 0); if (heal && a.perfect && b.me < ME && b.hp > 0) { b.me = Math.min(ME, b.me + heal); paintHp(); sfx.heal(); Stage.heal(heal); }
  if (b.hp <= 0) return b.wave < b.foes.length - 1 ? nextFoe(b, me) : end(true); ask();
}
const magicSound = h => (sfx[h.fx] || sfx.dash)(h);
function react(b, h, a) { // 맞은 마법에 어울리는 악당의 말
  const once = k => !b.said[k] && (b.said[k] = 1), f = h.fx, cold = h.arg === 'snow' || '氷雪冬寒冷'.includes(h.char); if (b.hp < b.max * .35 && b.boss.hp > 1 && once('angry')) { b.gap *= .82; return foeSay('angry_1', { skip: true }); }   // 우두머리는 화가 나면 더 빨리 쓴다
  if (a.w && a.hs[1] !== h) return; const k = a.w ? any(['word_1', 'word_2']) : f === 'pour' ? (once('wet') ? 'wet_1' : 'wet_2') : f === 'flood' ? 'wet_2' : f === 'stream' || f === 'burn' ? any(['burn_1', 'burn_2']) : f === 'dirt' ? 'mud_1' : f === 'shrink' ? 'small_1' : cold || f === 'ice' ? 'cold_1' : f === 'bolt' ? 'shock_1' : f === 'fall' && Math.random() < .5 ? 'flat_1' : any(['hurt_1', 'hurt_2', 'hurt_3', 'hurt_4']); if (['pour', 'burn', 'dirt', 'shrink'].includes(f) || Math.random() < .7) foeSay(k, { skip: true });
}
function newCharge(b, t = 0) { const now = b.task?.hs?.map(h => h.char) || [], c = any([...b.boss.chars].filter(c => c !== b.charge?.h.char && !now.includes(c))); b.charge = { h: BY[c], t: b.gap * t }; }
setInterval(() => { // 악당이 한자를 써 나간다. 다 쓰면 공격한다
  const b = battle; if (!b || b.over || b.acting || document.hidden || document.querySelector('dialog[open]')) return; b.charge.t += .1; Stage.charge(b.charge.h, Math.min(1, b.charge.t / b.gap));
  if (b.charge.t >= b.gap) return turn(foeTurn); if (Date.now() - touched > 14000 && !b.said.idle) { b.said.idle = 1; foeSay('idle_1', { skip: true }); }
}, 100);
async function foeTurn(b, me) {
  const h = b.charge.h, guard = gearAllies().reduce((s, al) => s + (al.guard || 0), 0), d = Math.max(1, b.power - guard); foeSay(h.char);
  await Stage.cast('foe', [h], { hits: [d], onFx: magicSound, onHit: () => { if (me !== session) return; b.me = Math.max(0, b.me - d); paintHp(); sfx.hurt(); if (guard) Stage.block(b.power - d); navigator.vibrate?.(40); } });
  if (me !== session) return; log('악당 공격', h.char, '-', `체력 ${b.me}`, 0); newCharge(b); if (b.me <= 0) return end(false); if (Math.random() < .35) foeSay(any(['laugh_1', 'laugh_2']), { skip: true });
}
function learn(h, p) { // 두 번 연속 잘 쓰면 복습 졸업, 그 뒤 1일 → 3일 → 7일 간격
  if (db.test) return; const s = db.chars[h.char] = { ...stat(h.char) }; s.seen++; s.last = today();
  if (p >= 4) { s.streak++; if (s.streak >= 2) s.again = false; s.due = today([1, 1, 3, 7][Math.min(3, s.streak)]); } else { s.streak = 0; s.writeWeak++; s.due = today(1); if (p <= 2) s.again = true; } save();
}
function learnWord(w) { if (db.test) return; const s = db.words[w.w] ||= { n: 0 }; s.n++; s.last = today(); save(); }
async function end(win) {
  const b = battle, me = session, m = b.mode, q = m === 'lesson' && !b.review ? quest(b.L) : null, stars = !win ? 0 : b.me >= ME * .6 ? 3 : b.me >= ME * .25 ? 2 : 1, first = !!q && win && !road()[b.L]; b.over = true; b.task = null; for (const x of [B1, B2]) x.off(); $('hint').disabled = $('fire').disabled = true; Stage.charge(null); bubble('');
  const beat = win ? b.foes.length : b.wave, all = db.beaten + beat, gift = giftsFor(db.beaten, all), base = bounty(beat) + (win ? Math.round(b.score) + 10 + (b.review ? 0 : 2 * b.L) : Math.max(3, Math.round(b.score / 2))), extra = win ? Math.round(base * (many(b.foes.length) - 1)) : 0;
  const gain = base + extra + gift + (first ? q.foes.length > 2 ? 50 : 20 : 0), had = bag().wallet, to = win ? b.L + (b.me >= ME * .75 ? 2 : 1) : Math.max(1, b.L - (db.lost[m] || b.L > 5 ? 2 : 1));   // 거의 안 맞고 이기면 두 단계 어렵게, 높은 단계에서 지거나 이어서 지면 두 단계 쉽게
  if (!db.test) { db.wallet += gain; db.total += gain; db.beaten = all; if (q) { db.heat = Math.max(-4, Math.min(8, db.heat + (win ? +(b.me >= ME * .4) : db.lost[m] ? -2 : -1))); if (win) db.lv.lesson = Math.min(LAST, Math.max(db.lv.lesson, b.L + 1)); } else if (!b.review) db.lv.free = to; if (!b.review) db.lost[m] = win ? 0 : db.lost[m] + 1; db.plays++; }
  if (q && win) road()[b.L] = Math.max(road()[b.L] || 0, stars); if (!db.test) save(); log('전투 끝', q ? '모험' : b.review ? '틀린 글자' : '자유 대결', q ? `${b.L}. ${q.place}, ${b.got.length}글자, 난이도 ${db.heat}` : `${b.L}단계, ${b.got.length}글자`, `악당 ${beat}명, ` + (win ? '승리' + (q ? ` 별 ${stars}` : '') : '패배'), 0, `코인 ${gain}`);
  if (win) {
    foeSay(`lose_${b.boss.id}_1`, { now: true }); sfx.win(); await Stage.defeat(); if (me !== session) return;
    const p = $('purse'), n = Math.min(34, gain); let k = 0; p.textContent = had; p.classList.add('on'); await sleep(60); const r = p.getBoundingClientRect(); await Stage.coins(n, { x: r.left + 22, y: r.top + r.height / 2 }, () => { k++; sfx.coin(); p.textContent = Math.round(had + gain * k / n); }); await sleep(350);
  } else { foeSay('win_1', { now: true }); sfx.lose(); await Stage.beaten(); await sleep(1500); }
  if (me !== session) return; if (q && win && q.end.length && !told('e' + b.L)) { if (!await story(b.L, 'end')) return; hear('e' + b.L); } finish(b, win, gain, to, q, stars, first, { beat, all, gift, extra });
}
function finish(b, win, gain, to, q, stars, first, { beat, all, gift, extra }) {
  show('result'); won = q && win ? { n: b.L, stars, first } : null; $('resStars').hidden = !stars || !q; [...$('resStars').children].forEach((e, i) => e.classList.toggle('off', i >= stars)); $('resTitle').textContent = q && win ? '퀘스트 성공!' : win ? b.foes.length > 1 ? `악당 ${b.foes.length}명을 모두 물리쳤어요!` : `${eul(b.boss.name)} 물리쳤어요!` : '아쉬워요! 다시 도전해요'; $('resCoin').textContent = `+${gain}`; const next = q ? '' : rule(to, 'free').boss.name; $('again').textContent = q ? win ? '한 번 더' : '다시 도전' : '한 번 더'; $('again').className = q && win ? 'tile' : 'big'; $('resMap').className = q && win ? 'big' : 'tile'; $('resMap').hidden = !q; $('resExam').hidden = !b.review; $('again').dataset.n = b.L;
  $('resSub').textContent = db.test ? '테스트 모드라서 저장하지 않았어요.' : q ? win ? `${b.L}. ${q.place}${first ? ' · 처음 깬 선물도 받았어요!' : stars < 3 ? ' · 덜 맞으면 별을 더 받아요' : ''}` : '다음 판은 조금 쉬워져요. 이번에는 꼭 이길 수 있어요!' : b.review ? win ? '시험에서 틀린 글자로 이겼어요! 이제 다시 도전해 볼까요?' : '틀린 글자를 한 번 더 써 봐요.' : win ? `다음은 ${to}단계 ${next}이에요. ${to > b.L + 1 ? '아주 잘해서 두 단계 올라가요!' : '조금 더 강해져요.'}` : to < b.L ? `다음 판은 ${to}단계예요. 조금 쉬워져요.` : '이번에는 꼭 이길 수 있어요.'; $('again').dataset.mode = b.review ? 'review' : b.mode; guide(win ? 'win' : 'lose');
  const [at, prize] = nextGift(all), from = Math.max(0, ...GIFTS.map(g => g[0]).filter(n => n <= all), all - all % 50 >= 150 ? all - all % 50 : 0);   // 물리친 악당 수와 다음 선물
  $('resBeat').innerHTML = `${beat ? `<b>물리친 악당 ${beat}명 +${bounty(beat)}${extra ? `<em>${beat}명 모두 이겨서 코인 ${many(beat)}배 +${extra}</em>` : ''}${gift ? `<em>${from}명 달성 선물 +${gift}</em>` : ''}</b>` : ''}<div class="hp"><i style="width:${(all - from) / (at - from) * 100}%"></i></div><small>모두 ${all}명 · ${at - all}명 더 물리치면 선물 +${prize}</small>`;
  const best = new Map(); for (const { h, p } of b.got) best.set(h.char, { h, p: Math.max(p, best.get(h.char)?.p || 0) });
  $('resList').replaceChildren(...[...best.values()].map(({ h, p }) => { const li = document.createElement('li'), c = document.createElement('b'); c.textContent = h.char; li.append(c, `${both(h)} · ${p}점`); return li; }));
}

// ---------- 이야기 ----------
// 대사 안의 {水} 는 "물 수"로 읽고, 화면에는 한자를 함께 보여 준다
let taleEnd = null, won = null; const told = k => !db.test && db.tales[k], hear = k => { if (!db.test) { db.tales[k] = 1; save(); } }, plain = t => t.replace(/\{(.)\}/g, (_, c) => both(BY[c]));
const FACE = { brush: [.86, .19, .34], dark: [.47, .19, .36], ice: [.48, .19, .38], fire: [.5, .19, .4], rock: [.45, .2, .4], twin: [.52, .27, .66], swamp: [.45, .4, .62], ghost: [.4, .36, .66], gold: [.44, .29, .58], 'imp-blue': [.38, .21, .44], 'imp-red': [.39, .21, .46], violet: [.48, .15, .36], mask: [.44, .33, .54], honse: [.46, .15, .4] };
function face(who) { // 말하는 이의 얼굴. 한획은 주인공이 든 붓이다
  const cv = $('taleFace'), im = who === 'brush' ? heroPic : Road.pic(who), f = FACE[who]; cv.hidden = !im?.width || !f; if (cv.hidden) return; const c = cv.getContext('2d'), s = f[2] * im.width; cv.width = cv.height = 220; c.fillStyle = who === 'brush' ? '#d8f1ff' : '#3a2530'; c.fillRect(0, 0, 220, 220); c.drawImage(im, f[0] * im.width - s / 2, f[1] * im.height - s / 2, s, s, 0, 0, 220, 220);
}
async function tell(list, pack, onLine) { // list: [누가, 글, 음성 이름]. 끝까지 보면 true, 다른 화면으로 가면 false
  const me = session, box = $('tale'); box.hidden = false; Voice.load(pack);
  for (let i = 0; i < list.length; i++) {
    const [who, t, key] = list[i], f = FOE[who], go = $('taleNext'); $('taleWho').textContent = f ? f.name : who === 'brush' ? '한획' : ''; $('taleWho').hidden = who === 'say'; box.dataset.who = f && !(who === 'imp-blue' && /^(25|26|49)/.test(key)) ? 'foe' : who; face(who); onLine?.(i); if (document.body.dataset.screen === 'tale') Stage.talk(who);
    $('taleLine').replaceChildren(...t.split(/(\{.\})/).filter(Boolean).map(x => { if (x[0] !== '{') return x; const b = document.createElement('b'), h = document.createElement('i'); h.textContent = x[1]; b.append(h, both(BY[x[1]])); return b; }));
    go.textContent = i < list.length - 1 ? '다음' : '좋아, 가자!'; go.disabled = true; go.classList.remove('nudge'); let on = true; setTimeout(() => { if (on) go.disabled = false; }, 700);
    Voice.say([[pack, key, plain(t)]], { now: true, foe: !!f, rate: f?.rate || 1 }).then(() => { if (on && me === session) go.classList.add('nudge'); }); const r = await new Promise(res => taleEnd = res); on = false; taleEnd = null; if (r === 'gone' || me !== session) return false; Voice.hush(); if (r === 'skip') break;
  }
  box.hidden = true; return true;
}
const lines = (L, key) => L.map((l, i) => [...l, key + i]);
function story(n, part) { const L = quest(n)[part], f = L.find(l => FOE[l[0]]); show('tale'); Stage.scene('story', [f ? f[0] : quest(n).foes.at(-1)], Q.chapters[chapOf(n)].skin, part === 'end'); wear(); return tell(lines(L, `${n}${part[0]}`), 'q' + (chapOf(n) + 1)); }

// ---------- 모험 지도 ----------
let heroPic = null, bannerT; const heroSrc = () => ART.heroWeapons?.[bag().weapon] || ART.hero;
function banner(t, ms = 3600) { const b = $('banner'); b.textContent = t; b.classList.add('on'); clearTimeout(bannerT); bannerT = setTimeout(() => b.classList.remove('on'), ms); }
function paintQuest(n) { // 아래 칸: 고른 퀘스트의 할 일과 되찾을 글자
  const q = quest(n), can = n <= openTo(), s = road()[n] || 0, c = Q.chapters[chapOf(n)]; $('quest').dataset.n = n; $('mapTitle').textContent = `${chapOf(n) + 1}장 ${c.name}`; $('rank').textContent = TITLE[chaptersWon()]; $('qNo').textContent = n; $('quest').classList.toggle('boss', n === c.to); $('qPlace').textContent = can ? q.place : '아직 갈 수 없어요'; $('qGoal').textContent = can ? q.goal : '앞에 있는 곳을 먼저 되찾아요'; $('qFoes').textContent = can && q.foes.length > 1 ? `악당 ${q.foes.length}명 · 이기면 코인 ${many(q.foes.length)}배` : ''; $('go').disabled = !can; $('go').textContent = s ? '다시 가기' : '출발!'; $('qTale').hidden = !can || !(told('o' + n) || s);
  $('qChars').hidden = !can; $('qChars').replaceChildren(...(can ? newOf(n) : []).map(h => { const b = document.createElement('button'), i = document.createElement('b'); i.textContent = h.char; b.append(i, both(h)); b.classList.toggle('got', stat(h.char).seen > 0); b.onclick = () => Voice.say([vChar(h)], { now: true }); return b; })); $('qChars').scrollTo(0, 0);
}
async function openMap(sel) { // 방금 깬 곳이 있으면 그곳의 색이 돌아오는 것부터 보여 준다
  show('map'); const me = session, w = won; won = null; const next = here(), at = w?.first ? w.n : sel || next; Voice.load('q' + (chapOf(at) + 1)); banner('', 0); $('quest').hidden = false; $('map').classList.remove('telling');
  if (!told('p')) { $('quest').hidden = true; await Road.full(true); if (me !== session) return; $('map').classList.add('telling'); if (!await tell(lines(Q.prologue, 'p'), 'q1', i => { if (!i) Road.over(); if (i === 1) sfx.night(); if (i === 2) Road.fade(); })) return Road.full(false); hear('p'); $('quest').hidden = false; $('map').classList.remove('telling'); await Road.full(false); }
  const r = { ...road() }; if (w?.first) delete r[w.n]; paintQuest(at); await Road.open({ road: r, open: w?.first && !db.test ? Math.max(w.n, Object.keys(r).length ? Math.min(openTo(), w.n) : 1) : openTo(), sel: at, hero: heroSrc() }, n => { paintQuest(n); }); if (me !== session || !w?.first) return;
  $('go').disabled = true; sfx.win(); const c = Q.chapters[chapOf(w.n)]; if (w.n === c.to && chaptersWon() > 0) setTimeout(() => { if (me === session) banner(`${c.name}, 모두 되찾았어요! 새 칭호는 ${TITLE[chaptersWon()]}!`, 4600); }, 1700);
  const ok = await Road.won(w.n, w.stars, next); if (me !== session) return; if (!ok) await Road.open({ road: road(), open: openTo(), sel: next, hero: heroSrc() }, paintQuest); if (me === session) paintQuest(next); if (w.n === LAST && !told('z')) { $('quest').hidden = true; if (await tell(lines(Q.epilogue, 'z'), 'q6', i => { if (!i) Road.over(); })) { hear('z'); $('quest').hidden = false; Road.whole(false); } }
}
async function startQuest(n) { if (n > openTo()) return; if (!told('o' + n)) { if (!await story(n, 'open')) return; hear('o' + n); } startBattle('lesson', n); }
async function retell(n) { if (await story(n, 'open') && (!road()[n] || !quest(n).end.length || await story(n, 'end'))) openMap(n); }

// ---------- 자유 대결: 아무 한자나 써서 공격 ----------
const power = h => 2 + Math.ceil(h.n / 2), seen = bd => bd.guess?.sure ? BY[bd.guess.best.char] : null;
function recog(bd) { clearTimeout(bd.timer); bd.guess = bd.strokes.length ? Recognizer.read(bd.points()) : null; if (battle.two) pairUp(); paintGuess(); }
function pairUp() { // 두 글자를 따로 보지 않고, 단어장에 있는 짝이 되는지까지 함께 본다
  const g = [B1, B2].map(b => b.guess); if (!g[0]?.list.length || !g[1]?.list.length) return; let top = null; const may = g => g.sure && g.best.p > .8 ? [g.best] : g.list;   // 또렷하게 읽은 글자는 단어에 맞추려고 바꾸지 않는다(刀를 日本의 日로 보지 않게)
  for (const x of may(g[0])) for (const y of may(g[1])) { const s = x.s + y.s + (WBY[x.char + y.char] ? 3 : 0); if (x.cost < .24 && y.cost < .24 && (!top || s > top.s)) top = { s, x, y }; }
  if (top && WBY[top.x.char + top.y.char]) [top.x, top.y].forEach((v, i) => Object.assign(g[i], { best: v, sure: true }));
}
function onInk(bd) { clearTimeout(bd.timer); bd.guess = null; bd.timer = setTimeout(() => battle?.task?.free && !bd.cur && recog(bd), 420); paintGuess(); }   // 쓰는 도중에는 이름을 띄우지 않는다
function paintGuess() {
  const b = battle, a = seen(B1), c = b.two ? seen(B2) : null, some = B1.strokes.length || (b.two && B2.strokes.length), name = (h, bd) => h ? both(h) : bd.strokes.length ? '…' : '';
  if (b.two) { const w = a && c && WBY[a.char + c.char]; $('cap1').textContent = name(a, B1) || '첫째 글자'; $('cap2').textContent = name(c, B2) || '둘째 글자'; $('hun').textContent = w ? w.read : '단어를 써요'; $('mean').textContent = w ? w.mean : '두 글자로 된 한자어를 써서 공격해요'; }
  else { $('hun').textContent = name(a, B1) || '한자를 써요'; $('mean').textContent = a ? `힘 ${power(a)}` + (b.used[a.char] ? ' · 같은 글자를 또 쓰면 약해져요' : '') : some ? '다 썼으면 공격을 눌러요' : '아는 한자를 마음껏 써서 공격해요'; }
  $('hun').classList.toggle('dim', b.two ? !(a && c) : !a); fit($('hun')); $('fire').disabled = !some; $('undo').disabled = $('wipe').disabled = !some; if (a) Stage.aura(a.color);
}
function fire() {
  const b = battle, t = b?.task; if (!t?.free) return; const bs = b.two ? [B1, B2] : [B1];
  for (const x of bs) { if (!x.strokes.length) return msg(b.two ? '두 칸을 모두 채워요' : '한자를 먼저 써요'); if (!x.guess) recog(x); }
  for (const x of bs) if (!x.guess.sure) { const l = x.guess.list; log('자유', '-', l.slice(0, 3).map(v => v.char + v.cost.toFixed(3)).join(' '), '못 알아봄', Date.now() - t.t0, x.kind); ink('못 알아봄', x.points()); for (const y of bs) if (!y.guess.sure) y.fade(); msg('조금 더 또박또박, 새로 써 볼까요?', 2600); return guide('unknown', { now: true }); }
  const hs = bs.map(seen), w = b.two ? WBY[hs[0].char + hs[1].char] : null; if (b.two && !w && WBY[hs[1].char + hs[0].char] && !t.swap) { t.swap = 1; msg('두 글자의 순서를 바꾸면 단어가 돼요', 2600); return guide('swap_word', { now: true }); }
  const id = w ? w.w : '', again = id && (b.used[id] = (b.used[id] || 0) + 1);
  const hits = hs.map((h, i) => { const x = bs[i], right = x.guess.best.order; let p = power(h) + (right ? 1 : 0); const n = b.used[h.char] = (b.used[h.char] || 0) + 1; if (w) p *= again > 1 ? .75 : 1.5; else if (n > 1) p /= n; p = Math.max(1, Math.round(p));
    log('자유', h.char, x.guess.list.slice(0, 3).map(l => l.char + l.cost.toFixed(3)).join(' '), `${p}점${right ? '' : ', 획순 다름'}`, Date.now() - t.t0, x.kind); ink(h.char, x.points()); if (!i) tempo('free', (Date.now() - t.t0) / 1000 / (b.two ? 19 : 9.5)); learn(h, right ? 5 : 4); b.got.push({ h, p }); b.score += p; x.mode = 'off'; x.el.classList.remove('on'); x.el.classList.add('done'); return p; });
  if (w) learnWord(w); else if (b.two) { msg('단어장에 없는 말이라 따로따로 공격해요', 2200); guide('not_word', { skip: true }); } $('undo').disabled = $('wipe').disabled = true; attack({ hs, w, hits, perfect: true });
}
function idea() { // 생각이 안 날 때: 뜻과 소리만 알려 준다
  const b = battle, P = pool(Math.max(3, b.L + 2)), pick = a => a.sort(() => Math.random() - .5).slice(0, 3); if (b.two) { const S = new Set(P.map(h => h.char)); return msg('이런 단어는 어때요? ' + pick(WORDS.filter(w => [...w.w].every(c => S.has(c)) && !b.used[w.w])).map(w => w.read).join(', '), 5000); }
  msg('이런 글자는 어때요? ' + pick(P.filter(h => !b.used[h.char])).map(both).join(', '), 5000);
}
function toggleWord() { const b = battle; if (!b || b.over) return; b.two = !b.two; sfx.tap(); bubble(''); msg(''); if (b.two && !b.said.word) { b.said.word = 1; if (!Object.keys(db.words).length) guide(b.mode === 'free' ? 'word_free' : 'word_lesson', { now: true }); } if (b.task) ask(); else { $('wordBtn').setAttribute('aria-pressed', b.two); $('wordBtn').textContent = b.two ? '한 글자로' : '단어 마법'; } }

// ---------- 무기와 부하 ----------
function paintShop() {
  const g = bag(); if (!Array.isArray(g.allies)) g.allies = g.ally ? [g.ally] : []; $('shopCoin').textContent = g.wallet;
  for (const [id, kind] of [['weapons', 'weapon'], ['allies', 'ally']]) $(id).replaceChildren(...ITEMS.filter(i => i.kind === kind).map(it => {
    const own = g.items.includes(it.id), idx = kind === 'ally' ? g.allies.indexOf(it.id) : -1, on = kind === 'ally' ? idx >= 0 : g.weapon === it.id;
    const el = document.createElement('article'), btn = document.createElement('button'), pic = document.createElement('canvas'), m = Stage.medal(it); pic.width = pic.height = 240; const k = 240 / Math.max(m.width, m.height); pic.getContext('2d').drawImage(m, 120 - m.width * k / 2, 120 - m.height * k / 2, m.width * k, m.height * k);
    el.className = 'item' + (on ? ' on' : own ? ' own' : ''); const h = document.createElement('b'), s = document.createElement('small'), p = document.createElement('p'); h.textContent = it.name; s.textContent = `${it.hanja} ${it.read}`; p.textContent = it.about; const lack = it.price - g.wallet;
    const onLabel = kind === 'weapon' ? '들고 있어요' : g.allies.length >= 2 ? (idx === 0 ? '왼쪽 함께 (빼기)' : '오른쪽 함께 (빼기)') : '함께 가요 (빼기)';
    btn.className = on ? 'tile' : own ? 'hint' : 'buy'; btn.textContent = on ? onLabel : own ? (kind === 'weapon' ? '들기' : '데려가기') : lack > 0 ? `${lack}개 더 모으면` : it.price; if (!own && lack <= 0) btn.classList.add('coin'); btn.disabled = (kind === 'weapon' && on) || (!own && lack > 0);
    btn.onclick = () => { if (!own && !btn.dataset.sure) { btn.dataset.sure = 1; btn.classList.remove('coin'); btn.textContent = `${it.price}개로 살래요!`; sfx.tap(); setTimeout(() => btn.isConnected && paintShop(), 4000); return; }
      if (!own) { g.wallet -= it.price; g.items.push(it.id); sfx.buy(); guide('bought', { now: true }); log('상점', it.name, `${it.price}개`, '샀음', 0, `남은 코인 ${g.wallet}`); } else sfx.tap();
      if (kind === 'weapon') g.weapon = it.id;
      else { if (on) g.allies = g.allies.filter(x => x !== it.id); else g.allies = g.allies.length < 2 ? [...g.allies, it.id] : [g.allies[1], it.id]; g.ally = g.allies[0] || ''; }
      if (!db.test) save(); wear(); paintShop(); if (!own) $(id).children[ITEMS.filter(i => i.kind === kind).indexOf(it)].classList.add('new'); };
    el.append(pic, h, s, p, btn); return el;
  }));
}
function openShop() { show('shop'); paintShop(); }

// ---------- 글자 카드 ----------
let card, tab = '8급'; const LEVELS = ['8급', '7급', '6급', '5급', '마법'];
function paintDeck() { Voice.load(PACK[tab]); Voice.load('x' + PACK[tab][1]); for (const b of $('tabs').children) b.setAttribute('aria-pressed', b.textContent === tab); $('deck').replaceChildren(...HANJA.filter(h => h.level === tab).map(h => { const b = document.createElement('button'), c = document.createElement('b'); b.dataset.c = h.char; c.textContent = h.char; b.append(c, both(h)); b.onclick = () => openCard(h); return b; })); $('deck').scrollTo(0, 0); }
function openCard(h) {
  card = h; for (const b of $('deck').children) b.setAttribute('aria-pressed', b.dataset.c === h.char); $('cHun').textContent = both(h); fit($('cHun')); $('cNote').textContent = h.note || '';
  $('cWords').replaceChildren(...EX[h.char].map(k => WBY[k]).map(w => { // 누르면 읽어 준다. 배우는 글자는 색으로 표시한다
    const e = document.createElement('button'), b = document.createElement('b'), r = document.createElement('strong'), m = document.createElement('small'); for (const c of w.w) { const x = document.createElement(c === h.char ? 'i' : 'span'); x.textContent = c; b.append(x); } r.textContent = w.read; m.textContent = w.mean; e.append(b, r, m); e.onclick = () => Voice.say([vWord(w)], { now: true }); return e;
  })); Voice.say([vChar(h)], { now: true }); playCard();
}
function playCard() { cBoard.set(card.char, { showOutline: true }); cBoard.w.animateCharacter(); }
function trace() { cBoard.set(card.char, { showOutline: true }); cBoard.quiz({ showHintAfterMisses: 2, highlightColor: '#1477d4', leniency: 1.3, highlightCompleteColor: card.color, onCorrectStroke: d => sfx.stroke(d.strokeNum), onMistake: () => { sfx.miss(); cBoard.shake(); }, onComplete: () => { log('따라 쓰기', card.char, '-', '완료', 0, cBoard.kind); cBoard.off(); Voice.say([vChar(card)], { now: true }); } }); }

// ---------- 설정 ----------
function openPin() { $('pinTitle').textContent = db.pin ? '비밀번호를 넣어 주세요' : '부모님이 쓸 비밀번호 네 자리를 정해 주세요'; $('pinInput').value = ''; $('pinErr').textContent = ''; $('pin').showModal(); $('pinInput').focus(); }
function openSettings() { $('logText').value = report(); $('heroName').value = db.name; $('testMode').checked = db.test; $('musicVol').value = db.music; $('penOnly').checked = db.penOnly; $('setLesson').value = db.lv.lesson; $('setFree').value = db.lv.free; $('ver').textContent = `앱 ${VERSION} · 한자 ${HANJA.length}자 · 단어 ${WORDS.length}개`; if (!$('orders').children.length) paintOrders('8급'); $('settings').showModal(); }
function paintOrders(lv) {
  const tf = HanziWriter.getScalingTransform(58, 58, 4).transform; $('orderLevel').value = lv;
  $('orders').innerHTML = HANJA.filter(h => h.level === lv).map(h => { const s = STROKES[h.char].strokes; return `<div class="order"><span>${h.char} ${both(h)}</span>${s.map((_, i) => `<svg viewBox="0 0 58 58"><g transform="${tf}">${s.slice(0, i + 1).map((d, k) => `<path d="${d}" fill="${k === i ? '#e23a26' : '#10262b'}"/>`).join('')}</g></svg>`).join('')}</div>`; }).join('');
}

async function boot() {
  const get = u => fetch(u).then(r => { if (!r.ok) throw Error(u + ' ' + r.status); return r.json(); }); let art, recog, exam; [HANJA, WORDS, STROKES, ITEMS, LINES, EX, art, recog, Q, exam] = await Promise.all(['hanja', 'words', 'strokes', 'items', 'lines', 'examples', 'art', 'recog', 'quests', 'exam'].map(n => get(`data/${n}.json`)));
  MAIN = HANJA.filter(h => h.level !== '마법'); BY = Object.fromEntries(HANJA.map(h => [h.char, h])); WBY = Object.fromEntries(WORDS.map(w => [w.w, w])); WORDS = WORDS.filter(w => !w.x);   // 단어 마법에는 배우는 한자 두 글자로 된 단어만 쓴다
  B1 = new Board($('board'), STROKES, () => db.penOnly); B2 = new Board($('board2'), STROKES, () => db.penOnly); cBoard = new Board($('cBoard'), STROKES, () => db.penOnly); for (const b of [B1, B2]) b.onStroke = () => onInk(b);
  Recognizer.build(STROKES, c => ({ '8급': 1.6, '7급': 1, '마법': .8, '6급': .4, '5급': 0 })[BY[c].level]); Recognizer.load(recog);
  $('tabs').replaceChildren(...LEVELS.map(l => { const b = document.createElement('button'); b.textContent = l; b.onclick = () => { tab = l; paintDeck(); openCard(HANJA.find(h => h.level === l)); }; return b; })); $('orderLevel').replaceChildren(...LEVELS.map(l => new Option(l, l))); $('orderLevel').onchange = e => paintOrders(e.target.value);
  ART = art; heroPic = new Image(); heroPic.src = art.hero; await Stage.init(art, STROKES, ITEMS); Road.init({ ...Q, by: BY, art });
  Exam.init({ exam, MAIN, BY, WBY, STROKES, db, save, log, ink, stat, today, sfx, guide, vChar, vWord, lines: LINES.exam, load: Voice.load, say: Voice.say, penOnly: () => db.penOnly, session: () => session, level: () => { const n = here(); return n < 8 ? '8급' : n < 18 ? '7급' : n < 33 ? '6급' : '5급'; },
    earn(gain, chars) { if (db.test) return; db.wallet += gain; db.total += gain; for (const c of chars) { const s = db.chars[c] = { ...stat(c) }; s.again = true; s.streak = 0; s.due = today(); } save(); },   // 틀린 글자는 다음 모험에서도 먼저 나온다
    fight(chars) { drill = chars.map(c => BY[c]).sort(() => Math.random() - .5); startBattle('review'); } });
  show('home'); $('toExam').onclick = $('resExam').onclick = () => { show('exam'); Exam.open(); };
  $('play').onclick = () => openMap(); $('go').onclick = () => startQuest(+$('quest').dataset.n); $('qTale').onclick = () => retell(+$('quest').dataset.n); $('taleNext').onclick = () => taleEnd?.('next'); $('taleSkip').onclick = () => taleEnd?.('skip'); $('resMap').onclick = () => openMap(won ? undefined : +$('again').dataset.n); $('mapAll').onclick = () => Road.whole(!Road.isWhole); $('map').addEventListener('zoomed', () => $('mapAll').textContent = Road.isWhole ? '가까이 보기' : '전체 지도'); $('playFree').onclick = () => startBattle('free'); $('again').onclick = e => startBattle(e.target.dataset.mode, +e.target.dataset.n); $('toShop').onclick = $('resShop').onclick = openShop;
  $('hint').onclick = () => hint(false); $('fire').onclick = fire; $('wordBtn').onclick = toggleWord; $('idea').onclick = idea; $('wipe').onclick = () => { if (!battle?.task?.free) return; for (const b of battle.two ? [B1, B2] : [B1]) { if (b.strokes.length) ink('지움' + (b.guess?.best?.char || ''), b.points()); b.free(); } msg(''); paintGuess(); };
  $('undo').onclick = () => { if (!battle?.task?.free) return; const b = battle.two && B2.strokes.length ? B2 : B1; b.undo(); };
  $('say').onclick = () => { const t = battle?.task; if (t?.hs) Voice.say(t.w ? [...t.hs.map(vChar), vWord(t.w)] : [vChar(t.hs[0])], { now: true }); else if (t?.free && seen(B1)) Voice.say([vChar(seen(B1))], { now: true }); };
  $('cSay').onclick = () => Voice.say([vChar(card)], { now: true }); $('toCards').onclick = () => { show('cards'); paintDeck(); openCard(card?.level === tab ? card : HANJA.find(h => h.level === tab)); }; $('cShow').onclick = playCard; $('cTrace').onclick = trace; for (const b of document.querySelectorAll('.goHome')) b.onclick = goHome;
  $('gear').onclick = openPin; $('pinCancel').onclick = () => $('pin').close();
  $('pinForm').onsubmit = e => { e.preventDefault(); const v = $('pinInput').value; if (!/^\d{4}$/.test(v)) return $('pinErr').textContent = '숫자 네 자리를 넣어 주세요'; if (!db.pin) { db.pin = v; save(); } else if (db.pin !== v) return $('pinErr').textContent = '비밀번호가 달라요'; $('pin').close(); openSettings(); };
  $('heroName').oninput = e => { db.name = e.target.value.trim(); save(); }; $('testMode').onchange = e => { db.test = e.target.checked; save(); }; $('musicVol').onchange = e => { db.music = +e.target.value; save(); Voice.volume(db.music); }; $('penOnly').onchange = e => { db.penOnly = e.target.checked; save(); }; for (const [id, m] of [['setLesson', 'lesson'], ['setFree', 'free']]) $(id).onchange = e => { db.lv[m] = Math.max(1, Math.min(m === 'lesson' ? LAST : 60, Math.round(+e.target.value) || 1)); db.lost[m] = 0; e.target.value = db.lv[m]; save(); };
  $('logCopy').onclick = async e => { try { await navigator.clipboard.writeText($('logText').value); e.target.textContent = '복사했어요'; } catch { $('logText').select(); e.target.textContent = '직접 복사해 주세요'; } };
  $('logShare').hidden = !navigator.share; $('logShare').onclick = () => navigator.share({ text: $('logText').value }).catch(() => {}); $('logClear').onclick = () => { db.log = []; db.ink = []; save(); $('logText').value = ''; }; $('setClose').onclick = () => $('settings').close(); $('settings').onclose = () => { if (document.body.dataset.screen === 'home') show('home'); };
  document.addEventListener('contextmenu', e => { if (!e.target.closest('textarea,input')) e.preventDefault(); }); addEventListener('resize', () => setTimeout(() => { if (battle) { Stage.settle(); fit($('hun')); } }, 60));
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.__t = { db, save, get battle() { return battle; }, get boards() { return [B1, B2]; }, get data() { return { HANJA, WORDS, BY, WBY, ITEMS }; }, rule, pool, order, team, FOE, quest, newOf, here, startBattle, startQuest, openMap, cast: (...a) => Stage.cast(...a) }; // 자동 시험용
  Voice.volume(db.music); document.body.dataset.ready = '1'; Voice.load('g8'); Voice.load('foe'); Voice.load('guide');
  if ('serviceWorker' in navigator && window.top === window && location.protocol === 'https:') { // 오프라인 실행과 자동 업데이트. 다른 앱에 갔다가 돌아올 때도 새 버전이 있는지 본다
    const sw = navigator.serviceWorker; let had = !!sw.controller; sw.addEventListener('controllerchange', () => { fresh = had; had = true; renew(); });
    sw.register('sw.js').then(r => document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); })).catch(e => log('오류', 'sw', '-', '-', 0, e.message));
  }
}
boot().catch(e => { $('hello').textContent = '자료를 불러오지 못했어요: ' + e.message; });
})();

// 소리: 미리 만들어 둔 음성(data/voice/*.json), 배경 음악(data/music/*.mp3), 효과음. 음성이 없으면 기기 목소리로 읽는다.
(() => {
let ac, cur = null, line = Promise.resolve(), gen = 0, queued = 0, hiss, voiceBus = null; const packs = {}, bufs = new Map(), fails = {};
function makeVoiceBus() { // 목소리를 또렷하고 따뜻하게 다듬는 통과 길(잡음·금속성 쇳소리 줄이고 자음 선명도 높임)
  if (!ac || voiceBus) return voiceBus;
  const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 85; hp.Q.value = .7;
  const eq = ac.createBiquadFilter(); eq.type = 'peaking'; eq.frequency.value = 3200; eq.Q.value = 1.1; eq.gain.value = 2.2;
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 10500; lp.Q.value = .7;
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -18; comp.knee.value = 10; comp.ratio.value = 3.2; comp.attack.value = .008; comp.release.value = .14;
  hp.connect(eq).connect(lp).connect(comp).connect(ac.destination); return voiceBus = hp;
}
function wake() { try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; ac ||= new (window.AudioContext || window.webkitAudioContext)(); makeVoiceBus(); if (ac.state !== 'running') ac.resume(); if (song !== playing) music(song); } catch {} }
for (const t of ['pointerdown', 'pointerup', 'keydown']) document.addEventListener(t, wake, true);

// ---------- 배경 음악 ----------
// 파일은 앞뒤에 0.5초씩 여유가 있어 그 사이만 끊김 없이 되풀이한다. 말할 때는 작아지고, 화면을 떠나면 멈춘다
const EDGE = .5, LEVEL = [0, .1, .2, .34], tunes = {}; let song = '', playing = '', deck = null, level = 2;
const tune = n => tunes[n] ||= fetch(`data/music/${n}.mp3`).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => ac.decodeAudioData(b)).catch(() => { delete tunes[n]; return null; });
const quiet = () => { if (deck) deck.v.gain.setTargetAtTime(LEVEL[level] * (queued > 0 ? .32 : 1), ac.currentTime, queued > 0 ? .09 : .24); };
async function music(n) { // '' 이면 끈다
  song = n; if (!ac || (n && !level)) return; if (n === playing && (deck || !n)) return; playing = n; const old = deck; deck = null; if (old) { old.v.gain.setTargetAtTime(0, ac.currentTime, .22); setTimeout(() => { try { old.s.stop(); } catch {} }, 1300); } if (!n) return;
  const b = await tune(n); if (playing !== n || deck) return; if (!b) { playing = ''; return; } const s = ac.createBufferSource(), v = ac.createGain(); s.buffer = b; s.loop = true; s.loopStart = EDGE; s.loopEnd = b.duration - EDGE; v.gain.value = 0; s.connect(v).connect(ac.destination); s.start(0, EDGE); deck = { s, v }; quiet();
}
function volume(l) { level = l; if (!l) { const n = song; music(''); song = n; } else if (!deck) music(song); else quiet(); }
document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) { hush(); ac.suspend(); } else ac.resume(); });

// ---------- 음성 ----------
const load = p => packs[p] ||= (fails[p] || 0) > 2 ? Promise.resolve({}) : fetch(`data/voice/${p}.json`).then(r => r.ok ? r.json() : Promise.reject()).catch(() => { fails[p] = (fails[p] || 0) + 1; delete packs[p]; return {}; });
async function clip(p, k) {
  const id = p + '/' + k; if (bufs.has(id)) return bufs.get(id); const d = (await load(p))[k]; if (!d || !ac) return null;
  const s = atob(d), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
  const b = await ac.decodeAudioData(u.buffer); bufs.set(id, b); if (bufs.size > 90) bufs.delete(bufs.keys().next().value); return b;
}
const play = (b, o) => new Promise(res => { const s = ac.createBufferSource(), v = ac.createGain(), r = o.rate || 1; s.buffer = b; s.playbackRate.value = r; v.gain.value = o.vol || 1; s.connect(v).connect(makeVoiceBus() || ac.destination); s.onended = res; cur = s; s.start(); setTimeout(res, b.duration / r * 1000 + 400); });
function device(text, o) { // 음성 파일을 못 읽었을 때만 쓴다. 기기 목소리 가운데 자연스러운 것을 고른다
  return new Promise(res => { try {
    const good = v => /natural|neural|premium|enhanced|향상|프리미엄/i.test(v.name) ? 2 : /google|yuna|유나|siri/i.test(v.name) ? 1 : 0, v = speechSynthesis.getVoices().filter(v => v.lang.replace('_', '-').startsWith('ko')).sort((a, b) => good(b) - good(a))[0];
    const u = new SpeechSynthesisUtterance(text); u.lang = 'ko-KR'; if (v) u.voice = v; u.rate = .95; u.pitch = o.foe ? .4 : 1; u.onend = u.onerror = res; speechSynthesis.speak(u); setTimeout(res, 500 + text.length * 240);
  } catch { res(); } });
}
function hush() { gen++; try { cur?.stop(); } catch {} cur = null; try { speechSynthesis.cancel(); } catch {} }
// list: [[묶음, 이름, 읽을 글], ...]. now: 하던 말을 끊고 바로, skip: 다른 말이 나오고 있으면 하지 않음
function say(list, o = {}) {
  if (o.skip && queued) return Promise.resolve(false); if (o.now) hush(); const my = gen; queued++; quiet();
  const job = line.then(async () => { for (const [p, k, t] of list) { if (my !== gen) return false; const b = await clip(p, k).catch(() => null); if (my !== gen) return false; await (b ? play(b, o) : device(t, o)); } return true; });
  line = job.catch(() => {}).then(() => { queued--; quiet(); }); return job;
}

// ---------- 효과음 ----------
function tone(f, to, ms, type = 'sine', vol = .16, delay = 0) { if (!ac) return; const t = ac.currentTime + delay, o = ac.createOscillator(), v = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + ms / 1000); v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.001, t + ms / 1000); o.connect(v).connect(ac.destination); o.start(t); o.stop(t + ms / 1000); }
function noise(ms, f, to, q = .8, vol = .3, type = 'bandpass', delay = 0, rise = .02) { // 물, 바람, 불 소리
  if (!ac) return; if (!hiss) { hiss = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const t = ac.currentTime + delay, s = ac.createBufferSource(), b = ac.createBiquadFilter(), v = ac.createGain(); s.buffer = hiss; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + ms / 1000);
  v.gain.setValueAtTime(.001, t); v.gain.exponentialRampToValueAtTime(vol, t + rise); v.gain.exponentialRampToValueAtTime(.001, t + ms / 1000); s.connect(b).connect(v).connect(ac.destination); s.start(t); s.stop(t + ms / 1000 + .05);
}
const boom = (big = 1) => { tone(150, 38, 420 * big, 'sine', .4); noise(260 * big, 900, 120, .6, .3, 'lowpass'); };
const sfx = {
  stroke: i => tone(520 * 1.07 ** (i % 14), 620 * 1.07 ** (i % 14), 110, 'triangle', .13), miss: () => tone(190, 130, 170, 'triangle', .12), hint: () => tone(700, 520, 180), tap: () => tone(620, 760, 80, 'triangle', .1),
  pour: () => { noise(1500, 2600, 900, .5, .34, 'bandpass', 0, .12); noise(1300, 700, 380, .7, .3, 'lowpass', .12, .1); for (let i = 0; i < 6; i++) tone(500 + i * 90, 900 + i * 130, 90, 'sine', .06, .35 + i * .14); },
  stream: () => { noise(850, 500, 1500, .6, .4, 'bandpass', 0, .1); tone(110, 60, 700, 'sawtooth', .05); }, bolt: () => { noise(140, 5200, 900, .5, .5, 'highpass'); noise(1100, 420, 60, .6, .6, 'lowpass', .06); tone(90, 34, 800, 'sine', .35, .05); },
  gust: () => { noise(1300, 420, 1300, 2.4, .4, 'bandpass', 0, .3); }, blades: () => [0, .14, .28].forEach(d => noise(170, 6200, 1500, 1.4, .26, 'bandpass', d)), arrows: () => [0, .06, .12, .18].forEach(d => noise(200, 3600, 900, 2.5, .2, 'bandpass', d)),
  beam: () => { tone(420, 1500, 420, 'triangle', .13); tone(840, 2600, 420, 'sine', .08, .05); }, wave: () => [0, .1, .2].forEach((d, i) => tone(440 + i * 110, 660 + i * 110, 260, 'sine', .12, d)), orbs: () => tone(880, 1320, 120, 'triangle', .1),
  dash: () => noise(420, 300, 1700, 1.2, .34, 'bandpass', 0, .2), spikes: () => { noise(420, 260, 90, .7, .5, 'lowpass'); tone(80, 160, 260, 'square', .06); }, rocks: () => noise(300, 420, 120, .7, .4, 'lowpass', .05), stamp: () => tone(90, 60, 340, 'sine', .2),
  burn: () => { noise(1400, 380, 1300, .5, .42, 'bandpass', 0, .14); noise(1300, 180, 90, .6, .34, 'lowpass', .2, .1); for (let i = 0; i < 9; i++) noise(45, 2600 + i * 240, 1500, 2, .2, 'bandpass', .4 + i * .09 + Math.random() * .05); }, dirt: () => { for (let i = 0; i < 7; i++) { noise(150, 520, 130, .7, .4, 'lowpass', .38 + i * .075); tone(120 - i * 6, 58, 130, 'sine', .16, .38 + i * .075); } },
  flood: () => { noise(1500, 260, 1500, .5, .46, 'bandpass', 0, .5); noise(1400, 500, 180, .7, .36, 'lowpass', .3, .2); }, ice: () => { noise(260, 6800, 2600, 1.2, .24); for (let i = 0; i < 7; i++) tone(1900 + i * 310, 1700 + i * 300, 240, 'sine', .055, i * .045); tone(170, 80, 260, 'square', .05); },
  night: () => { tone(220, 55, 900, 'sine', .24); noise(700, 300, 90, .7, .3, 'lowpass', 0, .2); [.42, .52, .62].forEach(d => noise(150, 6200, 1500, 1.4, .24, 'bandpass', d)); }, shrink: () => { tone(900, 180, 620, 'triangle', .16); tone(1350, 260, 620, 'sine', .08, .05); },
  toss: h => { for (let i = 0; i < Math.min(8, h?.arg || 5); i++) { noise(120, 900, 1900, 1.6, .16, 'bandpass', i * .08); tone(300 + i * 25, 150, 110, 'triangle', .13, .38 + i * .08); } }, shower: () => { for (let i = 0; i < 12; i++) tone(1500 + Math.random() * 1100, 800, 130, 'sine', .055, .1 + i * .045); noise(700, 3200, 900, 1, .14, 'bandpass', 0, .2); },
  ram: h => { for (let i = 0; i < 6; i++) tone(105, 62, 80, 'sine', .3, i * .07); noise(480, 260, 1300, 1, .3, 'bandpass', 0, .3); if (/[車汽買運急]/.test(h?.char)) [0, .16].forEach(d => tone(392, 392, 130, 'square', .05, d)); }, fall: () => { tone(980, 120, 400, 'sine', .16); noise(400, 1700, 260, .9, .2, 'bandpass'); tone(82, 30, 700, 'sine', .5, .4); noise(420, 420, 80, .6, .5, 'lowpass', .4); },
  grow: () => { noise(420, 260, 90, .7, .46, 'lowpass'); [0, .06, .12, .18].forEach((d, i) => tone(230 + i * 70, 420 + i * 120, 170, 'triangle', .1, d)); }, shine: () => { [523, 784, 1047, 1568].forEach((f, i) => tone(f, f * 1.01, 520, 'sine', .08, i * .06)); tone(500, 2400, 560, 'triangle', .08, .24); }, sing: () => [523, 659, 784, 1047, 784].forEach((f, i) => tone(f, f, 200, 'triangle', .12, i * .085)),
  clone: () => { [0, .12, .24].forEach(d => noise(180, 700, 2200, 1.4, .22, 'bandpass', d)); tone(300, 620, 260, 'triangle', .1); }, down: () => { boom(1.5); [660, 880].forEach((f, i) => tone(f, f, 200, 'triangle', .12, .1 + i * .1)); },
  hit: big => { boom(big ? 1.7 : 1); }, hurt: () => { boom(1.1); tone(240, 120, 260, 'sawtooth', .07); }, clang: () => { tone(1500, 1180, 260, 'triangle', .13); tone(2240, 1900, 200, 'sine', .08); noise(90, 5000, 2600, 1, .2); },
  coin: () => { tone(1240, 1240, 70, 'square', .035); tone(1660, 1660, 190, 'square', .035, .06); }, buy: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, f, 240, 'triangle', .13, i * .08)), heal: () => [660, 880, 1100].forEach((f, i) => tone(f, f * 1.04, 220, 'sine', .11, i * .07)),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 280, 'triangle', .15, i * .12)), lose: () => [392, 349, 294].forEach((f, i) => tone(f, f * .97, 320, 'triangle', .12, i * .18))
};
window.Voice = { say, hush, load, sfx, music, volume, busy: () => queued > 0, state: () => ({ audio: ac?.state, song: playing, on: !!deck, gain: deck?.v.gain.value, packs: Object.keys(packs), clips: bufs.size, fails }) };
})();

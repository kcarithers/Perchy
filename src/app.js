// ---------- where songs are stored ----------
// MUSIC_HOME: the web address of the storage bucket that holds the song files (for example 'https://music.example.com/perchy/').
// Empty = play from the songs/ folder in this repository. Song names inside the app stay 'songs/name.mp3'; only the address the player loads changes.
// Files are played by plain audio elements, unchanged, never through Web Audio.
const MUSIC_HOME = 'https://pub-5dedd3a05ee74ec184bb6425422c59d1.r2.dev/';
const songUrl = src => (MUSIC_HOME && /^songs\/[^/]+\.mp3$/.test(src) && !/^songs\/rain-/.test(src)) ? MUSIC_HOME + src.slice(6) : src;

// ---------- helpers ----------
const $ = s => document.querySelector(s);
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const kHz = f => (f / 1000).toFixed(1) + ' kHz';
const dayKey = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
let toastT;
var UI = null, lifeDraw = true, MODES_READY = false;   // modes.js: the full screen controls, whether the birds are being drawn, and whether modes.js has started
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 3200); }

// ---------- saved state (this device only) ----------
const DEFAULTS = {set: {vol: 50, answer: true, callOut: true, flock: true, ownVoice: false, songVoice: true, phraseHigh: 0.15, quiet: false, show: true, sens: 55, bird: 'sky', angle: 0, lively: 1, quick: true, near: 0, lens: 0, drift: false, bg: '', cere: '', birds: [], longTalk: true, sideBtns: true}, n: 0, pitch: 3100, answered: 0, fav: {}, day: {key: '', count: 0}};
let S = JSON.parse(JSON.stringify(DEFAULTS));
try { const raw = JSON.parse(localStorage.getItem('perchy.v3') || 'null'); if (raw) { Object.assign(S, raw); S.set = Object.assign({}, DEFAULTS.set, raw.set || {}); } } catch (e) {}
// one bird, one voice: the own-voice warble mixed your room's echo and a second bird into Perchy, so it starts off (it can be turned back on)
if (!S.set.oneVoice) { S.set.oneVoice = 1; S.set.ownVoice = false; }
let saveT;
function save() { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem('perchy.v3', JSON.stringify(S)); } catch (e) {} }, 300); }

// ---------- sound ----------
const LIB = window.PERCHY_SOUNDS || {calls: [], beds: []};
let ctx = null, bg = null, master = null, voice = null, far = null, voiceAn = null, envBuf = null;
let outputUntil = 0;          // performance.now() until which Perchy's own sound is in the air
let lastSoundEnd = 0;         // Date.now() when Perchy's last call ended
const bufs = new Map(), bedBufs = new Map(); let loading = null; const recent = [];
function ensureAudio() {
  if (!ctx) {
    try { if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'; } catch (e) {}
    ctx = new (window.AudioContext || window.webkitAudioContext)({latencyHint: 'balanced'});   // a little more buffer than the lowest: on a busy phone the lowest crackles
    const lim = ctx.createDynamicsCompressor(); // only a safety limiter: calls keep their natural attack
    lim.threshold.value = -5; lim.knee.value = 4; lim.ratio.value = 14; lim.attack.value = 0.002; lim.release.value = 0.12;
    master = ctx.createGain(); master.connect(lim); lim.connect(ctx.destination);
    voice = ctx.createGain(); voice.connect(master);
    voiceAn = ctx.createAnalyser(); voiceAn.fftSize = 512; voice.connect(voiceAn); envBuf = new Float32Array(voiceAn.fftSize);
    // the flock in the distance: a little quieter, with only the very top rolled off, as sound a few trees away is
    far = ctx.createGain(); far.gain.value = 0.7;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 7500; lp.Q.value = 0.4;
    far.connect(lp); lp.connect(master);
    // the radio and the ambient sounds take their own way out: through the bird's limiter the beat of the music pushed the rain up and down.
    // Only a gentle ceiling of their own sits on them
    bg = ctx.createGain(); const bl = ctx.createDynamicsCompressor(); bl.threshold.value = -3; bl.knee.value = 3; bl.ratio.value = 6; bl.attack.value = 0.004; bl.release.value = 0.25;
    bg.connect(bl); bl.connect(ctx.destination);
    applyVolume(); try { applyMix(); } catch (e) {}
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
const outGain = () => (S.set.muteAll || window.CHIRPIFI_LOCK) ? 0 :   // CHIRPIFI_LOCK: the 7 free days are over and there is no Plus (account.js)
  Math.pow(S.set.vol / 100, 1.6) * 1.5;
function radioVol() { return Math.max(0, Math.min(1, 0.6 * outGain() * mixG('radio'))); }
// the act songs play from the phone's music player too, on the same Music slider as the radio, a little louder as they always were
function songVol() { return Math.max(0, Math.min(1, 0.9 * outGain() * mixG('radio')));   // act songs and the radio share the one Music level
 }
const VOX = (() => { try { return JSON.parse($('#voxData').textContent) || {}; } catch (e) { return {}; } })();
function voxOf(src) { const d = VOX[src]; if (!d) return null; if (!d.V) { const un = t => { const b = atob(t), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }; d.V = {rate: d.rate, v: un(d.v), c: un(d.c)}; } return d.V; }
function applyVolume() { try { if (radio) radio.el.volume = radioVol(); if (song && song.el) song.el.volume = songVol(); if (window.CHIRPIFI_LOCK) { if (radio) radio.el.pause(); if (song && song.el) song.el.pause(); } } catch (e) {} if (!master) return; const g = outGain(); master.gain.value = g; if (bg) bg.gain.value = g; }
function markOutput(ms) { outputUntil = Math.max(outputUntil, performance.now() + ms); }
function decode(b64) {
  const bin = atob(b64), u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return new Promise(res => ctx.decodeAudioData(u8.buffer, b => res(b), () => res(null)));
}
function loadSounds() {
  if (loading) return loading;
  ensureAudio();
  loading = Promise.all([
    ...LIB.calls.map(c => decode(c.b64).then(b => { if (b) bufs.set(c.id, b); })),
    ...LIB.beds.map(c => decode(c.b64).then(b => { if (b) bedBufs.set(c.id, b); }))
  ]).then(() => builtSongs());
  return loading;
}
// How open the beak should be right now, taken from the sound actually playing.
function voiceEnv() {
  if (!voiceAn) return 0;
  voiceAn.getFloatTimeDomainData(envBuf);
  let s = 0; for (let i = 0; i < envBuf.length; i++) s += envBuf[i] * envBuf[i];
  return clamp(Math.sqrt(s / envBuf.length) * 4.5, 0, 1);
}
// Perchy is one bird with one voice: it never plays two of its own sounds at once. voiceFree is when the current one ends.
let voiceFree = 0; const LIVE = new Set();
// Stop everything Perchy is saying or has lined up, with a short fade
function hush() {
  if (!ctx) return; const now = ctx.currentTime;
  for (const {src, g} of LIVE) { try { g.gain.cancelScheduledValues(now); g.gain.setValueAtTime(g.gain.value, now); g.gain.linearRampToValueAtTime(0, now + 0.25); src.stop(now + 0.3); } catch (e) {} }
  LIVE.clear(); voiceFree = now; outputUntil = performance.now() + 300; lastSoundEnd = Date.now(); singing = 0; singUi();
}
function play(buf, o = {}) {
  const at = Math.max(ctx.currentTime + (o.delay || 0), o.queue === false ? 0 : voiceFree), off = o.off || 0, rate = o.rate || 1, rate2 = o.rate2 || rate;
  const len = Math.min(o.len || buf.duration - off, buf.duration - off), d = len / ((rate + rate2) / 2), lv = o.level == null ? 1 : o.level, fi = o.fadeIn || 0.004, fo = o.fadeOut || 0.01;
  const src = ctx.createBufferSource(); src.buffer = buf; src.playbackRate.setValueAtTime(rate, at); if (rate2 !== rate) src.playbackRate.linearRampToValueAtTime(rate2, at + d);
  const g = ctx.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(lv, at + fi); g.gain.setValueAtTime(lv, at + Math.max(fi, d - fo)); g.gain.linearRampToValueAtTime(0, at + d);
  src.connect(g); g.connect(o.far ? far : voice); src.start(at, off, len);
  if (!o.far) { voiceFree = at + d; const n = {src, g}; LIVE.add(n); src.onended = () => LIVE.delete(n); }
  return {at, d, end: at + d - ctx.currentTime};
}
// Your bird's own chirp, a little different every time, the way she varies it: a touch higher or lower, sometimes bending
// up or down at the end (the speed glides while it plays).
function herRate() {
  const r = rand(0.95, 1.05), u = Math.random();
  return u < 0.5 ? [r, r] : u < 0.75 ? [r * rand(0.96, 0.99), r * rand(1.03, 1.07)] : [r * rand(1.02, 1.05), r * rand(0.93, 0.97)];
}
function say(clip, opts = {}) {
  if (!clipOk(clip)) return 0;   // never another kind of bird's sound, near or far
  const buf = bufs.get(clip.id); if (!buf) return 0;
  const [r1, r2] = clip.xc === 'her' && !opts.far ? herRate() : [opts.rate || 1, opts.rate || 1];
  const p = play(buf, {rate: r1, rate2: r2, level: opts.level, far: opts.far, queue: !opts.far}), d = p.end;
  markOutput(d * 1000 + 80);
  if (!opts.far) lastSoundEnd = Date.now() + d * 1000;
  recent.push(clip.id); if (recent.length > 7) recent.shift();
  return d;
}
// Pick a real call that suits the moment: near the bird's pitch, not one just used, and more often the ones your bird answers.
// Near calls come from the clean, close recordings (one bird, no flock behind it); the rest are kept for the distant flock.
// Her own chirp (from your clips) comes first: she answers it, so most of Perchy's chirps are hers.
const CLEAN = new Set(['her', '609245', '597623', '593111']);
// The clips Kyle sent on 2026-12-14 ("Phrases"): single chirps, short calls of a few notes, longer warbles and one rasp, played whole
// and as recorded (only trimmed). One of them, not one used a moment ago, or nothing when the dice say so.
function packPick(kind, chance) {
  if (Math.random() >= chance) return null;
  const all = LIB.calls.filter(c => c.kind === kind && bufs.has(c.id)), fresh = all.filter(c => !recent.includes(c.id));
  return all.length ? pick(fresh.length ? fresh : all) : null;
}
function choose(kind, pitch, any) {
  // Answers use only close, clean birds: hers (a phrase or chatter becomes one of her chirps) and the tomattka bird.
  // The wild recordings are kept for the passing flock.
  if (!any && (kind === 'chirp' || kind === 'phrase' || kind === 'chatter')) {
    const pk = kind === 'chirp' ? packPick('pkchirp', 0.35) : packPick('pkphrase', 0.5); if (pk) return pk;
    const hers = LIB.calls.filter(c => c.xc === 'her' && c.kind === 'chirp' && bufs.has(c.id)), fresh = hers.filter(c => c !== LIB.calls.find(d => d.id === recent[recent.length - 1]));
    // Kyle chose to mix in a second close, clean bird (tomattka's, Freesound CC0): about 3 answers in 10 use its calls
    const tom = LIB.calls.filter(c => c.kind === 'tomchirp' && bufs.has(c.id) && c.id !== recent[recent.length - 1]);
    if (tom.length && Math.random() < 0.3) return pick(tom);
    if (hers.length) return pick(fresh.length ? fresh : hers);
  }
  const ok = c => bufs.has(c.id) && c.kind === kind && (any || CLEAN.has(c.xc) || !LIB.calls.some(d => d.kind === kind && CLEAN.has(d.xc)));
  let pool = LIB.calls.filter(c => ok(c) && !recent.includes(c.id));
  if (!pool.length) pool = LIB.calls.filter(ok);
  if (!pool.length) return null;
  const scored = pool.map(c => ({c, s: Math.abs(Math.log(c.pitch / pitch)) * 5 - Math.log1p(S.fav[c.id] || 0) * 0.3 + Math.random() * 0.45}));
  scored.sort((a, b) => a.s - b.s);
  return scored[Math.floor(Math.random() * Math.min(4, scored.length))].c;
}

// A soft warble made from real runs of notes. Budgies answer warble with warble. Rather than piecing single notes together
// (which sounded choppy), Perchy plays an unbroken stretch of several notes from one real recording, with the bird's own
// rhythm and the faint sound of the air between notes, and sometimes runs straight on into a second stretch.
let RUNS = null;
function warble(o = {}) {
  if (!budgieVoice()) return 0;
  if (!RUNS) {
    RUNS = [];
    for (const c of LIB.calls) { const N = c.notes || []; if (c.xc === 'pk' || c.kind === 'typecall' || c.kind === 'typesong' || N.length < (c.kind === 'own' ? 1 : 2)) continue;   // the Phrases clips are played whole, never cut into runs
      for (let i = 0; i < N.length; i++) for (let j = i + 1; j < N.length; j++) { const a = Math.max(0, N[i][0] - 0.03), b = Math.min(c.dur, N[j][1] + 0.06); if (b - a > 3.2) break; RUNS.push({c, a, b, n: j - i + 1}); } }
  }
  // One bird at a time: a warble comes from one recording (one bird at one distance), in your bird's own voice or a wild
  // bird's, never both at once, and the runs follow one another without overlapping.
  // Every warble is hers (one bird): three warbles made only from pieces of your bird's own chirps and bursts, re-ordered and
  // bent a little, with the note timing of real warbles. Kyle picked these by ear.
  // about a third of warbles are a short stretch of the tomattka bird's singing
  // about four warbles in ten are one of the Phrases warbles, whole
  { const c = songVoice() ? null : packPick('pkwarble', 0.4);
    if (c) { const lvl = o.level == null ? 0.7 : o.level, p = play(bufs.get(c.id), {rate: rand(0.98, 1.02), level: lvl * rand(0.85, 1), fadeIn: 0.01, fadeOut: 0.04});
      recent.push(c.id); if (recent.length > 7) recent.shift();
      const t = p.at + p.d - ctx.currentTime; markOutput(t * 1000 + 80); lastSoundEnd = Date.now() + t * 1000; return t; } }
  if (BUILT && BUILT.length && !songVoice() && Math.random() < 0.35) {
    const sg = pick(BUILT), lvl = o.level == null ? 0.7 : o.level, want = clamp(o.sec || rand(1.2, 2.6), 1, 4);
    const st0 = sg.bouts.length ? pick(sg.bouts)[0] : rand(0, sg.buf.duration - want), off = clamp(st0 - 0.05, 0, Math.max(0, sg.buf.duration - want));
    const p = play(sg.buf, {off, len: want, rate: rand(0.98, 1.02), level: lvl * rand(0.85, 1), fadeIn: 0.03, fadeOut: 0.12});
    const t = p.at + p.d - ctx.currentTime; markOutput(t * 1000 + 80); lastSoundEnd = Date.now() + t * 1000; return t;
  }
  const hw = LIB.calls.filter(c => c.kind === 'herwarble' && bufs.has(c.id));
  if (hw.length && !songVoice()) {
    const c = pick(hw.filter(h => h.id !== recent[recent.length - 1]).length ? hw.filter(h => h.id !== recent[recent.length - 1]) : hw), want = o.sec || rand(1.2, c.dur), lvl = o.level == null ? 0.7 : o.level;
    const len = Math.min(c.dur, Math.max(1, want)), off = rand(0, c.dur - len);
    const p = play(bufs.get(c.id), {off, len, rate: rand(0.97, 1.03), level: lvl * rand(0.85, 1), fadeIn: 0.02, fadeOut: 0.08});
    recent.push(c.id); if (recent.length > 7) recent.shift();
    let end = p.at + p.d;
    if (o.words !== false && livePhrases().length && Math.random() < 0.22) { voiceFree += rand(0.05, 0.3); sayPhrase(null, {level: lvl * 1.1, queued: true}); end = voiceFree; }
    const t = end - ctx.currentTime; markOutput(t * 1000 + 80); lastSoundEnd = Date.now() + t * 1000; return t;
  }
  const own = RUNS.filter(r => bufs.has(r.c.id) && r.c.kind === 'own'), wild = RUNS.filter(r => bufs.has(r.c.id) && r.c.kind !== 'own');
  if (!own.length && !wild.length) return 0;
  const songRuns = songVoice() ? songBouts(0.5, 3.2) : [];
  let ok = songRuns.length ? songRuns : S.set.ownVoice && own.length && (Math.random() < 0.55 || !wild.length) ? own : wild.length ? wild : own;
  if (ok === wild) { const xc = o.xc && wild.some(r => r.c.xc === o.xc) ? o.xc : pick(wild).c.xc; ok = wild.filter(r => r.c.xc === xc); }
  // How long a warble lasts follows real budgie warbles (Tobin et al. 2017, 429 warbles): usually 1.3 to 3.7 s, about 2 s
  // typical, now and then much longer.
  const target = o.pitch || S.pitch, want = o.sec || clamp(Math.exp(Math.log(2) + 0.6 * gauss()), 1, 6), lvl = o.level == null ? 0.7 : o.level, start = Math.max(ctx.currentTime + 0.03, voiceFree);
  let last = null, end = start;
  if (!songRuns.length && Math.random() < 0.6) end = noteWarble(ok.map(r => r.c), target, want, lvl, start);
  for (let k = 0; k < 3 && end - start < want - 0.4; k++) {
    const left = want - (end - start), fit = ok.filter(r => r !== last && r.b - r.a <= left + 0.5 && r.b - r.a >= Math.min(0.6, left));
    const pool = fit.length ? fit : ok; let r = pick(pool);
    for (let i = 0; i < 10 && r.c.pitch && Math.abs(Math.log(r.c.pitch / target)) > 0.08; i++) r = pick(pool);
    last = r;
    const rate = r.song ? rand(0.98, 1.02) : r.c.kind === 'own' ? (Math.random() < 0.3 ? rand(0.9, 0.96) : rand(0.97, 1.04)) : clamp(target / r.c.pitch, 0.95, 1.05) * rand(0.98, 1.02);
    voiceFree = Math.max(voiceFree, end + (k ? (Math.random() < 0.7 ? rand(0.03, 0.12) : rand(0.25, 0.5)) : 0));
    const p = play(r.song ? r.song.buf : bufs.get(r.c.id), {off: r.a, len: r.b - r.a, rate, level: lvl * rand(0.8, 1), fadeIn: 0.03, fadeOut: 0.06});
    end = p.at + p.d;
  }
  // now and then a budgie slips a word it has picked up into its warble
  if (o.words !== false && livePhrases().length && Math.random() < 0.22) { voiceFree += rand(0.05, 0.3); sayPhrase(null, {level: lvl * 1.1, queued: true}); end = voiceFree; }
  const t = end - ctx.currentTime;
  markOutput(t * 1000 + 80); lastSoundEnd = Date.now() + t * 1000;
  return t;
}
// Note by note, the way real warbles are put together (Tobin et al. 2017, 8,894 notes): about 7 notes a second, and a bird
// often says the same note again two to six times before moving on (the commonest note repeats itself 3 times in 4).
// Every note is a real recorded note from one recording; only the order and the repeats are chosen here.
function gauss() { return Math.sqrt(-2 * Math.log(Math.random() || 1e-9)) * Math.cos(2 * Math.PI * Math.random()); }
function noteWarble(calls, target, want, lvl, start) {
  const pool = [...new Set(calls)].filter(c => (c.notes || []).length >= 2 && bufs.has(c.id));
  if (!pool.length) return start;
  let c = pick(pool); for (let i = 0; i < 10 && c.pitch && Math.abs(Math.log(c.pitch / target)) > 0.08; i++) c = pick(pool);
  let i = 0, run = 1, end = start;
  const base = c.kind === 'own' ? 1 : clamp(target / (c.pitch || target), 0.95, 1.05);
  for (let k = 0; k < 60 && end - start < want; k++) {
    const [a, b] = c.notes[i];
    voiceFree = Math.max(voiceFree, end + (k ? (Math.random() < 0.85 ? rand(0.02, 0.07) : rand(0.12, 0.25)) : 0));
    const p = play(bufs.get(c.id), {off: Math.max(0, a - 0.01), len: b - a + 0.04, rate: base * rand(0.97, 1.03), level: lvl * rand(0.8, 1), fadeIn: 0.008, fadeOut: 0.025});
    end = p.at + p.d;
    const u = Math.random();
    if (u < (run < 3 ? 0.45 : run < 6 ? 0.3 : 0.05)) run++;   // the same note again
    else { run = 1; if (u < 0.8 && i + 1 < c.notes.length) i++; else { c = pick(pool); i = Math.floor(Math.random() * c.notes.length); } }
  }
  return end;
}
// A run of single clean notes from one close bird: a two- to four-note call, or a burst of chatter, each note a touch different
function chirpRun(n, target, lvl) {
  if (!budgieVoice()) return 0;
  let d = 0;
  for (let i = 0; i < n; i++) {
    // her quick scratchy burst, mixed in now and then (and more once the two of them are chatting back and forth)
    const bursts = LIB.calls.filter(b => b.kind === 'burst' && b.n === 1 && bufs.has(b.id)), isB = bursts.length && Math.random() < (streak >= 2 ? 0.3 : 0.18);
    const c = isB ? pick(bursts) : choose('chirp', target * rand(0.92, 1.08)); if (!c) break;
    if (i) voiceFree += Math.random() < 0.8 ? rand(0.05, 0.14) : rand(0.2, 0.32);
    const [r1, r2] = c.kind === 'burst' ? [rand(0.95, 1.05), rand(0.95, 1.05)] : c.xc === 'her' ? herRate() : [clamp(target / c.pitch, 0.93, 1.07) * rand(0.98, 1.02)];
    const p = play(bufs.get(c.id), {rate: r1, rate2: r2, level: lvl * rand(0.8, 1)});
    d = p.end; recent.push(c.id); if (recent.length > 7) recent.shift();
  }
  markOutput(d * 1000 + 80); lastSoundEnd = Date.now() + d * 1000; return d;
}
const isWarble = f => f.dur > 1.1 || f.syl >= 4;

// ---------- your phrases ----------
// Budgies that copy words do it with their own sound source: a buzzy, warbly tone shaped by the throat and tongue into the
// word's vowels and rhythm, said slowly and low, like the deep notes of their warble. Perchy does the same with a vocoder:
// your recording (slowed down) only sets the shape of each moment, band by band, and the sound itself comes from a low
// buzzy budgie tone, your own bird's warble and a little breath. A trace of your plain voice keeps the consonants clear.
// The plain recording is kept too, so the "deeper to higher" slider can remake every phrase. Everything stays on this device.
const VOICE_V = 3;   // bump when the budgie voice changes, so kept recordings are remade in the new voice
let PHRASES = [];   // {id, text, buf, raw}: buf is the budgie version, raw your plain recording
const DB = {db: null, open() { return this.db || (this.db = new Promise(res => { try { const r = indexedDB.open('perchy', 2); r.onupgradeneeded = () => { for (const n of ['phrases', 'songs']) if (!r.result.objectStoreNames.contains(n)) r.result.createObjectStore(n, {keyPath: 'id'}); }; r.onsuccess = () => res(r.result); r.onerror = () => res(null); } catch (e) { res(null); } })); },
  async all(n = 'phrases') { const db = await this.open(); if (!db) return []; return new Promise(res => { try { const q = db.transaction(n).objectStore(n).getAll(); q.onsuccess = () => res(q.result || []); q.onerror = () => res([]); } catch (e) { res([]); } }); },
  async put(v, n = 'phrases') { const db = await this.open(); if (!db) return false; return new Promise(res => { try { const t = db.transaction(n, 'readwrite'); t.objectStore(n).put(v); t.oncomplete = () => res(true); t.onerror = t.onabort = () => res(false); } catch (e) { res(false); } }); },
  async del(id, n = 'phrases') { const db = await this.open(); if (db) db.transaction(n, 'readwrite').objectStore(n).delete(id); }};
async function budgify(buf, high = st.phraseHigh) {
  const sr = 44100, d = buf.getChannelData(0), H = clamp(high == null ? 0.15 : high, 0, 1), mix = (x, y) => x + (y - x) * H;
  let pk = 0; for (let i = 0; i < d.length; i++) pk = Math.max(pk, Math.abs(d[i]));
  let a = 0, b = d.length - 1; const thr = pk * 0.08; while (a < b && Math.abs(d[a]) < thr) a++; while (b > a && Math.abs(d[b]) < thr) b--;
  a = Math.max(0, a - Math.round(buf.sampleRate * 0.03)); b = Math.min(d.length, b + Math.round(buf.sampleRate * 0.08));
  const cut = new AudioBuffer({length: Math.max(1, b - a), sampleRate: buf.sampleRate, numberOfChannels: 1}); cut.copyToChannel(d.slice(a, b), 0);
  await loadSounds();
  const speed = mix(0.8, 1.05), dur = cut.duration / speed + 0.2, len = Math.ceil(dur * sr), oc = new OfflineAudioContext(1, len, sr);
  const src = oc.createBufferSource(); src.buffer = cut; src.playbackRate.value = speed;
  // the sound source: (1) a low buzzy tone that wanders in pitch the way a budgie's low chatter does
  const buzz = oc.createOscillator(); buzz.type = 'sawtooth';
  const f0 = mix(700, 1050), steps = Math.max(2, Math.ceil(dur * 12)), walk = new Float32Array(steps); let v = 0;
  for (let i = 0; i < steps; i++) { v = clamp(v * 0.85 + rand(-0.35, 0.35), -1, 1); walk[i] = f0 * Math.pow(2, v * 0.35); }
  buzz.frequency.setValueCurveAtTime(walk, 0, dur);
  const wob = oc.createOscillator(), wobG = oc.createGain(); wob.frequency.value = 31; wobG.gain.value = f0 * 0.06; wob.connect(wobG); wobG.connect(buzz.frequency);
  const carrier = oc.createGain(), bG = oc.createGain(); bG.gain.value = 0.5; buzz.connect(bG); bG.connect(carrier);
  // (2) your own bird's warble, looped from a random spot
  const ownC = LIB.calls.filter(c => c.kind === 'own' && bufs.has(c.id));
  if (ownC.length) {
    const ob = bufs.get(pick(ownC).id), od = ob.getChannelData(0); let e = 0; for (let i = 0; i < od.length; i += 4) e += od[i] * od[i];
    const w = oc.createBufferSource(), wG = oc.createGain(); w.buffer = ob; w.loop = true; w.playbackRate.value = mix(0.86, 1);
    wG.gain.value = 0.3 / Math.max(1e-4, Math.sqrt(e / (od.length / 4))); w.connect(wG); wG.connect(carrier); w.start(0, rand(0, ob.duration));
  }
  // (3) a little breath
  const nb = oc.createBuffer(1, len, sr), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  const noise = oc.createBufferSource(), nG = oc.createGain(); noise.buffer = nb; nG.gain.value = 0.18; noise.connect(nG); nG.connect(carrier);
  const abs = oc.createWaveShaper(), curve = new Float32Array(1025); for (let i = 0; i < curve.length; i++) curve[i] = Math.abs(i / 512 - 1); abs.curve = curve;
  const out = oc.createGain(), body = oc.createGain(); body.gain.value = 1; body.connect(out); out.connect(oc.destination);
  // your voice sets the shape: each band of it opens the matching (slightly raised) band of the budgie sound
  const N = 20, lo = 200, hi = 5200, lift = mix(1.15, 1.45), add = mix(250, 450);
  for (let k = 0; k < N; k++) {
    const f = lo * Math.pow(hi / lo, k / (N - 1));
    const an = oc.createBiquadFilter(); an.type = 'bandpass'; an.frequency.value = f; an.Q.value = 4;
    const sh = oc.createWaveShaper(); sh.curve = curve;
    const env = oc.createBiquadFilter(); env.type = 'lowpass'; env.frequency.value = 30; env.Q.value = 0.5;
    const syn = oc.createBiquadFilter(); syn.type = 'bandpass'; syn.frequency.value = Math.min(9000, f * lift + add); syn.Q.value = 4;
    const vca = oc.createGain(); vca.gain.value = 0;
    src.connect(an); an.connect(sh); sh.connect(env); env.connect(vca.gain);
    carrier.connect(syn); syn.connect(vca); vca.connect(body);
  }
  // a trace of your plain voice, only its upper part, so the consonants stay clear
  const h1 = oc.createBiquadFilter(), h2 = oc.createBiquadFilter(), cg = oc.createGain(); cg.gain.value = 0.22;
  for (const h of [h1, h2]) { h.type = 'highpass'; h.frequency.value = 1400; h.Q.value = 0.7; }
  src.connect(h1); h1.connect(h2); h2.connect(cg); cg.connect(out);
  src.start(); buzz.start(); wob.start(); noise.start();
  const r = await oc.startRendering(), x = r.getChannelData(0);
  let m = 0; for (let i = 0; i < x.length; i++) m = Math.max(m, Math.abs(x[i]));
  const g = m ? 0.85 / m : 1, fn = Math.round(sr * 0.02); for (let i = 0; i < x.length; i++) x[i] *= g * Math.min(1, i / fn, (x.length - 1 - i) / fn);
  return r;
}
let TALKLONG = [];   // long chatters in the budgie voice: {id, text, vars}
const livePhrases = () => PHRASES.filter(p => !(p.builtin && (st.offPhrases || []).includes(p.id)));
function sayPhrase(p, o = {}) {
  if (!budgieVoice()) return 0;   // phrases are said in the budgie's voice
  const live = livePhrases(); if (!ctx || (!p && !live.length)) return 0; p = p || pick(live);
  const q = play(p.vars ? pick(p.vars) : p.buf, {rate: rand(0.97, 1.04), level: o.level == null ? 0.8 : o.level, fadeIn: 0.01, fadeOut: 0.02}), d = q.end;
  if (!o.queued) { markOutput(d * 1000 + 80); lastSoundEnd = Date.now() + d * 1000; }
  return d;
}
function sayLong(o = {}) {
  if (!budgieVoice()) return 0;
  if (!ctx || !TALKLONG.length) return 0; const t = pick(TALKLONG);
  const q = play(pick(t.vars), {rate: rand(0.98, 1.02), level: o.level == null ? 0.8 : o.level, fadeIn: 0.02, fadeOut: 0.06}), d = q.end;
  markOutput(d * 1000 + 80); lastSoundEnd = Date.now() + d * 1000; return d;
}
function renderPhrases() {
  const ul = $('#phraseList'); ul.innerHTML = '';
  if (!PHRASES.length) { const li = document.createElement('li'); li.innerHTML = '<span class="muted small">No phrases yet</span>'; ul.append(li); return; }
  // one menu of phrases with Hear it and Turn off / Delete for the chosen one, in place of a long list (Kyle, 2026-12-13)
  const isOff = p => p.builtin && (st.offPhrases || []).includes(p.id);
  let cur = PHRASES.find(p => p.id === phraseSel) || PHRASES[0]; phraseSel = cur.id;
  const li = document.createElement('li'), sel = document.createElement('select'); sel.setAttribute('aria-label', 'Phrase'); li.className = 'pone';
  for (const p of PHRASES) { const o = document.createElement('option'); o.value = String(p.id); o.textContent = p.text + (isOff(p) ? ' · off' : ''); sel.append(o); }
  sel.value = String(cur.id); sel.onchange = () => { const p = PHRASES.find(q => String(q.id) === sel.value); if (p) phraseSel = p.id; renderPhrases(); };
  const play = document.createElement('button'); play.className = 'btn'; play.textContent = '▶ Hear it'; play.onclick = () => { ensureAudio(); sayPhrase(cur, {level: 0.9}); };
  const del = document.createElement('button'); del.className = 'btn ghost';
  if (cur.builtin) { del.textContent = isOff(cur) ? 'Turn on' : 'Turn off';
    del.onclick = () => { const o = new Set(st.offPhrases || []); o.has(cur.id) ? o.delete(cur.id) : o.add(cur.id); st.offPhrases = [...o]; save(); renderPhrases(); }; }
  else { del.textContent = 'Delete'; del.onclick = () => { PHRASES = PHRASES.filter(q => q !== cur); DB.del(cur.id); phraseSel = null; renderPhrases(); }; }
  li.append(sel, play, del); ul.append(li);
}
let phraseSel = null;
// Talk page: the on/off choices sit in one Behavior menu (each line says On or Off, choosing it flips it), so the page needs no scroll
const BEHAVE = [['answerBack', 'Answer back', 1], ['callOut', 'Call out when quiet', 1], ['ownVoice', 'Own-voice warble', 1], ['bgFlock', 'Distant flock', 1], ['longTalk', 'Budgie chatter', 1], ['songVoice', 'Recording voice', 1], ['quietOn', 'Quiet overnight', 1], ['sideBtns', 'Quick buttons'], ['showBird', 'Show bird']];
function behaveMenu() {
  const sel = document.createElement('select'); sel.className = 'behsel sheet-extra'; sel.setAttribute('aria-label', 'Behavior');
  const fill = () => { sel.innerHTML = '<option value="">Behavior</option>'; for (const [id, nm, voice] of BEHAVE) { const inp = $('#' + id); if (!inp || (voice && !hasVoice())) continue; const o = document.createElement('option'); o.value = id; o.textContent = nm + ': ' + (inp.checked ? 'On' : 'Off'); sel.append(o); } sel.value = ''; };
  sel.onchange = () => { const inp = sel.value && $('#' + sel.value); if (inp) inp.click(); fill(); };
  fill(); return sel;
}
async function loadPhrases() {
  const rows = await DB.all(); ensureAudio();
  const mk = (pcm, sr) => { const b = ctx.createBuffer(1, pcm.length, sr); b.copyToChannel(pcm, 0); return b; };
  PHRASES = rows.map(r => ({id: r.id, text: r.text, buf: mk(r.pcm, r.sr), raw: r.raw ? mk(r.raw, r.rsr) : null, high: r.high, v: r.v}));
  // the built-in phrases: a natural computer voice saying them, which Perchy turns into its budgie voice here, like your own recordings
  for (const b of LIB.phrases || []) {
    try { const u = Uint8Array.from(atob(b.b64), c => c.charCodeAt(0)), raw = await ctx.decodeAudioData(u.buffer);
      PHRASES.push({id: b.id, text: b.text, raw, buf: await budgify(raw), high: st.phraseHigh, v: VOICE_V, builtin: true}); } catch (e) {}
  }
  // built-in talking, made ahead of time in Perchy's own budgie voice (each phrase in a couple of variations, picked at random when it speaks),
  // plus a few long chatters that it only uses now and then in a sociable mood
  TALKLONG = [];
  for (const t of LIB.talk || []) {
    try { const vars = []; for (const v of t.vars) { const u = Uint8Array.from(atob(v.b64), c => c.charCodeAt(0)); vars.push(await ctx.decodeAudioData(u.buffer)); }
      if (t.kind === 'talklong') TALKLONG.push({id: t.id, text: t.text, vars}); else PHRASES.push({id: t.id, text: t.text, buf: vars[0], vars, raw: null, builtin: true, ready: true}); } catch (e) {}
  }
  renderPhrases();
  for (const p of PHRASES) if (p.raw && (p.high !== st.phraseHigh || p.v !== VOICE_V)) await remake(p);
}
// Remake a phrase from its plain recording at the current "deeper to higher" setting (older phrases had no plain copy kept)
async function remake(p) {
  if (!p.raw) return false;
  const out = await budgify(p.raw); p.buf = out; p.high = st.phraseHigh; p.v = VOICE_V;
  if (!p.builtin) DB.put({id: p.id, text: p.text, sr: out.sampleRate, pcm: out.getChannelData(0).slice(), rsr: p.raw.sampleRate, raw: p.raw.getChannelData(0).slice(), high: p.high, v: VOICE_V});
  return true;
}
const Rec = {mr: null, stream: null, chunks: [], t: 0, stopT: 0, busy: false};
async function recStart() {
  if (Rec.mr || Rec.busy) return;
  if (!$('#phraseText').value.trim()) { toast('Type the phrase first'); $('#phraseText').focus(); return; }
  if (!window.MediaRecorder || !navigator.mediaDevices) { toast("This browser can't record here"); return; }
  ensureAudio();
  try { Rec.stream = await navigator.mediaDevices.getUserMedia({audio: true}); } catch (e) { toast('Allow the microphone to record a phrase'); return; }
  Rec.chunks = []; Rec.mr = new MediaRecorder(Rec.stream); Rec.mr.ondataavailable = e => { if (e.data.size) Rec.chunks.push(e.data); };
  Rec.mr.onstop = recDone; Rec.mr.start(); Rec.t = Date.now(); Rec.listening = true;
  $('#recBtn').classList.add('rec'); $('#recBtn').textContent = 'Recording… tap to stop';
  Rec.stopT = setTimeout(recStop, 5000);
}
function recStop() { clearTimeout(Rec.stopT); if (Rec.mr && Rec.mr.state !== 'inactive') Rec.mr.stop(); }
async function recDone() {
  const mr = Rec.mr; Rec.mr = null; Rec.stream.getTracks().forEach(t => t.stop()); Rec.busy = true;
  $('#recBtn').classList.remove('rec'); $('#recBtn').textContent = 'Making the budgie version…';
  try {
    if (Date.now() - Rec.t < 400) throw new Error('short');
    const raw = await new Blob(Rec.chunks, {type: mr.mimeType}).arrayBuffer(), buf = await ctx.decodeAudioData(raw), out = await budgify(buf);
    const text = $('#phraseText').value.trim(), id = 'p' + Date.now().toString(36), pcm = out.getChannelData(0).slice();
    DB.put({id, text, sr: out.sampleRate, pcm, rsr: buf.sampleRate, raw: buf.getChannelData(0).slice(), high: st.phraseHigh, v: VOICE_V}); PHRASES.push({id, text, buf: out, raw: buf, high: st.phraseHigh, v: VOICE_V}); const mine = PHRASES.filter(q => !q.builtin); if (mine.length > 8) { DB.del(mine[0].id); PHRASES = PHRASES.filter(q => q !== mine[0]); }
    $('#phraseText').value = ''; renderPhrases(); sayPhrase(PHRASES[PHRASES.length - 1], {level: 0.9});
  } catch (e) { toast(e.message === 'short' ? 'Hold the button while you speak' : "That recording didn't work. Try again"); }
  Rec.busy = false; Rec.listening = false; $('#recBtn').textContent = 'Record';
}

// ---------- songs you add, and singing ----------
// Budgie videos grab a lone bird's attention because they are one close bird singing on and on. You can add the sound of one
// your bird loves (or any recording of a budgie): Perchy sings from it in long stretches, and if you like, answers in its voice.
// It is kept on this device only, at 32 kHz, up to four minutes each and four recordings.
let SONGS = [];   // {id, name, buf, bouts: [[a, b]] (song stretches), notes: [[a, b]] (single notes)}
const songVoice = () => !!S.set.songVoice && SONGS.length > 0;
function songBouts(min, max) {
  const out = [];
  for (const s of SONGS) for (const [a, b] of (max <= 0.9 ? s.notes : s.bouts)) {
    if (b - a >= min && b - a <= max) out.push({song: s, a: Math.max(0, a - 0.02), b: b + 0.05, c: {}});
    else if (b - a > max) for (let k = 0; k < 3; k++) { const l = rand(Math.max(min, max * 0.5), max), x = a + rand(0, b - a - l); out.push({song: s, a: x, b: x + l, c: {}}); }
  }
  return out;
}
async function analyzeSong(buf) {
  // where the bird is: energy in the budgie range (1.2 to 7 kHz), in 10 ms steps, against the recording's own quiet level
  const sr = 16000, oc = new OfflineAudioContext(1, Math.ceil(buf.duration * sr), sr), src = oc.createBufferSource(); src.buffer = buf;
  let n = src; for (const [t, f] of [['highpass', 1200], ['highpass', 1200], ['lowpass', 7000]]) { const b = oc.createBiquadFilter(); b.type = t; b.frequency.value = f; n.connect(b); n = b; }
  n.connect(oc.destination); src.start();
  const x = (await oc.startRendering()).getChannelData(0), F = 160, N = Math.floor(x.length / F), db = new Float32Array(N);
  for (let i = 0; i < N; i++) { let e = 0; for (let j = i * F; j < i * F + F; j++) e += x[j] * x[j]; db[i] = 10 * Math.log10(e / F + 1e-12); }
  const sorted = Array.from(db).sort((a, b) => a - b), floor = sorted[Math.floor(N * 0.2)], top = sorted[Math.floor(N * 0.995)];
  const thr = Math.max(floor + 9, top - 45), on = Array.from(db, v => v > thr);
  const runs = gap => { const r = []; let a = -1, last = -99; for (let i = 0; i < N; i++) if (on[i]) { if (a < 0 || i - last > gap) { if (a >= 0) r.push([a, last + 1]); a = i; } last = i; } if (a >= 0) r.push([a, last + 1]); return r.filter(([p, q]) => q - p >= 4).map(([p, q]) => [p * F / sr, q * F / sr]); };
  return {notes: runs(4), bouts: runs(30)};
}
async function toBuffer(rec) { const b = ctx.createBuffer(1, rec.pcm.length, rec.sr), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rec.pcm[i] / 32767; return b; }
async function loadSongs() { const rows = await DB.all('songs'); ensureAudio(); SONGS = []; for (const r of rows) SONGS.push({id: r.id, name: r.name, buf: await toBuffer(r), bouts: r.bouts, notes: r.notes}); renderSongs(); }
async function addSong(file) {
  ensureAudio(); const lab = $('#songAdd'); lab.textContent = 'Reading the recording…';
  try {
    const raw = await ctx.decodeAudioData(await file.arrayBuffer()), len = Math.min(raw.duration, 240), sr = 32000;
    const oc = new OfflineAudioContext(1, Math.ceil(len * sr), sr), s = oc.createBufferSource(); s.buffer = raw; s.connect(oc.destination); s.start(0, 0, len);
    const buf = await oc.startRendering(), d = buf.getChannelData(0); let pk = 0; for (let i = 0; i < d.length; i++) pk = Math.max(pk, Math.abs(d[i]));
    const g = pk ? 0.9 / pk : 1, pcm = new Int16Array(d.length); for (let i = 0; i < d.length; i++) { d[i] *= g; pcm[i] = Math.round(d[i] * 32767); }
    const {notes, bouts} = await analyzeSong(buf), sung = bouts.reduce((t, [a, b]) => t + b - a, 0);
    if (sung < 3 || notes.length < 6) { toast("I couldn't hear much budgie song in that recording"); return; }
    const id = 's' + Date.now().toString(36), name = (file.name || 'Recording').replace(/\.[^.]+$/, '').slice(0, 40);
    const saved = await DB.put({id, name, sr, pcm, notes, bouts}, 'songs');
    SONGS.push({id, name, buf, notes, bouts}); while (SONGS.length > 4) { DB.del(SONGS[0].id, 'songs'); SONGS.shift(); }
    renderSongs(); toast(saved ? 'Added. Tap Sing to hear Perchy sing from it' : 'Added for now, but this browser would not keep it');
  } catch (e) { toast("That file didn't open here. An mp3, m4a or a screen recording usually works"); }
  finally { lab.textContent = 'Add a recording'; $('#songFile').value = ''; }
}
function renderSongs() {
  // the recordings are one menu beside Add (each line sings or deletes one), so the Talk page keeps its height (Kyle, 2026-12-14)
  const add = $('#songAdd'), old = add.parentNode.querySelector('.recsel'); if (old) old.remove(); add.textContent = SONGS.length ? '+ Add' : 'Add a recording';
  if (!SONGS.length) return;
  const sel = document.createElement('select'); sel.className = 'recsel'; sel.setAttribute('aria-label', 'Recordings'); sel.innerHTML = '<option value="">Recordings</option>';
  for (const [verb, lab] of [['sing', 'Sing'], ['del', 'Delete']]) { const g = document.createElement('optgroup'); g.label = lab; for (const q of SONGS) { const o = document.createElement('option'); o.value = verb + ':' + q.id; o.textContent = lab + ': ' + q.name; g.append(o); } sel.append(g); }
  sel.onchange = () => { const [verb, id] = sel.value.split(':'), q = SONGS.find(x => String(x.id) === id); sel.value = ''; if (!q) return; hush(); if (verb === 'sing') sing({song: q}); else { SONGS = SONGS.filter(x => x !== q); DB.del(q.id, 'songs'); renderSongs(); } };
  add.before(sel);
}
// Sing: a long stretch of one bird singing, the way the videos do. From a recording you added if there is one (played as it is,
// from a different spot each time), otherwise woven from one wild bird's warble with strings of clean notes and the odd pause.
let singing = 0;   // Date.now() when the current song ends
function singUi() { const on = Date.now() < singing; for (const b of ['#singBtn', '#singFsBtn', '#singSideBtn']) { const e = $(b); if (!e) continue; e.classList.toggle('on', on); if (e.id === 'singBtn') e.textContent = on ? 'Stop singing' : 'Sing'; } }
// A built-in song: a clean recording of one budgie singing (tomattka on Freesound), used only when Perchy sings, so its
// answers stay in your bird's own voice and the two voices never mix in one exchange.
let BUILT = null;
async function builtSongs() {
  if (BUILT) return BUILT; BUILT = [];
  for (const s of LIB.songs || []) { try { const buf = await decode(s.b64); if (buf) { const {notes, bouts} = await analyzeSong(buf); BUILT.push({id: s.id, name: s.name, buf, bouts, notes, builtin: true}); } } catch (e) {} }
  return BUILT;
}
async function sing(o = {}) {
  if (!hasVoice() || ownVoice()) return 0;
  ensureAudio(); await loadSounds(); if (!bufs.size && !SONGS.length) return 0;
  const len = o.sec || rand(30, 60), lvl = o.level == null ? 0.85 : o.level; let d;
  const built = SONGS.length || o.song ? [] : await builtSongs();
  const s = o.song || (SONGS.length ? pick(SONGS) : built.length && Math.random() < 0.5 ? pick(built) : null);
  if (s) {
    const starts = s.bouts.map(b => b[0]).filter(a => a < s.buf.duration - 6), off = Math.max(0, (starts.length ? pick(starts) : 0) - 0.3);
    d = play(s.buf, {off, len: Math.min(len, s.buf.duration - off), level: lvl, fadeIn: 0.3, fadeOut: 1.5}).end;
  } else {
    const xcs = (RUNS || []).filter(r => r.c.kind !== 'own').map(r => r.c.xc), xc = xcs.length ? pick(xcs) : null, start = Math.max(ctx.currentTime, voiceFree);
    for (let k = 0, was = -1; k < 200 && voiceFree - start < len; k++) {
      if (voiceFree === was) break; was = voiceFree;   // nothing more to play
      if (Math.random() < 0.7) warble({sec: rand(1.6, 3.2), level: lvl * rand(0.75, 1), words: Math.random() < 0.3, xc, pitch: S.pitch * rand(0.95, 1.05)});
      else chirpRun(Math.round(rand(1, 5)), S.pitch * rand(0.92, 1.08), lvl * rand(0.7, 1));
      voiceFree += Math.random() < 0.8 ? rand(0.06, 0.3) : rand(0.8, 2);
    }
    d = voiceFree - ctx.currentTime;
  }
  markOutput(d * 1000 + 80); lastSoundEnd = Date.now() + d * 1000; singing = Date.now() + d * 1000; singUi(); setTimeout(singUi, d * 1000 + 50);
  pending = {id: null, t: Date.now() + d * 1000}; Bird.startAct('bob', performance.now());
  $('#lastReply').textContent = (s ? 'Sang from “' + s.name + '”' : 'Sang') + ' · ' + Math.round(d) + ' s';
  setCap('Singing'); setTimeout(() => { if (awake && Date.now() >= singing) setCap(quietNow() ? 'Quiet hours' : 'Listening'); }, d * 1000 + 300);
  return d;
}
const toggleSing = async () => { if (Date.now() < singing) hush(); else { await sing(); nextCallOut = Math.max(nextCallOut, singing + 30000); } };

// ---------- quiet hours ----------
function quietNow() {
  if (!S.set.quiet) return false;
  const d = new Date(), m = d.getHours() * 60 + d.getMinutes();
  return m >= 20 * 60 + 30 || m < 7 * 60;
}

// ---------- listening ----------
const Mic = {stream: null, an: null, timer: null, fd: null, floor: null, lowFloor: null, lowHist: [], cur: null, on: false, level: -100, ignored: 0, log: null};
// The browser's microphone question is only ever raised by a tap on the status pill (Kyle, 2026-12-09: in a private window it came up at every wake and threw the app out of full screen).
// Waking the bird starts listening by itself only where the microphone is already allowed.
async function micState() { try { return (await navigator.permissions.query({name: 'microphone'})).state; } catch (e) { return 'unknown'; } }
// Battery (2026-12-17): two starts could overlap (waking, and the music check every 0.7 s), and the second one overwrote the first, whose
// microphone and 50-a-second sound check then ran on for good, even with the bird asleep. Now only one start runs at a time, and a start
// that finds the bird gone to sleep (or a stop) while it waited for the microphone lets go of what it got.
async function startListening(asked) {
  if (Mic.on || Mic.starting) return Mic.on; Mic.starting = true; const gen = Mic.gen;
  try { return await startListening1(asked, gen); } finally { Mic.starting = false; }
}
async function startListening1(asked, gen) {
  ensureAudio();
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { micUnavailable(); return false; }
  if (!asked && (await micState()) === 'prompt') { Mic.ask = true; setStatus(); return false; }
  Mic.ask = false;
  try {
    Mic.stream = await navigator.mediaDevices.getUserMedia({audio: {echoCancellation: false, noiseSuppression: false, autoGainControl: false}});
  } catch (e) { micUnavailable(); return false; }
  if (gen !== Mic.gen || !awake) { Mic.stream.getTracks().forEach(t => t.stop()); Mic.stream = null; return false; }   // stopped (or asleep) while the phone was asking
  const src = ctx.createMediaStreamSource(Mic.stream);
  Mic.an = ctx.createAnalyser(); Mic.an.fftSize = 1024; Mic.an.smoothingTimeConstant = 0;
  src.connect(Mic.an); Mic.fd = new Float32Array(Mic.an.frequencyBinCount);
  Mic.floor = null; Mic.lowHist = []; clearInterval(Mic.timer); Mic.timer = setInterval(detect, 20); Mic.on = true; $('#micNote').hidden = true;
  return true;
}
function stopListening() {
  Mic.gen = (Mic.gen || 0) + 1; clearInterval(Mic.timer); Mic.timer = null; Mic.on = false; Mic.cur = null;
  if (Mic.stream) Mic.stream.getTracks().forEach(t => t.stop());
  Mic.stream = null; $('#levelBar').style.width = '0'; $('#levelTxt').textContent = 'mic off';
}
function micUnavailable() {
  const n = $('#micNote'); n.hidden = false;
  n.textContent = "Perchy can't use the microphone here, so it can't hear your bird. Open this page in Safari or Chrome on the phone or tablet by the cage and allow the microphone. Calling out and the distant flock still work, and “Try a pretend call” shows how answering sounds.";
}
// Telling a budgie from everything else. Budgies make two kinds of sound worth answering: contact calls (short, about
// 0.1-0.3 s, sweeping fast between about 2 and 4 kHz) and warble, the long chattering song a budgie sings when it feels
// social, which mixes call-like notes, buzzy noisy notes and clicks, and reaches down to about 1 kHz. What sets people
// apart is the voice underneath speech: a human voice puts most of its energy below about 500 Hz, where a budgie makes
// almost nothing. A whistle holds a steady or smoothly sliding pitch, a hiss is noisy from start to end with no notes in
// it, and knocks and clicks are over in a moment.
function detect() {
  const an = Mic.an; if (!an) return;
  an.getFloatFrequencyData(Mic.fd);
  const binHz = ctx.sampleRate / an.fftSize, fd = Mic.fd, B = hz => Math.round(hz / binHz);
  const l0 = Math.max(1, B(90)), l1 = B(480), i0 = B(1150), i2 = B(6500), i3 = Math.min(fd.length - 1, B(9500));
  let band = 0, all = 0, cen = 0, low = 0, logSum = 0, pk = i0, pv = -Infinity;
  for (let i = l0; i < i3; i++) {
    const db = Math.max(fd[i], -160), p = Math.pow(10, db / 10); all += p;
    if (i < l1) low += p;
    else if (i >= i0 && i <= i2) { band += p; cen += p * i; logSum += db; if (db > pv) { pv = db; pk = i; } }
  }
  const nb = i2 - i0 + 1, bandDb = 10 * Math.log10(band + 1e-16), lowDb = 10 * Math.log10(low + 1e-16), ratio = band / (all + 1e-16), freq = cen / (band + 1e-16) * binHz;
  const flat = Math.pow(10, logSum / nb / 10) / (band / nb + 1e-16); // near 0 for a clear note, about 0.5 for hiss
  const now = performance.now(), suppressed = now < outputUntil + 260;
  if (bandDb < -125) return; // the microphone hasn't started delivering sound yet
  if (Mic.floor == null) { Mic.floor = bandDb + 3; Mic.lowFloor = lowDb + 3; }
  const lowEx = lowDb - Mic.lowFloor, lowRel = lowDb - bandDb; // voice range: above the room's usual level, and against the bird's range
  // the room's usual rumble, as an average that a single loud moment barely moves (a fan or traffic wobbles by a few dB; a voice jumps 15 dB or more)
  if (!suppressed) Mic.lowFloor += (lowDb - Mic.lowFloor) * (lowDb < Mic.lowFloor ? 0.03 : 0.006);
  const voicy = !suppressed && lowEx > 12 && lowRel > -4;   // a voice (or a thump) is sounding in this moment
  Mic.lowHist.push(voicy ? 1 : 0); if (Mic.lowHist.length > 15) Mic.lowHist.shift();
  const margin = 15 - 9 * (S.set.sens / 100);
  const active = !suppressed && bandDb > Mic.floor + margin && ratio > 0.3 && bandDb > -82;
  // the room's usual level: follows quickly when nothing is going on, and creeps up under a sound that never stops
  if (!suppressed) Mic.floor += (bandDb - Mic.floor) * (bandDb < Mic.floor ? 0.2 : (Mic.cur ? 0.004 : 0.02));
  Mic.level += (bandDb - Mic.level) * 0.3;
  $('#levelBar').style.width = clamp((Mic.level + 95) / 65 * 100, 0, 100) + '%';
  $('#levelTxt').textContent = suppressed ? 'Perchy is calling' : (active || Mic.cur ? 'hearing something' : 'listening');
  let c = Mic.cur;
  if (active && bandDb > Mic.floor + margin + 4 && napping) stim();          // a clear sound near the cage wakes a dozing bird (only your bird's calls and touches keep it from dozing off)
  if (active) {
    if (!c) c = Mic.cur = {start: now, last: now, fsum: 0, n: 0, syl: 1, inGap: false, flats: [], pks: [], voice: Mic.lowHist.reduce((a, b) => a + b, 0), nv: 0, va: 0, fr: 0};
    if (c.inGap) { c.syl++; c.inGap = false; }
    c.last = now; c.n++; c.loud = Math.max(c.loud || 0, bandDb - Mic.floor); c.fsum += freq; c.flats.push(flat); c.pks.push(pk * binHz);
    if (voicy) c.nv++;
  }
  if (c) {
    c.fr++; if (voicy) c.va++;                                        // voice anywhere in the stretch, gaps included
    const gap = now - c.last;
    if (gap > 45) c.inGap = true;
    if (gap > 320 || suppressed || now - c.start > 6000) finishCall();
  }
}
const median = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; };
function judge(c) {
  if (c.n < 4) return 'click';                                                     // under about 80 ms
  const f = c.fsum / c.n; if (f < 1500 || f > 5200) return 'a jingle or rattle';   // outside a budgie's range
  if (c.voice >= 3 || c.va / c.fr > 0.2 || c.nv / c.n > 0.25) return 'a voice or a thump';               // a voice sounded just before or through it
  const tonal = c.flats.filter(x => x < 0.25).length / c.n;
  if (median(c.flats) >= 0.45 && tonal < 0.15) return 'a hiss or rustle';           // noisy from start to end, no notes in it
  let big = 0; for (let i = 1; i < c.pks.length; i++) if (Math.abs(c.pks[i] - c.pks[i - 1]) > 250) big++;
  if (c.syl <= 2 && c.last - c.start > 380 && big / (c.pks.length - 1) < 0.15) return 'a whistle or steady tone';   // a budgie's pitch never holds or glides this long
  return null;
}
function finishCall() {
  const c = Mic.cur; Mic.cur = null;
  if (!c || Rec.listening) return;    // you are recording a phrase: not a call
  const why = judge(c);
  if (Mic.log) Mic.log.push({t: Math.round(c.start), dur: Math.round(c.last - c.start + 20), n: c.n, syl: c.syl, f: Math.round(c.fsum / c.n), flat: +median(c.flats).toFixed(3), voice: c.voice, nv: c.nv, va: c.va, fr: c.fr, jf: +(c.pks.slice(1).filter((p, i) => Math.abs(p - c.pks[i]) > 250).length / Math.max(1, c.pks.length - 1)).toFixed(2), jm: median(c.pks.slice(1).map((p, i) => Math.abs(p - c.pks[i]))), why});
  if (why) { if (why !== 'click') { Mic.ignored++; $('#lastIgnored').textContent = why.charAt(0).toUpperCase() + why.slice(1) + ' · ' + new Date().toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'}) + ' · ' + Mic.ignored + ' so far'; } return; }
  onCall({pitch: c.fsum / c.n, syl: clamp(c.syl, 1, 9), dur: (c.last - c.start) / 1000 + 0.02, loud: c.loud || 0}, false);
}

// ---------- conversation ----------
let recentCalls = [];
// ---------- nodding off ----------
// Left alone, a bird dozes. After ten minutes with no touch and no call heard from your bird (Kyle, 2026-12-14, to save battery; music no longer
// keeps it up, the song plays on), Perchy tucks in and sleeps by itself, and the picture goes still. It is still listening: a call or a touch wakes it.
const NAP_AFTER = 10 * 60 * 1000; let lastStim = Date.now(), napping = false;
function stim() { lastStim = Date.now(); if (!napping) return; napping = false; if (ctx && ctx.state === 'suspended' && !lifeQuiet()) ctx.resume().catch(() => {}); if (awake) { for (const b of FL) b.setAsleep(false); setCap('Waking up'); nextCallOut = Math.max(nextCallOut, Date.now() + 8000); } setStatus(); }
function napCheck() {
  if (!awake || napping) return; const now = Date.now();
  if (song || staging || now < singing || performance.now() < outputUntil && now - lastHeardAt < 5000) { lastStim = Math.max(lastStim, now - NAP_AFTER + 60000); return; }   // music or a conversation keeps it up, and for a minute after
  if (now - lastStim < NAP_AFTER) return;
  napping = true; hush(); for (const b of FL) b.setAsleep(true); setCap('Dozing · tap to wake'); setStatus();
}
// Any touch on the app keeps the bird from dozing off, but only a touch on the picture (touched) or the Wake button wakes a bird that has
// already dozed off: a tap on the radio, a menu or a slider leaves it asleep (Kyle, 2026-12-17: turning on the radio must not wake the bird)
document.addEventListener('pointerdown', e => { if (!(e.target.closest && e.target.closest('#restBtn'))) lastStim = Date.now(); }, true);
let awake = false, wakeLock = null, lastReplyAt = 0, pending = null, streak = 0, lastHeardAt = 0, missedCallOuts = 0, nextCallOut = 0, nextFlock = 0;
function describe(f) { return (isWarble(f) ? 'Warble' : 'Call') + ' · ' + kHz(f.pitch) + ' · ' + f.syl + (f.syl === 1 ? ' note' : ' notes') + ' · ' + f.dur.toFixed(2) + ' s'; }
function setCap(t) { $('#cap').textContent = t === 'Listening' || t === 'Quiet hours' ? '' : t; }   // the line under the clock says what the bird is doing; the mic state is the badge's job, so nothing is said twice
function onCall(f, pretend) {
  stim(); const now = Date.now();
  Bird.notice(); setCap('Heard your bird');
  $('#lastCall').textContent = describe(f) + (pretend ? ' (pretend)' : '');
  if (!pretend) {
    S.n++; S.pitch += (f.pitch - S.pitch) * (S.n < 8 ? 0.3 : 0.08);
    if (S.day.key !== dayKey()) S.day = {key: dayKey(), count: 0};
    S.day.count++;
    // a call soon after one of Perchy's counts as an answer, and that call gets used more
    if (pending && now > pending.t && now - pending.t < 6000) { if (pending.id != null) S.fav[pending.id] = (S.fav[pending.id] || 0) + 1; S.answered++; streak++; missedCallOuts = 0; }
    else if (now - lastSoundEnd > 12000) streak = 0;
  }
  // an excited bird bobs: loud, long or rapid-fire calls make Perchy bob its head, harder the more worked up things are
  recentCalls = recentCalls.filter(t => now - t < 8000); recentCalls.push(now);
  const excite = (f.loud > 26 ? 1 : 0) + (f.dur > 0.7 ? 1 : 0) + (recentCalls.length >= 3 ? 1 : 0) + (streak >= 2 ? 1 : 0);
  if (awake && excite && Math.random() < 0.3 + 0.22 * excite) setTimeout(() => Bird.startAct('bob', performance.now(), 0.35 + 0.28 * excite), rand(900, 1500));
  pending = null; lastHeardAt = now; scheduleCallOut();
  if (quietNow()) $('#lastReply').textContent = 'Quiet hours, not answering';
  else if (S.set.answer && (awake || pretend) && now - lastReplyAt > 1600 && now > lastSoundEnd + 300) {
    lastReplyAt = now;
    // a contact call gets a quick answer, within about half a second; warble is joined once your bird pauses
    setTimeout(() => reply(f), isWarble(f) ? rand(350, 800) : rand(240, 620));
  }
  save(); renderTiles();
}
function reply(f, tries = 0) {
  if (!bufs.size || !hasVoice()) return;
  if (ownVoice()) { if (Math.random() < TYPE_VOICE[ownVoice()].answer && !Mic.cur) { typeCall(rand(0.7, 0.9)); nextCallOut = Math.max(nextCallOut, Date.now() + 40000); } return; }
  const target = f.pitch * 0.6 + S.pitch * 0.4;
  if (isWarble(f)) {
    // Your bird is warbling, which budgies do when they feel sociable. Join in softly once it pauses, but not after every
    // burst: sometimes just listen, the way a flockmate would. If it has started again, wait for the next gap.
    if (Mic.cur && tries < 3) { setTimeout(() => reply(f, tries + 1), 500); return; }
    if (Mic.cur || Math.random() < 0.25) { $('#lastReply').textContent = 'Listening to your bird warble'; return; }
    // a long warble sometimes gets a long song back: budgies often sing together
    if (f.dur > 2.5 && Math.random() < 0.3) { sing({sec: rand(8, 18), level: rand(0.6, 0.8)}); return; }
    const d = warble({pitch: target, sec: clamp(f.dur * rand(0.5, 1), 0.8, 3), level: rand(0.5, 0.75)});
    pending = {id: null, t: Date.now() + d * 1000};
    if (Math.random() < 0.4) setTimeout(() => Bird.startAct('bob', performance.now()), rand(200, 600));
    $('#lastReply').textContent = 'Warbled back · ' + kHz(target) + ' · ' + d.toFixed(2) + ' s';
    setCap('Warbling along'); setTimeout(() => { if (awake) setCap(quietNow() ? 'Quiet hours' : 'Listening'); }, d * 1000 + 700);
    return;
  }
  // answer in kind: a chirp for a chirp, a phrase for a longer call, and a burst of chatter once the two of you get going
  let kind = (f.dur < 0.5 && f.syl <= 2) ? 'chirp' : 'phrase';
  if (kind === 'chirp' && Math.random() < 0.3) kind = 'phrase';
  if (streak >= 3 && Math.random() < 0.35) kind = 'chatter';
  // in your recording's voice, if you added one and chose that
  const sh = songVoice() ? songBouts(0.04, kind === 'chirp' ? 0.35 : 0.9) : [];
  if (sh.length >= 4) {
    const r = pick(sh), d = play(r.song.buf, {off: r.a, len: r.b - r.a, rate: rand(0.98, 1.02), level: rand(0.8, 1), fadeIn: 0.01, fadeOut: 0.03}).end;
    markOutput(d * 1000 + 80); lastSoundEnd = Date.now() + d * 1000; pending = {id: null, t: Date.now() + d * 1000};
    $('#lastReply').textContent = 'Answered in your recording\'s voice · ' + d.toFixed(2) + ' s'; setCap('Answering'); return;
  }
  // now and then her three-burst sound on its own, more often once they get going
  const trip = LIB.calls.find(b => b.kind === 'burst' && b.n === 3 && bufs.has(b.id));
  if (trip && Math.random() < (streak >= 2 ? 0.15 : 0.07)) {
    const d = say(trip, {rate: rand(0.95, 1.05), level: rand(0.8, 1)}); pending = {id: null, t: Date.now() + d * 1000};
    $('#lastReply').textContent = 'Her scratchy burst · ' + d.toFixed(2) + ' s'; setCap('Answering'); return;
  }
  // a longer call or chatter is often a few clean notes from the same close bird, strung together the way budgies do
  const pkp = kind !== 'chirp' ? packPick('pkphrase', 0.5) : null;   // half of the longer answers are one whole call from the Phrases clips
  if (!pkp && kind !== 'chirp' && (Math.random() < 0.6 || LIB.calls.some(c => c.xc === 'her' && c.kind === 'chirp' && bufs.has(c.id)))) {
    const d = chirpRun(kind === 'chatter' ? Math.round(rand(4, 7)) : Math.round(rand(2, 4)), target, rand(0.8, 1)); pending = {id: null, t: Date.now() + d * 1000};
    $('#lastReply').textContent = (kind === 'chatter' ? 'Chatter' : 'Phrase') + ' of single notes · ' + d.toFixed(2) + ' s'; setCap('Answering');
    setTimeout(() => { if (awake) setCap(quietNow() ? 'Quiet hours' : 'Listening'); }, d * 1000 + 700); return;
  }
  const clip = pkp || choose(kind, target) || choose('chirp', target); if (!clip) return;
  const rate = clip.xc === 'pk' ? rand(0.98, 1.02) : clamp(target / clip.pitch, 0.95, 1.05); // lean a little toward your bird's pitch, as flockmates do
  const d = say(clip, {rate, level: rand(0.8, 1)});
  pending = {id: clip.id, t: Date.now() + d * 1000};
  if (streak >= 2 && Math.random() < 0.5) setTimeout(() => { Bird.startAct('bob', performance.now()); }, d * 1000 + 100);
  $('#lastReply').textContent = ({chirp: 'Chirp', phrase: 'Phrase', chatter: 'Chatter', pkchirp: 'Chirp', pkphrase: 'Call', tomchirp: 'Chirp'})[clip.kind] + ' · ' + kHz(clip.pitch * rate) + ' · ' + d.toFixed(2) + ' s';
  setCap('Answering'); setTimeout(() => { if (awake) setCap(quietNow() ? 'Quiet hours' : 'Listening'); }, d * 1000 + 700);
}
function callOut(manual) {
  if (!bufs.size || !hasVoice()) return;
  if (ownVoice()) { const V = TYPE_VOICE[ownVoice()], h = new Date().getHours(), night = h >= 19 || h < 6;
    if (manual || (night && V.dayCall < 1) || Math.random() < V.dayCall) typeCall(manual ? 0.95 : rand(0.6, 0.85), !manual && Math.random() < V.song);
    if (!manual) setTimeout(() => { nextCallOut = Math.max(nextCallOut, Date.now() + rand(V.wait[0], V.wait[1]) * 1000); }, 0);   // after the usual rescheduling: a long silence before the next one
    return; }
  // Unprompted calls follow Perchy's mood: drowsy or busy grooming it mostly keeps quiet and calls softly when it does;
  // in a sociable or playful spell it sometimes warbles to itself, the sound a contented budgie makes.
  const mood = manual ? '' : Bird.mood, quiet = mood === 'sleepy' || mood === 'grooming';
  if (quiet && Math.random() < 0.6) return;
  if ((mood === 'social' || mood === 'playful') && st.longTalk !== false && TALKLONG.length && Math.random() < 0.06) {
    const d = sayLong({level: rand(0.55, 0.75)}); pending = {id: null, t: Date.now() + d * 1000}; missedCallOuts++;
    $('#lastReply').textContent = 'Chattered in its budgie voice · ' + d.toFixed(2) + ' s'; return;
  }
  if ((mood === 'social' || mood === 'playful') && livePhrases().length && Math.random() < 0.22) {
    const d = sayPhrase(null, {level: rand(0.55, 0.75)}); pending = {id: null, t: Date.now() + d * 1000}; missedCallOuts++;
    $('#lastReply').textContent = 'Said one of your phrases · ' + d.toFixed(2) + ' s'; return;
  }
  // and now and then, in high spirits, a long song, the thing that most draws a lone budgie in
  if ((mood === 'social' || mood === 'playful') && Math.random() < 0.2) { sing({sec: rand(20, 40), level: rand(0.6, 0.8)}); missedCallOuts++; return; }
  if ((mood === 'social' || mood === 'playful') && Math.random() < 0.45) {
    const d = warble({sec: rand(1, 2.2), level: rand(0.35, 0.55)}); pending = {id: null, t: Date.now() + d * 1000}; missedCallOuts++;
    $('#lastReply').textContent = 'Warbled to itself · ' + d.toFixed(2) + ' s'; return;
  }
  const clip = choose(Math.random() < 0.7 ? 'chirp' : 'phrase', S.pitch); if (!clip) return;
  const d = say(clip, {level: manual ? 0.95 : quiet ? rand(0.35, 0.5) : rand(0.55, 0.75), rate: rand(0.98, 1.02)});
  pending = {id: clip.id, t: Date.now() + d * 1000};
  $('#lastReply').textContent = 'Called out · ' + kHz(clip.pitch) + ' · ' + d.toFixed(2) + ' s';
  if (!manual) missedCallOuts++;
}
function scheduleCallOut() { nextCallOut = Date.now() + (missedCallOuts > 5 ? rand(150, 300) : rand(40, 95)) * 1000; }
function playFlock() {
  if (!budgieVoice()) return;   // the passing flock is budgies: it only passes a budgie
  const ids = [...bedBufs.keys()]; if (!ids.length) return;
  // a random 8 to 14 second stretch of a longer real flock recording, so it is rarely the same twice, faded in and out
  const buf = bedBufs.get(pick(ids)), len = Math.min(buf.duration, rand(8, 14)), off = rand(0, buf.duration - len), now = ctx.currentTime;
  const src = ctx.createBufferSource(); src.buffer = buf; src.playbackRate.value = rand(0.98, 1.02);
  const g = ctx.createGain(), lv = rand(0.7, 1); g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(lv, now + 1.5); g.gain.setValueAtTime(lv, now + len - 2); g.gain.linearRampToValueAtTime(0, now + len);
  src.connect(g); g.connect(far); src.start(now, off, len);
  markOutput(len * 1000 + 150); Bird.listenUp(len);
  setCap('A flock passing'); setTimeout(() => { if (awake) setCap(quietNow() ? 'Quiet hours' : 'Listening'); }, len * 1000);
}
// Once a second: the gentle things Perchy does unprompted.
// Battery (2026-12-17): the phone's sound engine kept running, silent, the whole time the bird slept, which keeps the phone's audio
// hardware awake. With the bird asleep or dozing, the microphone off, no rain sound and nothing said for a few seconds it is now paused;
// any tap that makes a sound (ensureAudio), waking, or a rain sound being wanted starts it again. The radio and act songs never use it.
const sceneSndWanted = () => st.rainSnd !== false && sceneHasSnd(st.room);   // Home's rain or any scene's own sounds (PR 123) keep it running
const audioIdle = () => (!awake || napping) && !rainSnd && !scnNow && !sceneSndWanted() && !Mic.on && !Mic.starting && !LIVE.size && ctx.currentTime > voiceFree + 2;
let idleN = 0;
function idleAudio() {
  if (!ctx) return;
  if (ctx.state === 'running') { if (audioIdle()) { if (++idleN >= 4) { idleN = 0; ctx.suspend().catch(() => {}); } } else idleN = 0; }
  else if (ctx.state === 'suspended' && !audioIdle() && !lifeQuiet() && !document.hidden) ctx.resume().catch(() => {});
}
function tick() {
  napCheck(); setStatus(); voiceUi(); idleAudio();
  if (!awake || napping || quietNow() || !bufs.size || lifeQuiet() || document.body.classList.contains('bird-away')) return;
  const now = Date.now(), busy = performance.now() < outputUntil + 1500 || Mic.cur || now - lastHeardAt < 5000;
  if (busy) return;
  if (S.set.flock && now > nextFlock && !song) { playFlock(); nextFlock = now + rand(150, 300) * 1000; nextCallOut = Math.max(nextCallOut, now + 25000); return; }
  if (S.set.callOut && now > nextCallOut) { callOut(false); scheduleCallOut(); }
}
async function pretendCall() {
  if (!budgieVoice()) return;
  await loadSounds();
  const r = Math.random(), clip = choose(r < 0.45 ? 'chirp' : r < 0.7 ? 'phrase' : 'chatter', rand(2800, 3300)); if (!clip) return;
  const d = say(clip, {level: 0.5, far: true});
  setTimeout(() => onCall({pitch: clip.pitch, syl: clip.n, dur: clip.dur}, true), d * 1000 + 60);
}

// ---------- screen ----------
function setStatus() {
  const p = $('#statusPill'); if (!p) return;
  if (!awake) { p.className = 'pill'; p.textContent = 'Asleep'; return; }
  if (napping) { p.className = 'pill'; p.textContent = 'Dozing'; return; }
  if (quietNow()) { p.className = 'pill quiet'; p.textContent = 'Quiet hours'; return; }
  p.className = 'pill ' + (Mic.on ? 'on mic' : 'micoff'); p.textContent = Mic.on ? '🎤 Mic on' : Mic.ask && !st.micOff ? '🎤 Tap for mic' : '🎤 Mic off';   // the badge is the mic button: green while the mic hears the room (Kyle, 2026-12-13)
}
// the same pill sits at the top right of full screen; a tap on either wakes the bird, or turns its listening on or off
function pillSync() { const p = $('#statusPill'), f = $('#fsPill'); if (p && f) { f.className = p.className + ' fs-pill'; f.textContent = p.textContent; } }
function pillTap(e) { if (e) { e.preventDefault(); e.stopPropagation(); } if (!awake) { wake(); return; } if (Mic.on) { setMic(false); toast('Microphone off: not listening'); return; }
  st.micOff = false; save(); if (radio || song) { toast('Listening starts again when the music stops'); setStatus(); return; } Promise.resolve(startListening(true)).then(ok => { setStatus(); if (typeof mixBtns === 'function') mixBtns(); toast(ok === false ? 'The microphone is not available' : 'Microphone on: listening'); }); }
for (const id of ['#statusPill', '#fsPill']) { const b = $(id); if (b) { b.setAttribute('role', 'button'); b.tabIndex = 0; b.addEventListener('click', pillTap); for (const ev of ['pointerdown', 'touchstart', 'mousedown']) b.addEventListener(ev, e => e.stopPropagation()); } }
new MutationObserver(pillSync).observe($('#statusPill'), {childList: true, attributes: true, characterData: true, subtree: true}); pillSync();
function renderTiles() {
  const today = S.day.key === dayKey() ? S.day.count : 0;
  const top = Object.entries(S.fav).sort((a, b) => b[1] - a[1])[0], favClip = top && LIB.calls.find(c => String(c.id) === top[0]);
  $('#tiles').innerHTML = [
    [today, 'Calls heard today'], [S.answered, 'Times your bird answered'],
    [S.n ? kHz(S.pitch) : '–', "Your bird's usual pitch"], [favClip ? ({chirp: 'Chirp', phrase: 'Phrase', chatter: 'Chatter', pkchirp: 'Chirp', pkphrase: 'Call', tomchirp: 'Chirp'})[favClip.kind] + ' ' + favClip.id : '–', 'Its favorite call']
  ].map(([v, k]) => `<div class="tile"><b>${v}</b><span>${k}</span></div>`).join('');
}
async function wake() {
  if (awake) {
    awake = false; napping = false; stopListening(); for (const b of FL) b.setAsleep(true); setCap('Asleep');
    if (wakeLock) { try { wakeLock.release(); } catch (e) {} wakeLock = null; }
    $('#wakeBtn').textContent = 'Wake Perchy'; setStatus(); return;
  }
  ensureAudio(); awake = true; napping = false; lastStim = Date.now(); for (const b of FL) b.setAsleep(false);
  $('#wakeBtn').textContent = 'Put Perchy to sleep'; setCap('Waking up'); setStatus();
  await loadSounds();
  if (!awake) return;
  if (!quietNow() && !moOn()) { const c = choose('phrase', S.pitch); if (c) say(c, {level: 0.8}); }
  nextFlock = Date.now() + rand(45, 75) * 1000; missedCallOuts = 0; scheduleCallOut();
  if (!st.micOff && !radio && !song && !moOn()) await startListening();
  requestWakeLock(); setStatus(); setCap(quietNow() ? 'Quiet hours' : (Mic.on ? 'Listening' : 'Awake'));
}
let wlAsk = false;
async function requestWakeLock() { if (wlAsk) return; wlAsk = true; try { if (navigator.wakeLock && awake && !moOn() && !wakeLock && document.body.classList.contains('solo')) { const w = await navigator.wakeLock.request('screen'); w.addEventListener('release', () => { if (wakeLock === w) wakeLock = null; }); if (document.body.classList.contains('solo') && awake) wakeLock = w; else w.release(); } } catch (e) {} wlAsk = false; }
document.addEventListener('visibilitychange', () => { if (!document.hidden && awake) { requestWakeLock(); if (ctx && ctx.state === 'suspended' && !audioIdle()) ctx.resume(); } });

const st = S.set;
$('#wakeBtn').onclick = wake;
$('#simBtn').onclick = pretendCall;
$('#callOutBtn').onclick = async () => { await loadSounds(); callOut(true); };

$('#sens').value = st.sens; $('#sens').oninput = e => { st.sens = +e.target.value; save(); };
const bind = (id, key, after) => { $(id).checked = st[key]; $(id).onchange = e => { st[key] = e.target.checked; save(); if (after) after(st[key]); }; };
bind('#answerBack', 'answer'); bind('#callOut', 'callOut', on => { if (on) scheduleCallOut(); });
bind('#bgFlock', 'flock', on => { if (on) nextFlock = Date.now() + 8000; });
bind('#ownVoice', 'ownVoice'); bind('#songVoice', 'songVoice'); bind('#longTalk', 'longTalk');
bind('#sideBtns', 'sideBtns', on => document.body.classList.toggle('no-side', !on)); document.body.classList.toggle('no-side', st.sideBtns === false);
$('#songFile').onchange = e => { const f = e.target.files && e.target.files[0]; if (f) addSong(f); };
$('#singBtn').onclick = toggleSing;
$('#singFsBtn').addEventListener('pointerdown', e => { e.preventDefault(); toggleSing(); });
$('#singFsBtn').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleSing(); } });
loadSongs();
// Record: tap to start and tap again to stop, or hold it down while you speak and let go
{ const b = $('#recBtn'); let downAt = 0, wasOn = false;
  b.addEventListener('pointerdown', e => { e.preventDefault(); downAt = Date.now(); wasOn = !!Rec.mr; if (!wasOn) recStart(); });
  b.addEventListener('pointerup', () => { if (!Rec.mr) return; if (wasOn) { if (Date.now() - Rec.t < 400) setTimeout(recStop, 400); else recStop(); } else if (Date.now() - downAt > 700) recStop(); });
  b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (Rec.mr) recStop(); else recStart(); } });
  b.addEventListener('contextmenu', e => e.preventDefault()); }
$('#phraseHigh').value = st.phraseHigh;
$('#phraseHigh').onchange = async e => {
  st.phraseHigh = +e.target.value; save(); ensureAudio(); let n = 0;
  for (const p of PHRASES) if (await remake(p)) n++;
  if (n) sayPhrase(PHRASES[PHRASES.length - 1], {level: 0.9});
  else if (PHRASES.length) toast('Record your phrases again to hear the new voice');
};
renderPhrases(); loadPhrases();
bind('#quietOn', 'quiet', on => { setStatus(); toast(on ? 'Perchy will stay quiet from 8:30 PM to 7 AM' : 'Perchy will make sounds at any hour'); });
const showBird = on => { $('#hiddenMsg').hidden = on; $('#stage').style.visibility = on ? 'visible' : 'hidden'; document.querySelectorAll('.xbird').forEach(c => { c.style.visibility = on ? 'visible' : 'hidden'; }); Bird.setVisible(on); };
bind('#showBird', 'show', showBird);
// Full screen: fill the window with just the bird, and ask the browser for true full screen where it allows it (iPhones do not)
const stageBox = $('#stage').parentElement;
const FS_ICON = ['<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>'];
function setSolo(on) {
  const touch = matchMedia('(pointer:coarse)').matches;   // on a computer the big view stays a window (Kyle): only phones and tablets go truly full screen
  const nm = touch ? 'full screen' : 'big view';
  document.body.classList.toggle('solo', on); if (on) $('#soloBtn').textContent = '✕'; else $('#soloBtn').innerHTML = FS_ICON[0] + '<span>Full screen</span>';   // small view: four corners pointing out; full screen: the matching corners pointing in, under the eye (#smallBtn)
  $('#soloBtn').setAttribute('aria-label', on ? 'Leave ' + nm : 'Show only the bird, ' + nm); $('#soloBtn').title = on ? 'Leave ' + nm : (touch ? 'Full screen' : 'Big view');
  if (!on) setSheet('');
  try { if (on && touch && stageBox.requestFullscreen && !document.fullscreenElement) stageBox.requestFullscreen().catch(() => {}); else if (!on && document.fullscreenElement) document.exitFullscreen().catch(() => {}); } catch (e) {}
}
// One tap leaves full screen. Bird time, with its slide, is the guard against pecks
let capBack = '';
$('#soloBtn').onclick = () => setSolo(!document.body.classList.contains('solo'));
$('#soloBtn').addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && document.body.classList.contains('solo')) { e.preventDefault(); setSolo(false); } });
$('#fullBtn').onclick = () => setSolo(true);
// In full screen, one tap on the speech button makes Perchy say one of your phrases, picked at random
$('#sayBtn').addEventListener('pointerdown', e => {
  e.preventDefault(); ensureAudio(); if (!livePhrases().length) { toast('Turn on or record a phrase first, under Your phrases'); return; }
  if (Date.now() < touchBusy) return;
  const p = pick(livePhrases()), d = sayPhrase(p, {level: 0.9}); touchBusy = Date.now() + d * 1000 + 300;
  pending = {id: null, t: Date.now() + d * 1000}; nextCallOut = Math.max(nextCallOut, Date.now() + 25000);
  Bird.startAct('bob', performance.now()); $('#lastReply').textContent = 'Said “' + p.text + '” · ' + d.toFixed(2) + ' s';
});
$('#sayBtn').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('#sayBtn').dispatchEvent(new PointerEvent('pointerdown')); } });
// Quick buttons in full screen: Perchy's sounds down the left side, its movements down the right. A new sound replaces whatever it was saying.
async function fsSound(k) {
  if (!hasVoice()) return;
  await loadSounds(); if (!bufs.size) return;
  if (ownVoice()) { hush(); typeCall(0.95, k === 'tsong'); nextCallOut = Math.max(nextCallOut, Date.now() + 25000); return; }
  if (k === 'sing') { await toggleSing(); return; }
  hush();
  const lv = 0.9, tgt = S.pitch || 3100; let d = 0, what = '';
  if (k === 'chirp') { d = chirpRun(1, tgt, lv); what = 'Chirped'; }
  else if (k === 'chatter') { d = chirpRun(3 + Math.floor(Math.random() * 4), tgt, lv); what = 'Chattered'; }
  else if (k === 'scratch') { const bs = LIB.calls.filter(c => (c.kind === 'burst' || c.kind === 'pkrasp') && bufs.has(c.id)); if (bs.length) { d = say(pick(bs), {level: lv}); what = 'Scratchy burst'; } }
  else if (k === 'warble') { d = warble({sec: rand(1.5, 3), level: 0.7}); what = 'Warbled'; }
  else if (k === 'talk') { if (!livePhrases().length) { toast('Turn on a phrase first, under Your phrases'); return; } const p = pick(livePhrases()); d = sayPhrase(p, {level: lv}); what = 'Said “' + p.text + '”'; Bird.startAct('bob', performance.now()); }
  else if (k === 'long') { d = sayLong({level: 0.85}); what = 'Chattered in its budgie voice'; }
  if (!d) return;
  pending = {id: null, t: Date.now() + d * 1000}; nextCallOut = Math.max(nextCallOut, Date.now() + 25000);
  $('#lastReply').textContent = what + ' · ' + d.toFixed(2) + ' s';
}
const FS_SOUNDS = [['Chirp', 'chirp'], ['Chatter', 'chatter'], ['Scratch', 'scratch'], ['Warble', 'warble'], ['Talk', 'talk'], ['Long talk', 'long'], ['Sing', 'sing'], ['Call', 'call'], ['Whistle', 'tsong']];   // Call is the one sound of a kind with its own voice, shown in place of the budgie's
const FS_MOVES = [['Wing', 'spread'], ['Stretch', 'stretch'], ['Shuffle', 'shuffle'], ['Preen', 'preen'], ['Yawn', 'yawn'], ['Shake', 'shake'], ['Tail wag', 'tailwag'], ['Peer', 'peer'], ['Turn', 'turn'], ['Head bob', 'bob'], ['Grind', 'grind'], ['Forehead', 'puff'], ['Fly', 'fly'], ['Look', 'notice']];
// Three-state controls (Kyle, 2026-12-10): Proximity, Quickness and Branch. Each is a name with its state while it is left to the bird ("Varies") or switched off,
// and a name with a slider once you set it yourself. One tap on the name moves on to the next state; sliding sets the amount. Every copy on screen stays in step.
const flockN = () => { try { return FL.length; } catch (e) { return 1; } };   // the flock is set up further down the file
const TRI = {
  near: {name: 'Proximity', order: ['var', 'off', 'set'], lab: {var: 'Varies', off: 'Off'}, min: 0, max: 1, step: 0.05, aria: 'Proximity: far to close',
    get: () => flockN() > 1 ? 'off' : st.nearMode || (st.drift !== false ? 'var' : 'set'), val: () => st.near,
    set(m) { st.nearMode = m; st.drift = m === 'var'; Bird.setDrift(st.drift); $('#drift').checked = st.drift; Bird.setNear(m === 'off' ? 0 : st.near); },
    slide(v) { st.near = v; $('#near').value = v; Bird.setNear(v); }},
  quick: {name: 'Quickness', order: ['var', 'off', 'set'], lab: {var: 'Varies', off: 'Off'}, min: 0, max: 1, step: 0.05, aria: 'Quickness: smooth to quick',
    get: () => st.quick === false ? 'off' : st.quickAmt != null ? 'set' : 'var', val: () => st.quickAmt == null ? Bird.pace.quickDef : st.quickAmt,
    set(m) { if (m === 'off') setQuick(false); else { setQuick(true); setQuickAmt(m === 'set' ? Bird.pace.quickDef : null); } },
    slide(v) { setQuickAmt(v); }},
  angle: {name: 'Branch', order: ['off', 'var', 'set'], lab: {off: 'Flat', var: 'Random'}, min: -25, max: 25, step: 1, aria: 'Branch angle',
    get: () => st.angleMode || (st.angle ? 'set' : 'off'), val: () => st.angle || 0,
    set(m) { st.angleMode = m; if (m === 'var') st.angleRnd = Math.round(Math.random() * 36 - 18); Bird.setAngle(m === 'off' ? 0 : m === 'var' ? st.angleRnd : st.angle || 0); },
    slide(v) { st.angle = v; $('#angle').value = v; Bird.setAngle(v); }}
};
function triCtl(kind, cls) {
  const T = TRI[kind], w = document.createElement('div'); w.className = 'modectl tri ' + (cls || ''); w.dataset.tri = kind;
  w.innerHTML = '<button type="button" class="mc-auto"><span></span><i></i></button><span class="mc-man" hidden><button type="button" class="mc-name on"></button><input type="range"></span>';
  const [auto, name] = w.querySelectorAll('button'), inp = w.querySelector('input'); inp.min = T.min; inp.max = T.max; inp.step = T.step; inp.setAttribute('aria-label', T.aria); auto.firstChild.textContent = name.textContent = T.name;
  for (const b of [auto, name]) b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); triNext(kind); });
  w.addEventListener('click', e => e.stopPropagation()); inp.addEventListener('input', () => { T.slide(+inp.value); save(); triSync(inp); });
  triSet(w); return w;
}
function triNext(kind) { const T = TRI[kind]; if (kind === 'near' && flockN() > 1) { toast('With more than one bird on the branch they keep their distance'); return; } T.set(T.order[(T.order.indexOf(T.get()) + 1) % T.order.length]); save(); triSync(); }
function triSet(w, skip) { const T = TRI[w.dataset.tri], m = T.get(), auto = w.querySelector('.mc-auto'), inp = w.querySelector('input'); auto.hidden = m === 'set'; w.querySelector('.mc-man').hidden = m !== 'set';
  auto.lastChild.textContent = T.lab[m] || ''; auto.classList.toggle('on', m === 'var'); auto.setAttribute('aria-label', T.name + ': ' + (T.lab[m] || 'set by you') + '. Tap to change'); w.querySelector('.mc-name').setAttribute('aria-label', T.name + ': set by you. Tap to change'); if (inp !== skip) inp.value = T.val(); }
function triSync(skip) { for (const w of document.querySelectorAll('.tri')) triSet(w, skip); }
// The top row of the Scene sheet: proximity and the branch, drawn as Proximity and Quickness are in full screen
function sceneTop() { const w = document.createElement('div'); w.className = 'scenetop sheet-extra'; w.append(triCtl('near'), triCtl('angle')); return w; }
let openActsFn = null;   // set by the full-screen controls: opens the performers and songs
const TB_RADIO = $('#tbar [data-t="radio"] svg').innerHTML, TB_MIC = '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/>';   // the first bottom button is Radio, or Acts in Acts
delete st.minL; delete st.minR; delete st.rminL; delete st.rminR; delete st.sideFold1;   // Sounds and Moves are folded away every time the app opens (Kyle, 2026-12-10); opening one lasts until the app is closed
const SIDE_SHOW = [];   // re-checks each column's folded state when the mode changes
for (const [box, list, run] of [['#sideL', FS_SOUNDS, fsSound], ['#sideR', FS_MOVES, doMove]]) {
  { const m = document.createElement('button'), L = box === '#sideL', name = L ? 'Sounds' : 'Moves', key = () => (st.fsMode === 'radio' ? 'r' : '') + (L ? 'minL' : 'minR'), isMin = () => { const v = st[key()]; return v == null ? true : !!v; },
      show = () => { const mn = isMin(); $(box).classList.toggle('min', mn); m.textContent = (mn ? '+ ' : '− ') + name; m.setAttribute('aria-expanded', String(!mn)); m.title = mn ? 'Show the ' + name.toLowerCase() + ' buttons' : 'Hide the ' + name.toLowerCase() + ' buttons'; };
    m.type = 'button'; m.className = 'side-min' + (L ? ' voice-only' : ''); m.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); st[key()] = !isMin(); show(); save(); }); $(box).append(m); show(); SIDE_SHOW.push(show);   // each column folds away to this one small button
    if (!L) { const w = document.createElement('div'); w.className = 'who'; w.id = 'whoSide'; w.hidden = true; $(box).append(w); }
    { const c = triCtl(L ? 'near' : 'quick', 'alone'); c.id = L ? 'nearCtl' : 'quickCtl';
      $(box).prepend(c); } }
  for (const [label, k] of list) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = label; if (k === 'sing') b.id = 'singSideBtn'; if (box === '#sideL') b.classList.add('voice-only', k === 'call' ? 'type-call' : k === 'tsong' ? 'type-song' : 'budgie-voice');
    b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); ensureAudio(); if (!awake) { toast('Tap Perchy to wake it first'); return; } run(k); });
    $(box).append(b);
  }
}
// Settings in full screen: a row of small topic icons along the bottom. A held press on one opens a short strip with only that topic's
// controls, laid over the bottom of the scene while the bird stays exactly where it is. A touch on the bird, or on the lit icon, closes it without making a call.
const homes = []; let topic = '', sheetAt = 0;
const wideMq = matchMedia('(min-aspect-ratio:5/4)');
function fitStage() { $('#stage').style.height = ''; }      // the sheet lies over the scene: the bird keeps its size and place
// Each toolbar button's sheet borrows the controls of one or more topics from the page (they go back when it closes, so there is one of each control).
// Bird has three parts; the last one shown is remembered.
const SHEETS = {bird: {name: 'Bird', subs: [['grp', 'Group'], ['b1', 'Bird 1'], ['b2', 'Bird 2'], ['b3', 'Bird 3'], ['talk', 'Talk'], ['stats', 'Stats'], ['req', 'Request']]}, mix: {name: 'Mixer', subs: [['sound', '']]}, bg: {name: 'Scene', subs: [['bg', '']]}};
const sheetSub = {}; let sheetKey = '';
function borrow(el) { const mark = document.createComment('ctl'); el.before(mark); homes.push([el, mark]); $('#sheetBody').append(el); }
function setSheet(t, sub) {
  t = SHEETS[t] ? t : ''; const S0 = SHEETS[t]; sub = t ? (sub || sheetSub[t] || (t === 'bird' ? 'b1' : S0.subs[0][0])) : ''; if (t === 'bird') { if (!st.solo && onIdx().length < 2) { st.bon = [true, false, false]; st.solo = true; } sub = String(sub).split('.')[0]; if (!birdSecs().some(x => x[0] === sub)) sub = st.solo ? 'b1' : 'grp'; if (!st.solo && /^b[123]$/.test(sub) && !bon()[+sub[1] - 1]) sub = 'b' + (onIdx()[0] + 1); } if (t + '/' + sub === sheetKey) return; sheetKey = t + '/' + sub;
  while (homes.length) { const [el, mark] = homes.pop(); mark.replaceWith(el); }
  $('#sheet').dataset.t = t || ''; colOpen = '';
  { const am = $('#actMenu'); if (am && t) am.hidden = true; }   // a sheet takes over from the Acts panel, which would otherwise sit on top of it
  const hd = $('#sheetHead'); hd.innerHTML = ''; $('#sheetBody').querySelectorAll('.sheet-extra').forEach(e => e.remove());
  if (t) {
    sheetSub[t] = sub;
    const mkb = (txt, cls, fn, aria) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = txt; if (cls) b.className = cls; if (aria) b.setAttribute('aria-label', aria); b.onclick = fn; return b; };
    const h = document.createElement('h2'); if (t === 'bird') h.append(modeSw('bird')); else h.textContent = S0.name; hd.append(h);   // the Bird sheet's title is the Bird switch
    hd.append(mkb('✕', '', () => setSheet(''), 'Close ' + S0.name));
    if (S0.subs.length > 1 && t !== 'bird') { const row = document.createElement('div'); row.className = 'subs'; row.setAttribute('role', 'group'); row.setAttribute('aria-label', S0.name + ' sections');
      for (const [k, nm] of S0.subs) { const b = mkb(nm, '', () => setSheet(t, k)); b.setAttribute('aria-pressed', String(k === sub)); row.append(b); } hd.append(row); }
    if (t === 'mix') { const mp = $('#mixPanel'); if (mp) { borrow(mp); mixBtns(); } }
    if (t === 'bg') $('#sheetBody').prepend(sceneTop());
    let tp = sub;
    if (t === 'bird') {   // Birds sheet (Kyle, 2026-12-13): two menus beside the close button, Group or Solo and the page; no row of tabs
      const body = $('#sheetBody'), busy = () => { if (song || staging || castBack) { toast('The birds can be changed when the song is over'); return true; } return false; };
      const mode = document.createElement('select'), sec = document.createElement('select'); mode.className = 'bsel'; sec.className = 'bsel'; mode.setAttribute('aria-label', 'Group or solo'); sec.setAttribute('aria-label', 'Page');
      mode.innerHTML = '<option value="1">Solo</option><option value="2">Duet</option><option value="3">Trio</option>'; mode.value = String(st.solo ? 1 : onIdx().length);   // how many birds (Kyle, 2026-12-14): Solo, Duet or Trio; the Group page is there for two or three
      for (const [k, nm] of birdSecs()) { const o = document.createElement('option'); o.value = k; o.textContent = nm; sec.append(o); } sec.value = sub;
      mode.onchange = () => { if (busy()) { mode.value = String(st.solo ? 1 : onIdx().length); return; } setCount(+mode.value); sheetKey = ''; setSheet('bird', st.solo ? 'b1' : 'grp'); };
      sec.onchange = () => setSheet('bird', sec.value);
      hd.lastChild.before(mode, sec);
      if (sub === 'grp') { tp = 'group';   // the group page: a switch per bird (gold on, dark off), then the saved groups
        const row = document.createElement('div'); row.className = 'bswrow sheet-extra'; row.setAttribute('role', 'group'); row.setAttribute('aria-label', 'Birds in the group');
        for (let i = 0; i < 3; i++) { const b = mkb('Bird ' + (i + 1), '', () => { const B = bon(); if (busy()) return; if (B[i] && onIdx().length < 3) { toast('A group has two or three birds. Choose Solo for one'); return; } B[i] = !B[i]; applyBirds(); sheetKey = ''; setSheet('bird', 'grp'); }); b.setAttribute('aria-pressed', String(!!bon()[i])); row.append(b); }
        body.append(row); }
      if (/^b[123]$/.test(sub)) { tp = 'bird'; editBird(Math.max(0, onIdx().indexOf(+sub[1] - 1)));
        // one small set of controls at a time: the type with its colours and shape, or the wearables, or More (save, liveliness, sounds, moves)
        const seg = document.createElement('div'), cur = ['type', 'shape', 'wear', 'rand', 'more'].includes(st.birdView) ? st.birdView : 'type'; seg.className = 'vseg sheet-extra'; seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'What to change');
        for (const [v, nm] of [['type', 'Type'], ['shape', 'Shape'], ['wear', 'Wearables'], ['rand', 'Random'], ['more', 'More']]) { const q = mkb(nm, '', () => { st.birdView = v; save(); body.dataset.v = v; for (const x of seg.children) x.setAttribute('aria-pressed', String(x === q)); body.scrollTop = 0; }); q.setAttribute('aria-pressed', String(v === cur)); seg.append(q); }
        body.dataset.v = cur; body.prepend(seg); body.classList.remove('lsm-open');
        // Type: Cere, Body, Face, Markings and Cheek are buttons in their own colour; a tap lays the swatches over the row above (as Wall and Curtain do)
        { const bar = document.createElement('div'), pop = document.createElement('div'); bar.className = 'cbar sheet-extra'; pop.className = 'cpop colrow'; pop.hidden = true; let openK = '', keys = [], wasBud = null;
          const PAL = [['#3fb8e8', 'Sky blue'], ['#58c34a', 'Green'], ['#f2e24a', 'Yellow'], ['#f4f4f0', 'White'], ['#8a7fd8', 'Violet'], ['#2f5fc4', 'Cobalt'], ['#9aa3a8', 'Grey'], ['#1c1c22', 'Black']], CERES = [...document.querySelectorAll('#cereChips button')].map(x => [x.dataset.c, x.title || x.getAttribute('aria-label') || 'Cere']);
          const get = k => k === 'cere' ? es.cere : (EB.getSpec()[k] || '#888888'), put = (k, v) => { if (k === 'cere') setCere(v); else { const inp = document.querySelector('#custom [data-k="' + k + '"]'); inp.value = v; inp.oninput(); } };
          const btns = {}, paint = () => { for (const [k] of keys) { tintBtn(btns[k], get(k)); btns[k].classList.toggle('on', openK === k); btns[k].setAttribute('aria-expanded', String(openK === k)); } };
          const fill = () => { pop.innerHTML = ''; pop.hidden = !openK; if (!openK) return; const cur = String(get(openK)).toLowerCase(), list = openK === 'cere' ? CERES : PAL;
            for (const [v, name] of list) { const q = mkb('', '', () => { put(openK, v); tintBtn(btns[openK], v); fill(); }, name); q.style.background = v; q.title = name; q.classList.toggle('on', v.toLowerCase() === cur); pop.append(q); }
            const l = document.createElement('label'), inp = document.createElement('input'); inp.type = 'color'; inp.value = /^#[0-9a-f]{6}$/i.test(cur) ? cur : '#888888'; inp.setAttribute('aria-label', 'Any colour'); inp.oninput = () => { put(openK, inp.value); tintBtn(btns[openK], inp.value); }; l.append('Other', inp); pop.append(l); };
          // the buttons follow the bird: Cere and Cheek are a budgie's, and come back when the type goes back to budgie
          const build = () => { const budgie = typeOf(es) === 'budgie'; if (budgie === wasBud) { paint(); return; } wasBud = budgie; openK = ''; bar.innerHTML = ''; for (const k in btns) delete btns[k];
            keys = [['cere', 'Cere', budgie], ['body', 'Body', true], ['face', 'Face', true], ['marks', 'Markings', true], ['cheek', 'Cheek', budgie]].filter(x => x[2]);
            for (const [k, nm] of keys) { const q = mkb(nm, 'colbtn', () => { openK = openK === k ? '' : k; fill(); paint(); }, nm + ' colour'); btns[k] = q; bar.append(q); }
            bar.append(pop); fill(); paint(); };
          build(); body.append(bar); cbarRefresh = () => { if (bar.isConnected) build(); }; }
        // More: Sounds on the left and Moves on the right of Liveliness, as in full screen; each opens upward, and a move is done by this page's bird only
        const lsm = document.createElement('div'), pan = document.createElement('div'), lv = $('label[for="lively"]'), mark = document.createComment('ctl'); lsm.className = 'lsm sheet-extra'; pan.className = 'lsmp sheet-extra'; pan.hidden = true; let open = '';
        const show = k => { open = open === k ? '' : k; pan.hidden = !open; pan.innerHTML = ''; body.classList.toggle('lsm-open', !!open); bs.textContent = (open === 's' ? '− ' : '+ ') + 'Sounds'; bm.textContent = (open === 'm' ? '− ' : '+ ') + 'Moves'; bs.setAttribute('aria-expanded', String(open === 's')); bm.setAttribute('aria-expanded', String(open === 'm'));
          for (const [label, key] of open === 's' ? FS_SOUNDS.filter(x => ownVoice() ? x[1] === 'call' || (x[1] === 'tsong' && typeSongs()) : x[1] !== 'call' && x[1] !== 'tsong') : open === 'm' ? FS_MOVES : []) pan.append(mkb(label, '', () => { ensureAudio(); if (open === 's') fsSound(key); else if (key === 'notice') (EB === Bird ? noticeOne : EB.notice)(); else EB.actNow(key); })); };
        const bs = mkb('+ Sounds', 'btn', () => show('s')), bm = mkb('+ Moves', 'btn', () => show('m')); bs.classList.add('voice-only');
        lv.before(mark); homes.push([lv, mark]); lsm.append(bs, lv, bm); body.append(pan, lsm); }
    }
    $('#sheetBody').dataset.k = tp; if (tp === 'req') renderReq(); if (tp === 'talk') $('#sheetBody').append(behaveMenu());
    for (const el of document.querySelectorAll('[data-topic="' + tp + '"]')) if (!el.closest('#sheetBody')) borrow(el);
  }
  topic = t; document.body.classList.toggle('sheet-open', !!t); $('#sheet').setAttribute('aria-hidden', t ? 'false' : 'true'); $('#sheet').setAttribute('aria-label', t ? S0.name : 'Settings');
  for (const b of $('#tbar').children) { const on = b.dataset.t === t; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }
  for (const b of $('#tabs').children) { if (t && (b.dataset.tab === 'scene' ? 'bg' : b.dataset.tab) === t) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }
  if (t) { $('#sheetBody').scrollTop = 0; sheetAt = Date.now(); }
  fitStage();
}
if (window.ResizeObserver) new ResizeObserver(fitStage).observe($('#sheet'));
addEventListener('resize', fitStage);
// One tap opens a sheet, and the same button closes it. Radio opens the station browser, which has its own search, favorites and playback row.
for (const b of $('#tbar').children) {
  for (const ev of ['pointerdown', 'touchstart', 'mousedown']) b.addEventListener(ev, e => e.stopPropagation());
  b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); ensureAudio();
    if (b.dataset.t === 'acts') { setSheet(''); if (openActsFn) openActsFn(); return; }
    if (b.dataset.t === 'radio') { setSheet(''); openBrowser(); return; }
    setSheet(b.dataset.t === topic ? '' : b.dataset.t); });
}
for (const ev of ['pointerdown', 'touchstart', 'mousedown', 'click']) $('#sheetHead').addEventListener(ev, e => e.stopPropagation());
// On entering true full screen the browser shows its own notice across the bottom for a few seconds; the icons wait just above it until it has gone
let fsNewT = 0;
document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement && document.body.classList.contains('solo')) setSolo(false);
  clearTimeout(fsNewT); void fsNewT;   // the controls no longer move up for the browser's notice: the bottom row stays where the thumb expects it
});
document.addEventListener('keydown', e => { if (e.key !== 'Escape' || !document.body.classList.contains('solo')) return; if (topic) setSheet(''); else setSolo(false); });
// ---------- touch to call ----------
// A touch anywhere on the picture (a finger, or your bird's beak) makes Perchy look at the spot and call.
// One call at a time: quick repeated pecks do not stack calls. In the page a touch counts when it lifts without sliding, so scrolling still works; in full screen it counts the moment it lands.
let touchBusy = 0, touchDown = null;
async function touched(e) {
  const r = $('#stage').getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
  if (document.body.classList.contains('bird-away')) return;      // backdrop only: there is no bird to touch
  stim();
  if (!awake) { if (Date.now() > touchBusy) { touchBusy = Date.now() + 1500; wake(); } return; }
  Bird.touch((x - 0.5) * 2, (y - 0.36) * 2);
  if (Date.now() < touchBusy || Date.now() < singing) return;   // mid-song it just looks; the song carries on
  if (!hasVoice()) return;   // a bird with no voice of its own still looks at the touch
  touchBusy = Date.now() + 1200; await loadSounds(); if (!awake || !bufs.size) return;
  if (ownVoice()) { const d = typeCall(0.95); touchBusy = Date.now() + Math.max(900, d * 1000 + 350); return; }
  const clip = choose(Math.random() < 0.75 ? 'chirp' : 'phrase', S.pitch); if (!clip) return;
  const d = say(clip, {level: 0.95, rate: rand(0.98, 1.02)});
  pending = {id: clip.id, t: Date.now() + d * 1000}; touchBusy = Date.now() + Math.max(900, d * 1000 + 350);
  nextCallOut = Math.max(nextCallOut, Date.now() + 25000);
  $('#lastReply').textContent = 'Touched · ' + kHz(clip.pitch) + ' · ' + d.toFixed(2) + ' s';
}
const onStage = e => e.target === $('#stage');
stageBox.addEventListener('pointerdown', e => {
  if (!onStage(e) || e.button > 0) return;
  if (document.body.classList.contains('sheet-open')) { e.preventDefault(); touchDown = null; if (Date.now() - sheetAt > 400) setSheet(''); return; }
  if (document.body.classList.contains('solo')) { e.preventDefault(); touched(e); touchDown = null; } else touchDown = {id: e.pointerId, x: e.clientX, y: e.clientY, t: Date.now()};
});
stageBox.addEventListener('pointerup', e => {
  const d = touchDown; touchDown = null;
  if (d && d.id === e.pointerId && onStage(e) && Date.now() - d.t < 700 && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 14) touched(e);
});
stageBox.addEventListener('pointercancel', () => { touchDown = null; });
stageBox.addEventListener('contextmenu', e => e.preventDefault());
// ---------- choosing and designing the bird ----------
// A bird is a short list of settings (colours, markings, size, build...). Presets are built in; your own are kept on this device.
if (!Array.isArray(st.birds)) st.birds = [];
if ({blue: 1, green: 1, yellow: 1}[st.bird]) st.bird = st.bird === 'blue' ? 'sky' : st.bird;   // names used by the earlier version
const allBirds = () => [...Bird.PRESETS, ...st.birds];
// Which kinds of bird have a voice of their own. Every sound is a real recording, and so far only the budgie has any: a kind with none
// stays silent (Kyle, 2026-12-13) and its sound buttons are hidden. Add a kind here when its recordings arrive.
const VOICED = new Set(['budgie', 'potoo', 'tiel', 'macaw']);
// The voice belongs to the bird whose beak moves: the first bird on screen, whatever kind it is right now (Kyle, 2026-12-17: "the birds
// should only use their voice, the macaw shouldn't sound like a budgy"). Every budgie sound, the passing budgie flock included, is for a
// budgie only, and each low-level player below checks this itself, so no path can slip a budgie sound into another bird.
const voiceType = () => { try { return Bird.getSpec().type || 'budgie'; } catch (e) { return typeOf(st); } };
const budgieVoice = () => voiceType() === 'budgie';
const clipOk = c => { const own = TYPE_VOICE[c.xc] ? c.xc : 'budgie'; return own === voiceType(); };   // a clip belongs to one kind of bird
const hasVoice = () => VOICED.has(voiceType());
// A kind other than the budgie has one sound of its own, its call, in real recordings tagged with the kind's name (kind 'typecall' in the
// sound library). It never chirps, warbles, talks or sings like a budgie. How it uses the call is its own too: a common potoo sings its
// slow falling whistles mostly after dark, seldom answers, and leaves long silences.
// A cockatiel is a chatty daytime bird: it answers most calls with a short whistled call, and left to itself it often whistles a longer
// run (kind 'typesong'). answer: how often it answers; dayCall: how often it calls by day (it always may after dark); wait: extra seconds of
// silence after an unprompted call; song: how often an unprompted sound is a long one.
const TYPE_VOICE = {potoo: {name: 'Potoo call', answer: 0.3, dayCall: 0.25, wait: [45, 150], song: 0}, tiel: {name: 'Cockatiel', answer: 0.85, dayCall: 1, wait: [0, 10], song: 0.4},
  // a macaw's squawk is loud and it does not chatter: it answers about half the time, one or two squawks, and is quiet for a good while between
  macaw: {name: 'Macaw squawk', answer: 0.5, dayCall: 0.6, wait: [25, 90], song: 0, twice: 0.35}};
const ownVoice = () => { const ty = voiceType(); return ty !== 'budgie' && VOICED.has(ty) ? ty : ''; };
const typeSongs = () => LIB.calls.some(c => c.kind === 'typesong' && c.xc === ownVoice());
function typeCall(level, long) {
  const ty = ownVoice(), kind = long && typeSongs() ? 'typesong' : 'typecall', all = LIB.calls.filter(c => c.kind === kind && c.xc === ty && bufs.has(c.id)), fresh = all.filter(c => !recent.slice(-3).includes(c.id));
  if (!all.length) return 0; const c = pick(fresh.length ? fresh : all), d = say(c, {rate: rand(0.99, 1.01), level: level == null ? 0.9 : level});
  let d2 = 0; if (kind === 'typecall' && Math.random() < (TYPE_VOICE[ty].twice || 0)) { voiceFree += rand(0.25, 0.5); const c2 = pick(all.filter(x => x !== c).length ? all.filter(x => x !== c) : all); d2 = say(c2, {rate: rand(0.99, 1.01), level: (level == null ? 0.9 : level) * rand(0.85, 1)}); }
  if (d2) { const dd = d2; pending = {id: null, t: Date.now() + dd * 1000}; $('#lastReply').textContent = TYPE_VOICE[ty].name + ', twice · ' + dd.toFixed(2) + ' s'; return dd; }
  pending = {id: null, t: Date.now() + d * 1000}; $('#lastReply').textContent = TYPE_VOICE[ty].name + (kind === 'typesong' ? ' whistling' : ty === 'tiel' ? ' call' : '') + ' · ' + d.toFixed(2) + ' s'; return d;
}
function voiceUi() { const on = hasVoice(); document.body.classList.toggle('no-voice', !on); document.body.classList.toggle('own-voice', !!ownVoice()); document.body.classList.toggle('own-song', !!ownVoice() && typeSongs()); if ((!on || ownVoice()) && ctx && Date.now() < singing) hush(); }
const typeOf = e => ((e.spec && e.spec.type) || (allBirds().find(b => b.id === e.bird) || {}).type || 'budgie');
const SPEC_KEYS = ['body', 'face', 'marks', 'cheek', 'cere', 'markAmt', 'size', 'build', 'fluff', 'tailLen', 'barStart', 'cap', 'wear'];
function fillControls(sp) { document.querySelectorAll('#custom [data-k]').forEach(el => { const k = el.dataset.k; el.value = k === 'quick' && (sp.quick == null || sp.quick === '') ? EB.pace.quickDef : sp[k]; }); renderWear(sp.wear || ''); diceVar(); }
const CERE0 = '#5b86d8';                                        // the cere is its own choice (blue unless you change it); a variety never changes it
if (!/^#[0-9a-f]{6}$/i.test(st.cere || '')) { const mine = st.birds.find(b => b.id === st.bird); st.cere = mine && mine.cere ? mine.cere : CERE0; }
 let cbarRefresh = null;   // repaints the Type page's colour buttons when the bird changes
let EB = Bird, es = st;                                         // the bird the designer is changing, and where its settings are kept (the first bird's are in st itself)
function renderBirds() {
  voiceUi();
  const ty = typeOf(es); $('#typePick').value = ty; document.querySelectorAll('[data-budgie]').forEach(el => { el.hidden = ty !== 'budgie'; });
  const mine0 = [...Bird.PRESETS.filter(b => b.own), ...st.birds];                // Queeny is Kyle's own bird: she is offered with the saved birds, not as a variety
  for (const [sel, list, none] of [['#birdPick', Bird.PRESETS.filter(b => !b.own && (b.type || 'budgie') === ty), 'Choose a variety'], ['#myPick', mine0, 'Choose a saved bird']]) {
    const box = $(sel), here = !es.edited && list.some(b => b.id === es.bird); box.innerHTML = '';
    const o0 = document.createElement('option'); o0.value = ''; o0.textContent = sel === '#birdPick' && es.edited ? 'Custom' : none; o0.disabled = list.length > 0; box.append(o0);
    for (const b of list) { const o = document.createElement('option'); o.value = b.id; o.textContent = b.name; box.append(o); }
    box.value = here ? es.bird : ''; box.classList.toggle('on', here); box.disabled = !list.length;
  }
  { const tp = $('#typePick'); if (!tp.querySelector('option[value="__saved"]')) { const o = document.createElement('option'); o.value = '__saved'; o.textContent = 'Saved'; tp.append(o); }
    const sv = savedView || (!es.edited && mine0.some(b => b.id === es.bird)); if (sv) tp.value = '__saved'; $('#sheetBody').dataset.sv = sv ? '1' : '0'; document.body.dataset.sv = sv ? '1' : '0'; }
  { const box = $('#myPick2'), here = !es.edited && mine0.some(b => b.id === es.bird); box.innerHTML = ''; const o0 = document.createElement('option'); o0.value = ''; o0.textContent = mine0.length ? 'Saved birds' : 'No saved birds'; box.append(o0);
    for (const b of mine0) { const o = document.createElement('option'); o.value = b.id; o.textContent = b.name; box.append(o); } box.value = here ? es.bird : ''; box.classList.toggle('on', here); }
  if (cbarRefresh) cbarRefresh();
  const mine = st.birds.some(b => b.id === es.bird); $('#delBird').hidden = !mine;
  document.querySelectorAll('#cereChips button').forEach(b => b.classList.toggle('on', b.dataset.c.toLowerCase() === es.cere.toLowerCase())); $('#cerePick').value = es.cere;
}
function chooseBird(id) {
  const b = allBirds().find(x => x.id === id) || Bird.PRESETS[0], own = st.birds.includes(b);
  const cur = es.spec || EB.getSpec(), keep = {};
  if (!own && cur && (cur.type || 'budgie') === (b.type || 'budgie')) for (const k of ['size', 'build', 'fluff', 'tailLen', 'barStart', 'cap', 'wear']) if (cur[k] !== undefined && !(k === 'wear' && b.wear)) keep[k] = cur[k];   // a variety changes colours only; size and shape stay as you set them
  if (own && b.cere) es.cere = b.cere;                         // one of your own birds brings the cere it was saved with
  es.bird = b.id; es.spec = Object.assign({}, b, keep, {cere: es.cere}); es.edited = false; EB.setSpec(es.spec); fillControls(EB.getSpec()); $('#birdName').value = own ? b.name : '';
  if (es === st) $('#stage').setAttribute('aria-label', 'Perchy, a ' + b.name.toLowerCase() + ({jay: '', too: ' cockatoo', tiel: ' cockatiel', love: ' lovebird', agrey: ' African grey parrot', conure: '', canary: ' canary', macaw: ' macaw', caique: ' caique', lori: ' lorikeet', potoo: '', toucan: ''}[b.type] ?? ' budgie') + ' on a branch'); renderBirds(); save();
}
const SHIP = new Set(['budgie', 'tiel', 'macaw', 'potoo', 'lori', 'love', 'conure', 'too', 'agrey']);   // the bird types offered (Kyle's launch pick, 2026-12-13, plus the lorikeet, lovebird and sun conure once they had their own shapes, 2026-12-17/18); the others stay in bird.js for later, and saved birds of those types still show
const shipped = b => SHIP.has(b.type || 'budgie');
$('#typePick').querySelectorAll('option').forEach(o => { if (o.value !== '__saved' && !SHIP.has(o.value)) o.remove(); });
let savedView = false;   // Bird type "Saved": the menu beside it lists the saved birds in place of the varieties
$('#typePick').onchange = e => { if (e.target.value === '__saved') { savedView = true; renderBirds(); return; } const was = savedView || $('#sheetBody').dataset.sv === '1'; savedView = false; const first = Bird.PRESETS.find(b => !b.own && (b.type || 'budgie') === e.target.value); if (first && (was || typeOf(es) !== e.target.value)) chooseBird(first.id); else renderBirds(); };   // the kind of bird comes first; its varieties are listed under it
for (const sel of ['#birdPick', '#myPick', '#myPick2']) $(sel).onchange = e => { if (e.target.value) chooseBird(e.target.value); };
function setCere(c) { es.cere = c; es.spec = Object.assign({}, EB.getSpec(), es.spec || {}, {cere: c}); EB.setSpec(es.spec); renderBirds(); save(); }
document.querySelectorAll('#cereChips button').forEach(b => { b.onclick = () => setCere(b.dataset.c); });
$('#cerePick').oninput = e => setCere(e.target.value);
// ----- dice: a random bird, random things to wear, and nothing to wear. They act on the bird being changed -----
// Things to wear go in four places (head, eyes and face, neck, chest), one in each; the catalog in bird.js says what is offered where and in which colours.
// Older wearables still used by some musical acts are kept, and show in the right place as "older" if a saved bird wears one.
const SOCKS = [['head', 'Head'], ['eyes', 'Eyes and face'], ['neck', 'Neck'], ['chest', 'Chest']];
const OLD_SOCK = {shades: 'eyes', gangster: 'eyes', chain_silver: 'neck', pearls: 'neck', choker: 'neck', collar_purple: 'neck', collar_green: 'neck', collar_plaid: 'neck', scarf: 'neck', scarf_floral: 'neck', scarf_lace: 'neck', tie_silver: 'neck'};
const itemOf = id => Bird.CATALOG.find(c => c[2].some(s => s[0] === id)), sockOf = id => { const c = itemOf(id); return c ? c[0] : OLD_SOCK[id] || (Bird.WEARS.some(x => x[0] === id) ? 'head' : ''); };
const wearName = id => (Bird.WEARS.find(x => x[0] === id) || [0, ''])[1];
function wearSplit(w) { const out = {head: '', eyes: '', neck: '', chest: ''}, rest = []; for (const id of String(w || '').split('+').filter(Boolean)) { const s = sockOf(id); if (s && !out[s]) out[s] = id; else rest.push(id); } return [out, rest]; }
function putWear(sock, id) { const [p, rest] = wearSplit((es.spec || EB.getSpec()).wear); p[sock] = id; const w = [p.head, p.eyes, p.neck, p.chest, ...rest].filter(Boolean).join('+');
  es.spec = Object.assign({}, EB.getSpec(), es.spec || {}, {wear: w}); es.edited = true; EB.setSpec(es.spec); renderWear(w); renderBirds(); save(); }
let wearOpen = '';   // which place's colour dots are showing over the row above
function renderWear(w) {
  const box = $('#wearBox'); if (!box) return; const [p] = wearSplit(w); box.innerHTML = '';
  for (const [sock, label] of SOCKS) {
    const cur = p[sock], item = cur && itemOf(cur), lab = document.createElement('div'), cap = document.createElement('span'), row = document.createElement('span'); lab.className = 'field wfield'; cap.textContent = label; row.className = 'wrow'; const sel = document.createElement('select'); sel.setAttribute('aria-label', 'Wearing on the ' + label.toLowerCase());
    const add = (v, t) => { const o = document.createElement('option'); o.value = v; o.textContent = t; sel.append(o); }; add('', 'Nothing');
    for (const c of Bird.CATALOG) if (c[0] === sock) add(c[2][0][0], c[1]);
    if (cur && !item) add(cur, wearName(cur));
    sel.value = item ? item[2][0][0] : cur; sel.onchange = () => { wearOpen = ''; putWear(sock, sel.value); }; row.append(sel); lab.append(cap, row); box.append(lab);
    // a wearable that comes in colours: a dot beside its menu shows the colour, and a tap lays the choices over the row above (Kyle, 2026-12-13)
    if (item && item[2].length > 1) { const now = item[2].find(x => x[0] === cur) || item[2][0], dot = document.createElement('button'); dot.type = 'button'; dot.className = 'wdot'; dot.style.background = now[2]; dot.setAttribute('aria-label', label + ' colour: ' + now[1]); dot.setAttribute('aria-expanded', String(wearOpen === sock));
      dot.onclick = e => { e.preventDefault(); e.stopPropagation(); wearOpen = wearOpen === sock ? '' : sock; renderWear((es.spec || EB.getSpec()).wear || ''); }; row.append(dot);
      if (wearOpen === sock) { const pop = document.createElement('div'); pop.className = 'cpop colrow wpop';
        for (const [id, sn, col] of item[2]) { const bt = document.createElement('button'); bt.type = 'button'; bt.style.background = col; bt.title = sn; bt.setAttribute('aria-label', sn); bt.classList.toggle('on', id === cur); bt.onclick = () => putWear(sock, id); pop.append(bt); }
        lab.append(pop); requestAnimationFrame(() => { const host = lab.offsetParent; if (!host) return; pop.style.left = (8 - lab.offsetLeft) + 'px'; pop.style.width = (host.clientWidth - 16) + 'px'; }); } }
    else if (wearOpen === sock) wearOpen = '';
  }
}
const pickOf = l => l[Math.floor(Math.random() * l.length)], hx2 = v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0');
function hsl(h, sa, l) { const f = n => { const k = (n + h / 30) % 12, a = sa * Math.min(l, 1 - l); return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))); }; return '#' + hx2(f(0)) + hx2(f(8)) + hx2(f(4)); }
function diceBusy() { if (song || staging) { toast('Wait until the song is over'); return true; } return false; }
function setWear(w) { if (diceBusy()) return; es.spec = Object.assign({}, EB.getSpec(), es.spec || {}, {wear: w}); es.edited = true; EB.setSpec(es.spec); fillControls(EB.getSpec()); renderBirds(); save(); }
function randomWear() {
  if (diceBusy()) return; const have = new Set(Bird.WEARS.map(x => x[0])), cur = (es.spec || EB.getSpec()).wear || ''; let w = cur;
  for (let i = 0; i < 8 && w === cur; i++) {                   // a hat most times, sometimes shades, sometimes something round the neck, never nothing and never the same again
    const pick = sock => { const c = pickOf(Bird.CATALOG.filter(x => x[0] === sock)); return pickOf(c[2])[0]; }, parts = [];   // a hat most times, sometimes glasses, something round the neck or on the chest
    const head = Math.random() < 0.75 ? pick('head') : ''; if (head) parts.push(head);
    if (!/^(helmet|pilot)/.test(head) && Math.random() < 0.35) { let e = pick('eyes'); if (head && e === 'steam_up') e = 'steam'; parts.push(e); }
    if (Math.random() < 0.45) parts.push(pick('neck')); if (Math.random() < 0.22 || !parts.length) parts.push(pick('chest'));
    w = parts.filter(x => have.has(x)).join('+');
  }
  setWear(w);
}
// Random shape: same species and colouring, a new size, build, fluffiness and tail (and forehead, on a budgie)
function randomShape() {
  if (diceBusy()) return; const cur = Object.assign({}, EB.getSpec(), es.spec || {}), base = allBirds().find(b => b.id === es.bird) || {}, r2 = (a, b) => Math.round((a + Math.random() * (b - a)) * 100) / 100;
  const sp = Object.assign({}, cur, {size: base.size ? Math.round(base.size * r2(0.94, 1.08) * 100) / 100 : r2(0.86, 1.14), build: r2(0.2, 0.85), fluff: r2(0.05, 0.6), tailLen: r2(0.8, 1.25)}); if (typeOf(es) === 'budgie') sp.cap = Math.random() < 0.4 ? Math.round(Math.random() * 20) / 20 : 0;
  es.spec = sp; es.edited = true; EB.setSpec(sp); fillControls(EB.getSpec()); renderBirds(); save();
}
const SHAPE_K = ['size', 'build', 'fluff', 'tailLen', 'cap'];
function budgieCols(sp) {                                     // a budgie of its own: the green kinds have a yellow face, the blue kinds a white one, as real budgies do
  const green = Math.random() < 0.45, h = green ? 70 + Math.random() * 75 : 175 + Math.random() * 115, pale = Math.random() < 0.14;
  sp.body = pale ? (green ? hsl(52 + Math.random() * 8, 0.9, 0.62) : hsl(200, 0.12, 0.93)) : hsl(h, 0.45 + Math.random() * 0.4, 0.42 + Math.random() * 0.2);
  sp.face = green ? hsl(50 + Math.random() * 8, 0.92, 0.6 + Math.random() * 0.08) : '#f7f7f3'; sp.cheek = pale ? '#e9e6f2' : hsl(225 + Math.random() * 55, 0.5 + Math.random() * 0.3, 0.45 + Math.random() * 0.15);
  sp.marks = Math.random() < 0.8 ? '#1d1d24' : hsl(25 + Math.random() * 15, 0.25, 0.3 + Math.random() * 0.15); sp.markAmt = pale ? Math.random() * 0.15 : Math.random() < 0.2 ? 0.3 + Math.random() * 0.4 : 0.8 + Math.random() * 0.2;
  sp.barStart = Math.round((0.3 + Math.random() * 0.7) * 20) / 20; sp.tail = ''; sp.name = 'Random budgie';
  es.cere = pickOf(['#5b86d8', '#5b86d8', '#b98f66', '#d6a391', '#e8dcd0']); return sp;
}
function shapeOf(base, ty) { const r2 = (a, b) => Math.round((a + Math.random() * (b - a)) * 100) / 100, o = {size: base.size ? Math.round(base.size * r2(0.94, 1.08) * 100) / 100 : r2(0.86, 1.14), build: r2(0.2, 0.85), fluff: r2(0.05, 0.6), tailLen: r2(0.8, 1.25)}; if (ty === 'budgie') o.cap = Math.random() < 0.4 ? Math.round(Math.random() * 20) / 20 : 0; return o; }
function diceTypes() { return [...new Set(Bird.PRESETS.filter(b => !b.own && shipped(b)).map(b => b.type || 'budgie'))]; }
function diceSet(base, sp, msg) { const cur = es.spec || EB.getSpec(); Object.assign(sp, {cere: es.cere, wear: cur.wear || ''}); es.bird = base.id; es.spec = sp; es.edited = true; EB.setSpec(sp); fillControls(EB.getSpec()); $('#birdName').value = ''; renderBirds(); save(); }   // no pop-up note: the bird itself shows the change (Kyle, 2026-12-18)
// Kyle, 2026-12-13: Random bird = everything about the bird (species, colouring, shape); the other buttons change one thing each
function randomBird() {
  if (diceBusy()) return; const ty = pickOf(diceTypes()), base = pickOf(Bird.PRESETS.filter(b => !b.own && (b.type || 'budgie') === ty)), sp = Object.assign({}, base);
  if (ty === 'budgie' && Math.random() < 0.75) budgieCols(sp); Object.assign(sp, shapeOf(base, ty)); diceSet(base, sp, 'A new bird');
}
// Variant shows only for a bird type with more than one colouring (Kyle, 2026-12-18); without it the four buttons are half width
function diceVar() { const ty = typeOf(es), many = ty === 'budgie' || Bird.PRESETS.filter(b => !b.own && (b.type || 'budgie') === ty).length > 1, b = $('#diceCol'); if (b) { b.hidden = !many; b.parentNode.classList.toggle('novar', !many); } }
function randomSpecies() {                                    // another species in its usual colours and shape
  if (diceBusy()) return; const now = typeOf(es), all = diceTypes(), others = all.filter(t => t !== now), ty = pickOf(others.length ? others : all);
  const base = pickOf(Bird.PRESETS.filter(b => !b.own && (b.type || 'budgie') === ty)); diceSet(base, Object.assign({}, base), base.name);
}
function randomColor() {                                      // same species and shape, new colouring
  if (diceBusy()) return; const ty = typeOf(es), cur = Object.assign({}, EB.getSpec(), es.spec || {}), keep = {}; SHAPE_K.forEach(k => { if (cur[k] != null) keep[k] = cur[k]; });
  const kinds = Bird.PRESETS.filter(b => !b.own && (b.type || 'budgie') === ty), others = kinds.filter(b => b.id !== es.bird);
  if (ty === 'budgie' && (Math.random() < 0.75 || !others.length)) { const base = kinds.find(b => b.id === es.bird) || kinds[0]; return diceSet(base, budgieCols(Object.assign({}, cur)), 'New colours'); }
  if (!others.length) { toast('This species has one colouring'); return; }
  const base = pickOf(others); diceSet(base, Object.assign({}, base, keep), 'New colours');
}
$('#diceBird').onclick = randomBird; $('#diceCol').onclick = randomColor; $('#diceShape').onclick = randomShape; $('#diceWear').onclick = randomWear; $('#clearWear').onclick = () => setWear('');
let specT;

document.querySelectorAll('#custom [data-k]').forEach(el => { el.oninput = () => {
  const k = el.dataset.k; es.spec = Object.assign({}, EB.getSpec(), es.spec || {}, {[k]: el.type === 'range' ? +el.value : el.value}); if (k === 'body' || k === 'face') es.spec.tail = '';
  es.edited = true; clearTimeout(specT); specT = setTimeout(() => { EB.setSpec(es.spec); renderBirds(); save(); }, 40);
}; });
$('#custBtn').onclick = () => { const open = $('#custom').hidden; $('#custom').hidden = !open; $('#custBtn').setAttribute('aria-expanded', String(open)); $('#custBtn').textContent = open ? 'Done' : 'Customize'; };
$('#saveBird').onclick = () => {
  let name = $('#birdName').value.trim(); if (!name) { const base = EB.getSpec().name || 'My bird'; let q = 2; name = base; while ([...Bird.PRESETS, ...st.birds].some(x => x.name === name)) name = base + ' ' + q++; name = name.slice(0, 18); } const b = Object.assign({}, EB.getSpec(), {name, id: 'my' + Date.now().toString(36)});
  st.birds.push(b); if (st.birds.length > 12) st.birds.shift(); chooseBird(b.id); toast(name + ' saved');
};
$('#delBird').onclick = () => { st.birds = st.birds.filter(b => b.id !== es.bird); chooseBird('sky'); };
$('#lively').value = st.lively; $('#lively').oninput = e => { st.lively = +e.target.value; Bird.setLively(st.lively); save(); };
function setBg(c) { st.bg = c; Bird.setBg(c); save(); document.querySelectorAll('#bgChips button').forEach(b => b.classList.toggle('on', (b.dataset.c || '') === c)); if (c) $('#bgPick').value = c; }
document.querySelectorAll('#bgChips button').forEach(b => { b.onclick = () => setBg(b.dataset.c || ''); });
$('#bgPick').oninput = e => setBg(e.target.value);
{ const l = $('#lens'); l.value = st.lens || 0; l.oninput = e => { st.lens = +e.target.value; Bird.setLens(st.lens); save(); }; }   // the camera: far away, or close up with a wide lens
$('#near').value = st.near; $('#near').oninput = e => { st.near = +e.target.value; Bird.setNear(st.near); nearSide(); save(); };
function nearSide() { triSync(); }
function setQuick(on) { st.quick = !!on; Bird.setQuick(st.quick); $('#quick').checked = st.quick; quickSide(); save(); }
function setQuickAmt(v) { st.quickAmt = v == null ? null : Math.max(0, Math.min(1, +v || 0)); Bird.setQuickAmt(st.quickAmt); quickSide(); save(); }   // null: as quick as this kind of bird is
function quickSide() { triSync(); }
function setDrift(on) { st.drift = !!on; st.nearMode = st.drift ? 'var' : 'set'; Bird.setDrift(st.drift); $('#drift').checked = st.drift; nearSide(); save(); }
$('#drift').onchange = e => setDrift(e.target.checked);
$('#angle').value = st.angle; $('#angle').oninput = e => { st.angle = +e.target.value; st.angleMode = 'set'; Bird.setAngle(st.angle); triSync(); save(); };

// A button for every movement, so each can be seen on demand (the sheet shows them as one menu instead)
const movePick = document.createElement('select'); movePick.className = 'movepick'; movePick.dataset.topic = 'bird'; movePick.setAttribute('aria-label', 'Do a move now'); movePick.innerHTML = '<option value="">Do a move now…</option>';
movePick.onchange = () => { const b = [...$('#actBtns').children].find(x => x.textContent === movePick.value); movePick.value = ''; if (b) b.click(); }; $('#actBtns').after(movePick);
for (const [label, act] of [['Spread wing', 'spread'], ['Stretch', 'stretch'], ['Shuffle', 'shuffle'], ['Preen', 'preen'], ['Yawn', 'yawn'], ['Ruffle and shake', 'shake'], ['Tail wag', 'tailwag'], ['Peer', 'peer'], ['Turn around', 'turn'], ['Head bob', 'bob'], ['Beak grind', 'grind'], ['Raise forehead', 'puff'], ['Fly off and back', 'fly'], ['Look at your bird', 'notice'], ['Chirp', 'chirp']]) {
  const b = document.createElement('button'); b.className = 'btn'; b.textContent = label; $('#actBtns').append(b); { const o = document.createElement('option'); o.textContent = label; movePick.append(o); }
  b.onclick = async () => {
    if (!awake) { toast('Wake Perchy first'); return; }
    if (act === 'chirp') { await loadSounds(); callOut(true); } else doMove(act);
  };
}

if (st.spec) st.spec.cere = st.cere;
// Kyle, 2026-12-14: the starting state is Proximity off and a flat branch. Applied once to everyone, since an untouched older setup cannot be told from a chosen one.
// Kyle, 2026-12-17: each kind of bird now has a base size (src/bird.js baseSize) and Size adjusts around it. The built-in birds used to carry
// their kind's size in Size itself; a saved bird still on that old built-in size is set back to the middle once, so it is not counted twice.
if (!st.sizeV2) { const OLD = {jay: 1.08, too: 0.95, tiel: 1.02, love: 0.9, agrey: 1.04, conure: 0.9, canary: 0.86, macaw: 1.12, caique: 0.92, toucan: 0.86, lori: 0.98}, fix = b => { if (b && OLD[b.type] && +b.size === OLD[b.type]) b.size = 1; };
  st.sizeV2 = 1; fix(st.spec); (st.birds || []).forEach(fix); (st.slots || []).forEach(sl => sl && fix(sl.spec)); (st.flocks || []).forEach(f => (f && f.birds || []).forEach(b => fix(b && b.spec || b))); save(); }
if (!st.defV2) { st.defV2 = 1; st.nearMode = 'off'; st.drift = false; st.angleMode = 'off'; st.angle = 0; save(); }
Bird.init($('#stage'), {getEnv: voiceEnv, spec: st.spec || Object.assign({}, allBirds().find(b => b.id === st.bird) || Bird.PRESETS[0], {cere: st.cere}), angle: st.angle, lively: st.lively, near: st.near, drift: st.drift !== false});
setBg(st.bg || ''); Bird.setLens(st.lens || 0);
// Home's wall and curtains have their own colours, apart from the plain backdrop's (Kyle, 2026-12-11). A wall colour chosen before this carries over to Home once.
if (st.homeWall == null || !st.homeWallV2) { st.homeWall = ''; st.homeWallV2 = 1; }   /* Home's wall starts light beige for everyone (Kyle, 2026-12-11); a colour is chosen with the Wall button */ if (st.homeCurt == null) st.homeCurt = '';
Bird.setHome(st.homeWall, st.homeCurt);
const COLS = {
  plain: {name: 'Wall', list: [['', '#93bd95', 'Leafy green'], ['#8fc4e8', '', 'Sky blue'], ['#e9d9a8', '', 'Sand'], ['#f2f0e8', '', 'White'], ['#2c3440', '', 'Dark'], ['#b9d3c2', '', 'Mint'], ['#5fa8a0', '', 'Teal'], ['#f4c9a8', '', 'Peach'], ['#e8b4b8', '', 'Rose'], ['#c9b8e0', '', 'Lavender'], ['#f3e08a', '', 'Butter'], ['#9aa3a8', '', 'Grey'], ['#7a5c44', '', 'Brown']], get: () => st.bg || '', set: c => setBg(c)},
  wall: {name: 'Wall', list: [['', '#ded0b4', 'Light beige'], ['#8fa6b8', '', 'Blue grey'], ['#93bd95', '', 'Leafy green'], ['#e9d9a8', '', 'Sand'], ['#f2f0e8', '', 'White'], ['#3a4048', '', 'Dark']], get: () => st.homeWall || '', set: c => { st.homeWall = c; Bird.setHome(st.homeWall, st.homeCurt); save(); }},
  curt: {name: 'Curtain', list: [['', '#9c503e', 'Brick red'], ['#3f5f8a', '', 'Blue'], ['#4f7a55', '', 'Green'], ['#e8dcc0', '', 'Cream'], ['#6a4a7a', '', 'Plum'], ['#c9a03a', '', 'Mustard']], get: () => st.homeCurt || '', set: c => { st.homeCurt = c; Bird.setHome(st.homeWall, st.homeCurt); save(); }}
};
let colOpen = '';   // which colour button's swatches are showing in row two: '' | 'wall' | 'curt'
const colKey = b => b === 'curt' ? 'curt' : st.room === 'rain' ? 'wall' : 'plain';
function tintBtn(b, hex) { const h = /^#[0-9a-f]{6}$/i.test(hex || '') ? hex : '#888888', L = (0.2126 * parseInt(h.slice(1, 3), 16) + 0.7152 * parseInt(h.slice(3, 5), 16) + 0.0722 * parseInt(h.slice(5, 7), 16)) / 255; b.style.background = h; b.style.color = L > 0.58 ? '#16201a' : '#fff'; b.style.textShadow = 'none'; }
function sceneCols() {
  const id = st.room || '', row = $('#scnRow2'), wb = $('#wallBtn'), cb = $('#curtBtn'), cr = $('#colRow'); if (!row) return;
  const plain = id === ''; wb.hidden = cb.hidden = id !== 'rain'; if (colOpen && wb.hidden) colOpen = '';   /* Plain has no Wall button: its colours fill the two rows under Backdrop (Kyle, 2026-12-13) */
  for (const b of [wb, cb]) { const C = COLS[colKey(b.dataset.col)], v = C.get(), sw = C.list.find(x => x[0] === v); tintBtn(b, v || C.list[0][1]); b.classList.toggle('on', colOpen === b.dataset.col); b.setAttribute('aria-expanded', String(colOpen === b.dataset.col)); b.setAttribute('aria-label', C.name + ' colour: ' + (sw ? sw[2] : 'your own') + '. Tap to ' + (colOpen === b.dataset.col ? 'close' : 'choose')); }
  const show = plain ? 'wall' : colOpen; row.classList.toggle('plain', plain); row.classList.remove('cols'); cr.hidden = !show; cr.innerHTML = ''; if (!show) return;
  const C = COLS[colKey(show)], cur = C.get();
  for (const [v, show, name] of C.list) { const s = document.createElement('button'); s.type = 'button'; s.style.background = show || v; s.title = name; s.setAttribute('aria-label', name); s.classList.toggle('on', v === cur); s.onclick = e => { e.stopPropagation(); C.set(v); sceneCols(); }; cr.append(s); }
  const l = document.createElement('label'), inp = document.createElement('input'); inp.type = 'color'; inp.value = cur || C.list[0][1]; inp.setAttribute('aria-label', 'Any ' + C.name.toLowerCase() + ' colour'); inp.oninput = () => { C.set(inp.value); for (const b of [wb, cb]) if (b.dataset.col === colOpen) tintBtn(b, inp.value); }; l.append('Other', inp); l.classList.toggle('on', !!cur && !C.list.some(x => x[0] === cur)); cr.append(l);
}
for (const b of [$('#wallBtn'), $('#curtBtn')]) b.addEventListener('click', e => { e.stopPropagation(); colOpen = colOpen === b.dataset.col ? '' : b.dataset.col; sceneCols(); });
// a window behind the bird with rain outside: on or off, and how hard it rains
// rain heard from inside the room, made of three real recordings that loop without a seam: light, medium and heavy rain. All three run
// together on their own rain bus, apart from the music; the slider crossfades between them with equal-power gains and opens a low-pass
// filter, so low settings are soft and distant and high settings are full. The recordings are decoded once, the first time rain is heard
const RAIN_SND = (() => { try { return JSON.parse($('#rainData').textContent); } catch (e) { return null; } })();
let rainSnd = null, rainBufs = null;
const clamp01 = v => Math.max(0, Math.min(1, v)), smoothstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); }, equalPowerGain = w => Math.sin(clamp01(w) * Math.PI / 2);
function computeRainMix(intensity) {
  const x = clamp01(intensity), k = 0.8;
  return {intensity: x, gains: {light: equalPowerGain(smoothstep(0, 0.1, x) * (1 - smoothstep(0.45, 0.7, x))) * k, medium: equalPowerGain(smoothstep(0.15, 0.45, x) * (1 - smoothstep(0.65, 0.85, x))) * k, heavy: equalPowerGain(smoothstep(0.5, 0.85, x)) * k},
    filterCutoffHz: 1800 + Math.pow(x, 1.2) * 14200, trim: 0.5 + 0.08 * smoothstep(0.85, 1, x)};
}
// Every ambient sound (the rain now, others later) goes through one ambient channel. It follows the backdrop: when a musical act's stage
// fades in the ambience fades out with it, and it comes back as the stage fades out and your own birds return
let ambient = null;
function ambientBus() {
  if (!ambient) { ambient = ctx.createGain(); ambient.gain.value = Bird.sceneOn ? 0 : 1; ambient.on = !Bird.sceneOn; ambient.connect(bg || master); }
  const on = !Bird.sceneOn; if (on !== ambient.on) { ambient.on = on; const t = ctx.currentTime; ambient.gain.cancelScheduledValues(t); ambient.gain.setValueAtTime(ambient.gain.value, t); ambient.gain.linearRampToValueAtTime(on ? 1 : 0, t + 1.6); }
  return ambient;
}
setInterval(() => { if (ambient && ctx && ctx.state === 'running') ambientBus(); }, 150);
function rainSound() {
  const want = !moOn() && st.room === 'rain' && (st.homeWx || 'rain') === 'rain' && st.rainSnd !== false && ctx && ctx.state === 'running' && RAIN_SND, amt = sceneAmt(st.room);
  if (!want) { if (rainSnd) { const r = rainSnd; rainSnd = null; r.bus.gain.setTargetAtTime(0, ctx.currentTime, 0.2); setTimeout(() => { try { for (const l of Object.values(r.layers)) l.src.stop(); r.bus.disconnect(); } catch (e) {} }, 1500); } return; }
  if (!rainBufs) {                                             // decode the three loops once; the next tick starts them
    rainBufs = {}; const b64 = t => { const bin = atob(t), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; };
    // the loops are files of their own now, at near full quality (tools/rainloops.py); older builds carried them inside the page
    const get = (k, t) => RAIN_SND.files ? fetch(t).then(r => { if (!r.ok) throw new Error('rain'); return r.arrayBuffer(); }) : Promise.resolve(b64(t));
    Promise.all(Object.entries(RAIN_SND.files || RAIN_SND.layers).map(([k, t]) => get(k, t).then(a => ctx.decodeAudioData(a)).then(b => { rainBufs[k] = b; }))).then(() => { rainBufs.ready = true; rainSound(); }).catch(() => { rainBufs.failed = true; });
    return;
  }
  if (!rainBufs.ready) return;
  if (!rainSnd) {
    const lp = ctx.createBiquadFilter(), bus = ctx.createGain(), layers = {}, at = ctx.currentTime + 0.05; lp.type = 'lowpass'; lp.Q.value = 0.5; lp.frequency.value = computeRainMix(amt).filterCutoffHz; bus.gain.value = 0; lp.connect(bus); bus.connect(ambientBus());
    for (const k of ['light', 'medium', 'heavy']) { const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = rainBufs[k]; src.loop = true; src.loopStart = RAIN_SND.lead; src.loopEnd = RAIN_SND.lead + RAIN_SND.len; g.gain.value = 0; src.connect(g); g.connect(lp); src.start(at, RAIN_SND.lead + Math.random() * RAIN_SND.len * 0.9); layers[k] = {src, g}; }
    rainSnd = {layers, lp, bus, amt: -1};
  }
  const rv = mixG('rain'), key = amt + '|' + rv; if (rainSnd.amt === key) return; const first = rainSnd.amt === -1, m = computeRainMix(amt), t = ctx.currentTime, tc = first ? 0.4 : 0.05; rainSnd.amt = key;   // a short ramp, so dragging the slider never zips
  for (const k in m.gains) rainSnd.layers[k].g.gain.setTargetAtTime(m.gains[k], t, first ? 0.01 : tc);
  rainSnd.lp.frequency.setTargetAtTime(m.filterCutoffHz, t, 0.05); rainSnd.bus.gain.setTargetAtTime(m.trim * rv, t, tc);
}
setInterval(rainSound, 1200);
// Scene sounds from Ariosifi (Kyle, 2026-12-17: "use from them what works for chirpifi"). Each file in sounds/ is a looping bed with short
// one-shot clips stored after it (a wave, a fire pop, a loon); src/scene.json says where the loop and each clip sit. A scene plays one or
// more of them as layers. For each layer: g = level with the scene slider at its left and right end; at = slider point below which it is
// silent; busy = how much the quiet between clips is stretched at the left and right end (2 = twice as long); only = which clips it uses;
// calls = the clips are animal calls, so the microphone ignores them while they play and Perchy never answers a gull or a loon.
// Home's own rain stays on the three rain recordings above; the layers here sit beside it.
const SCN_SND = (() => { try { return JSON.parse($('#sceneData').textContent); } catch (e) { return null; } })();
const SCENE_MIX = {
  'rain/rain': [{f: 'amb-gutter-drips', g: [0.32, 0.14]}, {f: 'amb-thunder-far', g: [0.25, 0.7], at: 0.6, busy: [1.6, 0.6], bed: false}],
  'rain/snow': [{f: 'amb-draft-door', g: [0.12, 0.42]}],
  fire: [{f: 'amb-fire-crackle', g: [0.22, 0.6], busy: [2, 0.7]}],
  treehouse: [{f: 'amb-cabin-porch', g: [0.22, 0.45]}, {f: 'amb-summit-wind', g: [0, 0.22], at: 0.2}],
  treetops: [{f: 'amb-cicadas', g: [0.2, 0.32]}, {f: 'amb-summit-wind', g: [0.04, 0.3]}, {f: 'amb-woodpecker', g: [0.5, 0.5], bed: false}],
  forest: [{f: 'amb-pine-owls', g: [0.25, 0.48], only: []}, {f: 'amb-woodpecker', g: [0.55, 0.55], busy: [1, 0.8], bed: false}],
  jungle: [{f: 'amb-rainforest', g: [0.22, 0.4], only: [0, 1, 2, 3, 4, 5], calls: true}, {f: 'amb-summit-wind', g: [0, 0.16], at: 0.3}],
  rainforest: [{f: 'amb-rain-showers', g: [0.4, 0.1]}, {f: 'amb-rainforest-rain', g: [0.06, 0.5], busy: [1.5, 0.7]}],
  lake: [{f: 'amb-lake-loons', g: [0.2, 0.42], busy: [1.8, 0.8], calls: true}],
  beach: [{f: 'amb-waves-slow', g: [0.2, 0.45], busy: [1.8, 0.5]}, {f: 'amb-gulls', g: [0.3, 0.4], busy: [2, 1.3], bed: false, calls: true}],
  shore: [{f: 'amb-waves-slow', g: [0.32, 0.6], busy: [1.3, 0.35]}, {f: 'amb-gulls', g: [0.22, 0.3], busy: [3, 2], bed: false, calls: true}],
  snow: [{f: 'amb-summit-wind', g: [0.3, 0.1]}, {f: 'amb-blizzard', g: [0, 0.5], at: 0.25}],
  desert: [{f: 'amb-summit-wind', g: [0.1, 0.36]}, {f: 'amb-blizzard', g: [0, 0.22], at: 0.6}],
};
const sceneMixKey = id => id === 'rain' ? 'rain/' + (st.homeWx || 'rain') : id;
const sceneHasSnd = id => !!(SCN_SND && SCENE_MIX[sceneMixKey(id)]) || (id === 'rain' && (st.homeWx || 'rain') === 'rain');
const scnBufs = {}; let scnNow = null;
function scnBuf(f) {                                           // fetched and decoded the first time a scene needs it; the next tick starts it
  const b = scnBufs[f]; if (b) return b.buf || null;
  scnBufs[f] = {}; fetch(SCN_SND.base + f + '.m4a').then(r => { if (!r.ok) throw new Error('scene'); return r.arrayBuffer(); }).then(a => ctx.decodeAudioData(a)).then(x => { scnBufs[f].buf = x; sceneSound(); }).catch(() => { scnBufs[f].failed = true; });
  return null;
}
const scnLvl = (L, a) => L.at && a < L.at ? 0 : L.g[0] + (L.g[1] - L.g[0]) * (L.at ? (a - L.at) / (1 - L.at) : a);
function scnStart(L, buf) {
  const d = SCN_SND.files[L.f], g = ctx.createGain(), t = ctx.currentTime + 0.05, o = {L, g, srcs: new Set(), on: true}; g.gain.value = 0; g.connect(scnNow.bus);
  if (L.bed !== false) { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.loopStart = d.loop[0]; s.loopEnd = d.loop[1]; s.connect(g); s.start(t, d.loop[0] + Math.random() * (d.loop[1] - d.loop[0]) * 0.9); o.srcs.add(s); }
  if (d.swell) { o.sw = ctx.createGain(); g.disconnect(); g.connect(o.sw); o.sw.connect(scnNow.bus); let dry = false;   // rain that comes and goes in showers
    const step = () => { if (!o.on) return; const q = !dry && Math.random() < d.swell.dry; dry = q; const lv = q ? d.swell.floor : 0.55 + 0.45 * Math.random(), p = d.swell.period, s = p[0] + (p[1] - p[0]) * Math.random();
      o.sw.gain.setTargetAtTime(lv, ctx.currentTime, s / 3); o.swT = setTimeout(step, s * 1000); }; step(); }
  const sc = d.scatter, clips = sc && (L.only ? L.only.map(i => sc.clips[i]).filter(Boolean) : sc.clips);
  if (clips && clips.length) { let last = -1;                 // one clip at a time with quiet between, never the same one twice in a row
    const next = first => { if (!o.on) return; const a = sceneAmt(st.room), bz = L.busy ? L.busy[0] + (L.busy[1] - L.busy[0]) * a : 1, gap = (sc.gap[0] + (sc.gap[1] - sc.gap[0]) * Math.random()) * bz;
      if (first) { o.cT = setTimeout(() => next(false), gap * Math.random() * 1000); return; }
      let i = Math.floor(Math.random() * clips.length); if (clips.length > 1 && i === last) i = (i + 1 + Math.floor(Math.random() * (clips.length - 1))) % clips.length; last = i;
      const [c0, c1] = clips[i], s = ctx.createBufferSource(), cg = ctx.createGain(), p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      s.buffer = buf; cg.gain.value = sc.gain[0] + (sc.gain[1] - sc.gain[0]) * Math.random(); s.connect(cg); if (p) { p.pan.value = (Math.random() * 2 - 1) * sc.pan; cg.connect(p); p.connect(g); } else cg.connect(g);
      s.start(ctx.currentTime + 0.05, c0, c1 - c0); o.srcs.add(s); s.onended = () => o.srcs.delete(s); if (L.calls) markOutput((c1 - c0) * 1000 + 300);
      o.cT = setTimeout(() => next(false), (c1 - c0 + gap) * 1000); };
    next(true); }
  return o;
}
function scnStop(o) { o.on = false; clearTimeout(o.cT); clearTimeout(o.swT); for (const s of o.srcs) { try { s.stop(); } catch (e) {} } try { o.g.disconnect(); } catch (e) {} }
function sceneSound() {
  const key = sceneMixKey(st.room), mix = SCN_SND && SCENE_MIX[key], want = mix && !moOn() && st.rainSnd !== false && ctx && ctx.state === 'running';
  if (scnNow && (!want || scnNow.key !== key)) { const old = scnNow; scnNow = null; old.bus.gain.setTargetAtTime(0, ctx.currentTime, 0.4); setTimeout(() => { for (const o of old.layers) if (o) scnStop(o); try { old.bus.disconnect(); } catch (e) {} }, 2500); }
  if (!want) return;
  if (!scnNow) { const bus = ctx.createGain(); bus.gain.value = 0; bus.connect(ambientBus()); scnNow = {key, bus, layers: mix.map(() => null), first: true}; }
  const a = sceneAmt(st.room), t = ctx.currentTime;
  mix.forEach((L, i) => { if (!scnNow.layers[i]) { const b = scnBuf(L.f); if (!b) return; scnNow.layers[i] = scnStart(L, b); } scnNow.layers[i].g.gain.setTargetAtTime(scnLvl(L, a), t, 0.08); });
  scnNow.bus.gain.setTargetAtTime(mixG('rain'), t, scnNow.first ? 0.6 : 0.05); scnNow.first = false;
}
setInterval(sceneSound, 1200);
// the places that can be behind the bird. 'rain' is the rainy window; the rest are drawn by Bird.setView. snd: which have a sound so far
const SCENES = [['', '⬜', 'Plain'], ['rain', '🏠', 'Home'], ['fire', '🔥', 'Fireplace'], ['treehouse', '🛖', 'Treehouse'], ['treetops', '🌳', 'Treetops'], ['forest', '🌲', 'Forest'], ['jungle', '🌴', 'Jungle'], ['rainforest', '💦', 'Rainforest'], ['lake', '🛶', 'Lake'], ['beach', '🏖', 'Beach'], ['shore', '🐚', 'On the beach'], ['snow', '🏔', 'Snowy mountain'], ['desert', '🏜', 'Desert']];
// Home is a room with a window: what is outside it, and the weather
const HOME_VIEWS = [['street', 'Neighborhood'], ['mountain', 'Mountains'], ['snow', 'Snowy'], ['lake', 'Lake'], ['forest', 'Forest'], ['city', 'City']], HOME_WX = [['rain', 'Rain'], ['snow', 'Snow'], ['clear', 'Clear']];
const SCENE_AMT = {rain: 'Rain: drizzle to downpour', fire: 'Fire: embers to roaring', snow: 'Snow: light to blizzard', forest: 'Leaves: a few to many', desert: 'Wind: calm to blowing sand', jungle: 'Breeze: still to windy', rainforest: 'Rain: light to heavy', treehouse: 'Breeze: still to windy', treetops: 'Breeze: still to windy', lake: 'Ripples: still to lively', beach: 'Waves: calm to rough', shore: 'Waves: gentle to big'};
const homeAmtLbl = () => ({rain: 'Rain: drizzle to downpour', snow: 'Snow: light to heavy', clear: 'Breeze: still to windy'})[st.homeWx || 'rain'];
const sceneAmt = id => id === 'rain' ? (st.rainAmt == null ? 0.5 : st.rainAmt) : ((st.sceneAmt || {})[id] == null ? 0.5 : st.sceneAmt[id]);
function setRainSnd(on) { st.rainSnd = !!on; save(); if (on && sceneHasSnd(st.room)) ensureAudio(); setRoom(st.room); }
function setRoom(room, amt) {
  st.room = SCENES.some(x => x[0] === room) ? room : ''; const id = st.room, on = !!id;
  if (amt != null && on) { const a = Math.max(0, Math.min(1, +amt || 0)); if (id === 'rain') st.rainAmt = a; else (st.sceneAmt || (st.sceneAmt = {}))[id] = a; }
  if (st.rainAmt == null) st.rainAmt = 0.5; save(); const a = sceneAmt(id), snd = sceneHasSnd(id);
  Bird.setRain(id === 'rain', st.rainAmt, st.homeView || 'street', st.homeWx || 'rain'); Bird.setView(id === 'rain' ? '' : id, a); const lbl = id === 'rain' ? homeAmtLbl() : SCENE_AMT[id] || '';
  document.querySelectorAll('.homeView button').forEach(b => b.classList.toggle(b.classList.contains('btn') ? 'on' : 'cur', b.dataset.v === (st.homeView || 'street'))); document.querySelectorAll('.homeWx button').forEach(b => b.classList.toggle(b.classList.contains('btn') ? 'on' : 'cur', b.dataset.v === (st.homeWx || 'rain'))); document.querySelectorAll('.homeOpts').forEach(e => { e.hidden = id !== 'rain'; }); { const a = $('#scnSel'); if (a && a.options.length) { a.value = id; $('#viewSel').value = st.homeView || 'street'; $('#wxSel').value = st.homeWx || 'rain'; $('#viewSelBox').hidden = $('#wxSelBox').hidden = id !== 'rain'; } }
  document.querySelectorAll('#roomRow button').forEach(b => b.classList.toggle('on', (b.dataset.room || '') === id)); $('#rainAmtBox').hidden = !on; $('#rainAmt').value = a; $('#rainAmtLbl').textContent = lbl; $('#bgLbl').textContent = 'Wall'; $('#bgLbl').parentNode.hidden = on;   // the wall colours are for the Plain backdrop only
  const sc = SCENES.find(x => x[0] === id), rt = $('#rainTool'), snd2 = snd;
  if (rt) { rt.textContent = (on ? sc[1] + ' ' + sc[2] : '🏞 Scene') + ' ▾'; rt.classList.toggle('on', on); document.querySelectorAll('#rainPanel .scn').forEach(b => b.classList.toggle('cur', (b.dataset.room || '') === id));
    const fs = $('#rainFs'), fl = $('#rainFsLbl'); fs.hidden = fl.hidden = !on; fs.value = a; fl.textContent = lbl; const sb = $('#rainSndFs'); sb.hidden = !snd2; sb.textContent = st.rainSnd !== false ? '🔊 Sound on' : '🔇 Sound off'; sb.setAttribute('aria-pressed', st.rainSnd !== false); }
  sceneCols();
  $('#rainSndBox').hidden = !snd2; $('#rainSnd').checked = st.rainSnd !== false; rainSound(); sceneSound(); mixBtns();
}
$('#rainSnd').onchange = e => setRainSnd(e.target.checked);
// a small picture for each place in the backdrop picker: its colours and its sign (drawn here, nothing is downloaded)
const SCENE_ART = {'': ['#93bd95', '#6f9e7a'], rain: ['#5d6f86', '#c9a26b'], fire: ['#3a1c12', '#e0782f'], treehouse: ['#6b4a2b', '#9fc06a'], treetops: ['#3f7d4a', '#bfe08a'], forest: ['#1f4a33', '#6fa46b'], jungle: ['#0f5a3c', '#7fd08a'], rainforest: ['#12463f', '#5fb8a8'], lake: ['#3a6f96', '#bfe0e8'], beach: ['#3aa0c8', '#f0d9a0'], shore: ['#e9cf9a', '#6fc0d8'], snow: ['#7f98b8', '#f2f6fa'], desert: ['#b8642f', '#f0c98a']};
function sceneArt(id, ic) { const a = document.createElement('span'); a.className = 'scnart'; a.setAttribute('aria-hidden', 'true'); const c = SCENE_ART[id] || SCENE_ART['']; a.style.background = 'linear-gradient(160deg,' + c[0] + ',' + c[1] + ')'; a.textContent = id ? ic : ''; return a; }
{ const rw = $('#roomRow'); rw.innerHTML = ''; for (const [id, ic, name] of SCENES) { const b = document.createElement('button'); b.type = 'button'; b.dataset.room = id; const nm = document.createElement('span'); nm.textContent = name; b.append(sceneArt(id, ic), nm); b.onclick = () => { if (id && sceneHasSnd(id) && st.rainSnd !== false) ensureAudio(); setRoom(id); }; rw.append(b); } }
$('#rainAmt').oninput = e => setRoom(st.room, e.target.value);
function homeOpts(cls) {                                       // two rows of choices for Home: the view out of the window and the weather
  const box = document.createElement('div'); box.className = 'homeOpts' + (cls === 'btn' ? ' field' : ''); if (cls === 'btn') box.dataset.in = 'scene';
  for (const [list, key, rowCls] of [[HOME_VIEWS, 'homeView', 'homeView'], [HOME_WX, 'homeWx', 'homeWx']]) { const row = document.createElement('div'); row.className = 'row ' + rowCls;
    for (const [v, name] of list) { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.dataset.v = v; b.textContent = name; b.onclick = () => { st[key] = v; save(); if (key === 'homeWx' && sceneHasSnd('rain') && st.rainSnd !== false) ensureAudio(); setRoom('rain'); }; row.append(b); } box.append(row); }
  return box;
}
$('#roomRow').parentNode.after(homeOpts('btn'));
// In the Scene sheet the backdrop, the view from Home's window and its weather are three short menus on one line (Kyle, 2026-12-11)
{ const fill = (id, list) => { const s = $(id); for (const o of list) { const e = document.createElement('option'); e.value = o[0]; e.textContent = o[1]; s.append(e); } return s; };
  fill('#scnSel', SCENES.map(x => [x[0], x[2]])).onchange = e => { const id = e.target.value; if (id && sceneHasSnd(id) && st.rainSnd !== false) ensureAudio(); setRoom(id); };
  fill('#viewSel', HOME_VIEWS).onchange = e => { st.homeView = e.target.value; save(); setRoom('rain'); };
  fill('#wxSel', HOME_WX).onchange = e => { st.homeWx = e.target.value; save(); if (sceneHasSnd('rain') && st.rainSnd !== false) ensureAudio(); setRoom('rain'); }; }
setRoom(st.room || '');
fillControls(Bird.getSpec()); renderBirds();

// ---------- up to three birds ----------
// Companions are whole birds of their own, each on a clear layer over the first bird's picture, with their own look, outfit and movements.
// Sounds and listening belong to the first bird only.
const FL = [Bird], FL_DEF = [{bird: 'green', wear: ''}, {bird: 'yellow', wear: ''}];
if (!Array.isArray(st.slots)) st.slots = [];
for (const k of ['setAngle', 'setLens', 'setLively', 'setQuick', 'setQuickAmt', 'setAsleep', 'setVisible', 'listenUp']) { const o = Bird[k]; Bird[k] = (...a) => { o(...a); for (const b of FL.slice(1)) b[k](...a); }; }
const noticeOne = Bird.notice;
{ const o = Bird.notice; Bird.notice = () => { o(); for (const b of FL.slice(1)) setTimeout(() => b.notice(), 80 + Math.random() * 500); }; }
{ const o = Bird.setNear; Bird.setNear = v => o(FL.length > 1 ? 0 : v); const d = Bird.setDrift; Bird.setDrift = v => d(FL.length > 1 ? false : v); }
setQuick(st.quick !== false); setQuickAmt(st.quickAmt == null ? null : st.quickAmt); { const nm = st.nearMode; setDrift(st.drift !== false); if (nm) TRI.near.set(nm); TRI.angle.set(TRI.angle.get()); triSync(); }
{ const o = Bird.touch; Bird.touch = (x, y) => { const n = FL.length; if (n < 2) return o(x, y); const u = (x + 1) / 2, i = Math.max(0, Math.min(n - 1, Math.floor(u * n))); (i ? FL[i].touch : o)((u * n - i - 0.5) * 2, y); }; }
function slotFor(i) {
  let sl = st.slots[i - 1];
  if (!sl || !sl.spec) { const d = FL_DEF[i - 1], pr = Bird.PRESETS.find(b => b.id === d.bird) || Bird.PRESETS[i % Bird.PRESETS.length]; sl = st.slots[i - 1] = {bird: pr.id, cere: i === 1 ? CERE0 : '#d6a391', edited: false}; sl.spec = Object.assign({}, pr, {cere: sl.cere, wear: d.wear}); }
  return sl;
}
// Each of the three birds can be on or off (st.bon). The birds on the branch (FL) are the ones that are on, in order, so one or two birds left
// alone sit nearer the middle and are drawn bigger, exactly as a group of that size always was.
function bon() { if (!Array.isArray(st.bon) || st.bon.length !== 3) st.bon = [0, 1, 2].map(i => i < (st.count || 1)); if (!st.bon.some(Boolean)) st.bon[0] = true; return st.bon; }
function onIdx() { return bon().map((v, i) => v ? i : -1).filter(i => i >= 0); }
function slotSpec(k) { const t = k ? slotFor(k) : st; return t.spec || Object.assign({}, allBirds().find(b => b.id === t.bird) || Bird.PRESETS[0], {cere: t.cere}); }
function applyBirds(quiet) { const A = onIdx(); setFlock(A.length, true); FL.forEach((b, j) => b.setSpec(slotSpec(A[j]))); editBird(Math.max(0, FL.indexOf(EB))); if (!quiet) save(); }
// Solo is one bird (Bird 1) with the group's switches kept for later; Group is whichever of the three are switched on
function setSolo1(on) { on = !!on; if (on === !!st.solo) return; if (on) { st.bonG = bon().slice(); st.bon = [true, false, false]; } else st.bon = Array.isArray(st.bonG) && st.bonG.length === 3 && st.bonG.some(Boolean) ? st.bonG.slice() : [true, true, false]; st.solo = on; applyBirds(); }
// Talk and Stats are short pages chosen in the page menu, not long scrolls (Kyle, 2026-12-13): [key, name, menu group]
const MORE_SECS = [['talk', 'Talk'], ['stats', 'Stats'], ['req', 'Request']];   // Talk and Stats are one page each (Kyle, 2026-12-14: no separate menus for their parts)
function birdSecs() { return (st.solo ? [['b1', 'Bird']] : [['grp', 'Group'], ...onIdx().map(i => ['b' + (i + 1), 'Bird ' + (i + 1)])]).concat(MORE_SECS); }   // Solo has no Group page; Duet and Trio list Group and their birds
// Solo, Duet or Trio: one bird, or a group of exactly two or three (birds are added from the first free place and taken from the last)
function setCount(n) { if (n < 2) { setSolo1(true); return; } if (st.solo) setSolo1(false); const B = bon(); for (let i = 0; i < 3 && onIdx().length < n; i++) B[i] = true; for (let i = 2; i >= 0 && onIdx().length > n; i--) B[i] = false; applyBirds(); }
function editBird(i) {
  i = Math.max(0, Math.min(FL.length - 1, i | 0)); EB = FL[i]; { const k = castBack ? i : (onIdx()[i] == null ? i : onIdx()[i]); es = k ? slotFor(k) : st; }
  $('#flockCur').value = String(i); fillControls(EB.getSpec()); const mine = st.birds.find(b => b.id === es.bird && !es.edited); $('#birdName').value = mine ? mine.name : ''; renderBirds();
}
function setFlock(n, quiet) {
  n = Math.max(1, Math.min(3, n | 0)) || 1; st.count = n;
  while (FL.length < n) {
    const i = FL.length, cv = document.createElement('canvas'), b = Bird.make(); cv.className = 'xbird'; cv.setAttribute('aria-hidden', 'true'); (FL.length > 1 ? FL[FL.length - 1].cv : $('#stage')).after(cv);
    b.cv = cv; b.init(cv, {getEnv: () => 0, spec: slotFor(i).spec, angle: st.angle, lively: st.lively, near: 0, drift: false, overlay: true}); FL.push(b); b.setLens(st.lens || 0); b.setQuick(st.quick !== false); b.setQuickAmt(st.quickAmt == null ? null : st.quickAmt);
    if (awake && !napping) b.setAsleep(false); b.setVisible(st.show !== false && $('#stage').style.visibility !== 'hidden');
  }
  while (FL.length > n) { const b = FL.pop(); b.setVisible(false); b.cv.remove(); }
  FL.forEach((b, i) => b.setPlace(i, n, FL));
  for (const b of FL.slice(1)) b.cv.style.visibility = $('#stage').style.visibility;
  document.body.classList.toggle('flock2', n === 2); document.body.classList.toggle('flock3', n === 3);
  Bird.setNear(st.near); Bird.setDrift(st.drift !== false); $('#near').disabled = $('#drift').disabled = n > 1; nearSide();
  $('#flockN').value = String(n); $('#flockCurBox').hidden = n < 2;
  $('#flockCur').innerHTML = ''; for (let i = 0; i < n; i++) { const o = document.createElement('option'); o.value = String(i); o.textContent = 'Bird ' + (i + 1) + (n === 2 ? [' (left)', ' (right)'][i] : [' (left)', ' (middle)', ' (right)'][i]); $('#flockCur').append(o); }
  editBird(Math.min(FL.indexOf(EB) < 0 ? 0 : FL.indexOf(EB), n - 1)); renderWho(); if (!quiet) save();
}
// Which bird the movement buttons move: all of them, or one you pick. (Sounds always come from one bird.)
function doMove(k) {
  const n = FL.length, w = n > 1 && st.who !== 'all' && +st.who < n ? +st.who : -1;
  (w < 0 ? FL : [FL[w]]).forEach((b, i) => setTimeout(() => { if (k === 'notice') (b === Bird ? noticeOne : b.notice)(); else b.actNow(k); }, i * (120 + Math.random() * 260)));
}
function renderWho() {
  const n = FL.length, names = n === 2 ? ['Left', 'Right'] : ['Left', 'Middle', 'Right']; if (st.who === undefined || (st.who !== 'all' && +st.who >= n)) st.who = 'all';
  for (const box of [$('#whoSide'), $('#whoRow')]) {
    if (!box) continue; box.hidden = n < 2; box.innerHTML = ''; if (n < 2) continue;
    if (box.id === 'whoRow') { const t = document.createElement('span'); t.textContent = 'These buttons move:'; box.append(t); }
    for (const [label, v] of [['All birds', 'all'], ...names.slice(0, n).map((x, i) => [x, String(i)])]) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = box.id === 'whoSide' && v === 'all' ? 'All' : label; b.className = (box.id === 'whoRow' ? 'btn ' : '') + (String(st.who) === v ? 'on' : ''); b.setAttribute('aria-pressed', String(String(st.who) === v));
      b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); st.who = v; renderWho(); save(); if (v !== 'all' && awake) FL[+v].actNow('bob'); }); box.append(b);   // the chosen bird bobs, so you see which one it is
    }
  }
}
// A group is the whole set on screen: how many birds, and each one's look and outfit. Saved on this device, like single birds.
if (!Array.isArray(st.flocks)) st.flocks = [];
function renderFlocks() {
  const box = $('#flockPick'); box.innerHTML = ''; const o0 = document.createElement('option'); o0.value = ''; o0.textContent = st.flocks.length ? 'Choose a saved group' : 'None saved yet'; o0.disabled = st.flocks.length > 0; box.append(o0);
  for (const f of st.flocks) { const o = document.createElement('option'); o.value = f.id; o.textContent = f.name + ' (' + f.birds.length + (f.birds.length > 1 ? ' birds)' : ' bird)'); box.append(o); }
  const here = st.flocks.some(f => f.id === st.flock); if (0) { for (const [v, tx] of [['__new', '＋ Save as a new group'], ['__del', '✕ Delete this group']]) { const o = document.createElement('option'); o.value = v; o.textContent = tx; box.append(o); } }
  box.value = here ? st.flock : ''; box.disabled = !st.flocks.length; box.classList.toggle('on', here); $('#delFlock').hidden = !here;
}
function loadFlock(id) {
  const f = st.flocks.find(x => x.id === id); if (!f) return; const c = x => JSON.parse(JSON.stringify(x));
  f.birds.forEach((b, i) => { const t = i ? (st.slots[i - 1] = {}) : st; t.bird = b.bird; t.spec = c(b.spec); t.cere = b.cere || b.spec.cere || CERE0; t.edited = !!b.edited; if (FL[i]) FL[i].setSpec(t.spec); });
  st.flock = id; EB = Bird; es = st; st.solo = false; st.bon = [0, 1, 2].map(i => i < f.birds.length); setFlock(f.birds.length, true); FL.forEach((b, i) => { if (i) b.setSpec(st.slots[i - 1].spec); }); $('#flockName').value = f.name; renderFlocks(); save();
}
$('#flockPick').onchange = e => { const v = e.target.value; if (v === '__del') { $('#delFlock').click(); toast('Group deleted'); } else if (v === '__new') { st.flock = ''; $('#flockName').value = ''; renderFlocks(); $('#saveFlock').click(); } else if (v) { loadFlock(v); sheetKey = ''; if (topic === 'bird') setSheet('bird', 'grp'); } };
$('#saveFlock').onclick = () => {
  const A = onIdx(), name = $('#flockName').value.trim() || FL.map(b => b.getSpec().name || 'Bird').join(' + ').slice(0, 26) || 'My group ' + (st.flocks.length + 1), birds = FL.map((b, i) => { const k = A[i] == null ? i : A[i], t = k ? slotFor(k) : st; return {bird: t.bird, spec: b.getSpec(), cere: t.cere, edited: !!t.edited}; });
  const same = st.flocks.find(f => f.name === name) || (!$('#flockName').value.trim() && st.flocks.find(f => f.id === st.flock)), f = same || {id: 'fl' + Date.now().toString(36), name}; f.birds = JSON.parse(JSON.stringify(birds)); if (!same) st.flocks.push(f); if (st.flocks.length > 12) st.flocks.shift();
  st.flock = f.id; renderFlocks(); save(); toast(name + ' saved');
};
$('#delFlock').onclick = () => { st.flocks = st.flocks.filter(f => f.id !== st.flock); st.flock = ''; $('#flockName').value = ''; renderFlocks(); save(); };
renderFlocks();
// Flying off together: one after another, each at its own angle and back within a moment, so the branch is never left bare for long.
// ----- musical acts: casts of one to three performers, read from data (src/acts.json, or a file the person imports) -----
// Performers are budgies, except where a bird_mesh names another kind (potoo_common: Antonio Potootti, 2026-12-18). A performer's "bird_mesh" picks its colouring, its wearables are looked up by id, its "anim_profile" is a way of moving
// and its "voice_role" says which part of a song's cue sheet it sings.
const ACT_SLOTS = ['left', 'left_mid', 'center', 'right_mid', 'right'];
const MESH = {
  budgie_grey: {body: '#97a1ab', face: '#f7f7f3', cheek: '#69788a', tail: '#30343c'}, budgie_blue: {body: '#45bfe6', face: '#f7f7f3', cheek: '#5a4fd0'}, budgie_green: {body: '#6cc83f', face: '#f6e254', cheek: '#5b52cc', cere: '#5b86d8'},
  budgie_yellow: {body: '#f5dc48', face: '#f8e65c', cheek: '#f3f1ea', markAmt: 0.06, tail: '#f4eccb'}, budgie_white: {body: '#f3f3ee', face: '#fbfbf8', cheek: '#f0f0f4', markAmt: 0, tail: '#f4f2ea'},
  cockatiel_yellow: {body: '#f2e08a', face: '#f8e65c', cheek: '#f08a3c', markAmt: 0.1}, cockatiel_grey: {body: '#8d949c', face: '#f3e36a', cheek: '#f08a3c'}, cockatiel_white: {body: '#f3f3ee', face: '#fbf6d8', cheek: '#f2a25a', markAmt: 0, tail: '#f4f2ea'},
  finch_house: {body: '#a08a78', face: '#c8463c', cheek: '#b23a34', markAmt: 0.7},
  macaw_scarlet: {body: '#d8372c', face: '#f6efe6', cheek: '#f2c230', tail: '#2f5fc8'}, macaw_blue_gold: {body: '#2f86d8', face: '#f4c22e', cheek: '#1d2a3a'}, macaw_military: {body: '#5f9e3a', face: '#d8402e', cheek: '#2f86d8'},
  pigeon_city: {body: '#8f9aa6', face: '#7d8894', cheek: '#7a5ac0'}, pigeon_crested: {body: '#e9e4ee', face: '#f7f4fa', cheek: '#b79ad8', markAmt: 0.3}, pigeon_dark: {body: '#454c58', face: '#5a6270', cheek: '#3a8a70'},
  duck_mallard: {body: '#9a8468', face: '#1f7a4a', cheek: '#f2f2ee'}, duckling_yellow: {body: '#f7df5a', face: '#fbe97a', cheek: '#f6c84a', markAmt: 0, tail: '#f4eccb'}, duck_pekin: {body: '#f6f5ef', face: '#fbfbf6', cheek: '#f2f0e8', cere: '#f09a3a', markAmt: 0, tail: '#f4f2ea'},
  sparrow_house: {body: '#a57a52', face: '#b9b2a6', cheek: '#3a2f2a'}, sparrow_song: {body: '#b08c62', face: '#efe6d2', cheek: '#6a4a34'}, sparrow_english: {body: '#96704c', face: '#c9c0b2', cheek: '#2e2622'},
  lovebird_silver: {body: '#b9c0c8', face: '#dfe4ea', cheek: '#8e97a6', markAmt: 0.3}, lovebird_gold: {body: '#e0b23a', face: '#f2cf5c', cheek: '#c98a1e', markAmt: 0.3},
  goldfinch_yellow: {body: '#f2cf2e', face: '#f7dc48', cheek: '#2a2622'}, songbird_white: {body: '#f7f7f4', face: '#fdfdfb', cheek: '#e9e9f0', markAmt: 0, tail: '#f4f2ea'},
  potoo_common: (({id, name, ...look}) => look)(Bird.PRESETS.find(p => p.type === 'potoo') || {})};   // the whole bird: its own shape, not a budgie in potoo colours
const MESH_WORDS = [['potoo', 'potoo_common'], ['grey', 'budgie_grey'], ['gray', 'budgie_grey'], ['silver', 'lovebird_silver'], ['gold', 'lovebird_gold'], ['yellow', 'budgie_yellow'], ['white', 'budgie_white'], ['green', 'budgie_green'], ['red', 'macaw_scarlet'], ['scarlet', 'macaw_scarlet'], ['dark', 'pigeon_dark'], ['black', 'pigeon_dark'], ['brown', 'sparrow_house'], ['blue', 'budgie_blue']];
const PREFAB = {hat_fedora_grey: 'fedora_grey', hat_fedora_black: 'fedora_black', hat_fedora: 'fedora', neck_gold_chain: 'chain', eyes_sunglasses_gold: 'shades', eyes_sunglasses: 'shades', hat_crown: 'crown', hat_party: 'party', hat_witch: 'witch',
  hat_visor_blue: 'visor_blue', hat_beanie_grunge: 'beanie', hat_beanie: 'beanie', neck_choker: 'choker', hat_cap_red: 'cap_red', neck_silver_chain: 'chain_silver', hat_flower_crown: 'flowers', neck_scarf: 'scarf', hat_bandana: 'bandana', hat_top_velvet: 'tophat',
  neck_lace_scarf: 'scarf_lace', hat_mini_top_crooked: 'minitop', neck_plaid_collar: 'collar_plaid', neck_collar_plaid: 'collar_plaid', neck_scarf_floral: 'scarf_floral', neck_pearls: 'pearls', neck_disco_purple: 'collar_purple', neck_disco_green: 'collar_green',
  hat_afro_small_dark: 'afro', hat_afro_large: 'afro_big', hat_afro_small_green: 'afro_green', neck_bow_tie: 'bowtie', hat_helmet_silver: 'helmet_silver', hat_helmet_gold: 'helmet_gold', neck_tie_silver: 'tie_silver', neck_tie_gold: 'bowtie_gold', hat_fuzz_fro: 'fro_wild', hat_glitter_bow: 'bow',
  chest_guitar: 'gstrap', chest_guitar_small: 'gstrap', chest_guitar_acoustic: 'gstrap', chest_vest: 'vest', chest_vest_tweed: 'vest', chest_jacket: 'denim', chest_jacket_leather: 'denim', eyes_glasses_wire: 'wire_amber'};   // catalog v2 items stand in for the act sheets' guitars, vests, jackets and wire glasses
const PROFILES = {
  steady_rhythm_keeper: {amp: 0.8, sway: 0.6}, hype_frontman: {amp: 1.25, bob: 1.4, lean: 5, puff: 0.2, jaw: 1.15}, animated_wingman: {amp: 1.15, bob: 1.2, hop: 0.6},
  heartthrob_smooth: {amp: 0.9, sway: 1.5, bob: 0.6, wing: 0.18}, soulful_bad_boy: {amp: 0.9, rate: 0.5, lag: 0.3, sway: 1.3, lids: 0.65}, energetic_pop: {amp: 1.3, sway: 1.4, wing: 0.3, jaw: 1.2},
  soulful_swayer: {amp: 0.7, rate: 0.5, loose: 1, bob: 0.3, sway: 1.4, lids: 0.7}, frantic_strummer: {amp: 1.3, bob: 1.5, lean: 7, wing: 0.22}, mystic_swirler: {amp: 0.95, rate: 0.5, sway: 1.7, bob: 0.4, wing: 0.5, loose: 0.5},
  chaotic_drummer: {amp: 1.4, bob: 1.6, puff: 0.25, hop: 0.5}, bouncy_boy_next_door: {amp: 1.1, bob: 1.3}, charismatic_star: {amp: 1.3, sway: 1.3, wing: 0.4, hop: 0.7}, cool_mysterious: {amp: 0.7, rate: 0.5, bob: 0.5, up: 4},
  smooth_groover: {amp: 0.95, sway: 1.5, bob: 0.6, wing: 0.14}, electric_rapid: {amp: 1.4, bob: 1.3, hop: 1.2, wing: 0.35, jaw: 1.3}, backbeat_rocker: {amp: 1, rate: 0.5, wing: 0.45},
  intense_player: {amp: 0.8, bob: 1.4, lean: 12}, deadpan_singer: {amp: 0.45, rate: 0.5, bob: 0.6, lean: -4}, robotic_dapper: {amp: 1, snap: 1, sway: 0.5}, groovy_synth: {amp: 1.05, bob: 1.4},
  grounded_bower: {amp: 0.85, rate: 0.5, bob: 1.5, lean: 4}, high_harmony_leanback: {amp: 0.8, rate: 0.5, lean: -7, up: 8, lids: 0.6, sway: 1.2}, theatrical_soloist: {amp: 1.3, sway: 1.3, wing: 0.5, lean: 3, hop: 0.5}};
const PROFILE_ALIAS = {steady_rhythm_kepper: 'steady_rhythm_keeper', soulful_nella: 'soulful_swayer'};
const ROLE = {lead: 'C', harmony_1: 'L', harmony_2: 'R'};
const profOf = id => { const k = String(id || '').toLowerCase(); return PROFILES[PROFILE_ALIAS[k] || k] || {}; };
function meshLook(m) { const k = String(m || '').toLowerCase(); if (MESH[k]) return MESH[k]; for (const [w, id] of MESH_WORDS) if (k.includes(w)) return MESH[id]; return MESH.budgie_blue; }
// take acts as written by someone else and keep only what the app understands, in safe shapes
function cleanActs(data) {
  const str = (v, n) => String(v == null ? '' : v).replace(/[<>]/g, '').slice(0, n || 40), id = v => str(v, 40).toLowerCase().replace(/[^a-z0-9_]+/g, '_'), hexc = v => /^#[0-9a-f]{6}$/i.test(v || '') ? v : '', out = [];
  for (const a of (data && Array.isArray(data.acts) ? data.acts : Array.isArray(data) ? data : []).slice(0, 60)) {
    if (!a || !Array.isArray(a.performers)) continue; const ps = [];
    for (const q of a.performers.slice(0, 3)) { if (!q) continue; const c = q.colors || {}, col = {}; for (const k of ['body', 'face', 'cheek', 'cere', 'tail']) if (hexc(c[k])) col[k] = c[k];
      ps.push(Object.assign({slot: ACT_SLOTS.includes(q.slot) ? q.slot : 'center', performer_id: id(q.performer_id), name: str(q.name || q.display_name || q.performer_id, 24), bird_mesh: id(q.bird_mesh), wearables: (Array.isArray(q.wearables) ? q.wearables : []).slice(0, 4).map(w => ({attach_bone: id(w && w.attach_bone), prefab_id: id(w && w.prefab_id)})), anim_profile: id(q.anim_profile), voice_role: id(q.voice_role)}, Object.keys(col).length ? {colors: col} : {})); }
    if (ps.length && id(a.act_id)) out.push(Object.assign({act_id: id(a.act_id), display_name: str(a.display_name || a.act_id, 32), performer_count: ps.length, performers: ps}, a.song ? {song: id(a.song)} : {}));
  }
  return out;
}
let ACTS_BUILTIN = [], ACTS_HIDDEN = new Set(); try { const d = JSON.parse($('#actsData').textContent); ACTS_BUILTIN = cleanActs(d); ACTS_HIDDEN = new Set(Array.isArray(d.hidden) ? d.hidden : []); } catch (e) {}   // hidden: acts held back for now (see acts.json launch)
if (!Array.isArray(st.acts)) st.acts = [];
const allActs = () => { const m = new Map(); for (const a of ACTS_BUILTIN) m.set(a.act_id, a); for (const a of st.acts) if (!ACTS_HIDDEN.has(a.act_id)) m.set(a.act_id, Object.assign({}, a, a.song || !m.get(a.act_id) ? {} : {song: m.get(a.act_id).song})); return [...m.values()]; };
const wearFor = q => q.wearables.map(w => PREFAB[w.prefab_id] || (Bird.WEARS.some(x => x[0] === w.prefab_id) ? w.prefab_id : '')).filter(Boolean);
const missingWear = acts => [...new Set([].concat(...acts.map(a => [].concat(...a.performers.map(q => q.wearables.map(w => w.prefab_id).filter(p => !PREFAB[p] && !Bird.WEARS.some(x => x[0] === p)))))))];
// the settings for each bird of an act, left to right
function actSpecs(act) { return act.performers.slice().sort((a, b) => ACT_SLOTS.indexOf(a.slot) - ACT_SLOTS.indexOf(b.slot)).map(q => Object.assign({}, Bird.DEFAULT, meshLook(q.bird_mesh), q.colors || {}, {name: q.name, wear: wearFor(q).join('+'), prof: q.anim_profile, role: q.voice_role, pid: q.performer_id})); }
const sameCast = specs => FL.length === specs.length && FL.every((b, i) => { const s = b.getSpec(); return ['type', 'body', 'face', 'cheek', 'wear', 'prof'].every(k => (s[k] || '') === (specs[i][k] || '')); });
let staging = false, castBack = null, pendingPlay = false;
// put these birds on the branch without touching the person's own saved birds; any extra ones fly in
function applyCast(specs) {
  const keep = st.count, was = FL.length, n = specs.length; setFlock(n, true); st.count = keep;
  FL.forEach((b, i) => { b.setSpec(specs[i]); if (i >= was) { const dir = i < (n - 1) / 2 ? -1 : 1; b.flyOff({enter: true, dir, back: dir, away: 2 + (i - was) * 0.3}); } });
}
// everyone on the branch flies off, the stage picture comes or goes over the empty branch, and the other birds fly in
function swapBirds(specs, sceneOn, done) {
  const n = FL.length, mid = (n - 1) / 2; staging = true; songBtns();
  FL.forEach((b, i) => { const dir = n < 2 || i === mid ? (Math.random() < 0.5 ? -1 : 1) : i < mid ? -1 : 1; setTimeout(() => b.flyOff({dir, back: dir, away: 3.3 + Math.random() * 0.4, rise: 0.75 + Math.random() * 0.55, xk: 0.65 + Math.random() * 0.6}), i * 380 + Math.random() * 140); });
  setTimeout(() => { Bird.setScene(STAGE_PIC, sceneOn); applyCast(specs); }, 2400);
  setTimeout(() => { staging = false; songBtns(); if (done) done(); if (pendingPlay) { pendingPlay = false; if (!song && !staging) playSong(); } }, 7500);
}
// the end of a song: a visiting cast leaves and the person's own birds come home; otherwise the birds on the branch just fly a lap
function finale() { if (castBack) { const u = castBack; castBack = null; swapBirds(u, false); } else flyAll(true); }
// make an act the person's own birds on the branch
function loadAct(id) {
  const act = allActs().find(a => a.act_id === id); if (!act || staging || song) return; const specs = actSpecs(act);
  specs.forEach((sp, i) => { const t = i ? (st.slots[i - 1] = {}) : st; t.bird = 'sky'; t.spec = sp; t.cere = sp.cere; t.edited = true; if (FL[i]) FL[i].setSpec(sp); });
  st.flock = ''; EB = Bird; es = st; st.solo = specs.length < 2; st.bon = [0, 1, 2].map(i => i < specs.length); setFlock(specs.length, true); FL.forEach((b, i) => { if (i) b.setSpec(st.slots[i - 1].spec); }); renderFlocks(); renderBirds(); save();
  const miss = missingWear([act]); toast(act.display_name + ' is on the branch' + (miss.length ? '. ' + miss.length + ' of its wearables are not made yet' : ''));
}
function renderActs() { const box = $('#actPick'); box.innerHTML = ''; const o0 = document.createElement('option'); o0.value = ''; o0.textContent = 'Choose an act'; box.append(o0);
  for (const a of allActs()) { const o = document.createElement('option'); o.value = a.act_id; o.textContent = a.display_name + ' (' + a.performers.length + ')' + (a.song ? ' ♪' : ''); box.append(o); } box.value = ''; }
function flyAll(finale) {                                     // finale: the end of a song. The birds stay away long enough for the stage picture to fade before they come back
  const n = FL.length, mid = (n - 1) / 2; if (finale) setTimeout(() => Bird.setScene(STAGE_PIC, false), 1500);
  FL.forEach((b, i) => { const dir = n < 2 || i === mid ? (Math.random() < 0.5 ? -1 : 1) : i < mid ? -1 : 1; setTimeout(() => b.flyOff({dir, back: dir, away: finale ? 3 + Math.random() * 0.5 : n < 2 ? 1.6 : 0.35 + Math.random() * 0.6, rise: 0.75 + Math.random() * 0.55, xk: 0.65 + Math.random() * 0.6}), i * 380 + Math.random() * 140); });
}
// Company: now and then one bird turns to look at a neighbour.
setInterval(() => { const n = FL.length; if (n < 2 || !awake || song || !lifeDraw || Math.random() < 0.45) return; const i = Math.floor(Math.random() * n), j = i === 0 ? 1 : i === n - 1 ? n - 2 : i + (Math.random() < 0.5 ? -1 : 1); FL[i].glance((j > i ? 1 : -1) * (48 + Math.random() * 24)); if (Math.random() < 0.4) setTimeout(() => FL[j].glance((i > j ? 1 : -1) * (40 + Math.random() * 24)), 500 + Math.random() * 700); }, 4200);
// ---------- the song: a short groove the birds dance to ----------
// An original slow-jam instrumental made here from plain tones (drums, bass, electric piano, a small lead line); no bird voice is involved.
// The birds read the beat from the same clock the music is scheduled on, so the dancing stays in time. At the last chord they all fly off.
const SONG = {bpm: 88, intro: 4, beats: 40};
let song = null;
// the bar under the bird: what is playing (an act's song or the radio), and where in it we are
function songBar() {
  const sk = $('#songSeek'); if (!sk) return; const playing = !!(song && song.el) || !!(radio && radio.el && radio.el.getAttribute('src')), on = playing || document.body.classList.contains('mode-radio') || document.body.classList.contains('radio-peek');   // in Radio the progress bar always shows, also before the first song
  document.body.classList.toggle('song-on', on); sk.hidden = !on; const nm = sk.querySelector('.now'); if (!nm) return;
  let txt = ''; if (song && song.el) { txt = '🎵 ' + (song.title || 'Song'); }
  else if (radio && radio.last) { const tr = radioTrack(radio.last); txt = '📻 ' + (tr ? tr.title : '') + ' · ' + stationFor(radio.last).name; }
  if (!txt && on) txt = '📻 Radio';
  if (nm.textContent !== txt) nm.textContent = txt;
}
function songBtns() { for (const b of [$('#songBtn'), $('#songSideBtn')]) if (b) { b.textContent = staging ? (song || castBack ? 'Getting ready' : 'Play song') : song ? 'Stop song' : 'Play song'; b.classList.toggle('on', !!song || staging); } const a = $('#shufAct'), al = $('#shufAll'), se = $('#songAct'); if (a) { a.hidden = !st.act; a.classList.toggle('on', !!shuf && !!shuf.act && shuf.act === st.act); al.classList.toggle('on', !!shuf && !shuf.act); se.textContent = ((allActs().find(x => x.act_id === st.act) || {}).display_name || 'All performers') + ' ▾'; } songBar(); }
const ROOFTOP = 'songs/rooftop-stage.jpg'; let STAGE_PIC = ROOFTOP;       // the backdrop of the song now playing
// keep: another song follows at once, so the stage stays up (it fades straight into the next one) and the act is not sent home
function stopSong(fly, keep) {
  if (!song) return; if (!fly) shuf = null; if ((!castBack || fly) && !keep) Bird.setScene(STAGE_PIC, false); const s = song; song = null; clearTimeout(s.timer); clearInterval(s.capT); if (s.mvT) { clearInterval(s.mvT); for (const b of FL) b.setSing(null); } if (s.el) { try { s.el.pause(); } catch (e) {} } if (s.title) { setCap(awake ? (quietNow() ? 'Quiet hours' : 'Listening') : 'Dozing'); setStatus(); }
  if (s.bus) try { s.bus.gain.cancelScheduledValues(ctx.currentTime); s.bus.gain.setTargetAtTime(0, ctx.currentTime, 0.05); setTimeout(() => { try { s.bus.disconnect(); } catch (e) {} }, 600); } catch (e) {}
  if (!fly) { for (const b of FL) b.stopDance(); if (castBack) finale(); }
  songBtns();
}
// one song gives way to the next: the music stops, but the act stays on the branch on its stage. If the next song is the same act's it simply
// carries on; if it is another act's, this one flies off, the stage fades into the next one and the new act flies in. Nobody goes home in between
function cutSong() { const keep = shuf; stopSong(true, true); shuf = keep; for (const b of FL) b.stopDance(); }
function playSong(from, staged) {
  if (staging) return;
  if (radio) stopRadio();                                       // a performance takes over from the radio
  if (song) { stopSong(); return; }
  ensureAudio(); if (!awake) { Promise.resolve(wake()).then(() => { if (awake && !song) playSong(from, staged); else if (!awake) toast('Wake Perchy first'); }).catch(() => toast('Wake Perchy first')); return; }
  // a song that belongs to an act is performed by that act: if other birds are on the branch they fly off, the stage fades in and the act flies in
  if (!staged) STAGE_PIC = (TRACKS[st.song || 'perch'] && TRACKS[st.song || 'perch'].pic) || ROOFTOP;
  if (!staged) { const sid = st.song || 'perch', act = allActs().find(a => a.song === sid || (TRACKS[sid] && TRACKS[sid].act === a.act_id)), specs = act && actSpecs(act); if (specs && !sameCast(specs)) { if (!castBack) castBack = FL.map(b => b.getSpec()); swapBirds(specs, true, () => { if (awake) playSong(from, true); else finale(); }); return; } }
  Bird.setScene(STAGE_PIC, true);                             // the rooftop stage fades in for the song and out again after it
  if (TRACKS[st.song || 'perch']) { playTrack(TRACKS[st.song || 'perch'], from); return; }
  const spb = 60 / SONG.bpm, t0 = ctx.currentTime + 0.3, bus = ctx.createGain(), T = b => t0 + b * spb, N = m => 440 * Math.pow(2, (m - 69) / 12);
  bus.gain.value = 0.55; bus.connect(master);
  const nb = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  const env = (g, t, a, peak, d, sus, hold, rel) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak * sus), t + a + d); g.gain.setValueAtTime(Math.max(0.0002, peak * sus), t + Math.max(a + d, hold)); g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(a + d, hold) + rel); return t + Math.max(a + d, hold) + rel + 0.05; };
  const noiseHit = (t, type, f, q, peak, dec) => { const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = nb; fl.type = type; fl.frequency.value = f; fl.Q.value = q; s.connect(fl); fl.connect(g); g.connect(bus); g.gain.setValueAtTime(peak, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dec); s.start(t, Math.random() * 0.5); s.stop(t + dec + 0.05); };
  const kick = t => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(46, t + 0.11); g.gain.setValueAtTime(0.95, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32); o.connect(g); g.connect(bus); o.start(t); o.stop(t + 0.36); };
  const snare = (t, v = 1) => { noiseHit(t, 'bandpass', 1900, 0.8, 0.5 * v, 0.17); noiseHit(t + 0.012, 'highpass', 5200, 0.5, 0.2 * v, 0.1); const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(210, t); o.frequency.exponentialRampToValueAtTime(150, t + 0.08); g.gain.setValueAtTime(0.3 * v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1); o.connect(g); g.connect(bus); o.start(t); o.stop(t + 0.13); };
  const hat = (t, v, open) => noiseHit(t, 'highpass', 8200, 0.6, 0.16 * v, open ? 0.22 : 0.045);
  const snap = t => { noiseHit(t, 'bandpass', 2600, 2.5, 0.42, 0.06); noiseHit(t + 0.018, 'bandpass', 1500, 1.5, 0.2, 0.09); };
  const bass = (t, m, len) => { const o = ctx.createOscillator(), o2 = ctx.createOscillator(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = 'triangle'; o2.type = 'sine'; o.frequency.value = N(m); o2.frequency.value = N(m); fl.type = 'lowpass'; fl.frequency.setValueAtTime(700, t); fl.frequency.exponentialRampToValueAtTime(260, t + 0.25); o.connect(fl); o2.connect(fl); fl.connect(g); g.connect(bus); const e = env(g, t, 0.012, 0.5, 0.12, 0.75, len * spb, 0.09); o.start(t); o2.start(t); o.stop(e); o2.stop(e); };
  // an electric piano: a sine rung by a second sine that fades fast, which gives the soft bell at the start of each note
  const key = (t, m, len, v = 1) => { const c = ctx.createOscillator(), md = ctx.createOscillator(), mg = ctx.createGain(), g = ctx.createGain(), f = N(m); c.frequency.value = f; md.frequency.value = f * 2; mg.gain.setValueAtTime(f * 1.6 * v, t); mg.gain.exponentialRampToValueAtTime(f * 0.12, t + 0.35); md.connect(mg); mg.connect(c.frequency); c.detune.value = (Math.random() - 0.5) * 8; c.connect(g); g.connect(keys); const e = env(g, t, 0.006, 0.17 * v, 0.5, 0.45, len * spb, 0.35); c.start(t); md.start(t); c.stop(e); md.stop(e); };
  const keys = ctx.createGain(), trem = ctx.createOscillator(), tg = ctx.createGain(), klp = ctx.createBiquadFilter(); klp.type = 'lowpass'; klp.frequency.value = 3200; trem.frequency.value = 4.6; tg.gain.value = 0.16; trem.connect(tg); tg.connect(keys.gain); keys.connect(klp); klp.connect(bus); trem.start(t0); trem.stop(T(SONG.beats + 6));
  const CH = [[38, [53, 57, 60, 64]], [43, [53, 57, 59, 64]], [36, [52, 55, 59, 62]], [33, [55, 61, 65, 68]]];      // Dm9, G13, Cmaj9, A7 with a sharp five
  const LEAD = [[0.5, 69, 0.5], [1, 72, 0.5], [1.5, 74, 1.2], [3, 77, 0.7], [3.75, 76, 0.5], [4.5, 74, 1.3], [6, 72, 0.5], [6.5, 69, 1.3], [8.5, 67, 0.5], [9, 71, 0.5], [9.5, 74, 1.2], [11, 76, 0.9], [12, 77, 0.7], [12.75, 76, 0.7], [13.5, 73, 2]];
  const sw = 0.07;                                              // the late sixteenths drag a little, which is where the lazy feel comes from
  for (const v of CH[0][1]) key(T(0), v, 3.6, 0.9); bass(T(0), 38, 3); snap(T(1)); snap(T(3)); for (const b of [3, 3.5, 3.75]) hat(T(b), 0.8);
  for (let bar = 1; bar <= 8; bar++) {
    const b0 = bar * 4, [root, ch] = CH[(bar - 1) % 4], second = bar > 4;
    for (const b of [0, 1.75, 2.5]) kick(T(b0 + b + (b % 0.5 ? sw : 0))); snare(T(b0 + 1)); snare(T(b0 + 3)); if (second) snare(T(b0 + 3.75 + sw), 0.35);
    for (let i = 0; i < 8; i++) { hat(T(b0 + i * 0.5), i % 2 ? 0.55 : 0.9, second && i === 7); if (i % 2) hat(T(b0 + i * 0.5 + 0.25 + sw), 0.3); }
    bass(T(b0), root, 1.3); bass(T(b0 + 1.75 + sw), root, 0.6); bass(T(b0 + 2.5), root + 12, 0.45); bass(T(b0 + 3.5), root + (bar % 4 === 0 ? 1 : 7), 0.45);
    for (const v of ch) { key(T(b0), v, 1.4); key(T(b0 + 1.5), v, 0.8, 0.75); key(T(b0 + 2.75 + sw), v, 1, 0.6); }
  }
  for (const rep of [0, 1]) for (const [b, m, l] of LEAD) key(T(4 + rep * 16 + b), m + 12 * 0, l, rep ? 1.25 : 1.05), rep && key(T(4 + rep * 16 + b), m + 12, l, 0.45);
  { const b0 = 36; for (const v of CH[0][1]) key(T(b0), v, 2.6); bass(T(b0), 38, 2.2); kick(T(b0)); snare(T(b0 + 1)); kick(T(b0 + 1.75 + sw)); for (let i = 0; i < 4; i++) hat(T(b0 + i * 0.5), 0.8);
    for (const [b, v] of [[2, 0.5], [2.5, 0.6], [2.75, 0.7], [3, 0.8], [3.25, 0.85], [3.5, 0.95], [3.75, 1]]) snare(T(b0 + b), v);            // a roll into the last chord
    kick(T(40)); hat(T(40), 1, true); bass(T(40), 38, 4); for (const v of [50, 57, 60, 64, 69, 76]) key(T(40), v, 5, 1.1); }
  const secs = SONG.beats * spb + 0.3, lat = (ctx.outputLatency || ctx.baseLatency || 0);
  const beat = () => (ctx.currentTime - lat - t0) / spb;
  FL.forEach((b, i) => b.dance({beat, secs: secs + 1, seed: 11 + i * 17 + Math.floor(Math.random() * 1000), pf: profOf(b.getSpec().prof), amp: [1, 0.9, 1.1][i], lag: 0.1 - i * 0.015, intro: SONG.intro, last: 9}));
  markOutput((secs + 6) * 1000); nextCallOut = Math.max(nextCallOut, Date.now() + (secs + 14) * 1000); nextFlock = Math.max(nextFlock, Date.now() + (secs + 20) * 1000);
  song = {bus, timer: setTimeout(() => { finale(); const s = song; setTimeout(() => { if (song === s) stopSong(true); }, 8500); }, (secs - 0.12) * 1000)};
  songBtns();
}
// ---------- a recorded song with a cue sheet ----------
// A track is an audio file plus a cue sheet: rows of [start, end, who sings (L, C, R), where the others look, the move]. Parts belong to places on the
// branch (left, center, right), never to a bird's colours, so they hold whatever the birds are dressed as. `env` is how loud the voice is, 40 times a second
// (measured from the middle of the mix when the track was added); it opens the beaks of whoever the sheet says is singing at that moment.
const TRACKS = {perch: {title: 'Rule the Perch', src: 'songs/rule-the-perch.mp3', bpm: 122, off: 0.09, secs: 168, env: 'AAAAAAAAAAACAgEAAAQDAAAEBgIFBwIACgcABQAHCQMEAAAFBQMCAwAEBAYHCQcFFBIwMTg3OkNIR0NFV2aU//7////AnLyYf1qCcnliREA4H7Xg/6yt2oWmjk1wjnc8ITRXTFBSpoQZKjckAAASKysgDiMbYVFySk+IYlYxFAANAwxFcERqQBs4PDld4KYzFBEIAAAGABwUAAAABBAABgU5AAsbBh88ICQ3hVsRAzU6RB8zTZ9iVGBIUisbCABMFBYJOEIAZWpRAC0kD0VNGT8a////9/v//5GOhczo///08fHhoEsPKgAAADRJAABGfgAAMEIxLQwnOFIIFCY4QA8ZEvPCY2ltHEIAIgchRBkFAEAUJhQAFAAjAAANIBEFYqPE0KfY/2pVOtn///OnLl6PWAAmfJb+TKGVRhl/xIYClP+fcIZWPncvAAAAAAAAAGe2rmYtAA4AADwXbYLEpGVlZHB5yMOzgENjKQAAAAASanVKKQAAACT/xY12ZmuJjjcAABMAAAYAAAAATKJzbXRqd2dmckf//+uYPaWJAAv////jorGtEQ8KgNLOoLTFIQAAAN/7msrSrNrTTABs0GZHbqg9DABY/6H/tcrRiU8IAJd6dGRcExYWGl7QvXqIMgQAAABQ63BPbcGEd11A///1mJCNUxcAAHC5u5V6weqEOpv/kZd/ly7c15OBjVBSPAA2AAAAuvzA5qKhhkkNABacgnNiMgAAAADe/6G1d//3lC9QqP/borq+AAAAeP/Y01QMOjYdAACR//8zhIMtAAAx392CqKakr+0AERWgyZ8uGxQPK//x/77Nmn6PPwBmaHtpUDGqwU0T89jAfQAAHhAAAJfx3pzOkVMvALv/vYeWzamxqgBV6ZtZZ7KUAAAAk6o/T4WCgU4gePiqdWiKkP+3f4L/RElBAAoYAAQi7sI8CRuBAACQa4OVmJGTl3ptk6jop36VaZeugCf//7KzvqKXAAAAcf+BGESKZ0E4ANrciHUlK357UACoWRoAAADHm7y57lQ+fGBowKhmUfD/k1kdAAAASuSqUzwAFAcqeXhwj8iwj6yupHtY/9HCbQBdqEYMR9bPrZaMcAAAACCRZpQAACI2FgAQwU9MJAAbpKT//6G/s2WEvXRAL6jkvlZa1pFCQ1uv4ZJ5a6adhSwxxq0EACBDAAAAqv/OsW8APrptJHPawEYAMNWSDi9j5G8AHX6yKgA3lQAAAADI8d+1v//nyaxfQj4oAABrU1NiZsbWok4y/9LQt4wbvAcAXZowGSAhXP/EiZcGAAAAf0jP1amrXiAAACiKGAAutMDP7dSlaYpgj//rxzE7CwoOAHv/4r2LAP+3Yn57k62WXDQAAAAAgdiXbYqbknE1h92p5WUaACdTEiH/z0ube4eko3prYYR/ZpAAWBsJPfGRkbOXWAAAAADiZo2WTgAAACb//9iFiaBjGy8/a+FyHGaNeAAAFmRmTn98m/etg52SX9mXKjo3CwBm/8KwVmZRPR1MN2YqAAAAAAAAFGCGRjolIFJoY1xWglNiYmA9AABV/3R7VkAuQFFXZU5FeYJJMCg0KDhSAAACDwAAAGbC2NuXmUkAAAAF9eWWi5OLZjoUAFaYiKquUGRcTl7uf5GNmomztIBjYnBKR4BlagpRd/+9dYCxjUAAAACgtWlGAAAWLSMAgWkbiYqLVjUTWqZZMjCXZTeLlP6YpKOQiYuHcm6rhq9IGSJiCigAhkuZVENPAAAAEAA3NhgAThYAAKKJNE1EQRpFZTopHU89NzobKwAeq9aNc5HTzGl7g2NOXjUAAAAAAADrp355eIJ1V0ZZXjptkCVJWUk4bKUAAHyOhJeLpYmetKadxb2fVmD/VhUHAAAAABIfk/+4wqaXIyEAAEdibzQkiZnIrJ7yXhsAEMnyzc3904mIkU17ZAAAAIS5MjMjhIl4b4yFXFN9p35Th6p7tP/duMefc2yT4WbIy4ltTh4zAAAoYQAAAJCGX19gQUgAAE1DQkFEPS1KcJKJoYJO6o9PhKd7dFyaNS94anBPAAAAAAC+XFN3Yk+5i4Ntd6dDZFQNAAAAq9VsKLJSUm59WQAiu+qJZaWBNw4AUM8lIw9HfzhVek1lZpdoE4EPANOSkUJbr7zswcCqkVc7PxI8Pzxiqk0AMD5XcYGZszeQyKS1ynGesNTNx9j11ZyePXOKUUaQfn6JZktjbURmaygjXUBEVUgAAAAAAAAAJba0YV8VaWEbYzwpsUFVeFdlJygANFFrjF6LbjAdGT4Ad2EWeZF9Pm/RXmeA/8lnHwBW572PgYQnAAAAX+utdVxFfGwkRFc+KSQAToVjRTD/u3ZOJS9OHgAAYkkRGgBBJQASLH41AB1ROEEdHlaHYHFyFgUABAC3/34vUTUODgAAONZ+en8zR0VDKZpOGC1HOERbMTCYYDVMABUAAABe//m8yJBCAAAAJv/51XZ/wqMVLACFo6p9aJaux6CbztUVGi2pVR4wzvHPnIVAsM7adIb/l8fQjAAAAACOYgAYMQAcYEFBzMqgWgg1AAAAY+Gva4pnL56bU5//073uy+5wTrKwPTSDGCpLgY2YhX+Gim6Mo6q40PJRWGhUgp5Xgkd0o0twrKNibJNpmXVmdI5mWAAAEA4AAAAAAAAAAMq5rmcOU69ygFvLwLF7PjhORAgAopaLnYfAyXircOPoaAAJbm8ADH/fc2VeYVdcagA30PvOuF57AAAAjJd5yNLa89qXWZJ+q/SCbnxtY27/cDBEHwIAFgAAYDsrAACJaEU6YG0aIwAaWlsuIjqJZXlFExASFB3/7E8pFQAAAAAAdHCMcmJtOx4ODrxXAAAAAFNFIy//2XlNZG2EWC7M/6GgloWvnqaVYokJAAAAo7zNgmN5fodRTHFwPB98k09SRQACJRU5086km5eBLhcAAJOpWk9cmBgwAB2Hymt9gWcAVlRw0La9slUwHAAAk9JtVxwZTXNYAB6pzF4ssN+NaqbHMC2jN1FBbIxrl0s5NygKlsO0n9hSZUgeVk1WWGWW6KKfmeRyQxEkwsulPyrOhy0ANf2MGlGa2LFgYZb//6Ohhm0AAAAAAAAAAAAAAABOoZasx4CMmoOmqWktAA8+7f7//////5Z/rIU/QDIJExseGAQAAABC16mJaY5FIC4VFy3b8bDD4atIPmD/v62veq/LAAB15MZQLTvemVgAR31kEAAa2cFSdqA0QyUAM9h6Ok/4Xk8mAACAfzFck9dzFzqQbxsrY3pzWkkxQUEYITi0hUJHWsFCL0H//7iYAODGOQAhU87/dHeraQAAAF1bfYWJTVZ6iT4ADAkAADb/1tbW/2AYAAAlAAAALP/z73q19Vs3Z77Ef4Ckm62RRR1trP+pmIKROg4U3KGodwUABCgXAEtNfHRooLKIaXnxn7eOSC50PzvSozo9KxkAdvPc9+57VAMTFwUAADOcjIhliZqmXwCN0puFm3FXiWwe6P/NtIqNPQAAgf/T8s+i4IWKhlxfRAAAACYPAAp8nY+iKhcVFUZ8l5qDN0zImP/YKf+ogRoALzMAAABlTjorHxgNAABE2bhsh2SMdUwjiOaDlIh+pFxSTdH/7q2CdY7dfjYlglI/WEiYPDdT/2gEAABcPDQAAHEmAAAAHa/i67z/ZEMqAEMoAAAAsIV8cYVeOnFliuKEiH+ar59TAEL/r5+HkiwAAAD/4vPez8yWVSAAxcdNAABw1YJpItHjLTQ/TXEyNXXSXAEAJ+b/6cP9/6mPknGGiCsGMmM4EwsmICpYP/+fYw8bAAAAAADajndSPZl5HQAAAHHavqzkVxwYAF8nCAAASv//xNifOikMLapVN0LM5N+kVObJfDOw///u/+72zf///+Dw/N+xp61nR36LEwA3BikaJkQAJTcAG1hmMUxx0eyGVmGBWGlZYhkvQAAVM0BFdXmAU0hhRzsySzVeWwBTFDJ+eKU0OP8/LQNGWUtrRGKRUoN1cVkAAAAAXF8zSzQgSzVnUSRQSYh1bHR4T8eUcVFufAAAAACEjK6WcIqAQRs6lz0PRz+BaXNMXYRZWHhcRRUaE8D/i3pzXm0dFyAAcxQAAER4Z1ZMqV4mPCg+UUQAKTg4QQ1MAFNecp//rFpaOFtCNDN6VRI0Fw1BIFdtcZgsTm96bFdvm393SHN4jrKgqG//jmlVUBAPAAAAfHxecWI4KElWRpQWJyETMzI0YE9cX4eGnSYPAwCS93iNiHZ9SAUAC5V2sJCway4AAFR2NF9zdoxtXoyLcmR6k51LFAAu/GNIW4WTekpbfYlIDisZOk87JDuISiKGgTQPKFBMdnqWim1HSlx3/5J5IxdNKCUNA1qATDAONkE4IiyWRhUwKYZbXH1wZChuf2edclJmk/9tRkVQbnljW1yMfnCMqHNmUl5yOAAANBIAEwoeLgkwRDxQdodWaP9QQmFYVEF6W0KmiY+ViVoJOFpMdQIoHUpsc1JjVG9VRHN+kGRkaf+tNSAAH0IAAABdg0oxRyE1UTRGe0cvAEIaFUklADiBdExGMAAAAMr/u5Kup52olElCKTlQWQAAAAAAj5BagWthZ2tjTjVTaRoAPjQ3FTv/iYligWwvOCQwgzQqcQAAAABiuf/98d60qq1dSl+qx97Cn6ZoRiKzbIDal2dWZ0E8Nl1KCjZlLyoAN7XN3rh5R4DjyC6G4Z7L7axkJ2aF5pO65sb5r5W1max9Q0eJeFCPrsyhmDUXEwAAAAAAYeHpi7G/25QyG5Czfx4QL1IbAAiS4JgnQHcoEAAS////+/L3fqHrnjkOGyvtLQAACf//8qG58GYWDSrHkDY5Rs7/z+7fj2a8nYQAAAAACEdRAAAHflESKlHgVjxDAAAAAABATUUmGw8FBAcAF5ceMh7BhnhclWQcGScAT0kkOA17fQAgY1w2UFGf/5q4cox0RFmD3v/nSghc4XQiTMaIJTYASPP9+9e92EAAAAD/3KamuWcABgBTbzEKP///xJtizqMVBQnC+P/mwuG6TRNy/+/v3LPKkLGWT+uOAB7Lg0QXAPr/2YyvDgAACSSlGAB1rZJzWC4AvVOTkEddGwARJrDT2VIhtJxwNYubjFAmnJwAABoMvc2Sjvffqr264qn/Xw1hd0UDNn20fpJ3cl8dAA+85UgzSXgmDQB1HwAAAAB1/f/Ntcmcv08APWyKeGZqRgAATCQcDQBgwVgAAJSCVl/Yu8VgD4/IuZCaqKKuzLXFpJ25vLL/xMu3tpsVJi7FinloIqxcCAAAAE8VAGRyQxUbAC2OYpmIjwAAAAAHnYVoWm1UHwAae6Cfp2UXZlVhIGxrKTxLabu6kpGLhISSmqSVeIiBah4XAAAAAAAlUF9WSgw8jYh5cHSEraKqfWRWAQDk9rqUkoWRek8AAFtONgAAAAAAADCV/6Wrn5uRhkFTmbiEpoOgj61FdtaWajRAd2VUITOUZDoAAAAAAABLu9V3d4ivh2k4STEXKyVYKX6eS2Y2NTAcGg4XuVxAbWl3KQAAT6OIYmhRVGJLTIZiCDdIYS1LSWaZWFBBJm5GPUIhPVF3VmCqZpfHzXK8WkZdkYScot/AtqsAAAAAOUSb+oN0mZR5Y2NGIR48AD8pXgA+Z3rFsKaSnJ0lTyBetj1RekcxPVWh/8/YeaTRFAAcJNSGUyVvoxQAAB+MjnNBbRlfnqWVh6n7dxgUAAAOzty3XG+CHVZkX1deHgAAABkHGC+jXjMeACBISWJKV1p1dWdkNwUlwv9te0NJW2BpXk9FZW1aFi8oMA9ANhkAAAAAAEJN5veleXwvAA8IU//gglhUdwBESACymHhVJwAkBCpj5rOWh6yVyKuDb4wiTYR1n1g4ev/IjURocXEmAAAt6XZZAAAAKDYANXdObX9ZIo5rV5ciE22ij088ncLmtF99ftTDo5a20NBXJiVEMwANK36VgER2AAAAAAA6ESMpKy4AABL/cVpjSABTTAkzPipNWlNcBQAASraeqLCDe7PqgJqQfnchAAAACAD4to9fUotinFtOLVOaeBERWzwrLaNzlYCKhlRnpZSEjpx2cb6rVQCo/BQAAAAAFQAANPuNyKOsRQAXAB84cseBnI8mbGeynlcoI3v/86qW2qmreUdhSw0AAAKFlWMmDGuUmYDSYVVofoOrfm1tcf3//MOIhWiB456KxZd2UgAeAAAQZDgKEVPRcmaXcX1jellmaj1LRigcD2WXiRkNb+hzWpqIgVKIJwA+dWNJACUhAACfsmI8dYaoa3J7pZS3cWEzAAAAANEoe2dqZ0hqiBsAd7mIVUViaAAAYVxfWABKSkNdnx5mVzklJE5OMqSGw6iAeR8rWWFjnOGAfcxoyLWUiKYqLXt+ZEl9R28ricmXvDRhqNvL/fb1p5r0/9j57rrnxv/lvqGorp94gqZklpwwQzsFAAAAABQAAFjlYDxOHVkARFMTlnRfd0oAAAAAEohwn4eLgV0tUxhfmeN7VrGfdEbcsmdeTNd0Pzka2bqeh3xNAAAAAKvDYX+Dd1ULG0NMPgwAAGFUYkV1/+Csr5BzIAcAA83NeVebi2QeAAN1nXhiead6emNg/7BrLWGSAAAOuHaIeKt+kohhN4jBs5WJcgAAAACPdnVweUdtV2VMZCqSgWtcRGoAyeapfSE0qmd8Te+ruDkAJRgXAABkkllxU67MtadfY7RUAAAGpwA1gvVbhD1FVneuNgBolI6iLQAAAABZrou33KWn/6XXxJrZ/61yY0oAZ/+KbT4cZWg/Hg1hG2FlAAD2oUZOyVtrKQBGaUsuoM/O345iMTIwTPDQhWcpACQAAAA8t9a5fJFzAAEASlVBb556XytYf//CUCF9/3M1J5T/18+ooLsYBQAAZteBNSNryx4ERohei3b2og8AAFXt//iWyzkAAAD/j7eRspfArlVbgE1NUUlZeyAAANKeihoAm4UnGABb3VQsrOKpWC+n//+wsriy07GhJOLQYwBTd0orPYc8Sno7VwAALAB4/88NAHDHAg1Z/8qyiZtzRTAAAJevgVoeQTkxOGvIdQAcAAARMABQhOLZ4L/TRxYP/7Tjxpy+agoPAD2KgqGcml1xXYuuZOu/cVL3eABnekUkAAAYKf/D2cAbNpWMbow5IR5SPx8YTqC/Tx6irqmeYm2BFQASHcxQISuaaUQAOMh0YpcfABsWAAAA/4akhru2X05JhZxgmFWTWwAAWKmbq5V8tKmx//+Fz8GXjlkSABmh3dl19VlvgpRZq63JQzgzNRsOLHJEKwYAAAAAAAA5KAAAADgAABE3d5p/kImeqYmdtrKpQCAutvCveX93vaaU1CsUIV7//8nKwv/KjR8BFQwAAAAAAAAAT6VeeGdmV4pQVZhjOVcWDQkVAA3/tWcUEEw8LSF6/6+2yy1pk5p4j/GFbpdjil4pRmfhwKhqAEoQJg6T/92ncnk4JwAATWknHgAAGQU4AGVqFxgvEAAAelBky92ag5ZvIBht//+niY6oeQAAM3pRs5RhTxM4DECgmqWENjv/i22M5/bP3z3/VwAv/K+O/8HJlkoAAAAAEwAAMAAAAAChJAAoFR8TID06jx8TNXBKSy0mxv///9r////iYmGP9rydejoNAACkbZCdv6iyx6BHKxIVAEBCARQcav/OqYh2ZAUlFwcWas6gcpA1AAAAmbnqyuDdoo6S////36mWuIYlAH3gnjg/zK6dUkx21++GcodpDxkx/+hiAAB1awAAAFesx5c8CgAAAHv//6Xo2PW/v6aZj4R8S0ZHNR4AjfnZ8t/fiv+phS5GnGcAQQ4AABXTVksvIhoDDQAAdm4rEgBjRRxJLqZBSR4nHi1ILyRcDzElFzsnAADtvGANDhUgAAAAc29mdWc5Rg9/guLNtJqFnPK5gLPwykthkP+ZZCuI/+yjiZlIHRoTG41ZDwkAhAAAAMeHgH0vlnogIgDu/+aRiR4PAABI/9mDf1Bki2YAAHFRYEwh0G8zM0y6WkpfYYKzbHeIvT08QVjDIDhb/8aqmH1je56JPFkiAAAATEwAKHK1pavUZh5RkYfOvGQFJQAh9J6Qi/94Th86YSIWAABvRFo4AFEAACGSaJyJgXFOS1QUfP/ykG2gbVoaHf/R/3JNbk0UAAB1gnZWOF18HQ8s0LOYWBo4AAAAdujhZTxrbxUAAP/Or7KLfa2rqFVDUzAZGR9WAAIAlMbJrI/XvpSDWXhXd5WNiYBibLb/jDxcVClGDAsAlxAAFBaNQzY1lYNEaFRNQB0AL3piGS0mCSBJDzrZhGo6AAAAAAAceE9vdnNaLCkdDb8wAABIgG4DF0dWQyAKE3tiYU24+HdJTQ0+LRsbTmkkACB6axwQMoRIJAASNmc/Nxuwj5VtOqJsOhl4/6lhTyX/UxIAAKaCflBBRC8TH5+EABEAAAAAAAk4oiUALQA5FQMq/82LQE9mQCIgAJBNMAsAIjlTdWWpZkFFP3xMLysQcTArLAuHa0suzMFwXi5SbVw6AFQtAAAAPi4uLg6QZzocAAATAQAAfmA7O35ugF0yO7Q6MUolIQ8pBQAibm1weKSgWl2BqkAqVhkIVEM3UYNEOwBBPEshaemUWzA5DzIAKx8AAEQTDWJdJzFgt+vf+MDV58zg0nS6pISEoEQAYXx+JT8SFBYAAAAAAAAAAAgHDAAGABkyBhUAABAUEQwEEwUGEwgACXHIfycOBgAMAA8MAAAGCAgZAAgWEAAAAAoDAAwEBgUAAAoAAgADA1vF4jwdAgMAAAAKCgkHBgYAAwQCAgAEAQQCAwAABAEAAAACAQEAAACB/4gdEwgJAAABBAEAAwEAAAEAAAEBAQAAAwMBAAADAAAAAwMCCAcDGRUDCRkAAQkMDgEABgEMCgcLBgcIAwwKBwAAAAASBwkLEgsGDSE4/9lyV1GydD1IP2FFR0NQWVNSWkgbBAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
  cues: [[0, 2, 'L', 'L', 'idle_head_nod'], [2, 4, 'R', 'R', 'idle_head_nod'], [4, 6.5, 'C', 'C', 'lean_in_ready_check'], [6.5, 8, 'LR', '', 'synchronized_hat_tilt'], [8, 12, 'C', 'C', 'lead_groove_bob'], [12, 14, 'C', '', 'outer_birds_hat_tip'], [14, 16, 'C', 'C', 'lead_groove_bob'], [16, 20, 'C', '', 'staggered_wing_bounce'], [20, 24, 'LCR', '', 'trio_pre_chorus_lean'],
    [24, 26.5, 'C', '', 'chorus_lead_belt'], [26.5, 28, 'LR', '', 'call_response_hop'], [28, 30.5, 'C', '', 'chorus_lead_belt'], [30.5, 32, 'LR', '', 'call_response_hop'], [32, 34.5, 'C', 'C', 'chest_puff_chain_bounce'], [34.5, 36, 'LR', '', 'call_response_wing_clap'], [36, 38.5, 'C', '', 'chorus_lead_belt'], [38.5, 40, 'LR', '', 'call_response_wing_clap'], [40, 48, 'LCR', '', 'trio_chorus_groove'], [48, 56, 'LCR', '', 'trio_sync_sway'],
    [56, 60, 'C', 'L', 'left_bird_spotlight_pose'], [60, 64, 'C', 'C', 'center_spotlight_strut'], [64, 68, 'C', 'R', 'right_bird_spotlight_pose'], [68, 72, 'LCR', '', 'trio_unison_step'], [72, 80, '', '', 'guitar_solo_staggered_wing_jam'], [80, 88, '', '', 'horn_stabs_synchronized_pose'],
    [88, 90, 'R', 'R', 'high_chirp_solo'], [90, 92, 'C', 'C', 'smooth_lead_answer'], [92, 94, 'R', 'R', 'right_bird_quick_perch_hop'], [94, 96, 'CR', '', 'duet_lean_in'], [96, 100, 'LCR', '', 'crescendo_head_bob'], [100, 104, 'LCR', '', 'pre_drop_crouch_build'],
    [104, 106, 'C', '', 'max_chorus_belt'], [106, 108, 'LR', '', 'hype_and_harmony_hit'], [108, 110, 'C', '', 'max_chorus_belt'], [110, 112, 'LR', '', 'hype_and_harmony_hit'], [112, 114, 'C', 'C', 'chest_puff_chain_bounce'], [114, 116, 'LR', '', 'hype_and_harmony_hit'], [116, 118, 'C', '', 'max_chorus_belt'], [118, 120, 'LR', '', 'hype_and_harmony_hit'], [120, 128, 'LCR', '', 'trio_full_party_bounce'], [128, 134, 'LCR', '', 'trio_climax_wing_wave'], [134, 136, 'LCR', '', 'trio_freeze_accent'],
    [136, 140, 'L', 'L', 'hype_adlib_nod'], [140, 144, 'C', 'C', 'relaxed_outro_groove'], [144, 148, 'R', 'R', 'chirpy_tag_bob'], [148, 152, 'C', 'C', 'relaxed_outro_groove'], [152, 156, 'L', 'L', 'left_final_hat_tip'], [156, 160, 'R', 'R', 'right_wing_salute'], [160, 164, 'C', 'C', 'center_chain_tap'], [164, 167, 'LCR', '', 'trio_final_bow'], [167, 168, 'LCR', '', 'final_snare_freeze_pose']]}};
// More songs come as cue sheets (src/tracks.json): who sings when by slot, how big the moment is, the move, and where the others look.
// A sheet becomes playable once it names its sound file; it is performed by the act it names.
// a newer kind of sheet names the bird's own everyday moves (the ones on the Moves buttons) instead of dance steps
const MOVE_KEYS = {head_bob: 'bob', tail_wag: 'tailwag', wing: 'spread', forehead: 'puff', look: 'notice', stretch: 'stretch', grind: 'grind', peer: 'peer', shuffle: 'shuffle', turn: 'turn', preen: 'preen', shake: 'shake', yawn: 'yawn', fly: 'fly'}, MOVE_REPEAT = new Set(['bob', 'tailwag', 'shuffle', 'notice', 'puff']);
function sheetTrack(sh) {
  const L = {left: 'L', center: 'C', middle: 'C', right: 'R', left_mid: 'L', right_mid: 'R', all: 'LCR'}, EN = {low: 0, medium: 1, high: 2, max: 2}, str = (v, n) => String(v == null ? '' : v).replace(/[<>]/g, '').slice(0, n);
  const cues = (Array.isArray(sh.events) ? sh.events : []).slice(0, 400).map(e => [+e.start || 0, +e.end || 0, (Array.isArray(e.singers) ? e.singers : []).map(x => L[x] || '').join(''), L[e.listeners_look_at] || '', str(e.action, 60).toLowerCase(), e.intensity != null ? (+e.intensity < 0.34 ? 0 : +e.intensity < 0.6 ? 1 : 2) : EN[e.energy] ?? 1,
    e.move ? {move: MOVE_KEYS[String(e.move).toLowerCase()] || '', second: MOVE_KEYS[String(e.secondary_move || '').toLowerCase()] || '', inten: clampN(+e.intensity || 0.5, 0, 1), pre: clampN(+e.pre_trigger_sec || 0, 0, 2), target: L[e.target] || '', cam: /camera/i.test(e.lyric_ref || ''), look: /camera/i.test(e.look_at || '') ? 'cam' : (L[e.look_at] || '').length === 1 ? L[e.look_at] : ''} : null, e.beak_open != null || e.beak_max != null ? {open: e.beak_open != null ? clampN(+e.beak_open || 0, 0, 1) : null, max: e.beak_max != null ? clampN(+e.beak_max || 0, 0, 1) : null} : null,
    // a stage pose held for the whole event: head_up, wings, bow, chest (0 to 1), gape (how much wider than usual the mouth may open, 1 to 1.6), eyes_wide (no lowered lids)
    ['head_up', 'wings', 'bow', 'chest', 'gape', 'eyes_wide'].some(k => e[k] != null) ? {lift: clampN(+e.head_up || 0, 0, 1), wings: clampN(+e.wings || 0, 0, 1), bow: clampN(+e.bow || 0, 0, 1), chest: clampN(+e.chest || 0, 0, 1), gape: clampN(+e.gape || 1, 1, 1.6), wide: e.eyes_wide ? 1 : 0, who: (Array.isArray(e.posers) ? e.posers : [e.target || 'all']).map(x => L[x] || '').join('') || 'LCR'} : null]).filter(c => c[1] > c[0]).sort((a, b) => a[0] - b[0]);
  return {title: str(sh.title, 60), src: /^songs\/[\w.-]+\.(mp3|m4a|ogg|wav)$/i.test(sh.audio || '') ? sh.audio : '', bpm: clampN(+sh.bpm || 120, 40, 240), off: +sh.first_beat_sec || 0, secs: +sh.duration_sec || (cues.length ? cues[cues.length - 1][1] : 60), cues, moves: cues.some(c => c[6]), act: str(sh.act_id, 40), pic: /^songs\/[\w.-]+\.(jpg|jpeg|png|webp)$/i.test(sh.backdrop || '') ? sh.backdrop : ''};
}
function clampN(v, a, b) { return Math.max(a, Math.min(b, v)); }
// a sheet without a sound file that carries the title of a song already here replaces that song's cues
try { for (const sh of JSON.parse($('#tracksData').textContent).tracks || []) { const t = sheetTrack(sh), id = String(sh.track_id || '').toLowerCase().replace(/[^a-z0-9_]+/g, '_'); const old = Object.values(TRACKS).find(x => x.title === t.title); if (!t.cues.length) continue; if (!t.src && old) { old.cues = t.cues; old.moves = t.moves; } else if (id && t.src) TRACKS[id] = t; } } catch (e) {}
const songList = () => Object.keys(TRACKS).map(id => { const a = allActs().find(x => x.song === id || x.act_id === TRACKS[id].act); return [id, TRACKS[id].title + (a ? ' (' + a.display_name + ')' : '')]; }).concat([['jam', 'Slow jam (no singing)']]);
// which move an action name asks of the bird in a given place; null leaves the bird to its own varied dancing
function cueMove(act, me, sings, target) {
  const own = /^(left|right|center)_/.exec(act), mine = !own || own[1][0].toUpperCase() === me, outer = /^outer_/.test(act);
  if (/freeze/.test(act)) return 'freeze'; if (/bow/.test(act)) return 'bow'; if (/crouch/.test(act)) return 'crouch';
  if (/hop/.test(act)) return mine && (own || sings) ? 'hop' : 'nod'; if (/swoop/.test(act)) return 'wave'; if (/flare|heart|point/.test(act)) return sings ? 'pose' : 'nod'; if (/wing_up|wing_shake/.test(act)) return 'wings';
  if (/shiver/.test(act)) return 'tail'; if (/tilt/.test(act)) return sings ? 'tilt' : 'nod'; if (/step_and_sway/.test(act)) return sings ? 'step' : null;
  if (/wing_wave|staggered|wing_jam/.test(act)) return 'wave'; if (/salute/.test(act)) return mine ? 'salute' : 'nod';
  if (/wing_clap|harmony_hit/.test(act)) return sings ? 'wings' : 'nod';
  if (/belt/.test(act)) return sings ? 'belt' : 'nod'; if (/chest_puff|chain_tap/.test(act)) return sings ? 'puff' : null;
  if (/spotlight_pose|horn_stabs/.test(act)) return mine ? 'pose' : 'nod'; if (/strut|unison_step/.test(act)) return mine ? 'step' : null;
  if (/lean/.test(act)) return sings ? 'lean' : 'nod'; if (/hat_ti/.test(act)) return (outer ? me !== 'C' : mine) ? 'tilt' : 'nod';
  if (/party_bounce/.test(act)) return 'dip'; if (/nod|bob/.test(act)) return sings ? 'nod' : null;
  return null;
}
// step to the next or the previous song; if one is playing, the new one takes over
// the performer picked in full screen ('' is everyone) narrows the songs on offer; shuffle plays songs one after another in a random order,
// from the picked performer or from everyone, each act flying in for its own song, until the person stops it
let shuf = null;
// ----- radio: stations by genre, made of the app's own songs. Nothing is staged for it: the birds on the branch stay as they are (an act that was
// performing leaves and they come back) and carry on chirping and behaving as usual while the music plays, one song after another in a random order -----
// songs that only the radio plays: no act, no cue sheet, just a title and a recording
const RADIO_TRACKS = {
  easy_amber_afternoon: {title: 'Amber Afternoon', src: 'songs/easy-amber-afternoon.mp3'},
  easy_coffee_on_the_veranda: {title: 'Coffee on the Veranda', src: 'songs/easy-coffee-on-the-veranda.mp3'},
  easy_first_light_on_the_branch: {title: 'First Light on the Branch', src: 'songs/easy-first-light-on-the-branch.mp3'},
  easy_light_through_the_blinds: {title: 'Light Through the Blinds', src: 'songs/easy-light-through-the-blinds.mp3'},
  easy_morning_on_the_wooden_fence: {title: 'Morning on the Wooden Fence', src: 'songs/easy-morning-on-the-wooden-fence.mp3'},
  easy_sunday_morning_on_the_terrace: {title: 'Sunday Morning on the Terrace', src: 'songs/easy-sunday-morning-on-the-terrace.mp3'},
  easy_sunlight_on_the_bookshelf: {title: 'Sunlight on the Bookshelf', src: 'songs/easy-sunlight-on-the-bookshelf.mp3'},
  easy_sunlight_on_the_floor: {title: 'Sunlight on the Floor', src: 'songs/easy-sunlight-on-the-floor.mp3'},
  easy_sunlight_on_the_manuscript: {title: 'Sunlight on the Manuscript', src: 'songs/easy-sunlight-on-the-manuscript.mp3'},
  easy_terracotta_morning: {title: 'Terracotta Morning', src: 'songs/easy-terracotta-morning.mp3'},
  lowfly_after_the_downpour: {title: 'After the Downpour', src: 'songs/lowfly-after-the-downpour.mp3'},
  lowfly_afternoon_aviary: {title: 'Afternoon Aviary', src: 'songs/lowfly-afternoon-aviary.mp3'},
  lowfly_glass_against_the_rain: {title: 'Glass Against the Rain', src: 'songs/lowfly-glass-against-the-rain.mp3'},
  lowfly_morning_on_the_sill: {title: 'Morning on the Sill', src: 'songs/lowfly-morning-on-the-sill.mp3'},
  lowfly_morning_on_the_windowsill: {title: 'Morning on the Windowsill', src: 'songs/lowfly-morning-on-the-windowsill.mp3'},
  lowfly_porch_swing_pocket: {title: 'Porch Swing Pocket', src: 'songs/lowfly-porch-swing-pocket.mp3'},
  lowfly_quiet_trills_at_dusk: {title: 'Quiet Trills at Dusk', src: 'songs/lowfly-quiet-trills-at-dusk.mp3'},
  lowfly_spinning_in_the_light: {title: 'Spinning in the Light', src: 'songs/lowfly-spinning-in-the-light.mp3'},
  lowfly_sunday_at_the_window: {title: 'Sunday at the Window', src: 'songs/lowfly-sunday-at-the-window.mp3'},
  lowfly_velvet_perch: {title: 'Velvet Perch', src: 'songs/lowfly-velvet-perch.mp3'},
  jazz_across_the_morning_terrace: {title: 'Across the Morning Terrace', src: 'songs/jazz-across-the-morning-terrace.mp3'},
  jazz_coffee_at_the_window_sill: {title: 'Coffee at the Window Sill', src: 'songs/jazz-coffee-at-the-window-sill.mp3'},
  jazz_gliding_at_daybreak: {title: 'Gliding at Daybreak', src: 'songs/jazz-gliding-at-daybreak.mp3'},
  jazz_morning_on_the_terrace: {title: 'Morning on the Terrace', src: 'songs/jazz-morning-on-the-terrace.mp3'},
  jazz_over_the_morning_rim: {title: 'Over the Morning Rim', src: 'songs/jazz-over-the-morning-rim.mp3'},
  jazz_paper_and_pour_over: {title: 'Paper and Pour-Over', src: 'songs/jazz-paper-and-pour-over.mp3'},
  jazz_sunday_on_the_veranda: {title: 'Sunday on the Veranda', src: 'songs/jazz-sunday-on-the-veranda.mp3'},
  jazz_terrace_at_seven: {title: 'Terrace at Seven', src: 'songs/jazz-terrace-at-seven.mp3'},
  jazz_twelve_stories_up: {title: 'Twelve Stories Up', src: 'songs/jazz-twelve-stories-up.mp3'},
  jazz_window_seat: {title: 'Window Seat', src: 'songs/jazz-window-seat.mp3'},
  samba_abraco_tropical: {title: 'Abraço Tropical', src: 'songs/samba-abraco-tropical.mp3'},
  samba_ceu_de_anil: {title: 'Céu de Anil', src: 'songs/samba-ceu-de-anil.mp3'},
  samba_ceu_sem_defeito: {title: 'Céu Sem Defeito', src: 'songs/samba-ceu-sem-defeito.mp3'},
  samba_entardecer_coral: {title: 'Entardecer Coral', src: 'songs/samba-entardecer-coral.mp3'},
  samba_manha_de_seda: {title: 'Manhã de Seda', src: 'songs/samba-manha-de-seda.mp3'},
  samba_palms_at_twilight: {title: 'Palms at Twilight', src: 'songs/samba-palms-at-twilight.mp3'},
  samba_rincao_de_luz: {title: 'Rincão de Luz', src: 'songs/samba-rincao-de-luz.mp3'},
  samba_salt_laced_breeze: {title: 'Salt Laced Breeze', src: 'songs/samba-salt-laced-breeze.mp3'},
  samba_tarde_dourada: {title: 'Tarde Dourada', src: 'songs/samba-tarde-dourada.mp3'},
  samba_tides_of_the_plaza: {title: 'Tides of the Plaza', src: 'songs/samba-tides-of-the-plaza.mp3'},
  folk_above_the_valley_floor: {title: 'Above the Valley Floor', src: 'songs/folk-above-the-valley-floor.mp3'},
  folk_beneath_the_canopy: {title: 'Beneath the Canopy', src: 'songs/folk-beneath-the-canopy.mp3'},
  folk_beyond_the_autumn_chill: {title: 'Beyond the Autumn Chill', src: 'songs/folk-beyond-the-autumn-chill.mp3'},
  folk_lines_on_a_frozen_stream: {title: 'Lines on a Frozen Stream', src: 'songs/folk-lines-on-a-frozen-stream.mp3'},
  folk_shoulders_of_an_autumn_breeze: {title: 'Shoulders of an Autumn Breeze', src: 'songs/folk-shoulders-of-an-autumn-breeze.mp3'},
  folk_the_morning_holds_its_breath: {title: 'The Morning Holds Its Breath', src: 'songs/folk-the-morning-holds-its-breath.mp3'},
  folk_two_miles_past_the_gravel: {title: 'Two Miles Past the Gravel', src: 'songs/folk-two-miles-past-the-gravel.mp3'},
  folk_where_the_river_bends: {title: 'Where the River Bends', src: 'songs/folk-where-the-river-bends.mp3'},
  folk_where_the_valley_folds: {title: 'Where the Valley Folds', src: 'songs/folk-where-the-valley-folds.mp3'},
  folk_worn_paper_roads: {title: 'Worn Paper Roads', src: 'songs/folk-worn-paper-roads.mp3'},
  neural_blueprint_for_clarity: {title: 'Blueprint for Clarity', src: 'songs/neural-blueprint-for-clarity.mp3'},
  neural_calculated_bloom: {title: 'Calculated Bloom', src: 'songs/neural-calculated-bloom.mp3'},
  neural_geometry_of_intent: {title: 'Geometry of Intent', src: 'songs/neural-geometry-of-intent.mp3'},
  neural_measured_steps: {title: 'Measured Steps', src: 'songs/neural-measured-steps.mp3'},
  neural_pattern_of_the_orchard_floor: {title: 'Pattern of the Orchard Floor', src: 'songs/neural-pattern-of-the-orchard-floor.mp3'},
  neural_patterns_in_the_glass: {title: 'Patterns in the Glass', src: 'songs/neural-patterns-in-the-glass.mp3'},
  neural_subterranean_logic: {title: 'Subterranean Logic', src: 'songs/neural-subterranean-logic.mp3'},
  neural_symmetry_of_motion: {title: 'Symmetry of Motion', src: 'songs/neural-symmetry-of-motion.mp3'},
  neural_synchronized_murmuration: {title: 'Synchronized Murmuration', src: 'songs/neural-synchronized-murmuration.mp3'},
  neural_the_geometry_of_flight: {title: 'The Geometry of Flight', src: 'songs/neural-the-geometry-of-flight.mp3'},
  neural_the_geometry_of_thought: {title: 'The Geometry Of Thought', src: 'songs/neural-the-geometry-of-thought.mp3'},
  neural_the_measured_pace: {title: 'The Measured Pace', src: 'songs/neural-the-measured-pace.mp3'},
  neural_the_minds_geometry: {title: "The Mind's Geometry", src: 'songs/neural-the-minds-geometry.mp3'},
  neural_the_quiet_study: {title: 'The Quiet Study', src: 'songs/neural-the-quiet-study.mp3'},
  clear_a_view_from_the_ridge: {title: 'A View From The Ridge', src: 'songs/clear-a-view-from-the-ridge.mp3'},
  clear_coffee_on_the_porch: {title: 'Coffee On The Porch', src: 'songs/clear-coffee-on-the-porch.mp3'},
  clear_glass_desk_theory: {title: 'Glass Desk Theory', src: 'songs/clear-glass-desk-theory.mp3'},
  clear_golden_hour_ascent: {title: 'Golden Hour Ascent', src: 'songs/clear-golden-hour-ascent.mp3'},
  clear_morning_through_the_pane: {title: 'Morning Through the Pane', src: 'songs/clear-morning-through-the-pane.mp3'},
  clear_petals_catching_light: {title: 'Petals Catching Light', src: 'songs/clear-petals-catching-light.mp3'},
  clear_the_unwritten_day: {title: 'The Unwritten Day', src: 'songs/clear-the-unwritten-day.mp3'},
  clear_the_window_opens_wide: {title: 'The Window Opens Wide', src: 'songs/clear-the-window-opens-wide.mp3'},
  clear_wide_open_morning: {title: 'Wide Open Morning', src: 'songs/clear-wide-open-morning.mp3'},
  clear_window_facing_east: {title: 'Window Facing East', src: 'songs/clear-window-facing-east.mp3'},
  cloud_above_the_cloud_line: {title: 'Above the Cloud Line', src: 'songs/cloud-above-the-cloud-line.mp3'},
  cloud_above_the_cloud_ocean: {title: 'Above The Cloud Ocean', src: 'songs/cloud-above-the-cloud-ocean.mp3'},
  cloud_above_the_horizon_line: {title: 'Above The Horizon Line', src: 'songs/cloud-above-the-horizon-line.mp3'},
  cloud_above_the_morning_mist: {title: 'Above the Morning Mist', src: 'songs/cloud-above-the-morning-mist.mp3'},
  cloud_above_the_weather: {title: 'Above the Weather', src: 'songs/cloud-above-the-weather.mp3'},
  cloud_beyond_the_white_layer: {title: 'Beyond The White Layer', src: 'songs/cloud-beyond-the-white-layer.mp3'},
  cloud_paper_planes_in_june: {title: 'Paper Planes in June', src: 'songs/cloud-paper-planes-in-june.mp3'},
  cloud_sunrise_through_feathers: {title: 'Sunrise Through Feathers', src: 'songs/cloud-sunrise-through-feathers.mp3'},
  cloud_weightless_at_first_light: {title: 'Weightless at First Light', src: 'songs/cloud-weightless-at-first-light.mp3'},
  spirit_across_the_canyon_floor: {title: 'Across the Canyon Floor', src: 'songs/spirit-across-the-canyon-floor.mp3'},
  spirit_amber_morning_mesa: {title: 'Amber Morning Mesa', src: 'songs/spirit-amber-morning-mesa.mp3'},
  spirit_breath_of_ancient_cedar: {title: 'Breath of Ancient Cedar', src: 'songs/spirit-breath-of-ancient-cedar.mp3'},
  spirit_canyon_floor_at_dawn: {title: 'Canyon Floor at Dawn', src: 'songs/spirit-canyon-floor-at-dawn.mp3'},
  spirit_high_desert_solitude: {title: 'High Desert Solitude', src: 'songs/spirit-high-desert-solitude.mp3'},
  spirit_high_mesa_at_first_light: {title: 'High Mesa at First Light', src: 'songs/spirit-high-mesa-at-first-light.mp3'},
  spirit_light_upon_the_mesa: {title: 'Light Upon the Mesa', src: 'songs/spirit-light-upon-the-mesa.mp3'},
  spirit_painted_horizon: {title: 'Painted Horizon', src: 'songs/spirit-painted-horizon.mp3'},
  spirit_shadows_on_the_mesa: {title: 'Shadows On The Mesa', src: 'songs/spirit-shadows-on-the-mesa.mp3'},
  spirit_where_red_rocks_meet_the_sky: {title: 'Where Red Rocks Meet The Sky', src: 'songs/spirit-where-red-rocks-meet-the-sky.mp3'},
  rock_a_bird_without_a_name: {title: 'A Bird Without A Name', src: 'songs/rock-a-bird-without-a-name.mp3'},
  rock_beyond_the_wire: {title: 'Beyond the Wire', src: 'songs/rock-beyond-the-wire.mp3'},
  rock_burning_in_the_undertow: {title: 'Burning in the Undertow', src: 'songs/rock-burning-in-the-undertow.mp3'},
  rock_concrete_cage: {title: 'Concrete Cage', src: 'songs/rock-concrete-cage.mp3'},
  rock_gravity_unbound: {title: 'Gravity Unbound', src: 'songs/rock-gravity-unbound.mp3'},
  rock_lightning_breaks_the_rain: {title: 'Lightning Breaks the Rain', src: 'songs/rock-lightning-breaks-the-rain.mp3'},
  rock_overdrive_at_dawn: {title: 'Overdrive At Dawn', src: 'songs/rock-overdrive-at-dawn.mp3'},
  rock_shadow_on_the_swell: {title: 'Shadow on the Swell', src: 'songs/rock-shadow-on-the-swell.mp3'},
  rock_the_whole_damn_sky: {title: 'The Whole Damn Sky', src: 'songs/rock-the-whole-damn-sky.mp3'},
  rock_three_chords_and_a_tail_feather: {title: 'Three Chords and a Tail Feather', src: 'songs/rock-three-chords-and-a-tail-feather.mp3'},
  tropic_canopy_call: {title: 'Canopy Call', src: 'songs/tropic-canopy-call.mp3'},
  tropic_flock_of_only_two: {title: 'Flock of Only Two', src: 'songs/tropic-flock-of-only-two.mp3'},
  tropic_harmony_by_the_sea: {title: 'Harmony by the Sea', src: 'songs/tropic-harmony-by-the-sea.mp3'},
  tropic_heart_on_the_trade_wind: {title: 'Heart on the Trade Wind', src: 'songs/tropic-heart-on-the-trade-wind.mp3'},
  tropic_home_beyond_the_silver_sea: {title: 'Home Beyond the Silver Sea', src: 'songs/tropic-home-beyond-the-silver-sea.mp3'},
  tropic_palms_against_the_sky: {title: 'Palms Against the Sky', src: 'songs/tropic-palms-against-the-sky.mp3'},
  tropic_quiet_wing: {title: 'Quiet Wing', src: 'songs/tropic-quiet-wing.mp3'},
  tropic_sea_of_indigo: {title: 'Sea of Indigo', src: 'songs/tropic-sea-of-indigo.mp3'},
  tropic_trade_wind_soliloquy: {title: 'Trade Wind Soliloquy', src: 'songs/tropic-trade-wind-soliloquy.mp3'},
  tropic_underneath_the_vine: {title: 'Underneath The Vine', src: 'songs/tropic-underneath-the-vine.mp3'},
  edm_above_the_obsidian_ridge: {title: 'Above The Obsidian Ridge', src: 'songs/edm-above-the-obsidian-ridge.mp3'},
  edm_ascent_to_the_divine: {title: 'Ascent to the Divine', src: 'songs/edm-ascent-to-the-divine.mp3'},
  edm_crossing_the_silver_mirror: {title: 'Crossing the Silver Mirror', src: 'songs/edm-crossing-the-silver-mirror.mp3'},
  edm_currents_of_the_open_air: {title: 'Currents of the Open Air', src: 'songs/edm-currents-of-the-open-air.mp3'},
  edm_midnight_migration: {title: 'Midnight Migration', src: 'songs/edm-midnight-migration.mp3'},
  edm_pure_kinetic_grace: {title: 'Pure Kinetic Grace', src: 'songs/edm-pure-kinetic-grace.mp3'},
  edm_riding_the_light: {title: 'Riding The Light', src: 'songs/edm-riding-the-light.mp3'},
  edm_sliver_of_gold: {title: 'Sliver of Gold', src: 'songs/edm-sliver-of-gold.mp3'},
  edm_thermal_rise: {title: 'Thermal Rise', src: 'songs/edm-thermal-rise.mp3'},
  edm_where_we_rise: {title: 'Where We Rise', src: 'songs/edm-where-we-rise.mp3'},
  focus_above_the_cloud_bank: {title: 'Above the Cloud Bank', src: 'songs/focus-above-the-cloud-bank.mp3'},
  focus_above_the_cloud_line: {title: 'Above the Cloud Line', src: 'songs/focus-above-the-cloud-line.mp3'},
  focus_clear_air_ascent: {title: 'Clear Air Ascent', src: 'songs/focus-clear-air-ascent.mp3'},
  focus_effortless_ascent: {title: 'Effortless Ascent', src: 'songs/focus-effortless-ascent.mp3'},
  focus_glass_and_oak: {title: 'Glass and Oak', src: 'songs/focus-glass-and-oak.mp3'},
  focus_high_branch_view: {title: 'High Branch View', src: 'songs/focus-high-branch-view.mp3'},
  focus_north_of_the_morning: {title: 'North Of The Morning', src: 'songs/focus-north-of-the-morning.mp3'},
  focus_the_weightless_horizon: {title: 'The Weightless Horizon', src: 'songs/focus-the-weightless-horizon.mp3'},
  focus_the_weightless_hour: {title: 'The Weightless Hour', src: 'songs/focus-the-weightless-hour.mp3'},
  focus_thermal_currents: {title: 'Thermal Currents', src: 'songs/focus-thermal-currents.mp3'},
  bolly_above_the_minarets: {title: 'Above the Minarets', src: 'songs/bolly-above-the-minarets.mp3'},
  bolly_bandits_of_the_green_wings: {title: 'Bandits of the Green Wings', src: 'songs/bolly-bandits-of-the-green-wings.mp3'},
  bolly_beyond_the_lantern_glow: {title: 'Beyond the Lantern Glow', src: 'songs/bolly-beyond-the-lantern-glow.mp3'},
  bolly_chand_ke_neeche: {title: 'Chand Ke Neeche', src: 'songs/bolly-chand-ke-neeche.mp3'},
  bolly_chatton_pe_mulaqat: {title: 'Chatton Pe Mulaqat', src: 'songs/bolly-chatton-pe-mulaqat.mp3'},
  bolly_dil_ka_ameer: {title: 'Dil Ka Ameer', src: 'songs/bolly-dil-ka-ameer.mp3'},
  bolly_dil_ki_udaan: {title: 'Dil Ki Udaan', src: 'songs/bolly-dil-ki-udaan.mp3'},
  bolly_dil_mein_baji_re_shehnai: {title: 'Dil Mein Baji Re Shehnai', src: 'songs/bolly-dil-mein-baji-re-shehnai.mp3'},
  bolly_indigo_wings: {title: 'Indigo Wings', src: 'songs/bolly-indigo-wings.mp3'},
  bolly_jheel_ki_pukaar: {title: 'Jheel Ki Pukaar', src: 'songs/bolly-jheel-ki-pukaar.mp3'},
  bolly_mor_da_natch: {title: 'Mōr Dā Natch', src: 'songs/bolly-mor-da-natch.mp3'},
  bolly_nachle_dil_khul_ke: {title: 'Nachle Dil Khul Ke', src: 'songs/bolly-nachle-dil-khul-ke.mp3'},
  bolly_pankh_khule: {title: 'Pankh Khule', src: 'songs/bolly-pankh-khule.mp3'},
  bolly_pankhon_mein_aasmaan: {title: 'Pankhon Mein Aasmaan', src: 'songs/bolly-pankhon-mein-aasmaan.mp3'},
  bolly_petrichor_on_my_wings: {title: 'Petrichor on My Wings', src: 'songs/bolly-petrichor-on-my-wings.mp3'},
  bolly_samundar_ke_paar: {title: 'Samundar Ke Paar', src: 'songs/bolly-samundar-ke-paar.mp3'},
  bolly_snowmelt_at_dawn: {title: 'Snowmelt at Dawn', src: 'songs/bolly-snowmelt-at-dawn.mp3'},
  bolly_under_the_monsoon_bough: {title: 'Under the Monsoon Bough', src: 'songs/bolly-under-the-monsoon-bough.mp3'},
  bolly_where_rhododendrons_bloom: {title: 'Where Rhododendrons Bloom', src: 'songs/bolly-where-rhododendrons-bloom.mp3'},
  bolly_wings_above_the_concrete: {title: 'Wings Above the Concrete', src: 'songs/bolly-wings-above-the-concrete.mp3'},
  paris_a_la_table_deux: {title: "À la table deux", src: 'songs/paris-a-la-table-deux.mp3'},
  paris_le_reveil_des_paves: {title: "Le réveil des pavés", src: 'songs/paris-le-reveil-des-paves.mp3'},
  paris_loin_du_tumulte: {title: "Loin du tumulte", src: 'songs/paris-loin-du-tumulte.mp3'},
  paris_mon_bel_ami_a_plumes_noires: {title: "Mon bel ami à plumes noires", src: 'songs/paris-mon-bel-ami-a-plumes-noires.mp3'},
  paris_monsieur_le_pigeon: {title: "Monsieur le Pigeon", src: 'songs/paris-monsieur-le-pigeon.mp3'},
  paris_oiseau_de_paris: {title: "Oiseau de Paris", src: 'songs/paris-oiseau-de-paris.mp3'},
  paris_sous_le_bleu_de_l_aquarelle: {title: "Sous le bleu de l'aquarelle", src: 'songs/paris-sous-le-bleu-de-l-aquarelle.mp3'},
  paris_sous_une_lune_souveraine: {title: "Sous une lune souveraine", src: 'songs/paris-sous-une-lune-souveraine.mp3'},
  paris_sundown_on_rue_lepic: {title: "Sundown on Rue Lepic", src: 'songs/paris-sundown-on-rue-lepic.mp3'},
  paris_valse_des_toits: {title: "Valse des toits", src: 'songs/paris-valse-des-toits.mp3'},
  paris_velours_de_nuit: {title: "Velours de nuit", src: 'songs/paris-velours-de-nuit.mp3'},
  paris_wrought_iron_morning: {title: "Wrought Iron Morning", src: 'songs/paris-wrought-iron-morning.mp3'},
  tokyo_amber_bay_drive: {title: "Amber Bay Drive", src: 'songs/tokyo-amber-bay-drive.mp3'},
  tokyo_beyond_the_wind: {title: "Beyond the Wind", src: 'songs/tokyo-beyond-the-wind.mp3'},
  tokyo_glass_tower_glide: {title: "Glass Tower Glide", src: 'songs/tokyo-glass-tower-glide.mp3'},
  tokyo_kaze_no_sanpo: {title: "風のサンポ", src: 'songs/tokyo-kaze-no-sanpo.mp3'},
  tokyo_morning_over_the_treetops: {title: "Morning Over the Treetops", src: 'songs/tokyo-morning-over-the-treetops.mp3'},
  tokyo_sunrise_over_minato: {title: "Sunrise Over Minato", src: 'songs/tokyo-sunrise-over-minato.mp3'},
  tokyo_tokyo_treetops: {title: "Tokyo Treetops", src: 'songs/tokyo-tokyo-treetops.mp3'},
  tokyo_twilight_at_the_terrace: {title: "Twilight at the Terrace", src: 'songs/tokyo-twilight-at-the-terrace.mp3'},
  tokyo_window_facing_east: {title: "Window Facing East", src: 'songs/tokyo-window-facing-east.mp3'},
  tokyo_windows_over_the_skyline: {title: "Windows Over the Skyline", src: 'songs/tokyo-windows-over-the-skyline.mp3'},
  desert_amber_light_over_the_dunes: {title: "Amber Light Over the Dunes", src: 'songs/desert-amber-light-over-the-dunes.mp3'},
  desert_before_the_first_star: {title: "Before the First Star", src: 'songs/desert-before-the-first-star.mp3'},
  desert_beyond_the_golden_dunes: {title: "Beyond the Golden Dunes", src: 'songs/desert-beyond-the-golden-dunes.mp3'},
  desert_copper_sun_at_the_oasis: {title: "Copper Sun at the Oasis", src: 'songs/desert-copper-sun-at-the-oasis.mp3'},
  desert_mirage_over_the_canyon: {title: "Mirage Over the Canyon", src: 'songs/desert-mirage-over-the-canyon.mp3'},
  desert_morning_at_the_oasis: {title: "Morning at the Oasis", src: 'songs/desert-morning-at-the-oasis.mp3'},
  desert_sunlight_upon_the_dunes: {title: "Sunlight Upon the Dunes", src: 'songs/desert-sunlight-upon-the-dunes.mp3'},
  desert_the_deserts_last_light: {title: "The Desert's Last Light", src: 'songs/desert-the-deserts-last-light.mp3'},
  desert_where_the_dunes_bend: {title: "Where the Dunes Bend", src: 'songs/desert-where-the-dunes-bend.mp3'},
  desert_where_the_falcon_turns: {title: "Where the Falcon Turns", src: 'songs/desert-where-the-falcon-turns.mp3'},
  desert_where_the_horizon_bends: {title: "Where the Horizon Bends", src: 'songs/desert-where-the-horizon-bends.mp3'}
};
const radioTrack = id => RADIO_TRACKS[id] || TRACKS[id];
const STATIONS = [
  {id: 'lowfly', name: 'Low-Fly Hip Hop', songs: ['lowfly_after_the_downpour', 'lowfly_afternoon_aviary', 'lowfly_glass_against_the_rain', 'lowfly_morning_on_the_sill', 'lowfly_morning_on_the_windowsill', 'lowfly_porch_swing_pocket', 'lowfly_quiet_trills_at_dusk', 'lowfly_spinning_in_the_light', 'lowfly_sunday_at_the_window', 'lowfly_velvet_perch']},
  {id: 'easy', name: 'Easy Nesting', songs: ['easy_amber_afternoon', 'easy_coffee_on_the_veranda', 'easy_first_light_on_the_branch', 'easy_light_through_the_blinds', 'easy_morning_on_the_wooden_fence', 'easy_sunday_morning_on_the_terrace', 'easy_sunlight_on_the_bookshelf', 'easy_sunlight_on_the_floor', 'easy_sunlight_on_the_manuscript', 'easy_terracotta_morning']},
  {id: 'jazz', name: 'Flight Jazz', songs: ['jazz_across_the_morning_terrace', 'jazz_coffee_at_the_window_sill', 'jazz_gliding_at_daybreak', 'jazz_morning_on_the_terrace', 'jazz_over_the_morning_rim', 'jazz_paper_and_pour_over', 'jazz_sunday_on_the_veranda', 'jazz_terrace_at_seven', 'jazz_twelve_stories_up', 'jazz_window_seat']},
  {id: 'samba', name: 'Samba Skies', songs: ['samba_abraco_tropical', 'samba_ceu_de_anil', 'samba_ceu_sem_defeito', 'samba_entardecer_coral', 'samba_manha_de_seda', 'samba_palms_at_twilight', 'samba_rincao_de_luz', 'samba_salt_laced_breeze', 'samba_tarde_dourada', 'samba_tides_of_the_plaza']},
  {id: 'folk', name: 'Free Range Folk', songs: ['folk_above_the_valley_floor', 'folk_beneath_the_canopy', 'folk_beyond_the_autumn_chill', 'folk_lines_on_a_frozen_stream', 'folk_shoulders_of_an_autumn_breeze', 'folk_the_morning_holds_its_breath', 'folk_two_miles_past_the_gravel', 'folk_where_the_river_bends', 'folk_where_the_valley_folds', 'folk_worn_paper_roads']},
  {id: 'neural', name: 'Neural Nest', songs: ['neural_blueprint_for_clarity', 'neural_calculated_bloom', 'neural_geometry_of_intent', 'neural_measured_steps', 'neural_pattern_of_the_orchard_floor', 'neural_patterns_in_the_glass', 'neural_subterranean_logic', 'neural_symmetry_of_motion', 'neural_synchronized_murmuration', 'neural_the_geometry_of_flight', 'neural_the_geometry_of_thought', 'neural_the_measured_pace', 'neural_the_minds_geometry', 'neural_the_quiet_study']},
  {id: 'clear', name: 'Clear Skies', songs: ['clear_a_view_from_the_ridge', 'clear_coffee_on_the_porch', 'clear_glass_desk_theory', 'clear_golden_hour_ascent', 'clear_morning_through_the_pane', 'clear_petals_catching_light', 'clear_the_unwritten_day', 'clear_the_window_opens_wide', 'clear_wide_open_morning', 'clear_window_facing_east']},
  {id: 'cloud', name: 'Cloud Drift', songs: ['cloud_above_the_cloud_line', 'cloud_above_the_cloud_ocean', 'cloud_above_the_horizon_line', 'cloud_above_the_morning_mist', 'cloud_above_the_weather', 'cloud_beyond_the_white_layer', 'cloud_paper_planes_in_june', 'cloud_sunrise_through_feathers', 'cloud_weightless_at_first_light']},
  {id: 'spirit', name: 'Skyward Spirit', songs: ['spirit_across_the_canyon_floor', 'spirit_amber_morning_mesa', 'spirit_breath_of_ancient_cedar', 'spirit_canyon_floor_at_dawn', 'spirit_high_desert_solitude', 'spirit_high_mesa_at_first_light', 'spirit_light_upon_the_mesa', 'spirit_painted_horizon', 'spirit_shadows_on_the_mesa', 'spirit_where_red_rocks_meet_the_sky']},
  {id: 'rock', name: 'Flock & Roll', songs: ['rock_a_bird_without_a_name', 'rock_beyond_the_wire', 'rock_burning_in_the_undertow', 'rock_concrete_cage', 'rock_gravity_unbound', 'rock_lightning_breaks_the_rain', 'rock_overdrive_at_dawn', 'rock_shadow_on_the_swell', 'rock_the_whole_damn_sky', 'rock_three_chords_and_a_tail_feather']},
  {id: 'tropic', name: 'Tropical Rhythms', songs: ['tropic_canopy_call', 'tropic_flock_of_only_two', 'tropic_harmony_by_the_sea', 'tropic_heart_on_the_trade_wind', 'tropic_home_beyond_the_silver_sea', 'tropic_palms_against_the_sky', 'tropic_quiet_wing', 'tropic_sea_of_indigo', 'tropic_trade_wind_soliloquy', 'tropic_underneath_the_vine']},
  {id: 'edm', name: 'Electronic Dance Migration', songs: ['edm_above_the_obsidian_ridge', 'edm_ascent_to_the_divine', 'edm_crossing_the_silver_mirror', 'edm_currents_of_the_open_air', 'edm_midnight_migration', 'edm_pure_kinetic_grace', 'edm_riding_the_light', 'edm_sliver_of_gold', 'edm_thermal_rise', 'edm_where_we_rise']},
  {id: 'focus', name: 'Deep Focus', songs: ['focus_above_the_cloud_bank', 'focus_above_the_cloud_line', 'focus_clear_air_ascent', 'focus_effortless_ascent', 'focus_glass_and_oak', 'focus_high_branch_view', 'focus_north_of_the_morning', 'focus_the_weightless_horizon', 'focus_the_weightless_hour', 'focus_thermal_currents']},
  {id: 'bolly', name: 'Birds of Bollywood', songs: ['bolly_above_the_minarets', 'bolly_bandits_of_the_green_wings', 'bolly_beyond_the_lantern_glow', 'bolly_chand_ke_neeche', 'bolly_chatton_pe_mulaqat', 'bolly_dil_ka_ameer', 'bolly_dil_ki_udaan', 'bolly_dil_mein_baji_re_shehnai', 'bolly_indigo_wings', 'bolly_jheel_ki_pukaar', 'bolly_mor_da_natch', 'bolly_nachle_dil_khul_ke', 'bolly_pankh_khule', 'bolly_pankhon_mein_aasmaan', 'bolly_petrichor_on_my_wings', 'bolly_samundar_ke_paar', 'bolly_snowmelt_at_dawn', 'bolly_under_the_monsoon_bough', 'bolly_where_rhododendrons_bloom', 'bolly_wings_above_the_concrete']},
  {id: 'paris', name: 'Parisian Perch', songs: ['paris_a_la_table_deux', 'paris_le_reveil_des_paves', 'paris_loin_du_tumulte', 'paris_mon_bel_ami_a_plumes_noires', 'paris_monsieur_le_pigeon', 'paris_oiseau_de_paris', 'paris_sous_le_bleu_de_l_aquarelle', 'paris_sous_une_lune_souveraine', 'paris_sundown_on_rue_lepic', 'paris_valse_des_toits', 'paris_velours_de_nuit', 'paris_wrought_iron_morning']},
  {id: 'tokyo', name: 'Tokyo Treetops', songs: ['tokyo_amber_bay_drive', 'tokyo_beyond_the_wind', 'tokyo_glass_tower_glide', 'tokyo_kaze_no_sanpo', 'tokyo_morning_over_the_treetops', 'tokyo_sunrise_over_minato', 'tokyo_tokyo_treetops', 'tokyo_twilight_at_the_terrace', 'tokyo_window_facing_east', 'tokyo_windows_over_the_skyline']},
  {id: 'desert', name: 'Desert Mirage', songs: ['desert_amber_light_over_the_dunes', 'desert_before_the_first_star', 'desert_beyond_the_golden_dunes', 'desert_copper_sun_at_the_oasis', 'desert_mirage_over_the_canyon', 'desert_morning_at_the_oasis', 'desert_sunlight_upon_the_dunes', 'desert_the_deserts_last_light', 'desert_where_the_dunes_bend', 'desert_where_the_falcon_turns', 'desert_where_the_horizon_bends']}
];
let radio = null;
const stationOf = id => STATIONS.find(x => x.id === id) || STATIONS[0];
// in radio mode the bird can be muted: while the radio plays and the mute is on, its own voice and the passing flock are silent (the beak stays
// shut too, since it follows the voice) and it does not warble along; the music is untouched. Everything comes back when the radio stops
// The mixer: a volume for the bird, the radio and the rain (100 is the usual level, up to 150), a mute for each, and one mute for everything.
// The rain's mute is the same switch as its "Sound on / off"
function mixG(k) { const m = st.mix || (st.mix = {}); return m[k + 'Mute'] ? 0 : Math.pow((m[k] == null ? 100 : m[k]) / 100, 1.6); }
const mixMuted = k => k === 'rain' ? st.rainSnd === false : !!(st.mix || {})[k + 'Mute'];
function applyMix() {
  if (ctx && voice) { const t = ctx.currentTime, b = mixG('bird'); voice.gain.setTargetAtTime(b, t, 0.05); far.gain.setTargetAtTime(0.7 * b, t, 0.05); }
  applyVolume(); rainSound(); sceneSound(); mixBtns();
}
function mixBtns() {
  const mb = $('#mixBtn'); if (!mb) return; const off = ['bird', 'radio', 'rain'].filter(mixMuted), ma = $('#muteAll');
  mb.textContent = (st.muteAll ? '🔇 Muted' : off.length ? '🔉 Volume' : '🔊 Volume') + ' ▾'; mb.classList.toggle('mut', !!st.muteAll); ma.textContent = st.muteAll ? '🔇 All' : '🔊 All'; ma.classList.toggle('on', !!st.muteAll); ma.setAttribute('aria-pressed', !!st.muteAll); const mc = $('#micBtn'); mc.textContent = st.micOff ? '🎤 Mic off' : (radio || song) ? '🎤 Mic paused' : '🎤 Mic on'; mc.classList.toggle('on', !!st.micOff); mc.setAttribute('aria-pressed', !!st.micOff);
  for (const k of ['bird', 'radio', 'rain']) { const b = $('#mixMute-' + k), r = $('#mixVol-' + k), m = mixMuted(k); if (!b) continue; b.textContent = (m ? '🔇 ' : {bird: '🐦 ', radio: '🎵 ', rain: '🌧 '}[k]) + {bird: 'Bird', radio: 'Music', rain: 'Scene'}[k]; b.classList.toggle('cur', m); b.setAttribute('aria-pressed', m); const sm = st.mix || {}; r.value = sm[k] == null ? 100 : sm[k]; r.style.opacity = m ? 0.45 : 1; }
  const mv = $('#mixVol-all'); if (mv) { mv.value = st.vol; mv.style.opacity = st.muteAll ? 0.45 : 1; }
}
// the microphone switch: off lets go of the microphone altogether (the app stops listening and never answers), on picks it up again
// While music plays (the radio or an act's song) the microphone is let go. On Android an open microphone puts the whole phone into call mode,
// and then every sound of the page, music included, comes out of the thin call speaker path; the volume buttons even turn the call volume.
// When the music stops the microphone comes back by itself (unless it was switched off)
let micBusy = false, micUsed = false;
// Letting go of the microphone alone does not bring Android out of call mode: the page's sound engine stays on the call path. So when music
// starts after the microphone has been open, the sound engine is closed and a fresh one made, which has never had a microphone
function freshAudio() {
  if (!ctx) return; const old = ctx; hush();
  try { if (rainSnd) for (const l of Object.values(rainSnd.layers)) l.src.stop(); } catch (e) {}
  if (scnNow) { for (const o of scnNow.layers) if (o) scnStop(o); scnNow = null; }
  rainSnd = null; ambient = null; ctx = master = voice = far = voiceAn = bg = null; Mic.an = null; voiceFree = 0; micUsed = false;
  setTimeout(() => { try { old.close(); } catch (e) {} }, 200);
  ensureAudio(); rainSound(); sceneSound();
}
function musicMic() {
  const music = !!radio || !!song, want = awake && !st.micOff && !music && !moOn();
  if (Mic.on) micUsed = true;
  if (!want && Mic.on) { stopListening(); if (music && (radio || song.el)) freshAudio(); mixBtns(); setStatus(); if (awake && !song) setCap(quietNow() ? 'Quiet hours' : 'Enjoying the music'); }
  else if (want && !Mic.on && !micBusy) { micBusy = true; micUsed = true; Promise.resolve(startListening()).finally(() => { micBusy = false; mixBtns(); setStatus(); if (awake && !song && !radio) setCap(quietNow() ? 'Quiet hours' : (Mic.on ? 'Listening' : 'Awake')); }); }
  else { if (music && micUsed && !Mic.on && (radio || song.el)) freshAudio(); mixBtns(); }
  if (!music) try { if (navigator.mediaSession && navigator.mediaSession.metadata) navigator.mediaSession.metadata = null; } catch (e) {}
}
setInterval(musicMic, 700);
// the phone's own media controls (lock screen, notification) show what is playing and can skip
function mediaInfo(title, artist, stId) { mediaSet(title, artist, stId); }   // modes.js: lock screen, notification and headset controls
async function setMic(on) { st.micOff = !on; save(); if (!on) stopListening(); else if (awake && !Mic.on && !radio && !song && !moOn()) await startListening(); mixBtns(); setStatus(); if (awake) setCap(quietNow() ? 'Quiet hours' : (Mic.on ? 'Listening' : 'Awake')); }
function mixMute(k) { if (k === 'rain') { setRainSnd(st.rainSnd === false); } else { const m = st.mix || (st.mix = {}); m[k + 'Mute'] = !m[k + 'Mute']; save(); } applyMix(); }
function radioBtns() { const b = $('#radioBtn'), n = $('#radioStn'), k = $('#radioSkip'); if (!b) return; b.classList.toggle('on', !!radio); b.textContent = radio ? '📻 Radio on' : '📻 Radio'; n.textContent = stationOf(st.station).name + ' ▾'; k.hidden = !radio; }
function stopRadio() { if (!radio) return; radioRemember(radio); const r = radio; radio = null; sleepOff(); clearTimeout(r.wt); clearTimeout(r.gt); clearInterval(r.hb); musicMood(null); try { r.el.pause(); } catch (e) {} radioBtns(); }
function radioNext() {
  if (!radio) return; const r = radio, stn = stationOf(st.station); if (r.last) (r.hist || (r.hist = [])).push(r.last);
  const nope = id => (st.nope || []).includes(id);   // songs marked "not for me" are never picked
  const liked = () => (st.favTr || []).filter(id => radioTrack(id) && radioTrack(id).src && vocalOk(id) && !nope(id));
  if (st.radioFav && !liked().length) { st.radioFav = false; save(); toast('No liked songs to play. Tap ☆ on a song to like it'); }   // shuffle likes with nothing liked falls back to the stations
  if (!r.queue.length) { const l = (st.radioFav ? liked() : st.radioAll && st.radioSet ? [...new Set(st.radioSet.flatMap(id => (STATIONS.find(x => x.id === id) || {songs: []}).songs))] : st.radioAll ? [...new Set(STATIONS.filter(x => !(st.nopeSt || []).includes(x.id)).flatMap(x => x.songs))] : stn.songs).filter(id => radioTrack(id) && radioTrack(id).src && vocalOk(id) && !nope(id)); noRepeat(l, r); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } if (l.length > 1 && l[0] === r.last) l.push(l.shift()); r.queue = l; }
  const id = r.queue.shift(); if (!id) { const all = st.radioAll ? STATIONS.flatMap(x => x.songs) : stn.songs, any = all.length; stopRadio();
    if (any && all.every(x => nope(x) || !vocalOk(x)) && all.some(x => nope(x) && vocalOk(x))) { toast('Every song here is marked "not for me". Bring some back in the Radio panel'); return; }
    vocalEmpty(any); return; }
  radioPlay(r, id);
}
// back: to the start of this song, or to the one before if this one has only just begun
function radioBack() { const r = radio; if (!r) return; if (r.el.currentTime > 4 || !(r.hist && r.hist.length)) { try { r.el.currentTime = 0; } catch (e) {} r.el.play().catch(() => {}); return; } if (r.last) r.queue.unshift(r.last); radioPlay(r, r.hist.pop()); }
const stationFor = id => st.radioAll ? STATIONS.find(x => x.songs.includes(id)) || stationOf(st.station) : stationOf(st.station);
function radioPlay(r, id) {
  const stn = stationFor(id); r.last = id; r.el.src = songUrl(radioTrack(id).src); musicMood(radioTrack(id).src); mediaInfo(radioTrack(id).title, stn.name, stn.id); r.el.play().catch(() => { if (radio === r) { stopRadio(); toast('The radio could not start. Tap Radio again'); } }); onRadioTrack(id, stn.id);   // no pop-up naming the song (Kyle, 2026-12-13: it blocked the view); the song bar and the Radio panel show it
}
// while the radio plays the bird now and then warbles along with the music by itself: a short soft warble from its usual recordings,
// never over its own voice, over your bird while it is calling, or in quiet hours
// the eyes follow the music: wide open for fast, intense songs (rock, dance, or 125 BPM and up), drifting half shut now and then
// for slow, calm ones (the focus and ambient stations, below 110 BPM); other songs leave the eyes as they are
const CALM_ST = ['focus', 'neural', 'cloud', 'spirit', 'clear', 'easy'], HARD_ST = ['rock', 'edm'];
function musicMood(src) {
  let m = null; if (src) { const k = src.replace(/^.*?(songs\/)/, '$1'), tp = TEMPO[k], p = k.slice(6).split('-')[0], bpm = tp ? tp.bpm : 0;
    if (HARD_ST.includes(p) || bpm >= 125) m = 'intense'; else if (CALM_ST.includes(p) && (!bpm || bpm < 110)) m = 'calm'; }
  FL.forEach(b => b.setMusic && b.setMusic(m));
}
function radioWarble(r) {
  clearTimeout(r.wt); r.wt = setTimeout(() => {
    if (radio !== r) return; radioWarble(r);
    if (!awake || napping || song || staging || lifeQuiet() || Date.now() < (r.busy || 0) || mixG('bird') === 0 || r.el.paused || quietNow() || !bufs.size || Mic.cur || ctx.currentTime < voiceFree + 1.5 || Date.now() < singing) return;
    const d = warble({sec: rand(1.6, 4.5), level: rand(0.5, 0.72), words: false}); if (!(d > 0)) return;
    pending = {id: null, t: Date.now() + d * 1000}; $('#lastReply').textContent = 'Warbled along with the radio · ' + d.toFixed(2) + ' s';
    if (Math.random() < 0.5) setTimeout(() => Bird.startAct('bob', performance.now()), rand(200, 700));
    setCap('Warbling along'); setTimeout(() => { if (awake) setCap(restCap()); }, d * 1000 + 700);
  }, rand(r.wn ? 14 : 6, r.wn ? 38 : 12) * 1000); r.wn = 1;
}
// what the caption says when the bird is doing nothing in particular
const restCap = () => quietNow() ? 'Quiet hours' : (radio || song) ? 'Enjoying the music' : Mic.on ? 'Listening' : 'Awake';
// now and then, while the radio plays, the bird grooves: slow head bobs in time with the song (one every beat, or every other beat when the
// song is quick), for 10 to 20 seconds, starting on a beat. The beat of each song is measured ahead (tools/tempo.py)
const TEMPO = (() => { try { return JSON.parse($('#tempoData').textContent) || {}; } catch (e) { return {}; } })();
function radioGroove(r) {
  clearTimeout(r.gt); r.gt = setTimeout(() => {
    if (radio !== r) return; radioGroove(r);
    const el = r.el, tp = TEMPO[(el.getAttribute('src') || '').replace(/^.*?(songs\/)/, '$1')];
    if (!awake || napping || song || staging || lifeQuiet() || !tp || el.paused || el.currentTime < 4 || !(el.duration - el.currentTime > 25) || Date.now() < (r.busy || 0)) return;
    const beat = 60 / tp.bpm, per = beat * (tp.bpm > 96 ? 2 : 1), n = Math.round(rand(10, 20) / per);
    const k = Math.ceil((el.currentTime - tp.off) / per + 0.05), wait = (tp.off + k * per - el.currentTime) * 1000;
    r.busy = Date.now() + wait + n * per * 1000 + 2000;
    setTimeout(() => { if (radio !== r || el.paused) return; FL.forEach((b, i) => setTimeout(() => b.startAct('groove', performance.now(), {per, n, fast: tp.bpm > 96}), i * 40));
      setCap('Grooving out'); setTimeout(() => { if (awake && radio === r) setCap(restCap()); }, n * per * 1000 + 300); }, Math.max(0, wait));
  }, rand(r.gn ? 25 : 10, r.gn ? 60 : 18) * 1000); r.gn = 1;
}
// in the loud, driving stretches of a rock or dance song (measured ahead by tools/tempo.py as `hot`), the bird headbangs on the beat
// for 10 to 18 seconds, rests a few seconds, and goes again while the stretch lasts
function radioBang(r) {
  clearInterval(r.hb); r.hb = setInterval(() => {
    if (radio !== r) { clearInterval(r.hb); return; }
    const el = r.el, tp = TEMPO[(el.getAttribute('src') || '').replace(/^.*?(songs\/)/, '$1')];
    if (!awake || napping || song || staging || lifeQuiet() || !tp || !tp.hot || !tp.hot.length || el.paused || Date.now() < (r.busy || 0)) return;
    const now = el.currentTime, seg = tp.hot.find(s => now >= s[0] - 0.5 && now < s[1] - 6); if (!seg) return;
    const beat = 60 / tp.bpm, per = beat, n = Math.max(8, Math.round(Math.min(seg[1] - now - 1, rand(10, 18)) / per));   // a bang on every beat: 1, 2, 3, 4
    const k = Math.ceil((now - tp.off) / per + 0.05), wait = (tp.off + k * per - now) * 1000, secs = n * per * 1000;
    r.busy = Date.now() + wait + secs + rand(4, 10) * 1000;
    setTimeout(() => { if (radio !== r || el.paused) return; FL.forEach((b, i) => setTimeout(() => b.startAct('headbang', performance.now(), {per, n}), i * 40));
      setCap('Headbanging'); setTimeout(() => { if (awake && radio === r) setCap(restCap()); }, secs + 300); }, Math.max(0, wait));
  }, 1000);
}
function playRadio() {
  if (radio) { stopRadio(); return; }
  if (staging) { toast('One moment, the birds are changing over'); return; }
  ensureAudio();   // the radio no longer wakes a sleeping or dozing bird (Kyle, 2026-12-17): it sleeps on, and the music plays
  if (song) { shuf = null; stopSong(); }                        // a performance ends: the act flies off and your own birds come back
  // the radio plays straight from the phone's own music player, not through the app's sound engine, so the songs sound as they do anywhere else
  const el = new Audio(); el.preload = 'auto'; el.volume = radioVol();
  const r = radio = {el, queue: [], last: '', errs: 0};
  el.addEventListener('ended', () => { if (radio === r) { r.errs = 0; if (sleepAtEnd()) return; if (st.repeat) { try { el.currentTime = 0; el.play(); return; } catch (e) {} } radioNext(); } }); el.addEventListener('error', () => { if (radio !== r) return; if (!navigator.onLine) { netWait(r); return; } if (++r.errs > 3) { stopRadio(); toast('The radio could not load its songs. Check the internet and tap Play'); } else radioNext(); });
  radioWire(r); radioBtns(); musicMic(); if (!radioResume(r)) radioNext(); radioWarble(r); radioGroove(r); radioBang(r);
}
function setStation(id) { st.radioFav = false; st.radioSet = null; st.station = stationOf(id).id; save(); radioBtns(); if (radio) { radio.queue = []; radioNext(); } }
const songAct = id => allActs().find(a => a.song === id || (TRACKS[id] && TRACKS[id].act === a.act_id)) || null;
const songActs = () => { const out = []; for (const id of Object.keys(TRACKS)) { const a = songAct(id); if (a && !out.includes(a)) out.push(a); } return out; };
const songsOf = actId => songList().filter(x => x[0] !== 'jam' && (!actId || (songAct(x[0]) || {}).act_id === actId));
const shownSongs = () => { const l = st.act ? songsOf(st.act) : []; return l.length ? l : songList(); };
function nextShuffle() {
  if (!shuf) return; if (!shuf.queue.length) { const l = shuf.list ? shuf.list.slice() : songsOf(shuf.act).map(x => x[0]); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } if (l.length > 1 && l[0] === shuf.last) l.push(l.shift()); shuf.queue = l; }
  const id = shuf.queue.shift(); if (!id) { shuf = null; return; } shuf.last = id; st.song = id; $('#songPick').value = id; save(); toast('♪ ' + (songList().find(x => x[0] === id) || [0, ''])[1]);
  if (song) cutSong(); if (staging) pendingPlay = true; else playSong();
}
function startShuffle(actId) { if (!songsOf(actId).length) return; shuf = {act: actId || '', queue: [], last: song ? st.song : ''}; toast(actId ? 'Shuffling ' + ((allActs().find(a => a.act_id === actId) || {}).display_name || 'performer') : 'Shuffling all songs'); nextShuffle(); }
function stepSong(d) {
  if (shuf && song && !staging) { nextShuffle(); return; }
  const list = shownSongs(), i = Math.max(0, list.findIndex(x => x[0] === (st.song || 'perch'))), nx = list[(i + d + list.length) % list.length], was = !!song || pendingPlay;
  st.song = nx[0]; $('#songPick').value = nx[0]; save(); toast('♪ ' + nx[1]);
  if (staging) { pendingPlay = was || pendingPlay; return; }
  if (song) { cutSong(); if (staging) pendingPlay = true; else playSong(); }
}
function playTrack(tr, from) {
  // the song plays straight from the phone's own music player, as the radio does, never through the app's sound engine
  const el = new Audio(songUrl(tr.src)), n = FL.length, bus = null; el.preload = 'auto'; el.volume = songVol(); if (from > 0) { try { el.currentTime = from; } catch (e) {} el.addEventListener('loadedmetadata', () => { if (el.currentTime < from - 1) el.currentTime = from; }, {once: true}); }
  const V = voxOf(tr.src);
  if (tr.env && !tr.envA) { const s = atob(tr.env); tr.envA = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) tr.envA[i] = s.charCodeAt(i); }
  // The singing is driven by the song itself as it plays. Only the band a voice lives in (300 Hz to 3.5 kHz) is heard, so a kick drum or a bass note
  // opens no beak. Its level is followed quickly (up in about 20 ms, down in about 50), measured against its own recent peak and its own recent floor:
  // what opens the beak is each syllable standing up out of the music under it, and in the gap between two words the beak snaps shut.
  const vox = {t: 0, env: 0, pk: 1e-6, fl: 0, open: 0, hold: 0, hi: 0, cm: 1200};
  const vocal = () => { const tn = performance.now(), dt = Math.min(0.1, (tn - vox.t) / 1000); if (dt < 0.005) return vox; vox.t = tn; if (!V || el.paused) { vox.open = vox.hold = vox.hi = 0; return vox; }
    // the voice band's strength and pitch at this moment of the song, measured ahead of time (tools/vox.py), as the app used to measure them live
    const fi = Math.min(V.v.length - 1, Math.max(0, Math.round(el.currentTime * V.rate))), v = Math.pow(10, (V.v[fi] / 2 - 100) / 20), cen = 300 + V.c[fi] * 12.6;
    vox.env += (v - vox.env) * (1 - Math.exp(-dt / (v > vox.env ? 0.02 : 0.05)));
    vox.pk = Math.max(vox.pk * Math.exp(-dt / 8), vox.env, 1e-6);
    vox.fl = vox.env < vox.fl ? vox.env : vox.fl + (vox.env - vox.fl) * (1 - Math.exp(-dt / 0.32));
    const rel = vox.env / vox.pk, mod = (vox.env - vox.fl) / vox.pk;
    let o = rel < 0.2 ? 0 : clamp(0.06 * (rel - 0.2) / 0.8 + 2.7 * mod, 0, 1); if (o < 0.13) o = 0;                       // the gate: under it the beak is shut
    vox.open = o; vox.hold += ((rel > 0.55 ? 1 : 0) - vox.hold) * (1 - Math.exp(-dt / 0.45));                               // a long, strong note
    if (rel > 0.3) vox.cm += (cen - vox.cm) * (1 - Math.exp(-dt / 5)); vox.hi = rel > 0.3 ? clamp((cen - vox.cm) / 500, 0, 1) : 0;   // a note pitched above the song's usual run
    return vox; };
  // how far a singer's beak may open: small and crisp in a verse, wider in a big chorus (as shares of the widest the beak can go)
  const CAPS = [0.36, 0.43, 0.66];
  const singOf = (g, k, P) => { if (!g) return P ? {open: 0, throat: 0, tilt: 0, side: 1, pose: P, wide: P.wide} : 0; const v = vocal(), o = g.open != null ? g.open : v.open * g.cap; return {open: o, throat: 0.25 * (g.open != null ? g.open : v.open), tilt: Math.max(v.hi, v.hold), side: k % 2 ? 1 : -1, pose: P || null, gape: P ? P.gape : 1, wide: P ? P.wide : 0}; };
  const gateOf = c => ({cap: c[7] && c[7].max != null ? c[7].max : CAPS[c[5]] ?? CAPS[1], open: c[7] && c[7].open != null ? c[7].open : null});
  const live = () => vocal().open;
  let places = n === 1 ? ['LCR'] : n === 2 ? ['LC', 'R'] : ['L', 'C', 'R']; const idx = {};
  // performers of an act sing the part their voice role names; parts nobody holds go to the lead
  { const roles = FL.map(b => ROLE[b.getSpec().role] || ''); if (roles.some(Boolean)) { places = roles.slice(); const lead = Math.max(0, roles.indexOf('C')); for (const L of 'LCR') if (!places.some(q => q.includes(L))) places[lead] += L; }
    // a sheet of named moves speaks of the birds by where they stand, so there each bird answers to its own place on the branch
    if (tr.moves && n > 1) { places = n === 2 ? ['L', 'R'] : ['L', 'C', 'R']; if (n === 2) places[Math.max(0, roles.indexOf('C'))] += 'C'; } for (const L of 'LCR') idx[L] = Math.max(0, places.findIndex(q => q.includes(L))); }
  const now = () => el.currentTime, beat = () => (now() - tr.off) * tr.bpm / 60, envAt = t => { if (!tr.envA) return live(); const x = t * 40, i = Math.floor(x), a = tr.envA[i] || 0, b = tr.envA[i + 1] || 0; return (a + (b - a) * (x - i)) / 255; };
  let ci = 0; const holds = FL.map(() => 0);
  // with nobody to look at a bird looks off to one side or the other, changing every few seconds, and only rarely straight out at the viewer
  const away = (k, t) => { const i = Math.floor((t + k * 0.9) / 2.7), h = Math.abs(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1; return h < 0.07 ? 0 : [-44, -30, -20, 20, 30, 44][Math.floor(h * 6) % 6]; };
  const cueFor = k => () => {
    const t = now(); while (ci < tr.cues.length - 1 && t >= tr.cues[ci][1]) ci++; while (ci > 0 && t < tr.cues[ci][0]) ci--;
    const c = tr.cues[ci], me = places[k], sings = [...me].some(p => c[2].includes(p)), tgt = c[3] ? idx[c[3]] : -1, chorus = c[2].length === 3 || /chorus|belt|hit|party|climax/.test(c[4]);
    const sv = sings ? singOf(gateOf(c), k) : 0, sing = sv ? sv.open : 0; holds[k] = sv ? sv.tilt : 0;
    // how big the section is: quiet intro and outro, medium verses, full choruses
    const en = c[5] != null ? c[5] : t < 8 || (t >= 136 && t < 164) ? 0 : (t >= 24 && t < 56) || (t >= 104 && t < 136) ? 2 : 1;
    const solo = n > 1 && c[2].length === 1, lead = solo ? idx[c[2]] : -1, backing = solo && lead !== k;
    let mv = cueMove(c[4], me.length > 1 ? (c[2] && me.includes(c[2][0]) ? c[2][0] : me[0]) : me, sings, tgt), amp = [0.45, 0.9, 1.45][en] * (sings ? 1 : 0.85);
    if (backing && mv !== 'hop' && mv !== 'pose' && mv !== 'tilt' && mv !== 'salute') { mv = 'nod'; amp *= 0.6; }      // behind a soloist the other two pull in to a small nod, turned toward the singer
    const to = backing ? lead : tgt;
    return {sing, on: sings ? 1 : 0, thr: sv ? sv.throat : 0, hold: holds[k], look: to < 0 || to === k ? away(k, t) : (to > k ? 1 : -1) * 56, mv, uni: /sync|unison|trio_chorus/.test(c[4]), amp, en, solo: solo && lead === k ? 1 : 0, sd: k < (n - 1) / 2 ? -1 : 1, slot: k, prog: (t - c[0]) / (c[1] - c[0])};
  };
  let mvT = 0;
  if (tr.moves) {
    // a song led by named moves: the bird is not dancing, it sings and does its own moves when the sheet calls them, then rests
    const state = FL.map(() => ({cue: -1, last: 0, n: 0, done: {}})), sings = FL.map(() => null), poses = FL.map(() => null);
    const doMv = (b, mv, inten) => { if (!mv) return; if (mv === 'notice') (b === Bird ? noticeOne : b.notice)(); else if (mv === 'fly') b.flyOff({away: 1.6}); else b.actNow(mv, 0.3 + inten * 0.8); };
    FL.forEach((b, k) => b.setSing(() => song === s ? singOf(sings[k], k, poses[k]) : 0));   // a bird that is not one of the singers of the moment keeps its beak shut
    // each bird follows its own part: the latest cue aimed at its place (or at everyone), so three parts can run at once
    const mine = (c, me) => (c[6] && c[6].target || c[2] || 'LCR').split('').some(q => me.includes(q));
    const lookAt = (b, k, x) => { if (!x.look) return false; if (x.look === 'cam') b.glance(0); else { const to = idx[x.look]; if (to === k) return false; b.glance((to > k ? 1 : -1) * (50 + Math.random() * 12)); } return true; };
    mvT = setInterval(() => { if (song !== s) return; const t = now();
      FL.forEach((b, k) => { const me = places[k], stt = state[k]; let j = -1, sg = 0; b.quiet(2.5);
        for (let q = 0; q < tr.cues.length; q++) { const c = tr.cues[q]; if (t >= c[1]) continue; if (t >= c[0] && !sg && [...me].some(l => c[2].includes(l))) sg = c; if (c[6] && t >= c[0] - c[6].pre && mine(c, me)) j = q; }
        const c = j < 0 ? null : tr.cues[j], x = c && c[6];
        sings[k] = sg ? gateOf(sg) : null;
        { let P = null; for (const c of tr.cues) if (c[8] && t >= c[0] && t < c[1] && [...me].some(l => c[8].who.includes(l))) P = c[8]; poses[k] = P; }   // the stage pose the sheet holds at this moment, if any
        if (!x) return;
        const go = mv => { if (mv === 'notice' && lookAt(b, k, x)) return; doMv(b, mv, x.inten); };
        if (stt.cue !== j) { stt.cue = j; stt.n = 1; stt.last = t; stt.done = {[x.move]: 1}; go(x.move); return; }
        if (b.test.act || t > c[1] - 1.5 || t - stt.last < 1.2 + (1 - x.inten) * 4) { if (!b.test.act) { if (x.look && Math.random() < (x.look === 'cam' ? 0.015 : 0.04)) lookAt(b, k, x); } return; }
        const seq = [x.move, x.second].filter(Boolean), nx = seq[stt.n % seq.length]; stt.n++; if (!MOVE_REPEAT.has(nx) && stt.done[nx]) return; stt.done[nx] = 1; stt.last = t; go(nx); }); }, 120);
  } else
  FL.forEach((b, i) => b.dance({beat, cue: cueFor(i), pf: profOf(b.getSpec().prof), secs: tr.secs + 3, seed: 5 + i * 23 + Math.floor(Math.random() * 1000), amp: [1, 0.92, 1.08][i], lag: 0.12, intro: 0, last: 1e9}));
  const quiet = () => { markOutput(8000); nextCallOut = Math.max(nextCallOut, Date.now() + 20000); nextFlock = Math.max(nextFlock, Date.now() + 30000); };
  mediaInfo(tr.title, ((allActs().find(a => a.act_id === tr.act) || {}).display_name) || 'Perchy');
  const s = song = {id: st.song, bus, el, secs: tr.secs, title: tr.title, timer: 0, mvT, capT: setInterval(() => { if (song !== s) return; quiet(); setCap('♪ ' + tr.title); if (el.ended || el.currentTime >= tr.secs) { clearInterval(s.capT); if (st.repeat) { cutSong(); playSong(0); } else if (shuf) { cutSong(); nextShuffle(); } else { finale(); setTimeout(() => { if (song === s) stopSong(true); }, 8500); } } }, 400)};
  quiet(); setCap('♪ ' + tr.title); songBtns();
  el.addEventListener('error', () => { if (song === s) { stopSong(); toast('The song could not be loaded'); } });
  musicMic();
  el.play().catch(() => { if (song === s) { stopSong(); toast('The song could not start. Tap Play song again'); } });
}
{ const box = $('#songPick'); box.innerHTML = ''; for (const [id, name] of songList()) { const o = document.createElement('option'); o.value = id; o.textContent = name; box.append(o); } if (st.song && st.song !== 'jam' && !TRACKS[st.song]) st.song = 'perch'; }
$('#songPrev').onclick = () => stepSong(-1); $('#songNext').onclick = () => stepSong(1);
$('#songPick').value = st.song || 'perch'; $('#songPick').onchange = e => { st.song = e.target.value; if (st.act && (songAct(st.song) || {}).act_id !== st.act) st.act = ''; save(); if (song) stopSong(); };
$('#songBtn').onclick = playSong;
// full screen: one song button at the top of the stage. A tap plays or stops; holding it opens the list of songs, and a tap on one plays it
{ const wrap = document.createElement('div'), b = document.createElement('button'), menu = document.createElement('div'); wrap.id = 'songFab'; b.type = 'button'; b.id = 'songSideBtn'; menu.id = 'songMenu'; menu.hidden = true; const row = document.createElement('div'), pv = document.createElement('button'), nx = document.createElement('button'); row.className = 'row'; for (const [x, d, t, lab] of [[pv, -1, '‹', 'Previous song'], [nx, 1, '›', 'Next song']]) { x.type = 'button'; x.className = 'step'; x.textContent = t; x.setAttribute('aria-label', lab); x.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); stepSong(d); }); for (const ev of ['pointerdown', 'touchstart', 'mousedown']) x.addEventListener(ev, e => e.stopPropagation()); }
  row.append(pv, b, nx); wrap.append(row, menu); $('.stage').append(wrap);
  // always on the screen under the song button: who performs, shuffle that performer, shuffle everything. Holding the song button lists the songs
  const mk = (txt, cls, fn) => { const m = document.createElement('button'); m.type = 'button'; m.textContent = txt; if (cls) m.className = cls; m.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); fn(); }); for (const ev of ['pointerdown', 'touchstart', 'mousedown']) m.addEventListener(ev, e => e.stopPropagation()); return m; };
  // the performer button opens a scrolling list of every act that has a song
  const row2 = document.createElement('div'), actMenu = document.createElement('div'); row2.className = 'row pick'; actMenu.id = 'actMenu'; actMenu.className = 'drop'; actMenu.hidden = true;
  if (st.act && !songActs().some(a => a.act_id === st.act)) st.act = '';
  const pickAct = id => { actMenu.hidden = true; st.act = id; const l = shownSongs(); if (!l.some(x => x[0] === st.song)) { st.song = l[0][0]; $('#songPick').value = st.song; if (song && !shuf) stopSong(); } save(); songBtns(); };
  const sel = mk('', 'act', () => { if (!actMenu.hidden) { actMenu.hidden = true; return; } menu.hidden = true; actMenu.innerHTML = ''; for (const [v, t] of [['', 'All performers']].concat(songActs().map(a => [a.act_id, a.display_name]))) actMenu.append(mk(t, v === (st.act || '') ? 'cur' : '', () => pickAct(v))); actMenu.hidden = false; });
  sel.id = 'songAct'; sel.setAttribute('aria-label', 'Performer');
  for (const ev of ['pointerdown', 'touchstart', 'mousedown']) actMenu.addEventListener(ev, e => e.stopPropagation());
  const shA = mk('🔀 Shuffle', 'shuf', () => { if (shuf && shuf.act === (st.act || '-')) { stopSong(); return; } if (st.act) startShuffle(st.act); }), shAll = mk('🔀 Shuffle all', 'shuf', () => { if (shuf && !shuf.act) { stopSong(); return; } startShuffle(''); });
  shA.id = 'shufAct'; shAll.id = 'shufAll'; shA.setAttribute('aria-label', 'Shuffle this performer');
  row2.append(sel, shA, shAll); wrap.insertBefore(row2, menu); wrap.insertBefore(actMenu, menu);
  // the radio, always on the screen under them: on and off, which station, and skip to another song
  const row3 = document.createElement('div'), radioMenu = document.createElement('div'); row3.className = 'row pick'; radioMenu.id = 'radioMenu'; radioMenu.className = 'drop'; radioMenu.hidden = true;
  const rb = mk('📻 Radio', 'shuf', () => { radioMenu.hidden = true; playRadio(); }), rs = mk('', 'act', () => { if (!radioMenu.hidden) { radioMenu.hidden = true; return; } menu.hidden = true; actMenu.hidden = true; radioMenu.innerHTML = ''; for (const x of STATIONS) radioMenu.append(mk(x.name, x.id === stationOf(st.station).id ? 'cur' : '', () => { radioMenu.hidden = true; setStation(x.id); if (!radio) playRadio(); })); radioMenu.hidden = false; }), rk = mk('›', 'step', () => { if (radio) radioNext(); });
  rb.id = 'radioBtn'; rs.id = 'radioStn'; rk.id = 'radioSkip'; rs.setAttribute('aria-label', 'Radio station'); rk.setAttribute('aria-label', 'Next song on the radio'); rk.hidden = true;
  for (const ev of ['pointerdown', 'touchstart', 'mousedown']) radioMenu.addEventListener(ev, e => e.stopPropagation());
  row3.append(rb, rs, rk); wrap.insertBefore(row3, menu); wrap.insertBefore(radioMenu, menu); radioBtns();
  document.addEventListener('pointerdown', e => { if (!wrap.contains(e.target)) radioMenu.hidden = true; }, true);
  // one row under the radio for the room and the sound: Rain ▾, Volume ▾, the microphone and 🎲 ▾. Each ▾ opens its own panel under the row,
  // one at a time, and a tap anywhere else closes it
  const rowT = document.createElement('div'), rainP = document.createElement('div'), mixP = document.createElement('div'), diceP = document.createElement('div'); rowT.className = 'row tools';
  const panels = [rainP, mixP, diceP], openP = p => { const was = !p.hidden; for (const x of panels) x.hidden = true; menu.hidden = true; actMenu.hidden = true; radioMenu.hidden = true; p.hidden = was; };
  for (const [p, id] of [[rainP, 'rainPanel'], [mixP, 'mixPanel'], [diceP, 'dicePanel']]) { p.id = id; p.className = 'drop'; p.hidden = true; for (const ev of ['pointerdown', 'touchstart', 'mousedown']) p.addEventListener(ev, e => e.stopPropagation()); }
  document.addEventListener('pointerdown', e => { if (!wrap.contains(e.target)) for (const x of panels) x.hidden = true; }, true);
  // the scene behind the bird: one button for each place, how strong (rain, snow, fire...), and its sound
  const rnt = mk('🏞 Scene ▾', '', () => openP(rainP)); rnt.id = 'rainTool';
  const grid = document.createElement('div'); grid.className = 'scngrid';
  for (const [id, ic, name] of SCENES) { const b = mk(name, 'scn', () => { if (id && sceneHasSnd(id) && st.rainSnd !== false) ensureAudio(); setRoom(id); }); b.prepend(sceneArt(id, ic)); b.dataset.room = id; grid.append(b); }
  const rnf = document.createElement('input'), rfl = document.createElement('div'); rfl.id = 'rainFsLbl'; rfl.className = 'lbl';
  rnf.id = 'rainFs'; rnf.type = 'range'; rnf.min = 0; rnf.max = 1; rnf.step = 0.05; rnf.hidden = true; rnf.setAttribute('aria-label', 'How strong'); rnf.oninput = () => setRoom(st.room, rnf.value);
  for (const ev of ['pointerdown', 'touchstart', 'mousedown']) rnf.addEventListener(ev, e => e.stopPropagation());
  const rns = mk('', '', () => setRainSnd(st.rainSnd === false)); rns.id = 'rainSndFs'; rns.hidden = true;
  rainP.append(grid, homeOpts('hopt'), rfl, rnf, rns);
  // sound: mute everything, and a slider with its own mute for the bird, the music and the rain
  const mxb = mk('🔊 Volume ▾', '', () => openP(mixP)), mab = mk('🔇 Mute all', '', () => { st.muteAll = !st.muteAll; save(); applyMix(); toast(st.muteAll ? 'Everything is muted' : 'Sound is back on'); });
  const mcb = mk('🎤 Mic on', '', () => { setMic(!!st.micOff); toast(st.micOff ? 'Microphone off: Perchy is not listening' : 'Microphone on: Perchy is listening'); }); mxb.id = 'mixBtn'; mab.id = 'muteAll'; mcb.id = 'micBtn'; mcb.setAttribute('aria-label', 'Microphone on or off');
  { const ln = document.createElement('div'), l = mab, r = document.createElement('input'); ln.className = 'mixln'; r.id = 'mixVol-all'; r.type = 'range'; r.min = 0; r.max = 100; r.step = 2; r.setAttribute('aria-label', 'Overall volume');
    for (const ev of ['pointerdown', 'touchstart', 'mousedown']) r.addEventListener(ev, e => e.stopPropagation());
    r.oninput = () => { st.vol = +r.value; save(); applyVolume(); }; ln.append(l, r); mixP.append(ln); }   // All: one tap mutes everything, the slider is the overall volume
  for (const k of ['bird', 'radio', 'rain']) { const ln = document.createElement('div'), b = mk('', '', () => mixMute(k)), r = document.createElement('input'); ln.className = 'mixln'; b.id = 'mixMute-' + k; b.setAttribute('aria-label', 'Mute the ' + (k === 'radio' ? 'music' : k)); r.id = 'mixVol-' + k; r.type = 'range'; r.min = 0; r.max = 150; r.step = 5; r.setAttribute('aria-label', (k === 'radio' ? 'music' : k) + ' volume');
    for (const ev of ['pointerdown', 'touchstart', 'mousedown']) r.addEventListener(ev, e => e.stopPropagation());
    r.oninput = () => { (st.mix || (st.mix = {}))[k] = +r.value; save(); applyMix(); }; ln.append(b, r); mixP.append(ln); }
  // the dice: a random bird, random things to wear, and take everything off (the panel stays open to roll again)
  const dct = mk('🎲 ▾', '', () => openP(diceP)); dct.id = 'diceTool'; dct.setAttribute('aria-label', 'Random bird and wearables');
  diceP.append(mk('🎲 Random bird', '', randomBird), mk('🎲 Random wearables', '', randomWear), mk('✕ Take off wearables', '', () => setWear('')));
  rowT.append(rnt, mxb, mcb, dct); wrap.insertBefore(rowT, menu); for (const p of panels) wrap.insertBefore(p, menu);
  // ---- the full screen layout (Kyle, 2026-12-05). Along the top: Scene, Bird, Radio, Acts, Mute, Mic. Under it one drop-down that follows the
  // mode (a random bird for Bird, the genres for Radio, the performers and their songs for Acts). Along the bottom: the song bar, and under it
  // shuffle all, back, play or pause, forward, and shuffle this genre or this act. The older rows stay in the page, hidden, so nothing else breaks ----
  for (const r0 of [row, row2, row3, rowT]) r0.classList.add('old');
  const tab = (ic, lab, fn) => { const t = mk('', 'tab', fn); t.innerHTML = '<span class="ic">' + ic + '</span><span class="lb">' + lab + '</span>'; return t; };
  const closeAll = () => { for (const x of panels) x.hidden = true; menu.hidden = true; actMenu.hidden = true; radioMenu.hidden = true; };
  const tabs = document.createElement('div'); tabs.className = 'row fstabs';
  // the three experiences are one control of their own above the tools (Kyle's spec, 2026-12-06): Bird, Radio, Acts
  const xp = document.createElement('div'); xp.className = 'xpsel'; xp.setAttribute('role', 'group'); xp.setAttribute('aria-label', 'What Chirpifi is doing');
  const seg = (ic, lab, sub, m) => { const t = mk('', 'xp', () => xpTap(m)); t.setAttribute('aria-pressed', 'false'); t.dataset.m = m; t.innerHTML = '<span class="ic">' + ic + '</span><span class="tx"><b>' + lab + '</b><small>' + sub + '</small></span>'; xp.append(t); return t; };
  const tBird = seg('🐦', 'Bird', 'Companion', 'bird'), tRadio = seg('📻', 'Radio', 'Music', 'radio'), tActs = seg('🎤', 'Acts', 'Shows', 'acts');
  const tScene = tab('🏞', 'Scene', () => openP(rainP)), tHide = tab('🪶', 'Bird time', () => setImmersive(true));
  const tMute = tab('🔊', 'Mute', () => { st.muteAll = !st.muteAll; save(); applyMix(); fsBtns(); toast(st.muteAll ? 'Everything is muted' : 'Sound is back on'); }), tVol = mk('▾', 'tab mini', () => openP(mixP));
  const tMic = tab('🎙', 'Mic', () => { setMic(!!st.micOff); setTimeout(fsBtns, 50); toast(st.micOff ? 'Microphone off: Perchy is not listening' : 'Microphone on: Perchy is listening'); });
  tScene.id = 'tabScene'; tBird.id = 'tabBird'; tRadio.id = 'tabRadio'; tActs.id = 'tabActs'; tMute.id = 'tabMute'; tVol.id = 'tabVol'; tMic.id = 'tabMic'; tHide.id = 'tabHide'; tVol.setAttribute('aria-label', 'Volume sliders'); tHide.setAttribute('aria-label', 'Bird time: hide the buttons');
  tabs.append(tScene, tMute, tVol, tMic, tHide); wrap.insertBefore(tabs, wrap.firstChild); wrap.insertBefore(xp, tabs);
  const modeRow = document.createElement('div'); modeRow.className = 'row fsmode';
  const lbl = t => { const d = document.createElement('div'); d.className = 'lbl'; d.textContent = t; return d; };
  // The Acts button's panel (Kyle, 2026-12-13): three short menus, from wide to narrow. Group (everything, favorites, a genre, or solo / duo / trio), then the act,
  // then the song. Each menu's first choice is "all", so Play runs a whole group, a whole act, or the one song chosen. The star keeps the chosen song or act as a favorite
  const ACT_GENRE = {antonio_potootti: 'Opera', the_funky_flock: 'Funk & Soul', the_quackson_fly: 'Funk & Soul', beak_street_boys: 'Pop', one_migration: 'Pop', tailor_swift: 'Pop', nella_jay: 'Jazz', peepwood_macaw: 'Rock', the_egg_carton_kids: 'Folk', sparrow_and_goldfinch: 'Folk', dapper_plunk: 'Electronic'};
  const ACT_SIZE = {1: 'Solo', 2: 'Duo', 3: 'Trio'};
  const actOfSong = id => (songAct(id) || {}).act_id || '';
  const grpSongs = g => songsOf('').filter(x => { const a = allActs().find(y => y.act_id === actOfSong(x[0])); if (!a) return false;
    return !g ? true : g === 'fav' ? isFav('favAct', a.act_id) || isFav('favSong', x[0]) : g[0] === 'g' ? ACT_GENRE[a.act_id] === g.slice(2) : (ACT_SIZE[a.performer_count] || 'Group') === g.slice(2); });
  let actsSong = '';
  const openActs = (keep) => {
    const was = !actMenu.hidden; if (keep !== true) { closeAll(); if (was) return; actsSong = song && !shuf ? st.song : ''; } actMenu.innerHTML = '';
    const hd = document.createElement('div'); hd.className = 'actshd'; const x = mk('✕', 'x', () => { actMenu.hidden = true; }); x.setAttribute('aria-label', 'Close'); hd.append(modeSw('acts'), x); actMenu.append(hd);
    let g = st.actGroup || ''; const all = songsOf(''), have = v => grpSongs(v).length > 0; if (g && g !== 'fav' && !have(g)) g = st.actGroup = '';
    const inG = grpSongs(g), acts = songActs().filter(a => inG.some(x => actOfSong(x[0]) === a.act_id)); if (st.act && !acts.some(a => a.act_id === st.act)) st.act = '';
    const range = st.act ? inG.filter(x => actOfSong(x[0]) === st.act) : inG; if (actsSong && !range.some(x => x[0] === actsSong)) actsSong = '';
    const field = (name, sel) => { const l = document.createElement('label'); l.className = 'field'; l.append(name, sel); return l; };
    const menuOf = (aria, opts, val, fn) => { const sel = document.createElement('select'); sel.setAttribute('aria-label', aria); let grp = sel;
      for (const o of opts) { if (o.length === 1) { grp = document.createElement('optgroup'); grp.label = o[0]; sel.append(grp); continue; } const e = document.createElement('option'); e.value = o[0]; e.textContent = o[1]; grp.append(e); }
      sel.value = val; sel.onchange = () => { fn(sel.value); save(); songBtns(); openActs(true); }; for (const ev of ['pointerdown', 'click', 'touchstart', 'mousedown']) sel.addEventListener(ev, e => e.stopPropagation()); return sel; };
    const genres = [...new Set(Object.values(ACT_GENRE))].filter(v => have('g:' + v)).sort(), sizes = ['Solo', 'Duo', 'Trio'].filter(v => have('n:' + v));
    const gSel = menuOf('Group', [['', 'Everything'], ['fav', 'Favorites'], ['Genre']].concat(genres.map(v => ['g:' + v, v]), [['Size']], sizes.map(v => ['n:' + v, v])), g, v => { st.actGroup = v; st.act = ''; actsSong = ''; });
    const aSel = menuOf('Act', [['', 'All acts']].concat(acts.map(a => [a.act_id, (isFav('favAct', a.act_id) ? '★ ' : '') + a.display_name])), st.act || '', v => { st.act = v; actsSong = ''; });
    const sSel = menuOf('Song', [['', 'All songs']].concat(range.map(x => [x[0], (isFav('favSong', x[0]) ? '★ ' : '') + (st.act ? TRACKS[x[0]].title : x[1].replace(/ \((.*)\)$/, ' · $1'))])), actsSong, v => { actsSong = v; });
    const r1 = document.createElement('div'), r2 = document.createElement('div'); r1.className = 'actsrow two'; r2.className = 'actsrow';
    const favOf = actsSong ? ['favSong', actsSong] : st.act ? ['favAct', st.act] : null, fOn = favOf && isFav(favOf[0], favOf[1]);
    const star = mk(fOn ? '★' : '☆', 'actstar' + (fOn ? ' on' : ''), () => { if (!favOf) { toast('Choose an act or a song to keep as a favorite'); return; } favToggle(favOf[0], favOf[1]); openActs(true); }); star.setAttribute('aria-label', favOf ? (fOn ? 'Take out of your favorites' : 'Add to your favorites') : 'Favorite'); star.setAttribute('aria-pressed', String(!!fOn)); if (!favOf) star.classList.add('dim');
    const play = mk('▶ Play', 'actsplay', () => {
      if (!range.length) { toast('Nothing to play there yet'); return; } actMenu.hidden = true; shuf = null; if (song) cutSong(); if ((st.fsMode || 'bird') !== 'acts') goMode('acts');
      if (actsSong) { st.song = actsSong; $('#songPick').value = actsSong; save(); playSong(0); }
      else if (range.length === 1) { st.song = range[0][0]; $('#songPick').value = st.song; save(); playSong(0); }
      else { shuf = {act: st.act || '', list: range.map(x => x[0]), queue: [], last: ''}; toast('Playing ' + range.length + ' songs, shuffled'); nextShuffle(); }
      fsBtns(); });
    r1.className = 'actsrow three'; r1.append(field('', gSel), field('', aSel), field('', sSel)); hd.lastChild.before(star, play); actMenu.append(r1);   // one row of menus; star and Play sit beside the close button, so the menu is as low as Radio's
    if (actMenu.parentNode !== $('.stage')) $('.stage').append(actMenu); actMenu.hidden = false; };
  openActsFn = openActs;
  const modeBtn = mk('', 'act', () => {
    const m = st.fsMode || 'bird';
    if (m === 'bird') { openP(diceP); return; }
    if (m === 'radio') { closeAll(); openBrowser(); return; }
    if (m === 'radio-list') { const was = !radioMenu.hidden; closeAll(); if (was) return; radioMenu.innerHTML = ''; radioMenu.append(mk('🔀 All genres', st.radioAll ? 'cur' : '', () => { radioMenu.hidden = true; shuffleMode(true); }));
      for (const x of STATIONS) radioMenu.append(mk(x.name, !st.radioAll && x.id === stationOf(st.station).id ? 'cur' : '', () => { radioMenu.hidden = true; st.radioAll = false; setStation(x.id); if (!radio) playRadio(); fsBtns(); })); radioMenu.hidden = false; return; }
    openActs(); });   // on the stage itself, so it can sit above the bottom buttons like a sheet
  modeBtn.id = 'fsModeBtn'; modeRow.append(modeBtn); wrap.insertBefore(modeRow, tabs.nextSibling);
  const radioRow = document.createElement('div'); radioRow.className = 'row fsradio'; radioRow.id = 'fsRadioRow'; wrap.insertBefore(radioRow, modeRow.nextSibling);
  const tp = document.createElement('div'); tp.id = 'fsTransport';
  const tAll = mk('', 'shf', () => shuffleMode(true)), tPrev = mk('⏮', '', () => stepMode(-1)), tPlay = mk('▶', 'play', () => playPause()), tNext = mk('⏭', '', () => stepMode(1)), tThis = mk('', 'shf', () => shuffleMode(false)), tFav = mk('', 'shf', () => shuffleLikes()), tRep = mk('', 'shf', () => { st.repeat = !st.repeat; save(); toast(st.repeat ? '🔁 This song will repeat' : 'Repeat is off'); fsBtns(); });
  tRep.id = 'tpRep'; tRep.innerHTML = '🔁<small>Repeat</small>'; tRep.setAttribute('aria-label', 'Repeat this song');
  tAll.id = 'tpAll'; tPrev.id = 'tpPrev'; tPlay.id = 'tpPlay'; tNext.id = 'tpNext'; tThis.id = 'tpThis'; tFav.id = 'tpFav'; tFav.innerHTML = '🔀<small>Likes</small>'; tFav.setAttribute('aria-label', 'Shuffle the songs you liked'); tPrev.setAttribute('aria-label', 'Back'); tNext.setAttribute('aria-label', 'Forward'); tPlay.setAttribute('aria-label', 'Play or pause');
  for (const ev of ['pointerdown', 'touchstart', 'mousedown', 'click']) tp.addEventListener(ev, e => e.stopPropagation());
  tp.append(tRep, tAll, tPrev, tPlay, tNext, tThis, tFav); $('.stage').append(tp);
  function setMode(m) {
    closeAll(); const was = st.fsMode || 'bird'; st.fsMode = m; save();
    if (m !== 'radio' && radio) stopRadio();                     // the radio keeps its station and the place in the song for next time
    if (m === 'bird') { if (song) { shuf = null; stopSong(); }
      else if (staging) { const t0 = Date.now(), w = setInterval(() => { if (st.fsMode === 'acts' || Date.now() - t0 > 15000) { clearInterval(w); return; } if (song) { clearInterval(w); shuf = null; stopSong(); } }, 250); } }
    else if (m === 'radio') { if (!radio) playRadio(); }
    else if (m === 'acts') { if (!song && !staging) playSong(); }
    fsBtns(); modeChanged(was, m);
  }
  // The Radio menu always shows the progress bar and the play row, also while Radio is off (Kyle, 2026-12-17): peek() is that state, and any button
  // of the play row then turns Radio on first, keeping the menu open
  const peek = () => (st.fsMode || 'bird') !== 'radio' && document.body.classList.contains('stb-open');
  const radioUp = () => { if (!peek()) return false; goMode('radio'); setTimeout(() => { if (stb.hidden) openBrowser(); modeSwSync(); fsBtns(); }, 160); modeSwSync(); return true; };
  function playPause() {
    if (radioUp()) { setTimeout(fsBtns, 60); return; }
    if ((st.fsMode || 'bird') === 'radio') { if (!radio) playRadio(); else if (radio.el.paused) radio.el.play().catch(() => {}); else { radio.userPaused = true; radio.el.pause(); } }
    else if (!song) { if (!staging) playSong(); } else if (song.el) { if (song.el.paused) song.el.play().catch(() => {}); else song.el.pause(); }
    setTimeout(fsBtns, 60);
  }
  // Shuffle likes: the songs you starred, from every station, in a random order
  function shuffleLikes() {
    if ((st.fsMode || 'bird') === 'acts' && !peek()) {   // in Acts: the act songs you starred, and every song of an act you starred (Kyle, 2026-12-14)
      const l = grpSongs('fav').map(x => x[0]); if (!l.length) { toast('No liked songs yet. Tap ☆ on a song or an act in the Acts menu'); return; }
      shuf = {act: '', list: l, likes: true, queue: [], last: song ? st.song : ''}; toast('★ Shuffling the songs you liked'); nextShuffle(); setTimeout(fsBtns, 60); return; }
    if (!(st.favTr || []).some(id => radioTrack(id) && radioTrack(id).src && vocalOk(id))) { toast('No liked songs yet. Tap ☆ on a song to like it'); return; }
    st.radioFav = true; st.radioSet = null; st.radioAll = true; save(); toast('★ Shuffling the songs you liked');
    if (radioUp()) { } else if ((st.fsMode || 'bird') !== 'radio') setMode('radio'); else if (radio) { radio.queue = []; radioNext(); } else playRadio();
    setTimeout(fsBtns, 60);
  }
  function stepMode(d) { if (radioUp()) { setTimeout(fsBtns, 60); return; } if ((st.fsMode || 'bird') === 'radio') { if (!radio) { playRadio(); return; } if (d > 0) radioNext(); else radioBack(); } else stepSong(d); setTimeout(fsBtns, 60); }
  function shuffleMode(all) {
    if ((st.fsMode || 'bird') === 'radio' || peek()) { st.radioFav = false; st.radioSet = null; st.radioAll = !!all; save(); if (radioUp()) { } else if (radio) { radio.queue = []; radioNext(); } else playRadio(); toast(all ? '🔀 Shuffling every station' : '🔀 Shuffling ' + stationOf(st.station).name); }
    else { const a = st.act || ((songAct(st.song || 'perch') || {}).act_id) || ''; if (all) startShuffle(''); else if (a) startShuffle(a); else startShuffle(''); }
    setTimeout(fsBtns, 60);
  }
  function fsBtns() {
    if (radio && st.fsMode !== 'radio') st.fsMode = 'radio'; else if (song && st.fsMode !== 'acts') st.fsMode = 'acts';
    const m = st.fsMode || 'bird', sc = SCENES.find(x => x[0] === (st.room || '')) || SCENES[0];
    tBird.classList.toggle('on', m === 'bird'); tRadio.classList.toggle('on', m === 'radio'); tActs.classList.toggle('on', m === 'acts');
    tScene.querySelector('.ic').textContent = st.room ? sc[1] : '🏞'; tScene.classList.toggle('lit', !!st.room);
    tMute.querySelector('.ic').textContent = st.muteAll ? '🔇' : '🔊'; tMute.querySelector('.lb').textContent = st.muteAll ? 'Muted' : 'Mute'; tMute.classList.toggle('red', !!st.muteAll);
    tMic.querySelector('.lb').textContent = st.micOff ? 'Mic off' : 'Mic'; tMic.classList.toggle('red', !!st.micOff);
    modeBtn.textContent = m === 'bird' ? '🎲 Random bird ▾' : m === 'radio' ? (st.radioAll ? '🔀 All genres' : stationOf(st.station).name) + ' ▾' : ((allActs().find(x => x.act_id === st.act) || {}).display_name || 'All performers') + ' ▾';
    tRep.classList.toggle('on', !!st.repeat); tRep.setAttribute('aria-pressed', String(!!st.repeat));
    const dm = peek() ? 'radio' : m; document.body.classList.toggle('radio-peek', peek()); document.body.classList.toggle('fs-music', dm !== 'bird'); for (const k of ['bird', 'radio', 'acts']) document.body.classList.toggle('mode-' + k, m === k);
    for (const t of [tBird, tRadio, tActs]) { const on = xpOn(t.dataset.m); t.classList.toggle('on', on); t.setAttribute('aria-pressed', String(on)); }   // Bird and Radio are switches: both on is the bird with music, Radio alone is Music Only
    modeBtn.setAttribute('aria-label', m === 'bird' ? 'Random bird and wearables' : m === 'radio' ? 'Radio stations: ' + modeBtn.textContent : 'Performers and songs'); if (m === 'radio') modeBtn.textContent = '📻 ' + modeBtn.textContent;
    uiTick();
    const el = dm === 'radio' ? radio && radio.el : song && song.el, playing = dm === 'radio' ? !!radio && !radio.el.paused : !!song && !!song.el && !song.el.paused;
    tPlay.textContent = playing ? '⏸' : '▶'; tPlay.classList.toggle('on', playing);
    tAll.innerHTML = '🔀<small>All</small>'; tThis.innerHTML = '🔀<small>' + (dm === 'radio' ? 'Station' : 'Act') + '</small>';
    tAll.setAttribute('aria-label', dm === 'radio' ? 'Shuffle every station' : 'Shuffle every act'); tThis.setAttribute('aria-label', dm === 'radio' ? 'Shuffle this station' : 'Shuffle this act');
    tFav.hidden = dm === 'bird'; tFav.classList.toggle('on', dm === 'radio' ? !!radio && !!st.radioFav : !!shuf && !!shuf.likes);
    tAll.classList.toggle('on', dm === 'radio' ? !!radio && !!st.radioAll && !st.radioFav : !!shuf && !shuf.act && !shuf.likes); tThis.classList.toggle('on', dm === 'radio' ? !!radio && !st.radioAll : !!shuf && !!shuf.act); songBar();
    void el;
  }
  UI = {setMode, fsBtns, closeAll, openP, radioRow, playPause, stepMode, shuffleMode, mixP, actMenu};
  setInterval(fsBtns, 500); fsBtns();
  mixBtns(); setRoom(st.room || '');
  function fillMenu() { menu.innerHTML = ''; for (const [id, name] of shownSongs()) menu.append(mk(name, id === st.song ? 'cur' : '', () => { menu.hidden = true; shuf = null; if (song) cutSong(); st.song = id; $('#songPick').value = id; save(); playSong(0); })); }
  fillMenu();
  let hold = 0, held = false; const stop = e => { e.stopPropagation(); };
  b.addEventListener('pointerdown', e => { stop(e); held = false; clearTimeout(hold); hold = setTimeout(() => { held = true; fillMenu(); actMenu.hidden = true; menu.hidden = false; if (navigator.vibrate) { try { navigator.vibrate(12); } catch (x) {} } }, 450); });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, e => { stop(e); clearTimeout(hold); });
  b.addEventListener('contextmenu', e => { e.preventDefault(); e.stopPropagation(); });
  b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); if (held) { held = false; return; } if (!menu.hidden) { menu.hidden = true; return; } playSong(); });
  for (const ev of ['pointerdown', 'touchstart', 'mousedown']) menu.addEventListener(ev, stop);
  document.addEventListener('pointerdown', e => { if (!wrap.contains(e.target) && !actMenu.contains(e.target) && !e.target.closest('#tbar, #tabs')) { menu.hidden = true; actMenu.hidden = true; } }, true);
  // a bar along the bottom to move to any point in the song; the birds pick up the part that belongs there and ease into it
  // the same bar serves the radio, and above it the name of what is playing; it shows in full screen and in the normal view
  const sk = document.createElement('div'), t0 = document.createElement('span'), rg = document.createElement('input'), t1 = document.createElement('span'), nm = document.createElement('div'); sk.id = 'songSeek'; sk.hidden = true; nm.className = 'now'; rg.type = 'range'; rg.min = 0; rg.max = 1000; rg.value = 0; rg.setAttribute('aria-label', 'Position in the song'); sk.append(nm, t0, rg, t1); $('.stage').append(sk);
  const mmss = v => { v = Math.max(0, Math.floor(v)); return Math.floor(v / 60) + ':' + String(v % 60).padStart(2, '0'); }; let drag = false;
  const curEl = () => song && song.el ? song.el : radio ? radio.el : null;
  const len = () => { if (song && song.el) { const e = song.el; return Math.min(song.secs || 1e9, isFinite(e.duration) ? e.duration : song.secs || 0); } const e = radio && radio.el; return e && isFinite(e.duration) ? e.duration : 0; };
  for (const ev of ['pointerdown', 'touchstart', 'mousedown', 'click']) sk.addEventListener(ev, e => e.stopPropagation());
  rg.addEventListener('pointerdown', () => { drag = true; }); rg.addEventListener('input', () => { drag = true; t0.textContent = mmss(rg.value / 1000 * len()); });
  const seek = () => { const L = len(), e = curEl(); if (L && e) { try { e.currentTime = Math.min(L - 0.5, rg.value / 1000 * L); } catch (x) {} } drag = false; };
  rg.addEventListener('change', seek); for (const ev of ['pointerup', 'pointercancel']) rg.addEventListener(ev, () => { if (drag) seek(); });
  setInterval(() => { songBar(); const L = len(), e = curEl(); if (!L || !e || sk.hidden) return; t1.textContent = mmss(L); if (!drag) { rg.value = Math.round(e.currentTime / L * 1000); t0.textContent = mmss(e.currentTime); } }, 250);
  songBtns(); }
$('#flockN').onchange = e => { st.bon = [0, 1, 2].map(i => i < +e.target.value); applyBirds(); };
$('#flockCur').onchange = e => editBird(+e.target.value);
applyBirds(true);
showBird(st.show); renderTiles(); setStatus();
setInterval(tick, 1000);
renderActs(); $('#actPick').onchange = e => { if (e.target.value) loadAct(e.target.value); e.target.value = ''; };
$('#actImport').onclick = () => $('#actFile').click();
$('#actFile').onchange = e => { const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return; if (f.size > 400000) { toast('That file is too big to be an acts file'); return; }
  f.text().then(t => { const acts = cleanActs(JSON.parse(t)); if (!acts.length) { toast('No acts found in that file'); return; }
    const m = new Map(st.acts.map(a => [a.act_id, a])); for (const a of acts) m.set(a.act_id, a); st.acts = [...m.values()].slice(-60); save(); renderActs(); const miss = missingWear(acts);
    toast(acts.length + (acts.length > 1 ? ' acts' : ' act') + ' imported' + (miss.length ? '. Wearables not made yet: ' + miss.length : '')); }).catch(() => toast('That file could not be read as acts')); };
// the Wearing list comes from the bird model, so new items show up by themselves
window.__perchy = {pace: () => Bird.pace, napping: () => napping, stim, stimAt: t => { lastStim = t; }, playRadio, stopRadio, radio: () => radio, STATIONS, startShuffle, shuf: () => shuf, st, allActs, loadAct, actSpecs, cleanActs, missingWear, S, Mic, LIB, Bird, playSong, stopSong, songEl: () => song && song.el, FL, setFlock, editBird, warble, sing, hush, songs: () => SONGS, addSong, chirpRun, reply, callOut, loadSounds, budgify, sayPhrase, phrases: () => PHRASES, out: () => voice, ctx: () => ctx, ensureAudio, setRoom, scene: () => scnNow, rainOn: () => !!rainSnd, state: () => ({awake, streak, heard: S.n, answered: S.answered, lastCall: $('#lastCall').textContent, lastReply: $('#lastReply').textContent})};
// ---------- request a bird ----------
// A long list of birds people can ask for (src/wishes.json): perching birds whose feet grip a branch, nothing web-footed, nothing eagle-sized.
// Filter by type and by where the bird lives, or search; Other takes a typed name. A bird drops off the list by itself once it is offered
// in the bird type menu (its `k` matches a type there). Sent requests are remembered on this device so the same bird is not asked twice.
// Requests go to the Chirpifi Supabase project (table bird_requests, through the function request_birds, which keeps one row per person per bird;
// a repeat is ignored). Until sign-in exists a person is this device: a random id kept on it. The key below is the public one, meant to be in the page.
const REQ_API = 'https://ikmtjvcvkrwavnggdbhr.supabase.co/rest/v1/rpc/request_birds', REQ_PUB = 'sb_publishable_JLdlWo4FhXfvfcAl4_FHJw_oiTG38mu';
function reqDevice() {
  let id = ''; try { id = localStorage.getItem('chirpifi-device') || ''; } catch (e) { /* no storage */ }
  if (!/^[0-9a-f-]{36}$/.test(id)) { id = crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => (Math.random() * 16 | 0).toString(16)); try { localStorage.setItem('chirpifi-device', id); } catch (e) { /* no storage */ } }
  return id;
}
const WISH = JSON.parse($('#wishData').textContent || '[]');
const REGIONS = {Am: 'Americas', Af: 'Africa', As: 'Asia', Au: 'Australia', Eu: 'Europe'};
const REQ_KEY = 'chirpifi-requests';
let reqSent = []; try { reqSent = JSON.parse(localStorage.getItem(REQ_KEY) || '[]'); } catch (e) { reqSent = []; }
const reqPick = new Set();
const released = () => new Set([...$('#typePick').options].map(o => o.value).filter(v => v !== '__saved'));   // the types offered now; Saved is not a type
function reqWishes() { const out = released(); return WISH.filter(w => !(w.k && out.has(w.k))); }
function renderReq() {
  const list = reqWishes(), ty = $('#reqType'), wh = $('#reqWhere');
  if (!ty.options.length) {
    const opt = (box, v, txt) => { const o = document.createElement('option'); o.value = v; o.textContent = txt; box.append(o); };
    opt(ty, '', 'All types'); for (const g of [...new Set(WISH.map(w => w.g))]) opt(ty, g, g);
    opt(wh, '', 'Anywhere'); for (const [k, v] of Object.entries(REGIONS)) opt(wh, k, v);
    ty.onchange = wh.onchange = renderReq;
    $('#reqOther').oninput = reqReady; $('#reqGo').onclick = sendReq;
  }
  for (const o of ty.options) if (o.value) o.hidden = !list.some(w => w.g === o.value);
  // one Bird menu in place of the long list of buttons (Kyle, 2026-12-13: drop-downs, not a long scroll)
  let pick = $('#reqBird'); if (!pick) { pick = document.createElement('select'); pick.id = 'reqBird'; pick.setAttribute('aria-label', 'Bird to ask for'); $('#reqList').before(pick); pick.onchange = () => { reqPick.clear(); if (pick.value) reqPick.add(pick.value); reqReady(); }; }
  const shown = list.filter(w => (!ty.value || w.g === ty.value) && (!wh.value || w.r.includes(wh.value)));
  for (const n of [...reqPick]) if (!shown.some(w => w.n === n) || reqSent.includes(n)) reqPick.delete(n);
  pick.innerHTML = ''; { const o = document.createElement('option'); o.value = ''; o.textContent = shown.length ? 'Choose a bird' : 'No birds match'; pick.append(o); }
  for (const w of shown) { const o = document.createElement('option'), sent = reqSent.includes(w.n); o.value = w.n; o.textContent = (sent ? '✓ ' : '') + w.n; o.disabled = sent; pick.append(o); }
  pick.value = [...reqPick][0] || '';
  reqReady();
}
function reqReady() {
  const n = reqPick.size + ($('#reqOther').value.trim() ? 1 : 0);
  $('#reqGo').disabled = !n; $('#reqGo').textContent = n > 1 ? 'Send ' + n : 'Send';
}
async function sendReq() {
  const birds = [...reqPick], other = $('#reqOther').value.trim().slice(0, 60);
  if (!birds.length && !other) return;
  const msg = $('#reqMsg');
  $('#reqGo').disabled = true;
  try {
    const r = await fetch(REQ_API, {method: 'POST', headers: {'Content-Type': 'application/json', apikey: REQ_PUB}, body: JSON.stringify({p_device: reqDevice(), p_birds: birds, p_other: other || null})});
    if (!r.ok) throw new Error(r.status);
  } catch (e) { msg.textContent = 'Could not send just now. Try again later.'; toast(msg.textContent); reqReady(); return; }
  for (const n of birds) if (!reqSent.includes(n)) reqSent.push(n);
  if (other && !reqSent.includes(other)) reqSent.push(other);
  try { localStorage.setItem(REQ_KEY, JSON.stringify(reqSent)); } catch (e) { /* private mode: nothing kept */ }
  reqPick.clear(); $('#reqOther').value = '';
  msg.textContent = 'Thanks! ' + (birds.length + (other ? 1 : 0) > 1 ? 'Your birds are' : 'Your bird is') + ' on the wish list.'; toast(msg.textContent);
  renderReq(); setTimeout(() => { if (msg.textContent.startsWith('Thanks')) msg.textContent = ''; }, 6000);
}
renderReq();

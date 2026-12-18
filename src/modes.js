// ================= Bird, Radio and Acts (Kyle's spec, 2026-12-06) =================
// Perchy has three experiences: Bird (the companion), Radio (music while the bird goes about its day) and Acts (bird bands performing).
// This part adds: the station browser (collections, search, favorites, recently played, the lyrics choice), Music Only (a light player
// that stops drawing the birds and stops every bird sound, timer and the microphone), the lock screen and headset controls, the sleep timer,
// hiding the buttons, and a short introduction. The music itself still plays from a plain audio element, never through Web Audio.

// ---------- what each station is like ----------
// Energy is measured, not guessed: the average beat of the station's songs (tools/tempo.py) and how much of them is loud and driving.
const STN_INFO = {
  lowfly: {ic: '🎧', c: ['#3d2f6b', '#c9765c'], genre: 'Lo-fi hip hop', desc: 'Dusty beats and soft keys for slow afternoons.', tags: 'lofi lo-fi hip hop beats chill mellow study work reading homework vinyl keys'},
  easy: {ic: '🪺', c: ['#6b4a2b', '#e0b36a'], genre: 'Easy listening', desc: 'Warm, gentle tunes for a slow morning or a quiet evening.', tags: 'easy listening soft gentle cozy warm relax morning evening acoustic'},
  jazz: {ic: '🎷', c: ['#1f2d4d', '#c8973e'], genre: 'Café jazz', desc: 'Smooth jazz with a light swing, for coffee and work.', tags: 'jazz cafe café coffee lounge swing smooth saxophone piano work reading'},
  samba: {ic: '🥁', c: ['#0d5c4a', '#f2b13c'], genre: 'Samba and bossa nova', desc: 'Sunny Brazilian rhythms and breezy bossa nova.', tags: 'samba bossa nova brazil brazilian latin world sunny summer guitar percussion dance cafe'},
  folk: {ic: '🪕', c: ['#4a3a22', '#a9b06a'], genre: 'Folk', desc: 'Acoustic stories from the trail, the valley and the open road.', tags: 'folk acoustic guitar americana singer songwriter autumn travel road'},
  neural: {ic: '🧠', c: ['#10223d', '#4fc3c9'], genre: 'Electronic focus', desc: 'Hypnotic electronic patterns for an active mind.', tags: 'electronic minimal focus programming coding study work concentration synth hypnotic'},
  clear: {ic: '☀️', c: ['#2f6fa8', '#f4d36b'], genre: 'Bright and uplifting', desc: 'Open, sunny music for a fresh start to the day.', tags: 'uplifting bright happy positive morning motivation fresh piano acoustic'},
  cloud: {ic: '☁️', c: ['#4b6a8c', '#d7e3ef'], genre: 'Ambient', desc: 'Floating, airy sounds high above the weather.', tags: 'ambient dreamy airy calm relax sleep focus float pads synth'},
  spirit: {ic: '🏜️', c: ['#7a3420', '#e8a25e'], genre: 'Desert ambient', desc: 'Wide desert skies, canyons and red rock at dawn.', tags: 'desert canyon southwest ambient meditative calm world nature spiritual'},
  rock: {ic: '🎸', c: ['#2a1414', '#d2432f'], genre: 'Rock', desc: 'Loud guitars and driving drums.', tags: 'rock guitar drums loud energy workout exercise driving band'},
  tropic: {ic: '🏝️', c: ['#0b5f73', '#ffb26b'], genre: 'Tropical', desc: 'Island grooves, trade winds and warm seas.', tags: 'tropical island beach sea summer sunny world relax caribbean'},
  edm: {ic: '🎛️', c: ['#2b0f4d', '#e04fd0'], genre: 'Electronic dance', desc: 'Big builds, bright synths and dance floor energy.', tags: 'edm electronic dance club synth energy workout exercise party'},
  focus: {ic: '🎯', c: ['#1d3b34', '#7fb59a'], genre: 'Deep focus', desc: 'Calm, steady music to help you concentrate.', tags: 'focus concentration study work deep calm steady ambient piano reading'},
  bolly: {ic: '🪷', c: ['#5a1240', '#f0a531'], genre: 'Bollywood', desc: 'Film-style songs in the spirit of Bollywood, from dance floor to monsoon.', tags: 'bollywood india indian hindi punjabi bhangra film filmi desi world dance party romance monsoon shehnai'},
  paris: {ic: '🥐', c: ['#24304f', '#d98a8f'], genre: 'French café and chanson', desc: 'Parisian streets, rooftops and café tables, morning to moonlight.', tags: 'paris parisian france french chanson cafe café accordion waltz romance romantic evening night relax lounge coffee world'},
  tokyo: {ic: '🗼', c: ['#1b1f4a', '#ff8fa3'], genre: 'City pop and jazz fusion', desc: 'Japanese city pop, jazz fusion and nostalgic urban grooves.', tags: 'tokyo japan japanese city pop citypop jazz fusion funk retro 80s urban night drive groove focus work cafe'},
  desert: {ic: '🐪', c: ['#5c2e14', '#f2b45a'], genre: 'Desert journeys', desc: 'Dunes, oases and canyon light, from morning sun to the first star.', tags: 'desert dunes oasis sahara arabia arabian middle east canyon falcon caravan sand sun world travel focus groove'}
};
// collections only point at stations; a station can be in several. Kyle's spec named more stations than exist yet (
// Power Flight, Flockadelic, Flamenco Sol, Celtic Wings): add their ids here when their songs arrive
const COLLECTIONS = [
  {id: 'focus', name: 'Focus & Productivity', ic: '💡', tags: 'work study programming reading concentration', st: ['focus', 'neural', 'lowfly', 'clear', 'cloud', 'spirit', 'jazz', 'tokyo', 'desert']},
  {id: 'relax', name: 'Relax & Unwind', ic: '🛋️', tags: 'relax calm peaceful', st: ['easy', 'cloud', 'spirit', 'focus', 'jazz', 'tropic', 'paris']},
  {id: 'cafe', name: 'Café & Lounge', ic: '☕', tags: 'cafe coffee lounge', st: ['jazz', 'easy', 'paris', 'tokyo', 'samba', 'lowfly', 'folk']},
  {id: 'world', name: 'Around the World', ic: '🌍', tags: 'world travel culture', st: ['samba', 'tropic', 'spirit', 'bolly', 'paris', 'tokyo', 'desert']},
  {id: 'popular', name: 'Popular & Contemporary', ic: '🎶', tags: 'popular pop contemporary', st: ['folk', 'rock', 'edm', 'clear', 'bolly', 'tokyo']},
  {id: 'energy', name: 'Energy & Motivation', ic: '⚡', tags: 'energy exercise workout motivation', st: ['rock', 'edm', 'clear', 'samba']}
];
// ---------- singing or not ----------
// Each song is 'instr' (no voice at all), 'wordless' (humming, oohs, no words), 'lyrics' (words you can follow) or unknown.
// Nothing is guessed: a song stays unknown until Kyle says what it is, and No lyrics / Instrumental only never play an unknown song.
// VOCAL_ST marks a whole station at once; VOCAL marks one song (and wins over its station).
const VOCAL_ST = {};
const VOCAL = {};
const stnOfTrack = id => (STATIONS.find(x => x.songs.includes(id)) || {}).id || '';
const vocalOf = id => VOCAL[id] || VOCAL_ST[stnOfTrack(id)] || 'unknown';
function vocalOk(id) { const v = vocalOf(id), want = st.vocal || 'all'; return want === 'all' || (want === 'lyrics' ? v === 'lyrics' : v === 'instr' || v === 'wordless'); }   // Lyrics: songs with words; Instrumental: no words (wordless voices count)
if (st.vocal === 'nolyrics') { st.vocal = 'instr'; save(); }
const VOC_NAME = {all: 'All music', lyrics: 'Lyrics', instr: 'Instrumental'};
const VOC_SHORT = {instr: 'Instrumental', wordless: 'Wordless voices', lyrics: 'Has lyrics', unknown: 'Lyrics not marked yet'};
function stnVocal(id) { const s = STATIONS.find(x => x.id === id); if (!s) return {fit: 0, n: 0, kinds: {}}; const kinds = {}; let fit = 0; for (const t of s.songs) { const v = vocalOf(t); kinds[v] = (kinds[v] || 0) + 1; if (vocalOk(t)) fit++; } return {fit, n: s.songs.length, kinds}; }
function vocalEmpty(any) {
  const msg = !any ? 'This station has no songs yet' : 'No song on ' + (st.radioAll ? 'any station' : stationOf(st.station).name) + ' is marked “' + VOC_NAME[st.vocal || 'all'] + '” yet. Pick another station, or choose All music';
  toast(msg); moStatus(msg);
}
// ---------- energy, from the measured beat ----------
const ENERGY = {};
function energyOf(id) {
  if (ENERGY[id]) return ENERGY[id]; const s = STATIONS.find(x => x.id === id); if (!s) return 0;
  let n = 0, bpm = 0, hot = 0; for (const t of s.songs) { const tr = radioTrack(t); const tp = tr && TEMPO[(tr.src || '').replace(/^.*?(songs\/)/, '$1')]; if (!tp) continue; n++; bpm += tp.bpm; if (tp.hot && tp.hot.length) hot++; }
  if (!n) return (ENERGY[id] = 0); bpm /= n; let e = bpm < 85 ? 1 : bpm < 100 ? 2 : bpm < 115 ? 3 : bpm < 130 ? 4 : 5; if (hot / n > 0.3) e = Math.min(5, e + 1); if (HARD_ST.includes(id)) e = Math.max(e, 4); if (CALM_ST.includes(id)) e = Math.min(e, 3);
  return (ENERGY[id] = e);
}
const dots = e => e ? '●'.repeat(e) + '○'.repeat(5 - e) : '';
// ---------- station pictures: drawn once, kept, never downloaded ----------
const ART = {};
const artCss = id => { const i = STN_INFO[id] || {c: ['#33443a', '#88a08a']}; return 'linear-gradient(135deg,' + i.c[0] + ',' + i.c[1] + ')'; };
const artIc = id => (STN_INFO[id] || {}).ic || (id === 'all' ? '🔀' : '📻');
function artPng(id) {
  if (ART[id]) return ART[id];
  try { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), i = STN_INFO[id] || {c: id === 'acts' ? ['#3b1d4a', '#e0884f'] : ['#33443a', '#88a08a']};
    const gr = g.createLinearGradient(0, 0, 256, 256); gr.addColorStop(0, i.c[0]); gr.addColorStop(1, i.c[1]); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    g.font = '120px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(id === 'acts' ? '🎤' : artIc(id), 128, 136); ART[id] = c.toDataURL('image/png'); } catch (e) { ART[id] = ''; }
  return ART[id];
}
// ---------- favorites and recently played (kept on this phone) ----------
const favs = k => st[k] || (st[k] = []);
function favToggle(k, id) { const a = favs(k), i = a.indexOf(id); if (i < 0) a.unshift(id); else a.splice(i, 1); if (a.length > 200) a.length = 200; save(); return i < 0; }
const isFav = (k, id) => favs(k).includes(id);
function onRadioTrack(id, stId) {
  if (radio) { radio.userPaused = false; radio.at = Date.now(); }
  const rs = favs('recentSt'), i = rs.indexOf(stId); if (i) { if (i > 0) rs.splice(i, 1); rs.unshift(stId); if (rs.length > 20) rs.length = 20; }   // repeated mode changes never pile up copies
  const rt = favs('recentTr'), j = rt.findIndex(x => x.id === id); if (j >= 0) rt.splice(j, 1); rt.unshift({id, s: stId, at: Date.now()}); if (rt.length > 40) rt.length = 40;
  save(); if (stb && !stb.hidden) stbRender(); moTick(true);
}
// the next few songs avoid the ones heard most recently, as long as the station has enough others
function noRepeat(l, r) { if (l.length < 6) return; const recent = new Set(favs('recentTr').slice(0, Math.min(8, Math.floor(l.length / 2))).map(x => x.id)); if (r && r.last) recent.add(r.last); const a = l.filter(x => !recent.has(x)), b = l.filter(x => recent.has(x)); l.splice(0, l.length, ...a, ...b); }
// ---------- picking up where the radio stopped ----------
function radioRemember(r) { if (!r || !r.last) return; st.radioResume = {id: r.last, pos: Math.max(0, (r.el.currentTime || 0) - 1), station: stationOf(st.station).id, all: !!st.radioAll}; save(); }
function radioResume(r) {
  const x = st.radioResume; st.radioResume = null;
  if (!x || !radioTrack(x.id) || x.station !== stationOf(st.station).id || !!x.all !== !!st.radioAll || !vocalOk(x.id)) return false;
  radioPlay(r, x.id); const el = r.el, pos = +x.pos || 0;
  if (pos > 2) el.addEventListener('loadedmetadata', () => { if (radio === r && r.last === x.id && (!isFinite(el.duration) || pos < el.duration - 5)) try { el.currentTime = pos; } catch (e) {} }, {once: true});
  return true;
}
// play one song from a station (from Favorites or Recently played)
function playRadioTrack(id, stId) {
  if (!radioTrack(id)) return; st.radioFav = false; st.radioAll = false; st.radioSet = null; if (stId) st.station = stationOf(stId).id; save(); radioBtns();
  if (st.fsMode !== 'radio' && UI) { st.radioResume = {id, pos: 0, station: st.station, all: false}; UI.setMode('radio'); return; }
  if (!radio) { st.radioResume = {id, pos: 0, station: st.station, all: false}; playRadio(); } else { radio.queue = []; radioPlay(radio, id); }
}
function pickStation(id) {
  st.radioFav = false; st.radioSet = null; st.radioAll = id === 'all'; if (id !== 'all') st.station = stationOf(id).id; save(); radioBtns();
  if (st.fsMode !== 'radio' && UI) UI.setMode('radio'); else if (radio) { radio.queue = []; radioNext(); } else playRadio();
  if (UI) UI.fsBtns();
}
// ---------- the audio element's own events: lock screen state, and the internet dropping out ----------
function radioWire(r) {
  const el = r.el;
  el.addEventListener('play', () => { mediaState(); moTick(true); }); el.addEventListener('pause', () => { mediaState(); moTick(true); });
  el.addEventListener('waiting', () => { if (radio === r) moStatus('Loading the song…'); }); el.addEventListener('playing', () => { if (radio === r) { moStatus(''); r.errs = 0; } });
}
function netWait(r) {
  if (r.net) return; r.net = {id: r.last, pos: r.el.currentTime || 0}; const m = 'The internet dropped out. The radio carries on by itself when it is back'; toast(m); moStatus(m);
  addEventListener('online', function on() { removeEventListener('online', on); const w = r.net; r.net = null; if (radio !== r || r.userPaused) return; moStatus('');
    radioPlay(r, w.id); r.el.addEventListener('loadedmetadata', () => { try { if (w.pos > 2) r.el.currentTime = w.pos; } catch (e) {} }, {once: true}); });
}
// ---------- the lock screen, the notification and headset buttons ----------
let mediaWired = false, posAt = 0;
const curMedia = () => radio ? radio.el : song && song.el ? song.el : null;
function mediaSet(title, artist, stId) {
  try { if (!('mediaSession' in navigator)) return; const ms = navigator.mediaSession, art = artPng(stId || 'acts');
    ms.metadata = new MediaMetadata({title, artist, album: stId ? 'Chirpifi Radio' : 'Chirpifi Acts', artwork: art ? [{src: art, sizes: '256x256', type: 'image/png'}] : []});
    if (mediaWired) return; mediaWired = true;
    const h = (a, f) => { try { ms.setActionHandler(a, f); } catch (e) {} };
    h('play', () => { if (radio) { radio.userPaused = false; radio.el.play().catch(() => {}); } else if (song && song.el) song.el.play().catch(() => {}); else if (st.fsMode === 'radio') playRadio(); });
    h('pause', () => { if (radio) { radio.userPaused = true; radio.el.pause(); } else if (song && song.el) song.el.pause(); });
    h('stop', () => { if (radio) { radio.userPaused = true; radio.el.pause(); } else if (song && song.el) song.el.pause(); });
    h('nexttrack', () => { if (radio) radioNext(); else if (song) stepSong(1); });
    h('previoustrack', () => { if (radio) radioBack(); else if (song) stepSong(-1); });
    h('seekto', e => { const el = curMedia(); if (el && e && isFinite(e.seekTime)) try { el.currentTime = e.seekTime; } catch (x) {} mediaPos(true); });
  } catch (e) {}
}
function mediaState() { try { if (!('mediaSession' in navigator)) return; const el = curMedia(); navigator.mediaSession.playbackState = el ? (el.paused ? 'paused' : 'playing') : 'none'; mediaPos(true); } catch (e) {} }
function mediaPos(now) { try { const el = curMedia(); if (!el || !('mediaSession' in navigator) || !navigator.mediaSession.setPositionState) return; if (!now && Date.now() - posAt < 4000) return; posAt = Date.now();
  const d = song && song.el ? Math.min(song.secs || 1e9, el.duration || 0) : el.duration; if (isFinite(d) && d > 0) navigator.mediaSession.setPositionState({duration: d, playbackRate: 1, position: Math.min(d, el.currentTime || 0)}); } catch (e) {} }

// ---------- sleep timer ----------
const SLEEP = {end: 0, atEnd: false, fade: 0};
function sleepSet(v) {
  sleepOff(); if (v === 'end') { SLEEP.atEnd = true; toast('⏾ The music stops at the end of this song'); }
  else if (v) { SLEEP.end = Date.now() + v * 60000; toast('⏾ The music stops in ' + v + ' minutes'); }
  sleepUi();
}
function sleepOff() { if (SLEEP.fade) { clearInterval(SLEEP.fade); SLEEP.fade = 0; applyVolume(); } SLEEP.end = 0; SLEEP.atEnd = false; sleepUi(); }
function sleepAtEnd() { if (!SLEEP.atEnd || !radio) return false; radio.userPaused = true; sleepOff(); toast('⏾ Sleep timer: the music has stopped'); moTick(true); return true; }
function sleepCheck() {
  if (!SLEEP.end || SLEEP.fade || Date.now() < SLEEP.end) return; const el = radio && radio.el; if (!el) { sleepOff(); return; }
  const v0 = el.volume; let k = 0; SLEEP.fade = setInterval(() => { k++; try { el.volume = Math.max(0, v0 * (1 - k / 40)); } catch (e) {} if (k >= 40) { clearInterval(SLEEP.fade); SLEEP.fade = 0; if (radio) { radio.userPaused = true; el.pause(); } SLEEP.end = 0; applyVolume(); sleepUi(); toast('⏾ Sleep timer: the music has stopped'); moTick(true); } }, 200);   // a gentle 8 second fade
}
const sleepLabel = () => SLEEP.atEnd ? 'End of song' : SLEEP.end ? Math.max(1, Math.ceil((SLEEP.end - Date.now()) / 60000)) + ' min' : '';
function sleepUi() { for (const b of document.querySelectorAll('.sleepbtn')) { const l = sleepLabel(); b.textContent = '⏾ ' + (l || 'Stop after…'); b.classList.toggle('on', !!l); b.setAttribute('aria-label', l ? 'Sleep timer: ' + l + ' left' : 'Sleep timer'); } }

// ---------- what is running: drawing, bird sounds, the microphone, the screen ----------
// Music Only and a hidden page stop the drawing loop of every bird (no requestAnimationFrame at all), the bird's sounds, its call-outs,
// the passing flock, the rain, the sound engine (suspended), the microphone (let go) and the screen wake lock. The song plays on.
// Bird off without the radio: the bird flies away and its branch sinks, leaving only the backdrop (and its sound). The bird makes no sound and
// does not listen while it is away. With the radio on, Bird off is Music Only, as before.
// Bird off keeps the backdrop, with or without the radio (Kyle, 2026-12-09: going to radio only must not take the background away).
if (st.musicOnly) { st.musicOnly = false; st.birdOff = true; save(); }   // the old bare Music Only screen is retired: it becomes backdrop and music
function birdAway() { return MODES_READY && (st.fsMode || 'bird') !== 'acts' && !!st.birdOff; }
let awayWas = null;
function applyAway() {
  const a = birdAway(); for (const b of FL) b.setAway(a); document.body.classList.toggle('bird-away', a);
  if (a && Mic.on) { stopListening(); setStatus(); }
  if (a !== awayWas) { const first = awayWas === null; awayWas = a; if (a) hush(); else if (!first && awake && !st.micOff && !radio && !song && !moOn() && !Mic.on) startListening(); }
}
function setBirdOff(on) { st.birdOff = !!on; save(); applyAway(); if (UI) UI.fsBtns(); xpWas = ''; uiTick(); toast(on ? ((st.fsMode || 'bird') === 'radio' ? 'Backdrop and music. Tap Bird to bring the bird back' : 'Backdrop only. Tap Bird to bring the bird back') : 'The bird is coming back'); }
function moOn() { return MODES_READY && (st.fsMode || 'bird') === 'radio' && !!st.musicOnly; }
function lifeQuiet() { return moOn() || (document.hidden && (st.fsMode || 'bird') === 'radio'); }
function applyLife() {
  if (!MODES_READY) return;
  const draw = st.show !== false && !moOn() && !document.hidden;
  if (draw !== lifeDraw) { lifeDraw = draw; Bird.setVisible(draw); }
  document.body.classList.toggle('music-only', moOn()); applyAway();
  if (ctx) { if (lifeQuiet()) { if (ctx.state === 'running') ctx.suspend().catch(() => {}); } else if (ctx.state === 'suspended' && !document.hidden && awake && !audioIdle()) ctx.resume().catch(() => {}); }
  if (moOn()) { if (wakeLock) { try { wakeLock.release(); } catch (e) {} wakeLock = null; } if (Mic.on) { stopListening(); setStatus(); } }
  else if (awake && !wakeLock && !document.hidden) requestWakeLock();
  rainSound(); sceneSound();
}
document.addEventListener('visibilitychange', () => { applyLife(); if (!document.hidden) { moTick(true); mediaState(); } });

// ---------- Bird time: hiding the buttons ----------
// Only the bird and the scene stay. Nothing about the bird changes: it still answers your bird, your voice and a touch.
// The one control left is a strip along the bottom that ignores taps (so a peck cannot bring the buttons back) and wants a full slide to the right.
function setImmersive(on) {
  const was = !!st.immersive; st.immersive = !!on; if (on) { st.minimal = false; setSheet(''); } save(); document.body.classList.toggle('immersive', !!on && document.body.classList.contains('solo')); if (UI) UI.closeAll(); showUi.hidden = !on; slideReset(); uiTick(); viewSync();
  if (on && !was) toast('Bird time. Slide the strip at the bottom to bring the buttons back');
}
const showUi = document.createElement('div'); showUi.id = 'showUi'; showUi.hidden = true;
const sKnob = document.createElement('button'); sKnob.type = 'button'; sKnob.className = 'sknob'; sKnob.textContent = '›';
sKnob.setAttribute('role', 'slider'); sKnob.setAttribute('aria-label', 'Slide right to bring the buttons back'); sKnob.setAttribute('aria-valuemin', '0'); sKnob.setAttribute('aria-valuemax', '100'); sKnob.setAttribute('aria-valuenow', '0');
const sLbl = document.createElement('span'); sLbl.className = 'slbl'; sLbl.textContent = 'Slide to exit →';
showUi.append(sKnob, sLbl);
let slide = null, slideDimT = 0, slideKey = 0;
const slideMax = () => Math.max(40, showUi.clientWidth - sKnob.offsetWidth - 8);
function slideAt(x) { sKnob.style.transform = x ? 'translateX(' + x + 'px)' : ''; sKnob.setAttribute('aria-valuenow', String(Math.round(100 * x / slideMax()))); sLbl.style.opacity = String(Math.max(0, 1 - 1.6 * x / slideMax())); }
function slideWake() { showUi.classList.remove('dim'); clearTimeout(slideDimT); slideDimT = setTimeout(() => { if (!slide) showUi.classList.add('dim'); }, 5000); }   // it fades almost away, so it is not the one bright thing to peck at
function slideReset() { slide = null; slideKey = 0; showUi.classList.add('back'); slideAt(0); slideWake(); }
for (const ev of ['pointerdown', 'touchstart', 'mousedown', 'click']) showUi.addEventListener(ev, e => { e.stopPropagation(); if (ev === 'click') e.preventDefault(); });   // a touch on the strip is never a touch on the bird
showUi.addEventListener('pointerdown', slideWake);
sKnob.addEventListener('pointerdown', e => { e.preventDefault(); slide = {id: e.pointerId, x0: e.clientX, x: 0}; showUi.classList.remove('back'); try { sKnob.setPointerCapture(e.pointerId); } catch (x) {} slideWake(); });
sKnob.addEventListener('pointermove', e => { if (!slide || e.pointerId !== slide.id) return; slide.x = Math.max(0, Math.min(slideMax(), e.clientX - slide.x0)); slideAt(slide.x); });
function slideEnd(e) { if (!slide || (e && e.pointerId !== slide.id)) return; const done = !!e && e.type === 'pointerup' && slide.x >= slideMax() * 0.88; slideReset(); if (done) setImmersive(false); }
sKnob.addEventListener('pointerup', slideEnd); sKnob.addEventListener('pointercancel', slideEnd);
sKnob.addEventListener('keydown', e => {                       // with a keyboard: Right arrow four times, or End
  if (e.key === 'End') { e.preventDefault(); setImmersive(false); return; }
  if (e.key === 'ArrowRight') { e.preventDefault(); slideKey = Math.min(4, slideKey + 1); showUi.classList.add('back'); slideAt(slideMax() * slideKey / 4); slideWake(); if (slideKey === 4) { slideReset(); setImmersive(false); } }
  else if (e.key === 'ArrowLeft' || e.key === 'Home') { e.preventDefault(); slideKey = 0; slideAt(0); }
});
$('.stage').append(showUi);

// ---------- display: all the buttons, Minimal (one slim bar), or Bird time ----------
const minBar = $('#minBar'), minT = document.createElement('span'), minPlay = document.createElement('button'), minAll = document.createElement('button');
minT.className = 't'; minPlay.type = minAll.type = 'button'; minPlay.className = 'play'; minAll.textContent = 'Controls'; minAll.setAttribute('aria-label', 'Show all the buttons'); minBar.append(minT, minPlay, minAll);
for (const ev of ['pointerdown', 'touchstart', 'mousedown', 'click']) minBar.addEventListener(ev, e => e.stopPropagation());
minAll.onclick = () => setView('all');
minPlay.onclick = () => { if (UI) UI.playPause(); setTimeout(minTick, 120); };
function minTick() {
  const e = curMedia(), t = radio && radio.last ? radioTrack(radio.last).title : song ? song.title : '', cap = $('#cap').textContent;
  const txt = cap + (t ? ' · ♪ ' + t : ''); if (minT.textContent !== txt) minT.textContent = txt;
  minPlay.hidden = !e; if (e) { minPlay.textContent = e.paused ? '▶' : '⏸'; minPlay.setAttribute('aria-label', e.paused ? 'Play the music' : 'Pause the music'); }
}
const VIEWS = [['all', 'All the buttons'], ['bird', 'Bird time']];
if (st.minimal) { st.minimal = false; save(); }   // the Minimal view is retired
const viewNow = () => st.immersive ? 'bird' : st.minimal ? 'min' : 'all';
function viewSync() { for (const b of document.querySelectorAll('.viewseg button')) b.setAttribute('aria-pressed', String(b.dataset.v === viewNow())); }
function setView(v) {
  if (v === 'bird') { setImmersive(true); return; }
  if (st.immersive) setImmersive(false);
  st.minimal = v === 'min'; save(); if (st.minimal) { setSheet(''); if (UI) UI.closeAll(); }
  uiTick(); viewSync();
}
// the same three choices inside the Scene sheet
function viewSeg() {
  const box = document.createElement('div'), lab = document.createElement('span'), seg = document.createElement('div'); box.className = 'field'; lab.textContent = 'Display'; seg.className = 'viewseg'; seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Display');
  for (const [v, t] of VIEWS) { const b = document.createElement('button'); b.type = 'button'; b.dataset.v = v; b.textContent = v === 'all' ? 'All buttons' : t; b.setAttribute('aria-pressed', String(v === viewNow())); b.onclick = () => setView(v); seg.append(b); }
  box.append(lab, seg); return box;
}
{ const vb = $('#viewBtn'); for (const ev of ['pointerdown', 'touchstart', 'mousedown']) vb.addEventListener(ev, e => e.stopPropagation());
  vb._pick = v => { if (v === 'account') { ACCT_UI.open(ACCT.access.state === 'expired' ? 'paywall' : 'account'); return; } if (v === 'small') { setSolo(false); return; } if (v === 'sleep') { wake(); return; } setView(v); }; vb.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); popMenu(vb, [['small', 'Small screen'], ['sleep', awake ? 'Put the bird to sleep' : 'Wake the bird'], VIEWS[1]].concat(ACCT.enabled ? [['account', ACCT_UI.menuLabel()]] : []), viewNow()); }); }   // the top-right menu of full screen: back to the small screen is its first line (Kyle, 2026-12-13)

// ---------- small helpers ----------
// in true full screen (phones) only the full screen part of the page shows, so the overlays move into it, and back out when it ends
function host(n) { const h = document.fullscreenElement || document.body; if (n.parentNode !== h) h.append(n); }
document.addEventListener('fullscreenchange', () => { for (const n of [mo, stb, document.getElementById('intro')]) if (n) host(n); });
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const btn = (txt, cls, fn, aria) => { const b = el('button', cls, txt); b.type = 'button'; if (aria) b.setAttribute('aria-label', aria); b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); fn(e); }); for (const ev of ['pointerdown', 'touchstart', 'mousedown']) b.addEventListener(ev, e => e.stopPropagation()); return b; };
const ago = t => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago'; };
function popMenu(anchor, items, cur) {   // a small list under a button; a tap anywhere else closes it
  document.querySelectorAll('.pop').forEach(p => p.remove()); const p = el('div', 'pop'); p.setAttribute('role', 'menu');
  for (const [v, t] of items) { const b = btn(t, v === cur ? 'cur' : '', () => { p.remove(); anchor._pick(v); }); b.setAttribute('role', 'menuitemradio'); b.setAttribute('aria-checked', String(v === cur)); p.append(b); }
  for (const ev of ['pointerdown', 'touchstart', 'mousedown']) p.addEventListener(ev, e => e.stopPropagation());
  const r = anchor.getBoundingClientRect(); p.style.left = Math.max(6, Math.min(innerWidth - 230, r.left)) + 'px'; p.style.top = (r.bottom + 6) + 'px'; host(p);
  setTimeout(() => document.addEventListener('pointerdown', function off(e) { if (!p.contains(e.target)) { p.remove(); document.removeEventListener('pointerdown', off, true); } }, true), 0);
}
const SLEEP_OPTS = [[15, '15 minutes'], [30, '30 minutes'], [45, '45 minutes'], [60, '1 hour'], [90, '1½ hours'], [120, '2 hours'], ['end', 'End of this song'], [0, 'Off']];
function sleepBtn() { const b = btn('⏾', 'sleepbtn', () => popMenu(b, SLEEP_OPTS, SLEEP.atEnd ? 'end' : SLEEP.end ? -1 : 0), 'Sleep timer'); b._pick = sleepSet; return b; }
function vocalBtn(cls) { const b = btn('', 'vocbtn ' + (cls || ''), () => popMenu(b, Object.entries(VOC_NAME), st.vocal || 'all'), 'Lyrics: ' + VOC_NAME[st.vocal || 'all']); b._pick = setVocal; return b; }
function setVocal(v) {
  st.vocal = v; save(); vocUi(); moStatus(''); toast(VOC_NAME[v] + (v === 'all' ? '' : ': only songs marked that way play'));
  if (radio && radio.last && !vocalOk(radio.last)) { radio.queue = []; radioNext(); }   // a song that no longer fits ends, and the next one that fits plays (or a note says none fit)
  else if (radio) radio.queue = radio.queue.filter(vocalOk);
  if (stb && !stb.hidden) stbRender();
}
function vocUi() { for (const b of document.querySelectorAll('.vocbtn')) { const v = st.vocal || 'all'; b.textContent = VOC_NAME[v] + ' ▾'; b.classList.toggle('on', v !== 'all'); b.setAttribute('aria-label', 'Lyrics: ' + VOC_NAME[v]); } }

// ---------- Bird and Radio are switches (Kyle, 2026-12-06) ----------
// Bird alone: the companion. Tap Radio: music starts and the bird stays. Tap Bird then: the bird and scene switch off (Music Only).
// Tap Bird again: the bird comes back. Tap Radio off: back to the bird alone. One of the two is always on, so turning both off is not possible:
// Bird cannot be switched off without the radio. Acts is a show of its own: it turns both off, and Bird or Radio leaves it.
function xpOn(k) { const m = st.fsMode || 'bird'; return k === 'bird' ? m !== 'acts' && !st.birdOff : k === 'radio' ? m === 'radio' : m === 'acts'; }
function xpTap(k) {
  const m = st.fsMode || 'bird';
  if (k === 'acts') { if (m !== 'acts') goMode('acts'); return; }
  if (m === 'acts') { st.birdOff = false; save(); goMode(k); return; }
  // Bird and Radio are two switches. Bird off stays off when the radio goes on or off, and the backdrop stays either way.
  if (k === 'radio') { goMode(m === 'radio' ? 'bird' : 'radio'); return; }
  setBirdOff(!st.birdOff);
}
// ---------- the radio row in full screen: the sleep timer (and the lyrics choice beside the station) ----------
let pbSeg = null, modeVoc = null;
function buildRadioRow() {
  const row = UI.radioRow; row.innerHTML = '';
  pbSeg = el('div', 'pbseg'); pbSeg.setAttribute('role', 'radiogroup'); pbSeg.setAttribute('aria-label', 'How to play the radio');
  const a = btn('🐦 Bird + Music', '', () => setMusicOnly(false)), b = btn('🎧 Music Only', '', () => setMusicOnly(true)); a.dataset.v = '0'; b.dataset.v = '1';
  for (const x of [a, b]) x.setAttribute('role', 'radio');
  pbSeg.append(a, b); pbSeg.hidden = true; row.append(sleepBtn()); modeVoc = vocalBtn(); row.previousElementSibling.append(modeVoc); vocUi(); sleepUi();
}
function setMusicOnly(on) {
  st.musicOnly = !!on; save(); applyLife(); musicMic(); uiTick(); moTick(true);
  if (on && !radio && (st.fsMode === 'radio')) moStatus('Tap ▶ to play ' + (st.radioAll ? 'every station' : stationOf(st.station).name));
  if (!on) { SIDE_SHOW.forEach(f => f()); if (UI) UI.fsBtns(); }
}

// ---------- Music Only: a light player, still pictures, no drawing loop ----------
const mo = el('div'); mo.id = 'mo'; mo.hidden = true; mo.setAttribute('role', 'region'); mo.setAttribute('aria-label', 'Music Only player');
for (const ev of ['pointerdown', 'touchstart', 'mousedown']) mo.addEventListener(ev, e => e.stopPropagation());
let moEl = {};
function buildMo() {
  const top = el('div', 'motop'), xs = el('div', 'xpsel'); xs.setAttribute('role', 'tablist'); xs.setAttribute('aria-label', 'What Chirpifi is doing');
  for (const [m, ic, lab, sub] of [['bird', '🐦', 'Bird', 'Companion'], ['radio', '📻', 'Radio', 'Music'], ['acts', '🎤', 'Acts', 'Shows']]) { const t = btn('', 'xp', () => xpTap(m)); t.dataset.m = m; t.setAttribute('aria-pressed', 'false'); t.innerHTML = '<span class="ic">' + ic + '</span><span class="tx"><b>' + lab + '</b><small>' + sub + '</small></span>'; xs.append(t); }
  top.append(xs);
  const art = el('div', 'moart'), artI = el('span', 'ic'); art.append(artI);
  const stn = btn('', 'mostn', () => openBrowser(), 'Choose a station'), title = el('div', 'motitle'), sub = el('div', 'mosub');
  const favT = btn('☆', 'mofav', () => { if (radio && radio.last) { const on = favToggle('favTr', radio.last); toast(on ? '★ Song added to your favorites' : 'Song taken out of your favorites'); moTick(true); } }, 'Favorite this song');
  const tl = el('div', 'motl'); tl.append(title, favT);
  const bar = el('div', 'mobar'), t0 = el('span', '', '0:00'), rg = el('input'), t1 = el('span', '', '0:00'); rg.type = 'range'; rg.min = 0; rg.max = 1000; rg.value = 0; rg.setAttribute('aria-label', 'Position in the song'); bar.append(t0, rg, t1);
  let drag = false; rg.addEventListener('pointerdown', () => { drag = true; }); rg.addEventListener('input', () => { drag = true; });
  rg.addEventListener('change', () => { const e = radio && radio.el; if (e && isFinite(e.duration)) try { e.currentTime = Math.min(e.duration - 0.5, rg.value / 1000 * e.duration); } catch (x) {} drag = false; mediaPos(true); });
  const ctl = el('div', 'moctl'), prev = btn('⏮', '', () => { if (radio) radioBack(); }, 'Back'), play = btn('▶', 'play', () => { if (!radio) playRadio(); else if (radio.el.paused) { radio.userPaused = false; radio.el.play().catch(() => {}); } else { radio.userPaused = true; radio.el.pause(); } setTimeout(() => moTick(true), 80); }, 'Play or pause'), next = btn('⏭', '', () => { if (radio) radioNext(); else playRadio(); }, 'Next song');
  ctl.append(prev, play, next);
  const row = el('div', 'morow'), favS = btn('', 'mofavs', () => { const on = favToggle('favSt', st.radioAll ? 'all' : st.station); moTick(true); toast(on ? '★ Station added to your favorites' : 'Station taken out of your favorites'); }, 'Favorite this station');
  row.append(favS, btn('📻 Stations', '', () => openBrowser()), sleepBtn());
  const vol = el('div', 'movol'), vl = el('span', '', '🎵'), vr = el('input'); vr.type = 'range'; vr.min = 0; vr.max = 150; vr.step = 5; vr.setAttribute('aria-label', 'Music volume');
  vr.oninput = () => { (st.mix || (st.mix = {})).radio = +vr.value; st.mix.radioMute = false; save(); applyMix(); }; vol.append(vl, vr, vocalBtn('wide'));
  const msg = el('div', 'mostat'); msg.setAttribute('role', 'status');
  const back = btn('🐦 Turn the bird back on', 'moback', () => setMusicOnly(false));
  const note = el('div', 'monote', 'Bird is off, so the bird and scene are switched off to save battery. The screen may turn off; the music keeps playing.');
  mo.append(top, art, stn, tl, sub, bar, ctl, row, vol, msg, back, note); document.body.append(mo);
  moEl = {art, artI, stn, title, sub, favT, rg, t0, t1, play, favS, vr, msg, xs, drag: () => drag};
}
const mmss2 = v => { v = Math.max(0, Math.floor(v || 0)); return Math.floor(v / 60) + ':' + String(v % 60).padStart(2, '0'); };
let moMsg = '';
function moStatus(m) { moMsg = m || ''; if (moEl.msg) moEl.msg.textContent = moMsg; }
let moLastKey = '';
function moTick(force) {
  if (!MODES_READY) return; const on = moOn(), solo = document.body.classList.contains('solo'), big = on && !solo;
  if (mo.hidden === big) { if (big) host(mo); mo.hidden = !big; }
  // in full screen, Music Only keeps every full screen control where it is (Kyle): only the bird and scene give way to a still card
  if (moCard.hidden === (on && solo)) moCard.hidden = !(on && solo);
  if (on && solo && !document.hidden) moCardTick(force);
  if (!big || document.hidden) return;
  const id = radio && radio.last, sid = id ? stationFor(id).id : st.radioAll ? 'all' : st.station, tr = id && radioTrack(id), key = id + '|' + sid + '|' + st.radioAll;
  if (force || key !== moLastKey) { moLastKey = key;
    moEl.art.style.background = artCss(sid); moEl.artI.textContent = artIc(sid);
    moEl.stn.textContent = (st.radioFav ? '★ Your likes' : st.radioSet ? '🔀 ' + (st.radioSetName || 'Several stations') : st.radioAll ? '🔀 Every station' : stationOf(st.station).name) + ' ▾';
    moEl.title.textContent = tr ? tr.title : 'Not playing'; moEl.sub.textContent = tr ? (st.radioAll ? stationOf(sid).name + ' · ' : '') + ((STN_INFO[sid] || {}).genre || '') + ' · ' + VOC_SHORT[vocalOf(id)] : (STN_INFO[st.station] || {}).desc || '';
    const ft = id && isFav('favTr', id); moEl.favT.textContent = ft ? '★' : '☆'; moEl.favT.classList.toggle('on', !!ft); moEl.favT.hidden = !id;
    const fs = isFav('favSt', st.radioAll ? 'all' : st.station); moEl.favS.textContent = (fs ? '★' : '☆') + ' Station'; moEl.favS.classList.toggle('on', fs);
    moEl.vr.value = (st.mix || {}).radio == null ? 100 : st.mix.radio;
    for (const t of moEl.xs.children) { const s = xpOn(t.dataset.m); t.classList.toggle('on', s); t.setAttribute('aria-pressed', String(s)); }
    vocUi(); sleepUi(); }
  const e = radio && radio.el, playing = !!e && !e.paused; moEl.play.textContent = playing ? '⏸' : '▶'; moEl.play.classList.toggle('on', playing);
  if (e && isFinite(e.duration) && !moEl.drag()) { moEl.rg.value = Math.round(e.currentTime / e.duration * 1000); moEl.t0.textContent = mmss2(e.currentTime); moEl.t1.textContent = mmss2(e.duration); }
  else if (!e) { moEl.rg.value = 0; moEl.t0.textContent = '0:00'; moEl.t1.textContent = '0:00'; }
}
// the still card in the middle of the full screen view while the bird is off
const moCard = el('div'); moCard.id = 'moCard'; moCard.hidden = true; for (const ev of ['pointerdown', 'touchstart', 'mousedown', 'click']) moCard.addEventListener(ev, e => e.stopPropagation());
const mcArt = el('div', 'mcart'), mcIc = el('span', 'ic'), mcStn = btn('', 'mcstn', () => openBrowser(), 'Choose a station'), mcTl = el('div', 'mctl'), mcTitle = el('span', 'mctitle'), mcSub = el('div', 'mcsub');
const mcFav = btn('☆', 'mcfav', () => { if (radio && radio.last) { const on = favToggle('favTr', radio.last); toast(on ? '★ Song added to your favorites' : 'Song taken out of your favorites'); moTick(true); } }, 'Favorite this song');
const mcPlay = btn('▶ Play', 'mcplay', () => { if (!radio) playRadio(); else { radio.userPaused = false; radio.el.play().catch(() => {}); } setTimeout(() => moTick(true), 80); });
mcArt.append(mcIc); mcTl.append(mcTitle, mcFav);
moCard.append(mcArt, mcStn, mcTl, mcSub, mcPlay, btn('🐦 Turn the bird back on', 'mcback', () => setMusicOnly(false)), el('div', 'mcnote', 'Bird is off: no bird or scene is drawn, to save battery. The music keeps playing with the screen off.'));
$('.stage').append(moCard);
let mcKey = '';
function moCardTick(force) {
  const id = radio && radio.last, sid = id ? stationFor(id).id : st.radioAll ? 'all' : st.station, tr = id && radioTrack(id), k = id + '|' + sid + '|' + st.radioAll + '|' + (id && isFav('favTr', id));
  if (force || k !== mcKey) { mcKey = k; mcArt.style.background = artCss(sid); mcIc.textContent = artIc(sid); mcStn.textContent = (st.radioFav ? '★ Your likes' : st.radioSet ? '🔀 ' + (st.radioSetName || 'Several stations') : st.radioAll ? '🔀 Every station' : stationOf(st.station).name) + ' ▾';
    mcTitle.textContent = tr ? tr.title : 'Not playing'; mcSub.textContent = tr ? (st.radioAll ? stationOf(sid).name + ' · ' : '') + ((STN_INFO[sid] || {}).genre || '') + ' · ' + VOC_SHORT[vocalOf(id)] : moMsg || (STN_INFO[st.station] || {}).desc || '';
    const f = id && isFav('favTr', id); mcFav.textContent = f ? '★' : '☆'; mcFav.classList.toggle('on', !!f); mcFav.hidden = !id;
    document.querySelector('.stage').style.setProperty('--moBg', artCss(sid)); }
  mcPlay.hidden = !!radio && !radio.el.paused;
}
function goMode(m) { if (UI) UI.setMode(m); else { st.fsMode = m; save(); } applyLife(); moTick(true); }

// ---------- the station browser ----------
const stb = el('div'); stb.id = 'stb'; stb.hidden = true; stb.setAttribute('role', 'dialog'); stb.setAttribute('aria-modal', 'true'); stb.setAttribute('aria-label', 'Radio stations');
for (const ev of ['pointerdown', 'touchstart', 'mousedown', 'click']) stb.addEventListener(ev, e => e.stopPropagation());
let stbTab = 'discover', stbQ = '', stbBody = null, stbTabs = null, stbSearch = null, stbSel = null;
// The Radio panel (Kyle, 2026-12-13): the same three short menus as Acts, from wide to narrow. Group (everything, favorites, recent, a collection), then the station,
// then the song. Each menu's first choice is "all", so Play runs a whole group, one station, or the one song chosen. Under them, what is playing with back, pause and next.
let stbG = '', stbS = '', stbT = '';
function buildStb() {
  const sh = el('div', 'stbsheet'), hd = el('div', 'stbhd'), h = el('h2', ''), x = btn('✕', 'stbx', closeBrowser, 'Close'); h.append(modeSw('radio'));
  hd.append(h, x);   // stations only: no lyrics choice and no Group here (Kyle, 2026-12-13)
  stbBody = el('div', 'stbbody');
  const now = el('div', 'stbnow'), nt = el('div', 't'); stbNowT = el('b'); stbNowS = el('small'); nt.append(stbNowT, stbNowS);
  stbPlay = btn('▶', 'play', () => { if ((st.fsMode || 'bird') !== 'radio') pickStation(st.radioAll ? 'all' : st.station); else if (UI) UI.playPause(); setTimeout(stbNowTick, 120); }, 'Play or pause the radio');
  now.append(nt, btn('⏮', '', () => { if (radio) radioBack(); }, 'Previous song'), stbPlay, btn('⏭', '', () => { if (radio) radioNext(); }, 'Next song'));
  sh.append(hd, stbBody, now); stb.append(sh); document.body.append(stb);
}
const stbOk = id => STATIONS.some(x => x.id === id);
function stbStations(g) { return !g ? STATIONS.map(x => x.id) : g === 'fav' ? favs('favSt').filter(stbOk) : g === 'recent' ? favs('recentSt').filter(stbOk) : g === 'nope' ? [] : ((COLLECTIONS.find(c => 'c:' + c.name === g) || {}).st || []).filter(stbOk); }
function stbSongs(g, sid) {   // [song, station] pairs in the range chosen
  if (sid) return stationOf(sid).songs.filter(t => radioTrack(t)).map(t => [t, sid]);
  if (g === 'fav') return favs('favTr').filter(id => radioTrack(id) && stnOfTrack(id)).map(id => [id, stnOfTrack(id)]);
  if (g === 'recent') return favs('recentTr').filter(x => radioTrack(x.id)).slice(0, 40).map(x => [x.id, stbOk(x.s) ? x.s : stnOfTrack(x.id)]);
  if (g === 'nope') return favs('nope').filter(id => radioTrack(id)).map(id => [id, stnOfTrack(id)]);
  const out = [], seen = new Set(); for (const id of stbStations(g)) for (const t of stationOf(id).songs) if (radioTrack(t) && !seen.has(t)) { seen.add(t); out.push([t, id]); } return out;
}
function stbPlaySet(ids, name) {
  st.radioFav = false; st.radioAll = true; st.radioSet = ids.slice(); st.radioSetName = name; save(); radioBtns();
  if (st.fsMode !== 'radio' && UI) UI.setMode('radio'); else if (radio) { radio.queue = []; radioNext(); } else playRadio();
  if (UI) UI.fsBtns();
}
let stbNowT = null, stbNowS = null, stbPlay = null;
function stbNowTick() {
  if (!stbNowT) return; const on = radio && radio.last, tr = on ? radioTrack(radio.last) : null;
  stbNowT.textContent = tr ? tr.title : 'Nothing playing'; stbNowS.textContent = st.radioFav ? 'Your likes' : st.radioSet ? st.radioSetName || 'Several stations' : st.radioAll ? 'Every station' : stationOf(st.station).name;
  const playing = !!(radio && radio.el && !radio.el.paused); stbPlay.textContent = playing ? '⏸' : '▶'; stbPlay.setAttribute('aria-label', playing ? 'Pause the radio' : 'Play the radio');
}
function openBrowser() { if (!stb.hidden) { closeBrowser(); return; } if (UI) UI.closeAll(); host(stb); stb.hidden = false; stbT = ''; if (radio && radio.last) stbS = st.radioFav ? 'fav' : st.radioAll ? (st.radioSetName === 'Recent' && st.radioSet ? 'recent' : '') : stationOf(st.station).id; stbRender(); stbNowTick(); document.body.classList.add('stb-open'); history.pushState({stb: 1}, ''); if (UI) UI.fsBtns(); }
function closeBrowser() { if (stb.hidden) return; stb.hidden = true; document.body.classList.remove('stb-open'); if (UI) UI.fsBtns(); if (history.state && history.state.stb) history.back(); }
addEventListener('popstate', () => { if (!stb.hidden) { stb.hidden = true; document.body.classList.remove('stb-open'); if (UI) UI.fsBtns(); } });   // the phone's back button closes the browser
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !stb.hidden) { e.stopPropagation(); closeBrowser(); } }, true);
const playingStn = () => radio && radio.last && !st.radioFav ? (st.radioAll ? 'all' : st.station) : '';
function card(id, big) {
  const all = id === 'all', s = all ? {name: 'Every station', songs: STATIONS.flatMap(x => x.songs)} : STATIONS.find(x => x.id === id); if (!s) return null;
  const inf = STN_INFO[id] || {}, c = el('div', 'stc' + (big ? ' big' : '')), cur = playingStn() === id;
  const main = btn('', 'stcmain', () => { closeBrowser(); pickStation(id); }, s.name + (cur ? ', playing now' : ''));
  const art = el('div', 'stcart'); art.style.background = artCss(id); art.append(el('span', 'ic', artIc(id))); if (cur) art.append(el('span', 'live', radio && !radio.el.paused ? '▶ Playing' : '⏸ Paused'));
  const v = all ? null : stnVocal(id), e = all ? 0 : energyOf(id);
  const meta = el('div', 'stcmeta'); meta.append(el('b', '', s.name), el('span', 'g', all ? 'Shuffle every song on every station' : inf.genre || ''));
  if (big && inf.desc) meta.append(el('span', 'd', inf.desc));
  const tags = el('span', 't'); tags.textContent = (e ? 'Energy ' + dots(e) + ' · ' : '') + (all ? s.songs.length + ' songs' : v.n + ' songs') + (v && (st.vocal || 'all') !== 'all' ? ' · ' + v.fit + ' fit “' + VOC_NAME[st.vocal] + '”' : v ? ' · ' + (v.kinds.unknown === v.n ? 'lyrics not marked yet' : Object.entries(v.kinds).map(([k, n]) => n + ' ' + VOC_SHORT[k].toLowerCase()).join(', ')) : '');
  meta.append(tags); main.append(art, meta);
  if (v && (st.vocal || 'all') !== 'all' && !v.fit) c.classList.add('nofit');
  if (cur) c.classList.add('cur');
  const f = isFav('favSt', id), star = btn(f ? '★' : '☆', 'stcfav' + (f ? ' on' : ''), () => { favToggle('favSt', id); stbRender(); moTick(true); }, (f ? 'Take ' : 'Add ') + s.name + (f ? ' out of' : ' to') + ' your favorites');
  c.append(main, star); return c;
}
function trackRow(id, sid, extra) {
  const tr = radioTrack(id); if (!tr) return null; const r = el('div', 'stt'), cur = radio && radio.last === id;
  const m = btn('', 'sttmain', () => { closeBrowser(); playRadioTrack(id, sid); }, 'Play ' + tr.title);
  const art = el('span', 'sttart'); art.style.background = artCss(sid); art.textContent = artIc(sid);
  const tx = el('span', 'stttx'); tx.append(el('b', '', (cur ? '▶ ' : '') + tr.title), el('small', '', stationOf(sid).name + (extra ? ' · ' + extra : '') + (vocalOk(id) ? '' : ' · does not fit “' + VOC_NAME[st.vocal] + '”')));
  m.append(art, tx); const f = isFav('favTr', id), star = btn(f ? '★' : '☆', 'stcfav' + (f ? ' on' : ''), () => { favToggle('favTr', id); stbRender(); moTick(true); }, (f ? 'Take ' : 'Add ') + tr.title + (f ? ' out of' : ' to') + ' your favorites');
  r.append(m, star); return r;
}
const shelf = (title, nodes, ic) => { const s = el('section', 'shelf'), h = el('h3', '', (ic ? ic + ' ' : '') + title), row = el('div', 'shrow'); nodes.filter(Boolean).forEach(n => row.append(n)); s.append(h, row); return s; };
const hay = id => { const s = STATIONS.find(x => x.id === id), i = STN_INFO[id] || {}; return [s.name, i.genre, i.desc, i.tags, ...COLLECTIONS.filter(c => c.st.includes(id)).map(c => c.name + ' ' + c.tags)].join(' ').toLowerCase(); };
// Kyle, 2026-12-13: stations only. One Station menu (All stations, Favorites, Recent, then each station) and one Song menu. A choice plays at once, so there
// is no Play button. Beside each menu a favorite star and a "not for me" thumb; what was marked not for me is listed last in its menu, to be brought back.
const nopeSt = () => favs('nopeSt');
function stbPlayFav() {
  if (favs('favTr').some(id => radioTrack(id) && !isNope(id))) { st.radioSet = null; st.radioFav = true; st.radioAll = true; save(); radioBtns(); if (st.fsMode !== 'radio' && UI) UI.setMode('radio'); else if (radio) { radio.queue = []; radioNext(); } else playRadio(); if (UI) UI.fsBtns(); return; }
  const fs = favs('favSt').filter(stbOk); if (fs.length) stbPlaySet(fs, 'Favorite stations'); else toast('No favorites yet. Tap ☆ beside a station or a song');
}
function stbRender() {
  if (!stbBody) return; const B = stbBody; B.innerHTML = '';
  const out = nopeSt().filter(stbOk), ins = STATIONS.map(x => x.id).filter(id => !out.includes(id));
  if (stbS && stbS !== 'fav' && stbS !== 'recent' && !stbOk(stbS)) stbS = '';
  const isSt = stbOk(stbS), songs = stbS === 'fav' ? stbSongs('fav', '') : stbS === 'recent' ? stbSongs('recent', '') : isSt ? stbSongs('', stbS) : [];
  const hid = isSt ? stationOf(stbS).songs.filter(t => radioTrack(t) && isNope(t)) : [], shown = songs.filter(x => !isNope(x[0]));
  const now = radio && radio.last && radioTrack(radio.last) ? radio.last : '';
  if (stbT && !hid.includes(stbT)) stbT = '';                 // only a song marked not for me stays chosen by hand; otherwise the menu shows what is playing
  const cur = stbT || (now && (shown.some(x => x[0] === now) || !stbS) ? now : '');
  const field = (name, sel) => { const l = el('label', 'field'); l.append(name, sel); return l; };
  const menuOf = (aria, opts, val, fn) => { const sel = el('select'); sel.setAttribute('aria-label', aria); let grp = sel;
    for (const o of opts) { if (o.length === 1) { grp = el('optgroup'); grp.label = o[0]; sel.append(grp); continue; } const e = el('option', '', o[1]); e.value = o[0]; grp.append(e); }
    sel.value = val; sel.onchange = () => { fn(sel.value); stbRender(); setTimeout(() => { stbNowTick(); modeSwSync(); }, 200); }; return sel; };
  const sSel = menuOf('Station', [['', 'All stations'], ['fav', 'Favorites'], ['recent', 'Recent']].concat(ins.map(id => [id, stationOf(id).name]), out.length ? [['Not for me']] : [], out.map(id => [id, stationOf(id).name])), stbS, v => {
    stbS = v; stbT = '';
    if (v === 'fav') stbPlayFav(); else if (v === 'recent') { const rs = favs('recentSt').filter(stbOk); if (rs.length) stbPlaySet(rs, 'Recent'); else toast('Nothing played yet'); }
    else pickStation(v || 'all'); });
  const tOpts = [['', 'All songs']].concat(stbS ? shown.map(x => [x[0], radioTrack(x[0]).title]) : cur ? [[cur, radioTrack(cur).title]] : [], hid.length ? [['Not for me']] : [], hid.map(t => [t, radioTrack(t).title]));
  const tSel = menuOf('Song', tOpts, cur, v => {
    if (!v) { stbT = ''; if (stbS === 'fav') stbPlayFav(); else if (isSt) pickStation(stbS); return; }
    if (isNope(v)) { stbT = v; return; }                      // chosen to be brought back, not played
    stbT = ''; const pair = songs.find(x => x[0] === v); playRadioTrack(v, pair ? pair[1] : stnOfTrack(v)); });
  const THUMB = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 14V2"/><path d="M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.790 1.11L12 22a3.13 3.13 0 0 1-3-3.88Z"/></svg>';   // a line drawing like the star: white until it is on (the emoji was always yellow)
  const mk = (ch, on, dim, fn, aria) => { const b = btn(ch === '👎' ? '' : ch, 'actstar' + (on ? ' on' : '') + (dim ? ' dim' : ''), fn, aria); if (ch === '👎') { b.innerHTML = THUMB; b.classList.add('thumb'); } return b; };
  const sFav = isSt && isFav('favSt', stbS), sNo = isSt && out.includes(stbS);
  const sStar = mk(sFav ? '★' : '☆', sFav, !isSt, () => { if (!isSt) { toast('Choose one station to keep as a favorite'); return; } if (favToggle('favSt', stbS)) { const a = nopeSt(), i = a.indexOf(stbS); if (i >= 0) a.splice(i, 1); save(); } stbRender(); moTick(true); }, isSt ? (sFav ? 'Take this station out of your favorites' : 'Add this station to your favorites') : 'Favorite station');
  const sDown = mk('👎', sNo, !isSt, () => { if (!isSt) { toast('Choose one station to mark as not for you'); return; } const a = nopeSt(), i = a.indexOf(stbS);
    if (i >= 0) { a.splice(i, 1); toast(stationOf(stbS).name + ' is back in All stations'); } else { a.unshift(stbS); const f = favs('favSt'), j = f.indexOf(stbS); if (j >= 0) f.splice(j, 1); toast(stationOf(stbS).name + ' will not play in All stations'); }
    save(); if (radio && st.radioAll) radio.queue = []; stbRender(); }, isSt ? (sNo ? 'Bring this station back' : 'Not for me: leave this station out of All stations') : 'Not for me');
  const tFav = cur && isFav('favTr', cur), tNo = cur && isNope(cur);
  const tStar = mk(tFav ? '★' : '☆', tFav, !cur || tNo, () => { if (!cur || tNo) { toast('Choose a song to keep as a favorite'); return; } favToggle('favTr', cur); stbRender(); moTick(true); }, cur ? (tFav ? 'Take this song out of your favorites' : 'Add this song to your favorites') : 'Favorite song');
  const tDown = mk('👎', tNo, !cur, () => { if (!cur) { toast('Choose a song to mark as not for you'); return; } if (tNo) { stbT = ''; nopeBack(cur); } else nopeSong(cur); stbRender(); }, cur ? (tNo ? 'Bring this song back' : 'Not for me: never play this song') : 'Not for me');
  const r1 = el('div', 'actsrow'), r2 = el('div', 'actsrow'); r1.append(field('', sSel), sStar, sDown); B.append(r1);   // stations only (Kyle, 2026-12-14): the song is chosen with the play row, and starred or marked not for me on the progress bar
}

// ---------- Acts: favorite performers and songs, marked and listed first ----------
function favMarks(menu) {
  for (const [attr, key] of [['fa', 'favAct'], ['fs', 'favSong']]) {
    const items = [...menu.querySelectorAll('[data-' + attr + ']')]; if (!items.length) continue; const first = items[0];
    for (const b of items) { const id = b.dataset[attr], f = isFav(key, id), w = el('div', 'favrow'); b.replaceWith(w);
      const s = btn(f ? '★' : '☆', 'favstar' + (f ? ' on' : ''), () => { const on = favToggle(key, id); s.textContent = on ? '★' : '☆'; s.classList.toggle('on', on); }, (f ? 'Take out of' : 'Add to') + ' your favorites'); w.append(b, s); w.dataset.id = id; w.dataset.f = f ? 1 : 0; }
    void first; const rows = [...menu.querySelectorAll('.favrow')].filter(r => items.some(i => i.dataset[attr] === r.dataset.id)); const fav = rows.filter(r => r.dataset.f === '1'); if (!fav.length) continue;
    const anchor = rows[0]; for (const r of fav) anchor.before(r);
  }
}

// ---------- first look: a short introduction to the three experiences ----------
function showIntro() {
  if (document.getElementById('intro')) return; const w = el('div'); w.id = 'intro'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', 'Chirpifi has three experiences');
  for (const ev of ['pointerdown', 'touchstart', 'mousedown', 'click']) w.addEventListener(ev, e => e.stopPropagation());
  const box = el('div', 'introbox'); box.append(el('h2', '', 'Three ways to enjoy Chirpifi'));
  const done = m => { st.seenModes = 1; save(); w.remove(); if (m && UI) UI.setMode(m); };
  for (const [m, ic, h, p] of [['bird', '🐦', 'Your feathered companion', 'An interactive bird that chirps, talks, plays and responds to its surroundings.'], ['radio', '📻', 'Find your soundtrack', 'Music stations for focus, relaxing, exercise and everyday listening. Radio plays alongside your bird; tap Bird off to listen without it and save battery.'], ['acts', '🎤', 'Bird bands on stage', 'Watch bird artists and bands perform their songs.']]) {
    const b = btn('', 'introcard', () => done(m)); b.innerHTML = '<span class="ic">' + ic + '</span><span><b>' + h + '</b><small>' + p + '</small></span>'; box.append(b); }
  box.append(btn('Got it', 'introok', () => done(''))); w.append(box); host(w);
}

// ---------- kept in step every half second (called by the full screen controls) ----------
let lastSave = 0, fabB = 0;
// Acts: the performer's name across the top in lettering that suits the act, with the song under it (Kyle, 2026-12-09)
const ACT_FONT = {antonio_potootti: ['Playfair Display', 'font-style:italic;font-weight:700'], the_funky_flock: ['Bungee', ''], beak_street_boys: ['Righteous', ''], nella_jay: ['Playfair Display', 'font-style:italic'], peepwood_macaw: ['Abril Fatface', ''], one_migration: ['Permanent Marker', ''],
  the_quackson_fly: ['Shrikhand', ''], the_egg_carton_kids: ['Special Elite', ''], dapper_plunk: ['Orbitron', 'font-weight:800;letter-spacing:.06em;text-transform:uppercase'], sparrow_and_goldfinch: ['Playfair Display', ''], tailor_swift: ['Satisfy', '']};
let actEl = null, actKey = '', actFonts = false;
// The title of the Radio browser and of the Bird sheet is that mode's switch: tap it to turn Radio or the bird on or off (the way to do it on the small screen)
function modeSw(m) {
  const b = btn('', 'modesw', () => { const open = !stb.hidden; if (m === 'acts' && xpOn('acts')) goMode('bird'); else xpTap(m); if (open) setTimeout(() => { if (stb.hidden) openBrowser(); modeSwSync(); }, 160); modeSwSync(); setTimeout(modeSwSync, 300); }); b.dataset.m = m; b.innerHTML = '<span>' + (m === 'radio' ? '📻 Radio' : m === 'acts' ? '🎤 Acts' : '🐦 Birds') + '</span><i></i>'; modeSwSet(b); return b;
}
function modeSwSet(b) { const on = MODES_READY && xpOn(b.dataset.m), nm = b.dataset.m === 'radio' ? 'Radio' : b.dataset.m === 'acts' ? 'Acts' : 'Bird'; b.setAttribute('aria-pressed', String(!!on)); b.lastChild.textContent = on ? 'On' : 'Off'; b.setAttribute('aria-label', nm + ' is ' + (on ? 'on' : 'off') + '. Tap to turn it ' + (on ? 'off' : 'on')); }
function modeSwSync() { for (const b of document.querySelectorAll('.modesw[data-m]')) modeSwSet(b); }
// The clock: painted on the backdrop near the top of full screen, so the branch, the bird and every button pass in front of it (Kyle, 2026-12-09: as in Ariosifi)
let clkGap = null;   // the free stretch of the first row, in page pixels, measured in uiTick
let clkAt = 0, clkT = 0, clkWant = 0, clkDark = 0;   // when the backdrop was last sampled; dark lettering wanted (1) or light (0); where the eased colour is
Bird.setBack((g, w, h) => {
  if (!document.body.classList.contains('solo') || (st.fsMode || 'bird') === 'acts') return;
  const k = w / Math.max(1, innerWidth), land = innerWidth > innerHeight * 1.25, y = ((fabB || 70) + 27) * k; let px = (land ? 48 : 37.5) * k, cx = w / 2;   // on the first row, between Proximity and Quickness
  g.font = '200 ' + px.toFixed(1) + 'px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const t = new Date().toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'}).replace(/\s*[ap]\.?\s?m\.?/i, '').trim();
  // light lettering on a dark backdrop, dark on a light one: the backdrop under the clock is sampled about once a second and the change is eased
  const now = performance.now(); if (now - clkAt > 900) { clkAt = now; try { const bw = Math.max(8, Math.round(120 * k)), bh = Math.max(4, Math.round(38 * k)), d = g.getImageData(Math.round(w / 2 - bw / 2), Math.round(y - bh / 2), bw, bh).data; let L = 0, n = 0; for (let q = 0; q < d.length; q += 16) { L += 0.2126 * d[q] + 0.7152 * d[q + 1] + 0.0722 * d[q + 2]; n++; } clkWant = L / n > (clkWant ? 150 : 170) ? 1 : 0; document.body.classList.toggle('on-light', !!clkWant);
    const e = g.getImageData(Math.round(8 * k), Math.round(6 * k), Math.max(8, Math.round(90 * k)), Math.max(4, Math.round(26 * k))).data; let M = 0, c2 = 0; for (let q = 0; q < e.length; q += 16) { M += 0.2126 * e[q] + 0.7152 * e[q + 1] + 0.0722 * e[q + 2]; c2++; }
    document.body.classList.toggle('brand-dark', M / c2 > (document.body.classList.contains('brand-dark') ? 150 : 170)); } catch (e) { clkWant = 0; } }
  clkDark += (clkWant - clkDark) * (1 - Math.exp(-Math.min(1000, now - clkT) / 300)); clkT = now; const c = Math.round(255 - 235 * clkDark), sh = Math.round(255 * clkDark);
  g.shadowColor = 'rgba(' + sh + ',' + sh + ',' + sh + ',.5)'; g.shadowBlur = 8 * k; g.fillStyle = 'rgba(' + c + ',' + (c + Math.round(8 * clkDark)) + ',' + c + ',.92)'; 
  // it always fits the gap between the two controls: smaller when they are wide or are sliders, never hidden behind them
  if (clkGap) { cx = (clkGap[0] + clkGap[1]) / 2 * k; const room = Math.max(30, clkGap[1] - clkGap[0] - 10) * k, tw = g.measureText(t).width; if (tw > room) { px = Math.max(12 * k, px * room / tw); g.font = '300 ' + px.toFixed(1) + 'px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'; } }
  g.fillText(t, cx, y);
});
function actFit() { if (!actEl || !actEl.offsetParent) return; const b = actEl.firstChild; let px = 46; b.style.fontSize = px + 'px'; while (px > 18 && b.scrollWidth > actEl.clientWidth) { px -= 2; b.style.fontSize = px + 'px'; } }
function actTitle() {
  if ((st.fsMode || 'bird') !== 'acts' || !document.body.classList.contains('solo')) return;
  if (!actEl) { actEl = el('div', ''); actEl.id = 'actTitle'; actEl.setAttribute('aria-live', 'polite'); actEl.append(el('b', ''), el('span', '')); $('.stage').append(actEl); addEventListener('resize', actFit); }
  if (!actFonts) { actFonts = true; const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Abril+Fatface&family=Bungee&family=Orbitron:wght@800&family=Permanent+Marker&family=Playfair+Display:ital,wght@0,700;1,700&family=Righteous&family=Satisfy&family=Shrikhand&family=Special+Elite&display=swap'; l.onload = () => { if (document.fonts && document.fonts.ready) document.fonts.ready.then(actFit); }; document.head.append(l); }
  const id = (song && song.id) || st.song || $('#songPick').value, tr = id !== 'jam' && TRACKS[id], a = (tr && songAct(id)) || allActs().find(x => x.act_id === st.act) || null, name = a ? a.display_name : 'Slow jam', sub = tr ? tr.title : a ? 'Slow jam (no singing)' : 'No singing', k = name + '|' + sub + '|' + innerWidth;
  if (k === actKey) return; actKey = k; const f = (a && ACT_FONT[a.act_id]) || null, b = actEl.firstChild;
  b.textContent = name; b.style.cssText = 'font-family:' + (f ? '"' + f[0] + '",' : '') + 'var(--display);' + (f ? f[1] : 'font-weight:800'); actEl.lastChild.textContent = sub; actFit();
  if (document.fonts && document.fonts.load && f) document.fonts.load('40px "' + f[0] + '"').then(actFit, () => {});
}
function uiTick() {
  if (!MODES_READY) return;
  if ((st.immersive || st.minimal) && !document.body.classList.contains('solo')) { st.immersive = false; st.minimal = false; save(); viewSync(); }
  document.body.classList.toggle('minimal', !!st.minimal && document.body.classList.contains('solo')); minBar.hidden = !st.minimal; if (st.minimal) minTick();
  if (!stb.hidden) stbNowTick();   // Bird time ends with full screen, so Full screen always opens with its buttons
  const m = st.fsMode || 'bird'; document.body.classList.toggle('immersive', !!st.immersive && document.body.classList.contains('solo')); showUi.hidden = !document.body.classList.contains('immersive');
  if (!showUi.hidden && !slide) { const e = curMedia(), t = radio && radio.last ? radioTrack(radio.last).title : song ? song.title : '', txt = t && m !== 'bird' ? (e && !e.paused ? '♪ ' : '') + t + ' · slide to exit →' : 'Slide to exit →'; if (sLbl.textContent !== txt) sLbl.textContent = txt; }
  homeTick();
  if (pbSeg) { pbSeg.hidden = true; for (const b of pbSeg.children) { const on = (b.dataset.v === '1') === !!st.musicOnly; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); } }
  if (UI) UI.radioRow.hidden = m !== 'radio'; if (modeVoc) modeVoc.hidden = m !== 'radio';
  if (radio && radio.last && Date.now() - lastSave > 5000 && !radio.el.paused) { lastSave = Date.now(); radioRemember(radio); }   // the place in the song, for next time
  sleepCheck(); if (SLEEP.end) sleepUi(); mediaPos(false);
  { const mr = document.querySelector('#songFab .row.fsmode'), fb = mr && mr.offsetParent ? mr : document.querySelector('#songFab .xpsel'); if (fb && document.body.classList.contains('solo')) { const b = Math.round(fb.getBoundingClientRect().bottom); if (b > 0 && b !== fabB) { fabB = b; document.body.style.setProperty('--fabB', b + 'px'); } } }   // the caption and side buttons sit just under the top controls
  actTitle(); modeSwSync();
  { const a = $('#nearCtl'), b = $('#quickCtl'), ra = a && a.getClientRects().length ? a.getBoundingClientRect() : null, rb = b && b.getClientRects().length ? b.getBoundingClientRect() : null; clkGap = ra && rb && rb.left > ra.right ? [ra.right, rb.left] : null; }
  if (!st.seenModes && !st.immersive && document.body.classList.contains('solo') && !document.getElementById('intro')) showIntro();   // never over Bird time
  if (seekFav) { const id = radio && radio.last; seekFav.hidden = !id; if (seekNope) seekNope.hidden = !id; if (id) { const f = isFav('favTr', id); seekFav.setAttribute('aria-pressed', String(f)); seekFav.classList.toggle('on', f); } }
  moTick(false);
}
function modeChanged(was, m) { SIDE_SHOW.forEach(f => f()); applyLife(); musicMic(); moTick(true); if (m !== 'radio') closeBrowser(); }

// a ☆ beside the song name on the bar along the bottom, for the radio song that is playing
let seekFav = null, seekNope = null;
// "Not for me" asks first (Kyle, 2026-12-09). On yes the song stops now and the radio never picks it again; it can be brought back under Radio, Favorites.
const isNope = id => favs('nope').includes(id);
function askSure(msg, yes, go) {
  let d = $('#sure'); if (d) d.remove(); d = el('div', ''); d.id = 'sure'; d.setAttribute('role', 'alertdialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', msg);
  const box = el('div', 'surebox'), row = el('div', 'surerow'), close = () => d.remove();
  row.append(btn('Cancel', 'sureno', close), btn(yes, 'sureyes', () => { close(); go(); })); box.append(el('p', '', msg), row); d.append(box);
  d.addEventListener('click', e => { e.stopPropagation(); if (e.target === d) close(); }); (document.fullscreenElement || document.body).append(d);   // inside the full-screen element when there is one, or it would sit underneath
}
function nopeAsk(id) { const tr = radioTrack(id); if (!id || !tr || isNope(id)) return; askSure('Never play “' + tr.title + '” again? You can bring it back from the Radio panel.', 'Never play it', () => nopeSong(id)); }
function nopeSong(id) {
  if (!id || isNope(id)) return; favs('nope').unshift(id); const f = favs('favTr'), i = f.indexOf(id); if (i >= 0) f.splice(i, 1); save();
  const tr = radioTrack(id); toast((tr ? '“' + tr.title + '” ' : 'This song ') + 'will not play again. Bring it back at the end of its station\'s song list');
  if (radio) { radio.queue = radio.queue.filter(x => x !== id); if (radio.last === id) { if (radio.hist) radio.hist = radio.hist.filter(x => x !== id); radio.last = ''; radioNext(); } }
  if (stb && !stb.hidden) stbRender(); uiTick();
}
function nopeBack(id) { const a = favs('nope'), i = a.indexOf(id); if (i >= 0) a.splice(i, 1); save(); if (radio) radio.queue = []; if (stb && !stb.hidden) stbRender(); toast('Back on the radio'); }
const NOPE_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 14V2"/><path d="M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.790 1.11L12 22a3.13 3.13 0 0 1-3-3.88Z"/></svg>';
{ const sk = $('#songSeek'); if (sk) { seekFav = btn('', 'seekfav', () => { if (radio && radio.last) { const on = favToggle('favTr', radio.last); toast(on ? '★ Song added to your favorites' : 'Song taken out of your favorites'); uiTick(); } }, 'Favorite this song'); seekFav.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3.500 2.600 5.400 5.900.800-4.300 4.100 1.100 5.900L12 16.900l-5.300 2.800 1.100-5.900-4.300-4.100 5.900-.800z"/></svg>'; seekFav.hidden = true; const nw = sk.querySelector('.now'); if (nw) nw.before(seekFav); else sk.prepend(seekFav);
  seekNope = btn('', 'seekfav seeknope', () => { if (radio && radio.last) nopeAsk(radio.last); }, 'Not for me: never play this song again (asks first)'); seekNope.innerHTML = NOPE_SVG; seekNope.title = 'Not for me'; seekNope.hidden = true; if (nw) nw.after(seekNope); else seekFav.after(seekNope); } }

// ---------- the page outside full screen: five sections, the three ways on Home, and Bird time ----------
// The page keeps only the four buttons; each opens the same sheet as in full screen (Radio opens the station browser). The settings cards stay in the page as the sheets' store, out of sight.
function setTab(t) { document.body.dataset.tab = t; }
for (const b of $('#tabs').children) b.addEventListener('click', e => { e.stopPropagation(); ensureAudio(); const t = b.dataset.tab;
  if (t !== 'radio') closeBrowser(); if (t !== 'acts' && UI) UI.closeAll();   // one panel at a time: a tab closes whichever other panel was open (Kyle, 2026-12-13)
  if (t === 'radio') { setSheet(''); openBrowser(); return; } if (t === 'acts') { setSheet(''); if (openActsFn) openActsFn(); return; } const k = t === 'scene' ? 'bg' : t; setSheet(topic === k ? '' : k); });
setTab('bird');
// the level sliders live in the page's Mixer section (the Mixer sheet in full screen borrows them from there), and Radio has a way into the station browser
{ const mp = $('#mixPanel'), mh = $('#mixHome'); if (mp && mh) mh.append(mp); }
$('#stbOpen').addEventListener('click', () => openBrowser());
// what is on, in plain words, kept in step with the selector in full screen
function xpText() {
  const m = st.fsMode || 'bird';
  if (m === 'bird' && st.birdOff) return 'Now: Backdrop only. The bird is away; tap Bird to bring it back';
  return m === 'acts' ? 'Now: Acts. A show of its own; Bird or Radio leaves it'
    : m === 'radio' ? (st.musicOnly ? 'Now: Radio only. The bird and backdrop are off to save battery' : 'Now: Bird + Radio. Both are on')
    : 'Now: Bird. Your companion, without music';
}
let xpWas = '';
function homeTick() {
  const key = (st.fsMode || 'bird') + (st.musicOnly ? 1 : 0) + (st.birdOff ? 'a' : ''); if (key === xpWas) return; xpWas = key;
  for (const b of document.querySelectorAll('.xphb')) b.setAttribute('aria-pressed', String(xpOn(b.dataset.m)));
  $('#xpNow').textContent = xpText();
}
// A tap on one of the three opens it in full screen, where its controls are. Bird and Radio work as the switches they are there.
async function xpHome(m) {
  if (!awake && m !== 'radio') await wake();   // Radio opens without waking the bird
  if (!document.body.classList.contains('solo')) setSolo(true);
  if (st.immersive) setImmersive(false);
  const cur = st.fsMode || 'bird';
  if (m === 'acts') { if (cur !== 'acts') goMode('acts'); }
  else if (m === 'radio') { if (cur !== 'radio') { st.musicOnly = false; save(); goMode('radio'); } }
  else if (cur === 'acts') { st.birdOff = false; goMode('bird'); }
  else if (cur === 'radio' && st.musicOnly) setMusicOnly(false);
  else if (cur === 'bird' && st.birdOff) setBirdOff(false);   // Bird: the bird comes back, and the radio carries on if it was playing
  xpWas = ''; homeTick();
}
for (const b of document.querySelectorAll('.xphb')) b.addEventListener('click', () => { xpHome(b.dataset.m); });
async function birdTime() { if (!awake) await wake(); if (!document.body.classList.contains('solo')) setSolo(true); setImmersive(true); }
$('#birdTimeBtn').addEventListener('click', () => { birdTime(); });

// ---------- the camera cut-out ----------
// Full screen draws under the phone's front camera. Browsers normally report how much room it takes (the safe area); where one reports none
// on a phone held upright in full screen, the top row still moves down a little so nothing sits under the camera.
function safeTop() {
  const p = document.createElement('div'); p.style.cssText = 'position:fixed;top:0;height:0;padding-top:env(safe-area-inset-top,0px);visibility:hidden'; document.body.append(p); const env = parseFloat(getComputedStyle(p).paddingTop) || 0; p.remove();
  const need = env < 1 && matchMedia('(pointer:coarse)').matches && matchMedia('(orientation:portrait)').matches && !!document.fullscreenElement;
  if (need) document.documentElement.style.setProperty('--sat', '36px'); else document.documentElement.style.removeProperty('--sat');
  document.body.classList.toggle('top-strip', need || env >= 28);   // there is a strip above the top buttons (beside the camera): room for the name and the status
}
for (const ev of ['fullscreenchange', 'resize', 'orientationchange']) addEventListener(ev, () => setTimeout(safeTop, 60)); document.addEventListener('fullscreenchange', () => setTimeout(safeTop, 60));

// ---------- start ----------
buildStb(); buildMo(); if (UI) buildRadioRow();
MODES_READY = true;
if (st.fsMode === 'radio' && st.musicOnly) moStatus('Tap ▶ to play ' + (st.radioAll ? 'every station' : stationOf(st.station).name));   // Music Only comes back as it was, but never starts the music by itself
applyLife(); setInterval(applyLife, 1000); if (UI) UI.fsBtns(); moTick(true);
Object.assign(window.__perchy, {xpTap, xpOn, moOn, applyLife, lifeDraw: () => lifeDraw, openBrowser, closeBrowser, setMusicOnly, setVocal, sleepSet, SLEEP, VOCAL, VOCAL_ST, energyOf, pickStation, playRadioTrack, favToggle, setImmersive, UI: () => UI, showIntro, setTab, birdTime, setView, viewSeg, viewNow, safeTop, setBirdOff, birdAway, nopeSong, nopeBack, nopeAsk, isNope});
safeTop();

// The song rows (progress bar, and the play and shuffle buttons under it) never move (Kyle, 2026-12-13). While the Radio or Acts menu is open, the menu's box
// reaches down around them, so they read as the bottom of that menu. Behind the other panels (Bird, Mixer, Scene) they are simply hidden.
function songWrap() {
  const B = document.body, rows = ['#songSeek', '#fsTransport'].map(q => document.querySelector(q)).filter(e => e && !e.hidden && e.getClientRects().length && getComputedStyle(e).display !== 'none');
  const panels = [stb.hidden ? null : stb.querySelector('.stbsheet'), document.getElementById('actMenu')].filter(p => p && !p.hidden && p.getClientRects().length);
  const on = !!(panels.length && rows.length && B.classList.contains('fs-music') && !B.classList.contains('sheet-open')); if (B.classList.contains('menu-rows') !== on) B.classList.toggle('menu-rows', on);
  for (const p of [stb.querySelector('.stbsheet'), document.getElementById('actMenu')]) { if (!p) continue;
    let pad = ''; if (on && panels.includes(p)) { const top = Math.min(...rows.map(e => e.getBoundingClientRect().top)), bot = p.getBoundingClientRect().bottom; if (bot - top > 0) pad = Math.round(bot - top + 6) + 'px'; }
    if (p.style.paddingBottom !== pad) p.style.paddingBottom = pad; }
}
{ const mo2 = new MutationObserver(songWrap); mo2.observe(document.body, {attributes: true, attributeFilter: ['class']}); mo2.observe(stb, {attributes: true, attributeFilter: ['hidden']});
  const am = document.getElementById('actMenu'), sk = document.getElementById('songSeek'); if (am) mo2.observe(am, {attributes: true, attributeFilter: ['hidden']}); if (sk) mo2.observe(sk, {attributes: true, attributeFilter: ['hidden']});
  addEventListener('resize', songWrap); setInterval(songWrap, 700); songWrap(); }

// ---------- Sleep button: the battery saver ----------
// Kyle (2026-12-14): the site burns battery; he wants a mode where the bird is asleep and nothing is drawn. A sleeping bird already is that now:
// once it has settled, the picture is left still and no frames are drawn (bird.js, stillNow). This button makes it one tap, in plain sight:
// left of Full screen on the small view, left of the mic badge in full screen. Music keeps playing; the mic lets go and the screen may turn off.
const restBtn = btn('', 'rest-btn', () => { ensureAudio(); if (awake && napping) stim(); else wake(); restSync(); }, 'Put the bird to sleep');
restBtn.id = 'restBtn'; document.querySelector('.stage').append(restBtn);
function restSync() {
  const up = awake && !napping, t = up ? '☾ Sleep' : '☀ Wake'; if (restBtn.textContent !== t) restBtn.textContent = t;
  restBtn.setAttribute('aria-label', up ? 'Put the bird to sleep (saves battery)' : 'Wake the bird'); restBtn.classList.toggle('asleep', !up);
  // the screen stays on only in full screen (Kyle, 2026-12-14); on the small view the phone may turn its screen off as usual
  const fs = document.body.classList.contains('solo'); if (!fs && wakeLock) { try { wakeLock.release(); } catch (e) {} wakeLock = null; } else if (fs && awake && !wakeLock && !document.hidden) requestWakeLock();
  const B = document.body, solo = B.classList.contains('solo'), ref = solo ? document.getElementById('fsPill') : document.getElementById('soloBtn');
  if (ref && ref.offsetWidth) { const r = solo ? parseFloat(getComputedStyle(ref).right) || 14 : 10; restBtn.style.right = Math.round(r + ref.offsetWidth + (solo ? 6 : 8)) + 'px'; }
}
{ const mo3 = new MutationObserver(restSync); mo3.observe(document.body, {attributes: true, attributeFilter: ['class']}); mo3.observe(document.getElementById('statusPill'), {childList: true, characterData: true, subtree: true});
  addEventListener('resize', restSync); setInterval(restSync, 1000); restSync(); }
// a still picture is painted again after any tap or layout change (full screen, a panel, the clock's place), so it never shows a stale layout
function restKick() { for (const b of new Set([Bird].concat(FL))) if (b && b.kick) b.kick(2); }
for (const ev of ['pointerup', 'keyup']) document.addEventListener(ev, restKick, true);
new MutationObserver(restKick).observe(document.body, {attributes: true, attributeFilter: ['class']});

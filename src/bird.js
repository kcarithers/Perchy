// ---------- the bird: a budgie built entirely from numbers ----------
// Nothing here is a picture. The bird is a small 3D model made of a few thousand feathers, each one placed on a
// body, head, wing or tail whose shape and colours come from a handful of settings (the "spec"). Every frame the
// skeleton is posed, each feather is turned to follow it, lit, and painted back to front. Because the pose is driven
// by springs, every movement has real in-between frames: nothing ever jumps from one picture to another.
const SHARED = {branch: null, dip: 0, dipV: 0};                                  // the one painted branch, which every bird on the page sits on
const makeBird = () => {
  const PI = Math.PI, RAD = PI / 180;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const ease = t => t * t * (3 - 2 * t);
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  let rnd = rng((Date.now() ^ 0x5bd1e995) | 0);
  const rr = (a, b) => a + rnd() * (b - a);
  const noise = (t, k) => Math.sin(t + k * 12.9898) * 0.5 + Math.sin(t * 2.17 + k * 78.233) * 0.3 + Math.sin(t * 4.31 + k * 37.719) * 0.2;

  // ----- what a bird is made of: every one of these can be changed in the app -----
  const DEFAULT = {name: 'Sky blue', body: '#45bfe6', face: '#f7f7f3', marks: '#1d1d24', markAmt: 1, cheek: '#5a4fd0', cere: '#b98f66', tail: '', size: 1, build: 0.5, fluff: 0.25, tailLen: 1, barStart: 0.85, cap: 0, wear: '', type: 'budgie'};
  // Each kind of bird has a base size, and the Size setting adjusts around it (Kyle, 2026-12-17: a budgie next to a potoo was the same size).
  // Not true to life: real length (beak to tail tip, cm) is squeezed so the biggest launch bird, the macaw, is only half again a budgie's size.
  // A budgie is 1, so the musical acts (always budgies) are unchanged.
  const LEN = {budgie: 18, canary: 12.5, love: 15, caique: 23, jay: 28, lori: 28, conure: 30, tiel: 32, agrey: 33, potoo: 35, too: 48, toucan: 58, macaw: 85};
  let SIZE_POW = Math.log(1.5) / Math.log(85 / 18);
  const FIT = {lori: 1.12};   // a kind whose model is drawn smaller than a budgie's at the same size (the lorikeet stood no taller than a budgie)
  const baseSize = t => Math.pow((LEN[t] || 18) / 18, SIZE_POW) * (FIT[t] || 1);
  // Breathing by size (Kyle, 2026-12-18: a budgie's breaths show, its chest and tail rise and fall, but not every bird's do). Real birds breathe
  // slower the heavier they are (resting rate goes with weight to the -0.26 power: a budgie about 75 a minute, a macaw about 30), and a big bird's
  // breaths move its thick plumage far less for its size. So each kind gets a rate and a depth from its weight (grams), with a budgie as 1.
  // A potoo sits frozen like a dead branch, so it hardly shows a breath at all.
  const MASS = {budgie: 35, canary: 20, love: 50, caique: 150, jay: 85, lori: 125, conure: 110, tiel: 90, agrey: 420, potoo: 200, too: 800, toucan: 600, macaw: 1100};
  const BREATH_DEPTH = {potoo: 0.25};
  let BREATH_POW = 0.35;   // how fast the depth falls with weight: 0.35 leaves a macaw about a third of a budgie's breath
  const breathOf = t => { const r = (MASS[t] || 35) / 35; return [Math.pow(r, -0.26), BREATH_DEPTH[t] != null ? BREATH_DEPTH[t] : Math.min(1.1, Math.pow(r, -BREATH_POW))]; };
  const PRESETS = [
    {id: 'sky', name: 'Sky blue', body: '#45bfe6', face: '#f7f7f3', cheek: '#5a4fd0', cere: '#b98f66'},
    {id: 'queeny', name: 'Queeny (with crown)', body: '#45bfe6', face: '#f7f7f3', cheek: '#5a4fd0', cere: '#b98f66', wear: 'crown', own: 1},   // Kyle's own bird: offered beside the saved birds, not among the varieties
    {id: 'green', name: 'Green', body: '#6cc83f', face: '#f6e254', cheek: '#5b52cc', cere: '#5b86d8'},
    {id: 'yellow', name: 'Yellow', body: '#f5dc48', face: '#f8e65c', cheek: '#f3f1ea', cere: '#d6a391', markAmt: 0.06, tail: '#f4eccb'},
    {id: 'cobalt', name: 'Cobalt', body: '#3f6fdc', face: '#f7f7f3', cheek: '#5b3fc4', cere: '#5b86d8'},
    {id: 'violet', name: 'Violet', body: '#7d62d6', face: '#f7f7f3', cheek: '#5a35b8', cere: '#5b86d8'},
    {id: 'grey', name: 'Grey', body: '#97a1ab', face: '#f7f7f3', cheek: '#69788a', cere: '#b98f66', tail: '#30343c'},
    {id: 'white', name: 'White', body: '#f3f3ee', face: '#fbfbf8', cheek: '#f0f0f4', cere: '#dba99b', markAmt: 0, tail: '#f4f2ea'},
    // another kind of bird altogether: a blue jay (crest, straight black bill, black necklace, barred wings and tail)
    {id: 'jay', type: 'jay', name: 'Blue jay', body: '#4c82d2', face: '#f2f3f5', marks: '#16171c', cheek: '#f2f3f5', cere: '#30303a', size: 1, build: 0.45, fluff: 0.15, tailLen: 1.05, barStart: 0},
    // a sulphur-crested cockatoo: white all over, a long yellow crest, a dark hooked beak and a short square tail (its "cheek" colour is the crest's yellow)
    {id: 'too', type: 'too', name: 'Sulphur-crested', body: '#f3f2ec', face: '#fbfaf5', marks: '#3a3a42', cheek: '#f4d84a', cere: '#e6e5e0', size: 1, build: 0.5, fluff: 0.3, tailLen: 1, barStart: 0, markAmt: 0},
    // a cockatiel: slim and grey, a yellow face, an orange cheek patch, a wispy upswept crest, a white bar down the wing and a long pointed tail
    {id: 'tiel', type: 'tiel', name: 'Grey', body: '#74767c', face: '#f0dd6a', marks: '#3a3c42', cheek: '#ec7426', cere: '#a9a9ae', size: 1, build: 0.35, fluff: 0.15, tailLen: 1.32, barStart: 0.85, markAmt: 0},
    {id: 'love', type: 'love', name: 'Peach-faced', body: '#5cb84a', face: '#f29a84', marks: '#1d1d24', cheek: '#e2564c', cere: '#e4d0a4', size: 1, build: 0.5, fluff: 0.25, tailLen: 1, barStart: 0, markAmt: 0},
    {id: 'agrey', type: 'agrey', name: 'Congo grey', body: '#6c727c', face: '#efede8', marks: '#1d1d24', cheek: '#cc2c28', cere: '#cecccb', size: 1, build: 0.5, fluff: 0.2, tailLen: 1, barStart: 0, markAmt: 0},
    {id: 'conure', type: 'conure', name: 'Sun conure', body: '#f8cc30', face: '#f28c24', marks: '#1d1d24', cheek: '#e4521c', cere: '#d8d2ca', size: 1, build: 0.45, fluff: 0.2, tailLen: 1, barStart: 0, markAmt: 0},
    {id: 'canary', type: 'canary', name: 'Yellow', body: '#f6da3c', face: '#f8de44', marks: '#1d1d24', cheek: '#f8de44', cere: '#eecebc', size: 1, build: 0.5, fluff: 0.3, tailLen: 1, barStart: 0, markAmt: 0},
    {id: 'macaw', type: 'macaw', name: 'Blue and gold', body: '#2f86d6', face: '#f6f4f0', marks: '#1d1d24', cheek: '#f6ba20', cere: '#eeece8', size: 1, build: 0.5, fluff: 0.15, tailLen: 1, barStart: 0, markAmt: 0},
    {id: 'caique', type: 'caique', name: 'Black-headed', body: '#3fa650', face: '#f4b43c', marks: '#1d1d24', cheek: '#ee8a2c', cere: '#48464a', size: 1, build: 0.55, fluff: 0.25, tailLen: 1, barStart: 0, markAmt: 0},
    {id: 'potoo', type: 'potoo', name: 'Common potoo', body: '#857869', face: '#c2b5a2', marks: '#1d1d24', cheek: '#c2b5a2', cere: '#5a5048', size: 1, build: 0.4, fluff: 0.2, tailLen: 1, barStart: 0, markAmt: 0},
    {id: 'toucan', type: 'toucan', name: 'Toco toucan', body: '#1c1c22', face: '#f6f3ea', marks: '#1d1d24', cheek: '#f39a1e', cere: '#1e1c1e', size: 1, build: 0.5, fluff: 0.15, tailLen: 1, barStart: 0, markAmt: 0},
    {id: 'lori', type: 'lori', name: 'Rainbow', body: '#3cae4a', face: '#3c50c4', marks: '#1d1d24', cheek: '#f0602a', cere: '#5c525c', size: 1, build: 0.42, fluff: 0.15, tailLen: 1, barStart: 0, markAmt: 0}
  ].map(p => Object.assign({}, DEFAULT, p));
  let spec = Object.assign({}, PRESETS[0]), JAY = false, TOO = false, TIEL = false, G = null, BKZ = 1;
  let SZ = 1;   // the size the bird is drawn at: its own Size setting times its kind's base size (baseSize)

  // ----- colour -----
  const hex = h => { const n = parseInt(String(h).replace('#', ''), 16) || 0; return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const mixc = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  const css = (c, a) => 'rgba(' + Math.round(clamp(c[0], 0, 255)) + ',' + Math.round(clamp(c[1], 0, 255)) + ',' + Math.round(clamp(c[2], 0, 255)) + ',' + (a == null ? 1 : a) + ')';
  // light and shade the way a painter mixes them: shadows go cooler and deeper, lights go warm and pale
  function shade(c, k) {
    if (k < 0.62) { const u = Math.pow(k / 0.62, 0.9); return [c[0] * lerp(0.47, 1, u), c[1] * lerp(0.52, 1, u), c[2] * lerp(0.68, 1, u)]; }
    return mixc(c, [255, 252, 240], 0.34 * (k - 0.62) / 0.38);
  }

  // ----- the sprite sheet: one soft brush mark per material, light level and variant -----
  const K = 10, V = 3;
  const MATS = {};                                              // name -> {y, w, h}
  let atlas = null;
  function tear(c, w, h, s) {                                   // a feather-shaped brush mark, base at the top
    const bx = w / 2, by = h * 0.06, H = h * 0.9 * s, W = w * 0.5 * s;
    c.beginPath(); c.moveTo(bx, by);
    c.bezierCurveTo(bx - W * 1.15, by + H * 0.22, bx - W * 1.05, by + H, bx, by + H);
    c.bezierCurveTo(bx + W * 1.05, by + H, bx + W * 1.15, by + H * 0.22, bx, by); c.closePath();
  }
  function softTear(c, w, h, col, a) { c.fillStyle = css(col, a || 0.36); for (let i = 0; i < 6; i++) { tear(c, w, h, 1 - i * 0.085); c.fill(); } }
  function barbs(c, w, h, r, col, n, a) {
    c.lineWidth = Math.max(0.6, w / 34); c.lineCap = 'round';
    for (let i = 0; i < n; i++) { const x = w * (0.18 + 0.64 * r()), y0 = h * (0.1 + 0.5 * r()), l = h * (0.15 + 0.3 * r()); c.strokeStyle = r() < 0.5 ? 'rgba(255,255,255,' + a + ')' : css(shade(col, 0.3), a * 1.2); c.beginPath(); c.moveTo(x, y0); c.lineTo(x + (x - w / 2) * 0.12, y0 + l); c.stroke(); }
  }
  const painters = {
    feather(c, w, h, col, o, r) {
      if (o.plush) {                                             // breast plumage: a feather with no edge to speak of, so a chest of them reads as one soft surface and not as scales (Kyle, 2026-12-05)
        c.fillStyle = css(col, 0.17); for (let i = 0; i < 12; i++) { tear(c, w, h, 1 - i * 0.065); c.fill(); }
        c.globalCompositeOperation = 'source-atop'; const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, css(shade(col, 0.5), 0.05)); gr.addColorStop(0.6, css(col, 0)); c.fillStyle = gr; c.fillRect(0, 0, w, h);
        if (r() < 0.34) { c.strokeStyle = css(shade(col, 0.42), 0.1); c.lineWidth = Math.max(0.6, w / 30); c.lineCap = 'round'; c.beginPath(); c.ellipse(w / 2, h * 0.52, w * 0.3, h * 0.36, 0, 0.3 * PI, 0.7 * PI); c.stroke(); }   // now and then the faint edge of one feather lying over the next
        return;
      }
      softTear(c, w, h, col); c.globalCompositeOperation = 'source-atop';
      const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, css(shade(col, 0.45), o.soft ? 0.07 : 0.2)); gr.addColorStop(0.55, css(col, 0)); gr.addColorStop(1, 'rgba(255,255,255,.09)');
      c.fillStyle = gr; c.fillRect(0, 0, w, h); barbs(c, w, h, r, col, o.soft ? 3 : 7, o.soft ? 0.035 : 0.07);
    },
    bar(c, w, h, col, o, r) {                                    // a pale feather with a dark band near its tip: rows of these make the barring
      softTear(c, w, h, col); c.globalCompositeOperation = 'source-atop';
      c.strokeStyle = css(o.dark, 0.5); c.lineCap = 'round';
      if (o.flat) for (const lw of [0.2, 0.13, 0.08]) { c.lineWidth = h * lw; c.beginPath(); c.ellipse(w / 2, h * 0.34, w * 0.4, h * 0.13, 0, 0.04 * PI, 0.96 * PI); c.stroke(); }   // a thinner, straighter band that joins its neighbours into a long line
      else for (const lw of [0.3, 0.2, 0.12]) { c.lineWidth = h * lw; c.beginPath(); c.ellipse(w / 2, h * 0.3, w * 0.44, h * 0.4, 0, 0.16 * PI, 0.84 * PI); c.stroke(); }
      if (o.tip) { c.fillStyle = css(o.tip, 0.5); for (const k of [0.8, 0.84, 0.88]) c.fillRect(0, h * k, w, h); }   // a pale tip beyond the dark band
      barbs(c, w, h, r, col, 4, 0.08);
    },
    scallop(c, w, h, col, o, r) {                                // a dark feather with a pale edge: the wing pattern
      softTear(c, w, h, col); c.globalCompositeOperation = 'source-atop';
      if (o.flatp && o.cres) { c.fillStyle = css(o.dark, 0.95); c.translate(0, -h * 0.13); tear(c, w, h, 0.9); c.fill(); c.translate(0, h * 0.13); barbs(c, w, h, r, o.dark, 3, 0.05); return; }   // an African grey's feather: slate all over, pale only in a thin crescent at its tip
      if (o.flatp) { c.translate(0, -h * 0.07); c.fillStyle = css(o.dark, 0.5); tear(c, w, h, 0.8); c.fill(); c.fillStyle = css(o.dark, 0.9); tear(c, w, h, 0.74); c.fill(); c.translate(0, h * 0.07); barbs(c, w, h, r, o.dark, 3, 0.05); return; }   // the dark centre is pigment on a flat feather, with a clean pale rim (Kyle, 2026-12-05)
      c.fillStyle = css(o.dark, 0.36); c.translate(0, -h * 0.06);
      for (let i = 0; i < 5; i++) { tear(c, w, h, 0.7 - i * 0.075); c.fill(); }
      c.translate(0, h * 0.06); barbs(c, w, h, r, o.dark, 5, 0.07);
    },
    blade(c, w, h, col, o, r) {                                  // a long flight feather
      const bx = w / 2;
      for (let i = 0; i < 5; i++) {
        const s = 1 - i * 0.12, W = w * 0.46 * s; c.fillStyle = css(i < 2 && o.edge ? o.edge : col, 0.4);
        c.beginPath(); if (o.broad) { const V = W * 1.04; c.moveTo(bx - V * 0.45, h * 0.01); c.bezierCurveTo(bx - V, h * 0.12, bx - V, h * 0.3, bx - V, h * 0.6); c.bezierCurveTo(bx - V, h * 0.9, bx - V * 0.6, h * 0.985, bx, h * 0.985); c.bezierCurveTo(bx + V * 0.6, h * 0.985, bx + V, h * 0.9, bx + V, h * 0.6); c.bezierCurveTo(bx + V, h * 0.3, bx + V, h * 0.12, bx + V * 0.45, h * 0.01); c.closePath(); }   // broad: a wide vane with a rounded end (a cockatoo's tail and flight feathers)
        else { c.moveTo(bx, h * 0.01); c.bezierCurveTo(bx - W, h * 0.2, bx - W, h * 0.8, bx, h * 0.985); c.bezierCurveTo(bx + W, h * 0.8, bx + W, h * 0.2, bx, h * 0.01); } c.fill();
      }
      c.globalCompositeOperation = 'source-atop';
      const gr = c.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, css(shade(col, 0.4), 0.3)); gr.addColorStop(0.5, 'rgba(255,255,255,.1)'); gr.addColorStop(1, css(shade(col, 0.35), 0.35));
      c.fillStyle = gr; c.fillRect(0, 0, w, h);
      if (o.bars) { c.strokeStyle = css(o.dark, 0.85); c.lineCap = 'butt'; c.lineWidth = h * 0.028; for (let i = 0; i < o.bars; i++) { const y = h * (0.2 + 0.62 * (i + 0.5) / o.bars); c.beginPath(); c.moveTo(0, y - h * 0.012); c.quadraticCurveTo(bx, y + h * 0.012, w, y - h * 0.012); c.stroke(); } }   // a jay's flight feathers: black bars across the blue
      if (o.tip) { c.fillStyle = css(o.tip, 0.92); c.fillRect(0, h * (1 - o.tipLen), w, h); if (o.bars) { c.fillStyle = css(o.dark, 0.85); c.fillRect(0, h * (1 - o.tipLen) - h * 0.03, w, h * 0.03); } }
      c.strokeStyle = css(shade(col, 0.95), 0.4); c.lineWidth = Math.max(0.8, w / 16); c.beginPath(); c.moveTo(bx, h * 0.03); c.lineTo(bx, h * 0.95); c.stroke();
      c.lineWidth = 0.7;
      for (let i = 0; i < 26; i++) { const y = h * (0.06 + 0.86 * r()), sd = r() < 0.5 ? -1 : 1; c.strokeStyle = css(shade(col, r() < 0.5 ? 0.35 : 0.9), 0.16); c.beginPath(); c.moveTo(bx, y); c.lineTo(bx + sd * w * 0.4, y + h * 0.05); c.stroke(); }
    },
    plume(c, w, h, col, o, r) {                                  // one length of a cockatoo's crest plume: narrow, soft-edged, with a pale shaft and fine barbs; o.from is the colour at its root end, o.tip narrows it to a point
      const bx = w / 2, W0 = w * 0.36, W1 = o.tip ? w * 0.05 : w * 0.3;
      for (let i = 0; i < 5; i++) { const k = 1 - i * 0.11, gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, css(o.from, 0.42)); gr.addColorStop(o.tip ? 0.3 : 0.75, css(col, 0.42)); gr.addColorStop(o.fade ? 0.82 : 1, css(col, 0.42)); if (o.fade) gr.addColorStop(1, css(col, 0)); c.fillStyle = gr;   // fade: the far end melts into the next length instead of stopping square
        c.beginPath(); c.moveTo(bx - W0 * k, 0); c.bezierCurveTo(bx - W0 * k * 1.15, h * 0.4, bx - W1 * k * 1.3, h * 0.8, bx - W1 * k * (o.tip ? 0.2 : 1), h * (o.tip ? 0.98 : 1)); c.lineTo(bx + W1 * k * (o.tip ? 0.2 : 1), h * (o.tip ? 0.98 : 1)); c.bezierCurveTo(bx + W1 * k * 1.3, h * 0.8, bx + W0 * k * 1.15, h * 0.4, bx + W0 * k, 0); c.closePath(); c.fill(); }
      c.globalCompositeOperation = 'source-atop';
      const sg = c.createLinearGradient(0, 0, w, 0); sg.addColorStop(0, css(shade(col, 0.42), 0.34)); sg.addColorStop(0.42, 'rgba(255,255,255,.12)'); sg.addColorStop(1, css(shade(col, 0.36), 0.42)); c.fillStyle = sg; c.fillRect(0, 0, w, h);   // one edge turned from the light: the plume is a curved blade, not a flat strip
      c.lineWidth = 0.6; for (let i = 0; i < 30; i++) { const y = h * r(), sd = r() < 0.5 ? -1 : 1; c.strokeStyle = r() < 0.5 ? 'rgba(255,255,255,.2)' : css(shade(col, 0.4), 0.2); c.beginPath(); c.moveTo(bx, y); c.lineTo(bx + sd * w * 0.3, y + h * 0.07); c.stroke(); }
      c.strokeStyle = css(mixc(col, [255, 252, 236], 0.6), 0.5); c.lineWidth = Math.max(0.7, w / 22); c.beginPath(); c.moveTo(bx, 0); c.lineTo(bx, h * 0.96); c.stroke();
    },
    disc(c, w, h, col, o) {                                      // a smooth dab: beak, cere, spots
      const gr = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2), e = o.hard || 0.55;
      gr.addColorStop(0, css(col, 1)); gr.addColorStop(e, css(col, 1)); gr.addColorStop(1, css(col, 0));
      c.fillStyle = gr; c.fillRect(0, 0, w, h);
    }
  };
  let palette = {};
  function buildAtlas() {
    const s = spec, body = hex(s.body), face = hex(s.face), amt = clamp(s.markAmt, 0, 1);
    const dark = mixc(face, hex(s.marks), amt), tail = s.tail ? hex(s.tail) : mixc(mixc(body, [16, 44, 96], 0.72), face, 1 - Math.min(1, amt * 3));
    const flight = mixc(mixc(face, body, 0.25), mixc(hex(s.marks), [70, 76, 90], 0.25), amt);
    palette = {body, face, dark, tail};
    const black = mixc(hex(s.marks), [20, 20, 26], 0.5), grey = mixc(face, [150, 156, 170], 0.32), back = mixc(body, [128, 134, 176], 0.34), bright = mixc(body, [60, 120, 235], 0.25);
    const yel = hex(s.cheek), wash = mixc(body, yel, 0.22);
    const gdk = mixc(body, [40, 42, 50], 0.3), cyel = mixc(face, [246, 226, 90], 0.3);
    let gdefs = null;
    if (G) { const C = G.cols(body, face, yel), BL = G.blades(body, face); for (const k of ['belly', 'mantle', 'face', 'cheek', 'bar', 'hbar', 'scallop']) if (!C[k]) C[k] = C[k === 'belly' || k === 'face' || k === 'cheek' ? 'body' : 'mantle'] || C.body;
      gdefs = []; for (const k in C) { const v = Array.isArray(C[k]) ? {c: C[k]} : C[k]; gdefs.push([k, v.p || 'feather', 40, 50, v.c, v.hard ? {hard: v.hard} : v.dark ? {dark: v.dark, flatp: v.flatp, cres: v.cres} : v.plush ? {plush: 1} : v.soft ? {soft: 1} : {}], [k + 'U', 'disc', 24, 24, mixc(v.dark ? mixc(v.c, v.dark, 0.3) : v.c, [0, 0, 0], 0.03), {hard: 0.25}]); }
      const bl = Array.isArray(C.belly) ? C.belly : C.belly.c;
      gdefs.push(['down', 'disc', 24, 24, mixc(bl, [250, 252, 255], 0.55), {hard: 0.12}], ['spot', 'disc', 20, 20, [40, 40, 46], {hard: 0.5}], ['cere', 'disc', 20, 20, G.cere, {hard: 0.5}], ['beak', 'disc', 20, 20, G.beakU, {hard: 0.35}], ['beak2', 'disc', 20, 20, G.beakL, {hard: 0.35}],
        ['mouth', 'disc', 20, 20, [58, 30, 30], {hard: 0.5}], ['nostril', 'disc', 12, 12, [60, 56, 58], {hard: 0.3}],
        ['tail', 'blade', 30, 150, BL.tail[0], Object.assign({edge: BL.tail[1]}, BL.tail[2])], ['prim', 'blade', 26, 120, BL.prim[0], Object.assign({edge: BL.prim[1]}, BL.prim[2])], ['second', 'blade', 30, 80, BL.second[0], Object.assign({edge: BL.second[1]}, BL.second[2])]); }
    const defs = gdefs || (TIEL ? [
      ['body', 'feather', 44, 58, body, {}], ['belly', 'feather', 44, 58, mixc(body, [255, 255, 255], 0.1), {}], ['face', 'feather', 30, 38, face, {soft: 1}],
      ['bodyU', 'disc', 24, 24, mixc(body, [0, 0, 0], 0.05), {hard: 0.25}], ['faceU', 'disc', 24, 24, mixc(face, body, 0.3), {hard: 0.25}], ['down', 'disc', 24, 24, mixc(body, [250, 252, 255], 0.6), {hard: 0.12}],
      ['bar', 'feather', 30, 34, mixc(body, [40, 42, 50], 0.12), {}], ['hbar', 'feather', 30, 34, mixc(body, face, 0.12), {soft: 1}], ['mantle', 'feather', 40, 46, mixc(body, [40, 42, 50], 0.15), {}], ['scallop', 'feather', 40, 50, gdk, {}], ['white', 'feather', 40, 50, [246, 246, 242], {}],
      ['cheek', 'feather', 30, 38, hex(s.cheek), {}], ['crest0', 'plume', 30, 64, cyel, {from: face}], ['crest1', 'plume', 30, 64, mixc(cyel, body, 0.35), {from: cyel}], ['crest2', 'plume', 30, 64, mixc(body, cyel, 0.25), {from: mixc(cyel, body, 0.35), tip: 1}], ['crestW', 'feather', 30, 64, face, {}],
      ['spot', 'disc', 20, 20, [40, 40, 46], {hard: 0.5}], ['cere', 'disc', 20, 20, hex(s.cere), {hard: 0.5}], ['beak', 'disc', 20, 20, [124, 124, 130], {hard: 0.35}], ['beak2', 'disc', 20, 20, [112, 112, 118], {hard: 0.35}],
      ['mouth', 'disc', 20, 20, [58, 30, 30], {hard: 0.5}], ['nostril', 'disc', 12, 12, [70, 66, 68], {hard: 0.3}],
      ['tail', 'blade', 26, 150, gdk, {edge: body}], ['prim', 'blade', 26, 120, mixc(gdk, [30, 32, 40], 0.3), {edge: gdk}], ['second', 'blade', 30, 80, gdk, {edge: mixc(gdk, [246, 246, 242], 0.5)}]
    ] : TOO ? [
      ['body', 'feather', 44, 58, body, {plush: 1}], ['belly', 'feather', 44, 58, mixc(body, [255, 255, 255], 0.3), {plush: 1}], ['face', 'feather', 30, 38, face, {soft: 1}],
      ['bodyU', 'disc', 24, 24, mixc(body, [200, 200, 196], 0.25), {hard: 0.25}], ['faceU', 'disc', 24, 24, mixc(face, [210, 210, 206], 0.2), {hard: 0.25}], ['down', 'disc', 24, 24, mixc(body, [255, 255, 255], 0.5), {hard: 0.12}],
      ['bar', 'scallop', 30, 34, mixc(body, [212, 218, 232], 0.2), {dark: mixc(body, [172, 180, 202], 0.62)}], ['hbar', 'feather', 30, 34, face, {soft: 1}], ['wedge', 'scallop', 30, 34, mixc(body, [170, 178, 198], 0.42), {dark: mixc(body, [128, 136, 158], 0.62)}], ['mantle', 'scallop', 40, 46, body, {dark: mixc(body, [210, 214, 224], 0.35)}], ['scallop', 'scallop', 40, 50, mixc(body, [212, 218, 232], 0.2), {dark: mixc(body, [184, 192, 210], 0.4)}],
      ['cheek', 'feather', 30, 38, mixc(face, yel, 0.16), {soft: 1}], ['crest0', 'plume', 30, 64, mixc(yel, face, 0.15), {from: mixc(yel, face, 0.7), fade: 1}], ['crest1', 'plume', 30, 64, yel, {from: mixc(yel, face, 0.15), fade: 1}], ['crest2', 'plume', 30, 64, mixc(yel, [240, 196, 40], 0.3), {from: yel, tip: 1}], ['crestW', 'feather', 30, 64, face, {}],
      ['spot', 'disc', 20, 20, [40, 40, 46], {hard: 0.5}], ['cere', 'disc', 20, 20, hex(s.cere), {hard: 0.5}], ['beak', 'disc', 20, 20, [58, 58, 64], {hard: 0.35}], ['beak2', 'disc', 20, 20, [50, 50, 56], {hard: 0.35}],
      ['mouth', 'disc', 20, 20, [58, 30, 30], {hard: 0.5}], ['nostril', 'disc', 12, 12, [60, 56, 58], {hard: 0.3}],
      ['tail', 'blade', 30, 150, mixc(body, yel, 0.4), {edge: body, broad: 1}], ['prim', 'blade', 26, 120, mixc(mixc(body, [196, 202, 216], 0.22), yel, 0.1), {edge: mixc(body, [178, 186, 204], 0.4), broad: 1}], ['second', 'blade', 30, 80, mixc(mixc(body, [204, 210, 222], 0.16), yel, 0.06), {edge: mixc(body, [182, 190, 206], 0.4), broad: 1}]
    ] : JAY ? [
      ['body', 'feather', 44, 58, body, {}], ['belly', 'feather', 44, 58, grey, {}], ['face', 'feather', 30, 38, face, {soft: 1}],
      ['bodyU', 'disc', 24, 24, mixc(body, [0, 0, 0], 0.06), {hard: 0.25}], ['bellyU', 'disc', 24, 24, mixc(grey, [0, 0, 0], 0.04), {hard: 0.25}], ['faceU', 'disc', 24, 24, face, {hard: 0.25}], ['down', 'disc', 24, 24, mixc(grey, [250, 252, 255], 0.5), {hard: 0.12}],
      ['bar', 'feather', 30, 34, bright, {}], ['hbar', 'feather', 30, 34, mixc(body, [96, 108, 200], 0.22), {}], ['mantle', 'feather', 40, 46, back, {}],
      ['scallop', 'bar', 40, 50, bright, {dark: black, tip: [246, 247, 250]}], ['cheek', 'feather', 30, 38, face, {soft: 1}], ['black', 'feather', 30, 38, black, {}], ['crest', 'feather', 30, 64, mixc(body, [96, 108, 200], 0.3), {}],
      ['spot', 'disc', 20, 20, black, {hard: 0.5}], ['cere', 'disc', 20, 20, black, {hard: 0.5}], ['beak', 'disc', 20, 20, [44, 44, 52], {hard: 0.35}], ['beak2', 'disc', 20, 20, [38, 38, 46], {hard: 0.35}],
      ['mouth', 'disc', 20, 20, [58, 30, 30], {hard: 0.5}], ['nostril', 'disc', 12, 12, [20, 20, 24], {hard: 0.3}],
      ['tail', 'blade', 30, 150, bright, {edge: mixc(bright, [20, 30, 80], 0.2), bars: 9, dark: black, tip: [246, 247, 250], tipLen: 0.1}], ['tailM', 'blade', 30, 150, bright, {edge: mixc(bright, [20, 30, 80], 0.2), bars: 10, dark: black}], ['prim', 'blade', 26, 120, mixc(bright, [40, 44, 60], 0.35), {edge: bright}], ['second', 'blade', 30, 80, bright, {edge: bright, bars: 5, dark: black, tip: [246, 247, 250], tipLen: 0.16}]
    ] : [
      ['body', 'feather', 44, 58, body, {plush: 1}], ['belly', 'feather', 44, 58, mixc(body, [255, 255, 255], 0.06), {plush: 1}],
      ['face', 'feather', 30, 38, face, {soft: 1}], ['bodyU', 'disc', 24, 24, mixc(body, [0, 0, 0], 0.04), {hard: 0.25}], ['faceU', 'disc', 24, 24, face, {hard: 0.25}], ['down', 'disc', 24, 24, mixc(body, [250, 252, 255], 0.62), {hard: 0.12}], ['bar', 'bar', 30, 34, face, {dark}], ['hbar', 'bar', 30, 34, face, {dark, flat: 1}], ['mantle', 'bar', 40, 46, mixc(face, body, 0.15), {dark}],
      ['scallop', 'scallop', 40, 50, mixc(face, body, 0.12), {dark, flatp: 1}], ['covert', 'scallop', 36, 76, mixc(face, body, 0.12), {dark, flatp: 1}], ['cheek', 'feather', 30, 38, mixc(face, hex(s.cheek), 0.94), {}],
      ['spot', 'disc', 20, 20, mixc(face, hex(s.marks), Math.min(1, amt * 1.2)), {hard: 0.7}],
      ['cere', 'disc', 20, 20, hex(s.cere), {hard: 0.5}], ['beak', 'disc', 20, 20, [208, 186, 98], {hard: 0.35}], ['beak2', 'disc', 20, 20, [186, 160, 88], {hard: 0.35}],
      ['mouth', 'disc', 20, 20, [58, 30, 30], {hard: 0.5}], ['nostril', 'disc', 12, 12, mixc(hex(s.cere), [40, 24, 20], 0.6), {hard: 0.3}],
      ['tail', 'blade', 26, 150, tail, {edge: mixc(tail, face, 0.25)}], ['prim', 'blade', 26, 120, flight, {edge: mixc(flight, face, 0.55)}], ['second', 'blade', 30, 80, flight, {edge: mixc(flight, face, 0.75)}]
    ]);
    for (const k in MATS) delete MATS[k];
    let y = 0, wmax = 0; for (const d of defs) { MATS[d[0]] = {y, w: d[2], h: d[3], id: d[0]}; y += d[3] + 2; wmax = Math.max(wmax, (d[2] + 2) * K * V); }
    atlas = document.createElement('canvas'); atlas.width = wmax; atlas.height = y;
    const c = atlas.getContext('2d'), r = rng(7);
    for (const [name, kind, w, h, col, o] of defs) for (let v = 0; v < V; v++) for (let k = 0; k < K; k++) {
      const m = MATS[name], j = (w < 34 ? [1, 0.985, 1.012] : o.plush ? [1, 0.988, 1.01] : [1, 0.96, 1.035])[v], base = [col[0] * j, col[1] * j * (v === 1 ? 1.01 : 1), col[2] * j];
      const oo = Object.assign({}, o); if (o.dark) oo.dark = shade(o.dark, 0.3 + 0.5 * k / (K - 1)); if (o.tip && o.tip !== 1) oo.tip = shade(o.tip, 0.25 + 0.7 * k / (K - 1)); if (o.from) oo.from = shade(o.from, 0.04 + 0.84 * k / (K - 1)); if (o.edge) oo.edge = shade(o.edge, 0.12 + 0.92 * k / (K - 1));
      c.save(); c.translate((v * K + k) * (w + 2), m.y); c.beginPath(); c.rect(0, 0, w, h); c.clip();
      painters[kind](c, w, h, shade(base, 0.04 + 0.84 * k / (K - 1)), oo, r); c.restore();
    }
  }

  // ----- the model -----
  // Bird space: x to the bird's side, y up, z forward (out through the chest). The feet grip the perch at 0,0,0.
  const AX0 = [0, 4, -34], AXD = [0, 0.8762, 0.4819], AXL = 91.3, FR = [0, -0.4819, 0.8762];   // body axis from rump to neck, and "front" across it
  let HS = 1.0, BK = 1, BKX = 1, NKW = 1, BUD = true; const BCY = -1, BCZ = 13.5;   // head scale; beak scale (about a point at its root) and the neck's girth: each kind of bird sets its own
  const HC = [0, 97.5, 14], HPIV = [0, -9.5, -3.2], HR = [16.6, 16.7, 17.6];                        // head centre, the point it turns about, its radii
  const PROF_T = [[-0.05, 0], [0.03, 8.6], [0.15, 17], [0.3, 22.4], [0.45, 26], [0.6, 27.8], [0.8, 27], [0.9, 24.4], [1, 21.2], [1.1, 18.8]];   // a cockatoo: a deep heavy chest tapering to a slim vent, so the long wings and tail carry the line on down
  const PROF_C = [[-0.05, 0], [0.03, 7.4], [0.15, 14.6], [0.3, 18.2], [0.45, 19.8], [0.6, 19.6], [0.8, 17.6], [0.9, 15.8], [1, 14.2], [1.1, 12.8]];   // a cockatiel: slender, long in the body
  const PROF_J = [[-0.05, 0], [0.03, 8.5], [0.15, 17.5], [0.3, 22], [0.45, 24.2], [0.6, 23.6], [0.8, 20.4], [0.9, 17.8], [1, 15.4], [1.1, 13.6]];   // a jay: longer and sleeker than a budgie, with a flatter belly
  const PROF_B = [[-0.05, 0], [0.03, 9.5], [0.15, 19.5], [0.3, 24], [0.45, 26.8], [0.6, 26.6], [0.8, 22.8], [0.9, 19.6], [1, 16.6], [1.1, 14.5]];
  let S = [], NS = 0;                                           // the feathers ("surfels")
  let order = null, depth = null, scr = null, lens = null, wids = null, pzs = null;
  let PROF = PROF_B;
  // ----- more kinds of bird. Each has its own body profile, head, beak and tail, and says which colour of feather grows where -----
  const W3 = [255, 255, 255], K3 = [22, 22, 26], IRD = ['#1c1512', '#3a2a20', '#32241c', '#201814'], IRB = ['#3a3532', '#8e877c', '#6e675e', '#2e2a27'], IRY = ['#4e4a30', '#ece4a4', '#dcd08a', '#8c8250'], IRR = ['#3c100c', '#cc4a1e', '#b23a18', '#6a1e10'];
  const tails = (a, b, c, d, w) => [[0.3, a, 0.14 * w], [-0.3, a, -0.14 * w], [1, b, 0.44 * w], [-1, b, -0.44 * w], [2, c, 0.74 * w], [-2, c, -0.74 * w], [3, d, w], [-3, d, -w]];
  const FT_G = ['#6c6c76', '#a0a0aa', '#46464e', '#1a1a1e'], FT_D = ['#4a4a54', '#7a7a86', '#2c2c34', '#141418'], FT_P = ['#e6bcb0', '#f6ddd4', '#bb8c80', '#6a5650'];
  const pr = (...r) => [[-0.05, 0], [0.03, r[0]], [0.15, r[1]], [0.3, r[2]], [0.45, r[3]], [0.6, r[4]], [0.8, r[5]], [0.9, r[6]], [1, r[7]], [1.1, r[8]]];
  const KINDS = {
    // a peach-faced lovebird: small, stocky, big-headed; green with a rosy face and bib, a blue rump and a short rounded tail
    love: {lb: 1, bw: 1, sit: 4, lean: 6, wgap: 20, prof: pr(12, 24, 28.6, 30, 29.4, 27.2, 25.6, 24, 22), HS: 1.5, BK: 1.04, BKX: 1.1, NKW: 1.2, hx: 1.08, hy: 0.98, hz: 0.97, hzb: 0.9, eyeR: 2.0, ring: 1.2, skin: [234, 234, 230], skinD: [176, 174, 170], iris: IRD, foot: FT_G, footS: 1.1,
      beakU: [220, 212, 168], beakT: [242, 238, 216], beakL: [206, 196, 156], cere: [228, 208, 164], tail: tails(32, 31, 29, 26, 6.6), tailW: 14,
      cols: (b, f, c) => ({body: {c: b, plush: 1}, belly: {c: mixc(b, [190, 226, 110], 0.3), plush: 1}, mantle: mixc(b, [14, 70, 30], 0.4), face: {c: f, plush: 1}, cheek: {c, plush: 1}, fade: {c: mixc(f, mixc(b, [190, 226, 110], 0.4), 0.45), plush: 1}, fade2: {c: mixc(f, mixc(b, [190, 226, 110], 0.3), 0.8), plush: 1}, crown: mixc(b, [150, 210, 80], 0.12), blue: [52, 128, 220]}),
      blades: b => ({tail: [mixc(b, [40, 110, 190], 0.35), b], prim: [mixc(b, K3, 0.5), b], second: [mixc(b, [20, 70, 30], 0.3), b]}),
      // the peach of the throat runs down onto the top of the breast and melts into the green there, with no line between (photos of wild birds)
      body: (t, cs, back, r) => { if (cs < -0.25 && t < 0.56 + 0.04 * (r() - 0.5)) return 'blue'; if (back) return 'mantle'; const k = cs > 0.1 ? (t - 0.88) / 0.07 + 0.25 * cs + 0.6 * (r() - 0.5) : -1; return k > 0.75 ? 'face' : k > 0.35 ? 'fade' : k > -0.05 ? 'fade2' : cs > 0.2 ? 'belly' : 'body'; },
      neck: (y, cl, r) => { if (cl < -0.3 + 0.1 * (r() - 0.5)) return 'body'; const k = (y - 67) / 7 + 0.8 * cl - 0.4 + 0.6 * (r() - 0.5); return k > 0.75 ? 'face' : k > 0.35 ? 'fade' : k > -0.05 ? 'fade2' : 'body'; },
      // red over the forehead and the lores down to the eye; peach on the cheek and throat back to behind the eye; green crown and nape. The red meets the green on a clean line
      head: (p, r) => { const z = p[2], y = p[1], red = z > 4.6 + 0.55 * Math.max(0, y - 3) + 0.1 * noise(y * 0.8, p[0]) && y > lerp(1.6, -1.8, sstep(10, 14.5, z)), pea = z > (y > 0 ? 1.4 - 0.22 * y : lerp(1.4, -5.5, sstep(0, -4, y))) + 0.15 * noise(y * 0.7, p[0] + 2); return red ? 'cheek' : pea && y < 6 + 0.4 * z ? 'face' : 'crown'; },
      wing: (k, u, r) => r() < 0.12 ? 'body' : 'mantle'},
    // an African grey (Congo): a stocky, short-tailed grey parrot. Every feather is darker in the middle with a pale rim, palest on the head and darkest on
    // the wings; the long flight feathers are charcoal; the rump and lower belly fade to near white; the short square tail and the feathers under it are
    // scarlet. A large patch of bare white skin runs from the beak back round the pale eye, the heavy black beak has a long hook, and the grey feet are scaly.
    // The skin patch, beak and feet are the grey's own (agMesh, agSkin, AGP below and the scales in toe()).
    agrey: {ag: 1, lean: 8, prof: pr(8.4, 17, 20.8, 22.6, 22.4, 20.8, 18.8, 16.6, 15), HS: 1.14, BK: 1.12, BKX: 0.98, NKW: 1.0, neckUp: 3.6, neckFwd: -0.6, hx: 1.0, hy: 0.93, hz: 1.1, eyeR: 2.1, skin: [236, 234, 228], skinD: [178, 176, 172], iris: IRY, foot: ['#585c64', '#83878f', '#383b42', '#1a1a1e'], footS: 1.16,
      beakU: [40, 40, 46], beakT: [72, 72, 80], beakL: [34, 34, 40], cere: [214, 211, 205], tail: tails(46, 46, 45, 44, 7.6), tailW: 15,
      cols: (b, f) => ({body: {c: mixc(b, W3, 0.32), p: 'scallop', flatp: 1, cres: 1, dark: mixc(b, W3, 0.06)}, belly: {c: mixc(b, W3, 0.44), p: 'scallop', flatp: 1, cres: 1, dark: mixc(b, W3, 0.2)},
        mantle: {c: mixc(b, W3, 0.1), p: 'scallop', flatp: 1, cres: 1, dark: mixc(b, K3, 0.2)}, head: {c: mixc(b, W3, 0.5), p: 'scallop', flatp: 1, cres: 1, dark: mixc(b, W3, 0.2)}, lower: {c: mixc(b, W3, 0.56), p: 'scallop', flatp: 1, cres: 1, dark: mixc(b, W3, 0.34)},
        pale: {c: mixc(b, W3, 0.68), soft: 1}, face: {c: mixc(b, W3, 0.6), soft: 1}, red: [198, 30, 40]}),
      blades: b => ({tail: [[202, 30, 42], [224, 58, 62]], prim: [mixc(b, K3, 0.66), mixc(b, K3, 0.42)], second: [mixc(b, K3, 0.4), mixc(b, W3, 0.06)]}),
      body: (t, cs, back, r) => { const x = t + 0.1 * (r() - 0.5); return back ? (t < 0.28 ? 'pale' : 'mantle') : t < 0.08 ? 'red' : x < 0.2 ? 'pale' : x < 0.34 ? 'lower' : cs > 0.2 && x < 0.55 ? 'belly' : 'body'; },
      neck: (y, cl, r) => y > 82 + 6 * r() ? 'head' : cl > 0.2 ? 'belly' : 'body',
      head: () => 'head',
      wing: () => 'mantle'},
    // a sun conure (Kyle, 2026-12-17: its own shape, not a recoloured budgie): a big round head on a deep, full chest, a long graduated tail, a heavy black
    // hooked bill with a deep lower half, a wide ring of bare white skin round the eye, and thick scaly grey toes. Yellow above, orange below, a red-orange face,
    // yellow wing coverts edged into green, blue in the flight feathers, an olive tail tipped blue
    conure: {mesh: () => conureMesh(), lean: 20, prof: pr(12.5, 25.2, 30.6, 32, 30.6, 27, 24.2, 21.4, 19), HS: 1.27, BK: 0.9, BKX: 0.92, NKW: 1.24, td: [0, -0.9, -0.44], tailV: 50, crisp: 1, hx: 1.03, hy: 1.04, hz: 1.02, eyeR: 2.45, ring: 1.62, skin: [244, 242, 236], skinD: [206, 202, 196], iris: IRD,
      foot: ['#8e7c7e', '#b49ea0', '#5e5052', '#1c1a1c'], toeW: 3.4, scales: 1, footS: 1,
      beakU: [46, 46, 52], beakT: [70, 70, 78], beakL: [40, 40, 46], cere: [58, 56, 60], tail: tails(104, 94, 80, 66, 7.4), tailW: 13,
      ground: p => Math.abs(p[0]) < 6 - 0.12 * Math.max(0, -12 - p[1]) && p[1] > -18.5 && p[1] < 4 && p[2] > 12.5 + 0.3 * Math.max(0, p[1]) - 0.4 * Math.max(0, -12 - p[1]),   // no feathers across the root of the bill or in its mouth
      cols: (b, f, c) => ({body: b, mantle: mixc(b, [250, 238, 70], 0.4), gold: mixc(b, f, 0.66), belly: mixc(f, [236, 84, 24], 0.32), face: {c: mixc(f, [236, 60, 24], 0.5), soft: 1}, crown: {c: mixc(f, [252, 168, 28], 0.55), soft: 1}, cheek: {c: mixc(f, [236, 60, 24], 0.72), soft: 1},
        lemon: {c: mixc(b, [200, 214, 40], 0.5), p: 'scallop', dark: mixc(b, [244, 244, 90], 0.6)}, ygreen: {c: [60, 146, 60], p: 'scallop', dark: mixc(b, [190, 214, 50], 0.35)}, green: {c: [36, 112, 52], p: 'scallop', dark: [70, 156, 72]}}),
      blades: b => ({tail: [[110, 150, 56], [56, 104, 176]], prim: [[30, 56, 140], [58, 130, 96]], second: [[40, 120, 58], [30, 92, 84]]}),
      body: (t, cs, back, r) => { if (back) return 'mantle'; const x = t + 0.07 * noise(t * 23, cs * 5) + 0.05 * (r() - 0.5) - 0.18 * Math.max(0, -cs); return x < 0.68 ? 'belly' : x < 0.82 ? 'gold' : cs > 0.1 && x < 0.92 ? 'gold' : 'body'; },
      neck: (y, cl, r) => cl < -0.25 ? 'body' : cl > 0.1 ? (y > 86 + 5 * r() ? 'face' : 'gold') : y > 90 && r() < 0.5 ? 'face' : 'gold',
      head: (p, r) => { const n = 0.3 * noise(p[1] * 0.7, p[0] * 0.5), ax = Math.abs(p[0]); if (Math.hypot((ax - 9) / 8.5, (p[1] - 1) / 8.5, (p[2] - 7) / 11) < 1 + 0.08 * n || (p[2] > 7 && p[1] > -17 && p[1] < 10)) return 'cheek';
        if (p[1] > 5 + 3 * n) return p[2] > -6 + n ? 'crown' : 'body'; return p[2] > -3 + n + 0.35 * Math.max(0, p[1] - 8) ? 'face' : p[2] > -6 + n ? 'gold' : 'body'; },
      wing: (k, u, r) => k + 0.02 * (r() - 0.5) < 0.46 ? 'lemon' : k < 0.64 ? 'ygreen' : 'green'},
    // a canary: a small round-headed finch, yellow all over, with a short pale cone of a bill, pink legs and a notched tail
    canary: {cone: 1, prof: pr(10, 20.5, 25.5, 27.6, 27, 23.6, 20.6, 17.6, 15.4), HS: 0.98, BK: 1.15, BKX: 1.12, BKZ: 0.5, NKW: 1.06, hx: 1.04, hy: 1.02, hz: 0.97, eyeR: 2.5, skin: [214, 190, 150], skinD: [150, 120, 90], iris: IRD, foot: FT_P,
      beakU: [238, 206, 188], beakT: [244, 220, 204], beakL: [230, 194, 178], cere: [238, 206, 188], tail: tails(60, 61, 62, 64, 5), tailW: 8,
      cols: (b, f) => ({body: b, belly: mixc(b, W3, 0.18), mantle: mixc(b, [206, 190, 80], 0.25), face: {c: f, soft: 1}}),
      blades: b => ({tail: [mixc(b, W3, 0.45), mixc(b, W3, 0.75)], prim: [mixc(b, [150, 140, 110], 0.4), mixc(b, W3, 0.6)], second: [mixc(b, [190, 180, 130], 0.3), mixc(b, W3, 0.6)]}),
      body: (t, cs, back) => back ? 'mantle' : cs > 0.2 ? 'belly' : 'body',
      neck: () => 'body',
      head: () => 'body',
      wing: (k, u, r) => r() < 0.5 ? 'mantle' : 'body'},
    // a blue-and-gold macaw: a huge black beak, bare white cheeks lined with fine black feathers, a green forehead, blue above, gold below, and a very long tail
    macaw: {big: 1, lean: 5, prof: pr(8.4, 17, 21.4, 23.8, 24.4, 22.6, 20.8, 18.6, 16.6), HS: 1.16, BK: 1.6, BKX: 1.4, NKW: 1.14, hx: 1.04, hy: 1.06, hz: 1.02, eyeR: 2.0, skin: [246, 244, 240], skinD: [214, 210, 204], iris: IRY, foot: FT_D,
      beakU: [34, 34, 40], beakT: [66, 66, 74], beakL: [28, 28, 34], cere: [238, 236, 232], tail: tails(150, 128, 98, 70, 6.5), tailW: 10,
      cols: (b, f, c) => ({body: b, mantle: mixc(b, [30, 60, 150], 0.2), belly: c, cheek: c, face: {c: f, plush: 1}, green: {c: [86, 172, 112], soft: 1}, black: K3}),
      blades: b => ({tail: [b, mixc(b, [20, 40, 120], 0.3)], prim: [mixc(b, [20, 30, 110], 0.4), b], second: [b, mixc(b, [90, 180, 230], 0.3)]}),
      body: (t, cs, back, r) => back ? 'mantle' : cs > 0.3 + 0.12 * (r() - 0.5) ? 'belly' : 'body',
      neck: (y, cl) => cl < -0.1 ? 'body' : y > 97 && cl > 0.8 ? 'black' : 'belly',
      head: p => { const n = 0.5 * noise(p[1], p[0]);
        if (p[2] > -1 + n && p[1] < 6.8 && p[1] > -10) return p[1] < 1.6 && p[2] < 12 && p[2] > 1.5 && ((p[1] + 0.3 * p[2] + 40) % 3.8) < 0.42 ? 'black' : 'face';
        if (p[1] <= -12.5 && p[2] > 7 && Math.abs(p[0]) < 4.8) return 'black';
        if (p[1] > 6.5 + 0.8 * n && p[2] > 9.5) return 'green';
        return p[1] < 1 && p[2] > -9 ? 'belly' : 'body'; },
      wing: (k, u, r) => r() < 0.3 ? 'body' : 'mantle'},
    // a black-headed caique: stocky and short-tailed; a black cap, orange-yellow cheeks and nape, a white breast and belly, green back and wings, yellow thighs
    caique: {prof: pr(11, 22, 27, 29.4, 28.8, 25.2, 22.2, 19.4, 17), HS: 1.08, BK: 1.12, BKX: 1.1, NKW: 1.06, hx: 1.03, hy: 1, hz: 1, eyeR: 2.4, skin: [88, 84, 88], skinD: [52, 50, 54], iris: IRR, foot: FT_D,
      beakU: [64, 62, 68], beakT: [100, 98, 104], beakL: [56, 54, 60], cere: [72, 70, 74], tail: tails(40, 40, 39, 37, 7), tailW: 11,
      cols: (b, f, c) => ({body: b, mantle: mixc(b, [20, 80, 40], 0.2), belly: [246, 242, 228], face: {c: f, soft: 1}, cheek: {c, soft: 1}, black: K3}),
      blades: b => ({tail: [b, mixc(b, [230, 220, 90], 0.3)], prim: [mixc(b, [30, 40, 120], 0.5), b], second: [b, b]}),
      body: (t, cs, back) => back ? 'mantle' : cs > 0.05 ? (t < 0.25 ? 'face' : 'belly') : t < 0.2 ? 'face' : 'body',
      neck: (y, cl) => cl < -0.3 ? (y > 87 ? 'cheek' : 'body') : y > 80 ? 'face' : 'belly',
      head: p => p[1] > 1.8 - 0.35 * Math.min(0, p[2] + 2) * 0 + 0.4 * noise(p[0], p[2]) - (p[2] < -6 ? 3.5 : 0) ? 'black' : p[2] < -4 ? 'cheek' : 'face',
      wing: (k, u, r) => r() < 0.3 ? 'body' : 'mantle'},
    // a rainbow lorikeet (Kyle: its own body, head, bill, tail and colour borders, matched to a photo): slim and long, leaning well forward on the perch, a small
    // flat-crowned head, a short strongly hooked coral bill, a long wedge of a tail. Its colours sit in clean blocks that meet on crisp lines (loriAt below):
    // a streaked violet-blue hood, a lime collar behind it, an orange breast barred with red, a deep blue belly, green above, green and yellow round the thighs
    lori: {lean: 27, neckUp: 6, tailDn: 0.55, sit: 5, mesh: () => loriMesh(), prof: pr(7.8, 15.6, 19.8, 21.8, 21.8, 19.8, 17.6, 15.6, 13.8), HS: 0.8, BK: 1.08, BKX: 1.2, NKW: 0.86, hx: 1.08, hy: 0.84, hz: 1.1, hd: 0.94, eyeR: 2.3, skin: [64, 60, 74], skinD: [36, 34, 44], iris: IRR, foot: FT_G,
      beakU: [228, 78, 40], beakT: [246, 150, 70], beakL: [214, 66, 36], cere: [76, 70, 80], tail: tails(142, 124, 104, 84, 6.4), tailW: 16, footS: 0.9,
      cols: (b, f, c) => ({body: b, mantle: mixc(b, [20, 90, 40], 0.12), face: {c: f, soft: 1}, streak: {c: mixc(f, [150, 170, 255], 0.4), soft: 1}, vio: {c: mixc(f, [120, 60, 190], 0.35), soft: 1},
        collar: mixc(b, [240, 236, 40], 0.9), yg: mixc(b, [190, 220, 60], 0.38),
        breast: {c: mixc(c, [250, 132, 26], 0.5), p: 'bar', dark: mixc(c, [214, 40, 28], 0.55)}, breastY: {c: mixc(c, [252, 190, 36], 0.68), soft: 1},
        belly: mixc(f, [40, 16, 86], 0.66), thigh: {c: [236, 214, 60], p: 'scallop', dark: mixc(b, [20, 80, 30], 0.15)}}),
      blades: b => ({tail: [b, mixc(b, [226, 214, 70], 0.42)], prim: [mixc(b, K3, 0.45), b], second: [b, mixc(b, [20, 80, 40], 0.2)]}),
      body: (t, cs, back, r) => { const m = loriAt(bodyPos(t, Math.acos(clamp(cs, -1, 1)), 0, spec.build), r, t, cs); return m === 'face' || m === 'streak' || m === 'vio' ? (cs > 0 ? 'breastY' : 'collar') : back && m !== 'collar' && m !== 'yg' ? 'mantle' : m; },   // the hood is the head's alone
      neck: (y, cl, r, P) => { const m = loriAt(P, r); return m === 'face' || m === 'streak' || m === 'vio' ? (cl > 0.55 ? 'breastY' : cl > -0.25 ? m : 'collar') : m; },   // the head sits up on the neck (neckUp), so the hood's edge is the head's own shoulder: (P, r) => { const m = loriAt(P, r); return m === 'collar' || m === 'yg' ? m : 'mantle'; },
      head: (p, r) => loriAt([p[0] * HS, (p[1] - 2.4) * HS + HC[1], p[2] * HS + HC[2]], r),   // a head feather shows the colour of the spot its tip lies over, below its root, so the hood keeps a clean edge
      wing: (k, u, r) => k < 0.12 && u < 0.3 ? 'yg' : r() < 0.3 ? 'body' : 'mantle'}    ,
    // a potoo: a night bird that sits bolt upright like a broken branch. A broad flat head with no neck to speak of, enormous yellow eyes, bark-patterned
    // grey-brown feathers, a long barred tail, and a mouth as wide as its head
    potoo: {wide: 1, lean: -10, prof: pr(7.6, 15, 18.6, 20.2, 20.6, 20.2, 19.4, 18.6, 17.8), HS: 1.02, BK: 1, BKX: 1, NKW: 1.1, hx: 1.14, hy: 0.76, hz: 1.02, eyeR: 3.7, skin: [70, 60, 50], skinD: [36, 30, 26], iris: ['#4a3a08', '#f4cc20', '#eab616', '#a2720c'], foot: FT_G,
      beakU: [58, 50, 44], beakT: [58, 50, 44], beakL: [70, 60, 52], cere: [70, 60, 52], tail: tails(92, 90, 86, 80, 6.4), tailW: 11,
      cols: (b, f) => ({body: {c: mixc(b, f, 0.55), p: 'bar', dark: mixc(b, K3, 0.6)}, mott: {c: f, p: 'scallop', dark: mixc(b, K3, 0.4)}, pale: mixc(f, W3, 0.12), dk: mixc(b, K3, 0.45), mantle: {c: mixc(b, f, 0.3), p: 'scallop', dark: mixc(b, K3, 0.62)},
        belly: {c: mixc(f, W3, 0.18), p: 'bar', dark: mixc(b, K3, 0.4)}, face: {c: mixc(b, f, 0.6), p: 'bar', dark: mixc(b, K3, 0.5)}}),
      blades: (b, f) => ({tail: [mixc(mixc(b, f, 0.4), [150, 120, 90], 0.25), mixc(b, K3, 0.3), {bars: 8, dark: mixc(b, K3, 0.7)}], prim: [mixc(b, K3, 0.4), mixc(b, f, 0.3), {bars: 6, dark: mixc(b, K3, 0.75)}], second: [mixc(b, K3, 0.25), mixc(b, f, 0.5), {bars: 5, dark: mixc(b, K3, 0.7)}]}),
      body: (t, cs, back, r) => { const x = r() + 0.22 * noise(t * 34, cs * 6) - (back ? 0.15 : cs > 0.2 ? -0.12 : 0); return x < 0.16 ? 'dk' : x < 0.5 ? 'mott' : x < 0.86 ? (cs > 0.2 ? 'belly' : 'body') : 'pale'; },
      neck: (y, cl, r) => { const x = r(); return x < 0.14 ? 'dk' : x < 0.5 ? 'mott' : x < 0.88 ? 'body' : 'pale'; },
      head: (p, r) => { const x = r() + 0.2 * noise(p[0] * 0.6, p[2] * 0.6); return x < 0.14 ? 'dk' : x < 0.48 ? 'mott' : x < 0.9 ? 'face' : 'pale'; },
      wing: (k, u, r) => { const x = r(); return x < 0.22 ? 'dk' : x < 0.62 ? 'mantle' : x < 0.9 ? 'mott' : 'pale'; }}    ,
    // a toco toucan: black, with a white bib, bare orange skin round a blue-ringed eye, a white rump, red under the tail, a short square tail, and the bill
    toucan: {tou: 1, lean: 16, prof: pr(8, 16, 20.4, 22.6, 23.2, 22, 20.4, 18.6, 17), HS: 1, BK: 1, BKX: 1, NKW: 1.1, hx: 0.9, hy: 0.92, hz: 1.16, hd: 0.8, hzb: 1.75, eyeR: 3.3, skin: [70, 140, 214], skinD: [36, 84, 150], iris: IRD, foot: ['#5a7a9a', '#8aa6c0', '#3c566e', '#1a1a1e'],
      beakU: [244, 150, 34], beakT: [244, 150, 34], beakL: [232, 104, 30], cere: [30, 28, 30], tail: tails(78, 77, 75, 72, 7.6), tailW: 15, footS: 1.25,
      cols: (b, f) => ({body: mixc(b, [0, 0, 0], 0.5), belly: mixc(b, [0, 0, 0], 0.4), mantle: mixc(b, [8, 8, 16], 0.5), face: {c: mixc(f, [255, 255, 255], 0.6), plush: 1}, edgeK: {c: mixc(b, [0, 0, 0], 0.5), p: 'disc', hard: 0.94}, edgeW: {c: mixc(f, [255, 255, 255], 0.6), p: 'disc', hard: 0.2}, lemon: {c: mixc(f, [250, 226, 120], 0.45), soft: 1}, eye: [248, 138, 28], white: [244, 242, 236], red: [206, 40, 36]}),
      blades: b => ({tail: [mixc(b, [0, 0, 0], 0.5), mixc(b, [30, 32, 44], 0.3)], prim: [mixc(b, [0, 0, 0], 0.6), mixc(b, [30, 32, 44], 0.3)], second: [mixc(b, [0, 0, 0], 0.5), mixc(b, [36, 38, 52], 0.3)]}),
      body: (t, cs, back, r) => back ? 'mantle' : t < 0.15 ? (cs < 0.1 ? 'white' : 'red') : cs > 0.2 ? 'belly' : 'body',
      neck: (y, cl, r) => cl > 0.1 && y > 64 ? 'face' : 'body',
      head: (p, r) => { const z = p[2] - TEZ + 13, y = p[1] - TEY + 1; return Math.abs(p[0]) > 2.5 && z > 0 && y < 0.6 + z * 0.56 && y > -0.6 - z * 0.56 ? 'eye' : p[1] < TEY - 2.6 && TBIB([p[0], p[1] + 97.5, p[2] + 14]) > 0 ? 'face' : 'body'; },   // the bare orange skin is a triangle: its base against the bill, its point behind the eye (Kyle)
      wing: (k, u, r) => r() < 0.4 ? 'body' : 'mantle'}
  };
  // A toucan's white bib is bounded by one clean curve (Kyle): seen from the side it runs from behind the eye down the neck and sweeps forward to the chest.
  // TZB gives how far forward that line lies at each height; a feather is white when it lies in front of it. Rows of feathers are laid so two of them straddle the line exactly.
  const TZB = Y => 4 + 11 * clamp((Y - 70) / 31, 0, 1) + 18 * Math.pow(clamp((76 - Y) / 20, 0, 1), 2.2), TBIB = p => p[2] - TZB(p[1]);
  // A rainbow lorikeet's colour map, in the resting bird's own space (y up, z forward), so the head, neck and body feathers agree along every border and the
  // borders come out as clean lines (Kyle). The hood's lower edge is level with the eye at the nape and drops forward to the throat; behind it a lime collar
  // fades into the green back; in front the orange breast runs down to a deep blue belly, with green and yellow round the thighs and under the tail.
  const LHL = (x, z) => (z < 10 ? 116 - 2.2 * (z + 2) : 87 - 1.25 * (z - 10)) + 0.5 * noise(x * 0.4 + z * 0.2, 2.3), LZM = y => y > 70 ? lerp(0.8, 13.2, (y - 70) / 36) : -34 + (y - 4) * 0.55;
  function loriAt(P, r, t, cs) {
    const [x, y, z] = P, hl = LHL(x, z), fr = z - LZM(y), u = r ? r() : 0.5;
    if (y > hl) return u < 0.26 ? 'streak' : y > 104 && z < 20 && u > 0.8 ? 'vio' : 'face';
    if (fr < 1 + 2 * noise(y * 0.3, 7)) return y > hl - 21 ? 'collar' : y > hl - 30 ? 'yg' : 'mantle';
    if (t == null) return u < 0.55 + 0.35 * sstep(-6, 6, -fr) ? 'breastY' : 'breast';
    const side = Math.abs(cs);
    if (t > 0.68 - 0.06 * (cs - 0.5) + 0.012 * noise(cs * 9, 3)) return cs < 0.15 ? 'body' : u < 0.1 + 0.4 * (1 - cs) + 0.8 * sstep(0.72, 0.95, t) ? 'breastY' : 'breast';
    if (t > 0.3 + 0.01 * noise(cs * 7, 5)) return cs > 0.2 - 0.06 * noise(t * 20, 4) ? 'belly' : cs > 0.1 ? (u < 0.5 ? 'breast' : 'thigh') : 'body';
    return side > 0.1 && u < 0.75 ? 'thigh' : 'body';
  }
  const bsolve = fn => { if (fn(0) <= 0) return 0; let a = 0, b = PI; for (let k = 0; k < 20; k++) { const m = (a + b) / 2; if (fn(m) > 0) a = m; else b = m; } return a; };
  const zone = (i, n, lb, jit) => { const nf = lb > 0.02 ? Math.max(1, Math.round(n * lb / PI)) : 0; return i < nf ? [-lb + (i + 0.5 + jit * 0.3) * 2 * lb / nf, 1] : [lb + (i - nf + 0.5 + jit * 0.3) * (2 * PI - 2 * lb) / (n - nf), 0]; };
  let TEX = 10.7, TEY = 3.4, TEZ = 9.7;   // where a toucan's eye sits, so the bare orange skin is centred on it
  function prof(t, build) {
    let i = 0; while (i < PROF.length - 2 && t > PROF[i + 1][0]) i++;
    const a = PROF[i], b = PROF[i + 1], u = clamp((t - a[0]) / (b[0] - a[0]), 0, 1), r = lerp(a[1], b[1], ease(u) * 0.5 + u * 0.5);
    return r * (1 + (build - 0.5) * 0.34 * Math.sin(PI * clamp(t, 0, 1)));
  }
  function bodyPos(t, phi, off, build) {
    const r = prof(t, build) + off, c = 5 * Math.sin(PI * clamp(t, 0, 1)), cs = Math.cos(phi), d = c + r * cs * (cs < 0 ? 0.86 : 1), sx = r * 1.05 * (G && G.bw || 1) * Math.sin(phi), a = t * AXL;
    return [sx, AX0[1] + AXD[1] * a + FR[1] * d, AX0[2] + AXD[2] * a + FR[2] * d];
  }
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  function bodyFrame(t, phi, off, build) {
    const p = bodyPos(t, phi, off, build), dt = sub(bodyPos(t + 0.01, phi, off, build), bodyPos(t - 0.01, phi, off, build)), dp = sub(bodyPos(t, phi + 0.02, off, build), bodyPos(t, phi - 0.02, off, build));
    let n = norm(cross(dp, dt)); const out = sub(p, [0, AX0[1] + AXD[1] * t * AXL, AX0[2] + AXD[2] * t * AXL]);
    if (n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0) n = [-n[0], -n[1], -n[2]];
    return {p, n, t: norm([-dt[0], -dt[1], -dt[2]])};
  }
  function headDir(th, ps) {                                     // th: angle away from the beak, ps: angle round the face (0 = up)
    const P = [0, -0.12, 0.9928], U = [0, 0.9928, 0.12], ct = Math.cos(th), st = Math.sin(th), cp = Math.cos(ps), sp = Math.sin(ps);
    return [st * sp, P[1] * ct + st * cp * U[1], P[2] * ct + st * cp * U[2]];
  }
  let CAP = 0;
  // a jay's black necklace, as a line through the resting bird: high on the nape under the crest, dropping down each side of the neck to cross the top of the breast.
  // -1 above it, 0 on it, 1 below it
  const jband = (y, z, x) => { const d = y - (lerp(102, 79, sstep(-9, 20, z)) + 0.7 * noise(x * 0.5 + z * 0.3, 4)); return d > 2.7 ? -1 : d < -2.7 ? 1 : 0; };
  const capW = d => sstep(lerp(-0.25, 0.2, sstep(0.25, 0.85, d[2])), 0.62, d[1]) * sstep(-0.5, 0.35, d[2]);
  const barLim = (cp, ps) => { if (G) return 999; if (JAY) return (cp > 0 ? lerp(86, 22, sstep(0.12, 0.8, cp)) : 86 + 85 * cp * cp) + noise(ps * 7, 3) * 1.5;   // a jay: blue from the forehead back over the crown, a white face and throat
    const a = clamp(spec.barStart, 0, 1), add = lerp(-40, 54, a); return 60 + (add >= 0 ? add * Math.pow(Math.max(0, cp), 1.6) : add * sstep(0.2, 0.85, cp)) + 85 * Math.pow(Math.max(0, -cp), 2) + noise(ps * 7, 3) * 2.5; };
  function headPt(th, ps, off) {                                // the skull's shape: a flattish crown, a forehead sloping to the cere, full cheeks, and a long underside that runs into the neck
    const d = headDir(th, ps), up = Math.max(0, d[1]), dn = Math.max(0, -d[1]);
    const fr = sstep(-0.25, 0.45, d[2]);
    const cw = CAP * capW(d);                                     // a show bird's forehead: the front of the crown swells up, out and forward over the cere
    const rx = 13.4 * (G ? G.hx : TOO ? 1.08 + 0.1 * dn : JAY ? 0.95 : TIEL ? 0.98 : 0.96 + 0.04 * up) * (1 + 0.06 * dn - 0.06 * up) * (1 + 0.12 * cw) + off, ry = (d[1] > 0 ? 16.8 * (G ? G.hy : TOO ? 1.0 : JAY ? 0.9 : 1) * (1 + 0.26 * cw) : (21 + 7.2 * fr) * (G && G.hd || 1)) + off, rz = (d[2] > 0 ? 17 * (G ? G.hz : JAY ? 1.1 : 1) * (1 - 0.04 * up - 0.24 * dn) * (1 + 0.3 * cw) : 19.5 * (G && G.hzb || 1) * (1 + 0.1 * dn - 0.08 * up)) + off;
    const h = Math.max(1e-4, 1 - d[1] * d[1]), box = Math.pow(h, d[1] > 0 ? (G && G.tou ? -0.16 * sstep(-0.5, 0.3, d[2]) : -0.16) : -0.3 * fr - 0.05);       // squares the dome's shoulders, and keeps the bib nearly as wide as the face
    return [d[0] * rx * box, d[1] * ry, d[2] * rz * (d[2] > 0 ? box : 1)];
  }
  function headFrame(th, ps, off) {
    const p = headPt(th, ps, off), a = sub(headPt(th + 0.03, ps, off), headPt(th - 0.03, ps, off)), b = sub(headPt(th, ps + 0.03, off), headPt(th, ps - 0.03, off));
    let n = norm(cross(a, b)); if (n[0] * p[0] + n[1] * p[1] + n[2] * p[2] < 0) n = [-n[0], -n[1], -n[2]];
    return {p, n, t: norm(a)};
  }
  const BONE = {body: 0, head: 1, jaw: 2, neck: 3, tail: 4, wingR: 5, wingL: 6};
  function build() {
    const r = rng(20261126), B = clamp(spec.build, 0, 1), list = [], TL = clamp(spec.tailLen, 0.6, 1.4); CAP = clamp(spec.cap, 0, 1); wearRefit(); { const e = headPt((G && G.tou ? 72 : 57) * RAD, (G && G.tou ? 86 : 72) * RAD, 0); TEX = e[0]; TEY = e[1]; TEZ = e[2]; }
    const hatCut = (wearOf(spec.wear) || []).some(q => q.under), cuts = (wearOf(spec.wear) || []).filter(q => q.cut).map(q => q.cut), add = (bone, f, w, l, mat, o) => { const it = Object.assign({bone, x: f.p[0], y: f.p[1], z: f.p[2], nx: f.n[0], ny: f.n[1], nz: f.n[2], tx: f.t[0], ty: f.t[1], tz: f.t[2], w, l, m: MATS[mat] || MATS.body, v: Math.floor(r() * V), kind: 0, anchor: 0.22, lift: 0.14, fl: 1, br: 0, ph: r() * 6.283, ao: 1, bias: 0, fan: 0, two: 0, a: 1}, o || {}); if (hatCut && bone === 1 && it.kind < 2) { const dy = (it.y - 12.4 - HT.dy - 3 * CAP) / HT.k, dz = (it.z + 1.6 - 1.3 * CAP) / HT.k, ly = dy * 0.9877 - dz * 0.1564, lz = dy * 0.1564 + dz * 0.9877; if (ly > 0.3 && Math.hypot(it.x / HT.k / 0.93, lz / 1.04) < 9.6 * (1 + 0.12 * CAP)) return; }
      if (cuts.length && bone === 1 && it.kind < 2) { const d = norm([it.x, it.y, it.z]), th = Math.acos(clamp(d[1] * -0.12 + d[2] * 0.9928, -1, 1)) / RAD, ps = Math.atan2(d[0], d[1] * 0.9928 + d[2] * 0.12) / RAD; if (cuts.some(f => f(th, ps))) return; }
      list.push(it); };   // under a hat the top of the skull is left bare, so no feather can show through the hat
    // body: rows of feathers from the neck down to the rump
    const shoulderF = [];
    for (let t = 1.03; t > -0.035;) {
      const l = t > 0.86 ? 8.5 : t < 0.14 ? 9 : 12.5, w = l * 0.74, rad = Math.max(2, prof(t, B)), n = Math.max(5, Math.round(2 * PI * rad / (w * 0.5))), o0 = r() * 6.28;
      for (let i = 0; i < n; i++) {
        const TZ = G && G.tou && t > 0.5 ? zone(i, n, bsolve(a => TBIB(bodyFrame(t, a, 0, B).p)), r() - 0.5) : null, phi = TZ ? TZ[0] : o0 + (i + (r() - 0.5) * 0.5) * 2 * PI / n, tt = t + (r() - 0.5) * (TZ ? 0.003 : 0.012), f = bodyFrame(tt, phi, 0, B), cs = Math.cos(phi);
        if (tt > (G ? 0.915 : 0.835) + 0.035 * noise(phi * 6, 1.7) && cs > -0.35) continue;
        const back = !(TZ && TZ[1]) && ((cs < -0.5 && tt > 0.6) || (cs < 0.3 && tt > 0.8)), mat = TZ && TZ[1] ? 'face' : G ? G.body(tt, cs, back, r) : JAY ? (back ? 'mantle' : r() < sstep(-0.2, 0.3, cs + 0.12 * noise(phi * 5, tt * 9)) ? 'belly' : (tt > 0.45 ? 'mantle' : 'body')) : back ? 'mantle' : (cs > 0.2 && tt < 0.6 ? 'belly' : 'body');
        if (back && Math.abs(Math.sin(phi)) > 0.42) { shoulderF.push({f, w: w * 0.9, l: l * 0.72, tt, sd: f.p[0] > 0 ? 1 : -1}); add(0, f, w, l, 'body', {br: 0.3, ao: 0.9}); continue; }   // the wing-coloured feathers on each shoulder belong to the wing and travel with it; plain body feathers lie beneath
        add(0, f, back ? w * 0.9 : w, back ? l * 0.72 : l, mat, {br: Math.sin(PI * clamp(tt, 0, 1)) * (0.55 + 0.45 * cs), ao: tt > 0.86 ? lerp(1, 0.8, sstep(0.86, 1, tt)) * (cs > 0 ? 1 : 1.1) : 1, th: tt > 0.86 && cs > 0.3 ? 1 : 0});
      }
      t -= l * 0.36 / AXL;
    }
    // pale down under the coloured feathers: hidden while they lie flat, showing in the gaps when the bird ruffles up
    for (let t = 0.8; t > 0.0; t -= 0.06) { const rad = Math.max(3, prof(t, B)), n = Math.max(4, Math.round(2 * PI * rad / 6.5)); for (let i = 0; i < n; i++) { const phi = (i + (t * 53 % 1)) * 2 * PI / n; if (Math.cos(phi) < -0.45) continue; add(0, bodyFrame(t, phi, t > 0.88 && Math.cos(phi) > 0.15 ? -2.2 : -0.4, B), 13, 13, 'down', {kind: 1, anchor: 0.5, lift: 0, fl: 1, bias: -1.2, dn: 1, br: Math.sin(PI * clamp(t, 0, 1)) * 0.6}); } }
    for (let t = 0.98; t > -0.02; t -= 0.075) { const rad = Math.max(3, prof(t, B)), n = Math.max(4, Math.round(2 * PI * rad / 7.5)); for (let i = 0; i < n; i++) { const phi = (i + (t * 40 % 1)) * 2 * PI / n; const deep = t > 0.88 && Math.cos(phi) > 0.15; add(0, bodyFrame(t, phi, deep ? -5.5 : -1.6, B), 15, 15, G && G.tou ? (TBIB(bodyFrame(t, phi, 0, B).p) > 0 ? 'faceU' : 'bodyU') : G ? G.body(t, Math.cos(phi), false, () => 0.5) + 'U' : JAY && Math.cos(phi) > 0.05 ? 'bellyU' : 'bodyU', {kind: 1, anchor: 0.5, lift: 0, fl: 1, bias: -3, ao: deep ? 0.8 : 1, br: Math.sin(PI * clamp(t, 0, 1)) * 0.6}); } }
    if (G || TOO) for (const t of [0.8, 0.86, 0.92]) for (let i = 0; i < 12; i++) { const phi = (i - 5.5) / 5.5 * 1.9; add(0, bodyFrame(t, phi, -4.6, B), 19, 19, G && G.tou ? (TBIB(bodyFrame(t, phi, 0, B).p) > 0 ? 'faceU' : 'bodyU') : G ? G.body(t, Math.cos(phi), false, () => 0.5) + 'U' : 'bodyU', {kind: 1, anchor: 0.5, lift: 0, fl: 1, bias: -4, br: 0.3}); }   // a wide neck leaves a shelf where it meets the breast: nothing but feather may show there
    // folded wings: scalloped feathers lying over the sides and back, then the long flight feathers
    for (const sd of [1, -1]) {
      const bone = sd > 0 ? BONE.wingR : BONE.wingL;
      // the same feathers have a second home: laid out as an open wing, reaching out, down and back from the shoulder
      const SH = [sd * 19, 75, -3], WA = norm([sd * 0.84, -0.44, -0.4]), WN = norm([sd * 0.28, 0.42, 0.86]), WT = norm(cross(WN, [WA[0] * sd, WA[1] * sd, WA[2] * sd])), WL = 74;
      if (WT[1] > 0) { WT[0] = -WT[0]; WT[1] = -WT[1]; WT[2] = -WT[2]; }
      const open = (u, v, ang, lift) => { const ca = Math.cos(ang), sa = Math.sin(ang), ch0 = 46 * (1 - 0.3 * u); return {sx: SH[0] + WA[0] * u * WL + WT[0] * v * ch0 + WN[0] * lift, sy: SH[1] + WA[1] * u * WL + WT[1] * v * ch0 + WN[1] * lift, sz: SH[2] + WA[2] * u * WL + WT[2] * v * ch0 + WN[2] * lift, stx: WT[0] * ca + WA[0] * sa, sty: WT[1] * ca + WA[1] * sa, stz: WT[2] * ca + WA[2] * sa, snx: WN[0], sny: WN[1], snz: WN[2], sp: 1, su: clamp(u, 0, 1)}; };
      for (const q of shoulderF) if (q.sd === sd) { const k = clamp((1.03 - q.tt) / 0.43, 0, 1); add(bone, {p: [q.f.p[0] + q.f.n[0] * 0.8, q.f.p[1] + q.f.n[1] * 0.8, q.f.p[2] + q.f.n[2] * 0.8], n: q.f.n, t: q.f.t}, q.w, q.l, G && G.shoulder ? G.shoulder(q.f.p, r) : 'mantle', Object.assign({bias: 1.5, br: 0.4}, open(0.01 + 0.12 * k, 0.04 + 0.22 * noise(q.tt * 31, q.f.p[2] * 0.7 + 3), 0.1, 3), {sw: q.w * 1.15, sl: q.l * 1.15})); }
      for (let t = 0.83; t > (BUD ? 0.53 : 0.2);) {              // a budgie's small patterned coverts cover the shoulder only; below them the long flight feathers show (Kyle, 2026-12-05)
        const k = (0.83 - t) / 0.63, l = BUD ? 5 + 7 * k : 5.5 + 10.5 * k, w = l * 0.86, rad = prof(t, B) + 3, a0 = (88 - 30 * Math.sin(PI * Math.pow(Math.min(1, k * 1.15), 0.6))) * RAD, a1 = (179 - (G && G.wgap || 0)) * RAD, n = Math.max(2, Math.round((a1 - a0) * rad / (w * 0.52)));
        for (let i = 0; i <= n; i++) { const phi = a0 + (i + (r() - 0.5) * 0.4) / n * (a1 - a0); add(bone, bodyFrame(t + (r() - 0.5) * 0.01, sd * phi, 1 + 2.8 * Math.min(1, k * 2.5), B), k < 0.3 && r() > k / 0.3 ? w * 0.9 : w, k < 0.3 && r() > k / 0.3 ? l * 0.8 : l, G ? G.wing(k, i / n, r) : TIEL && i / n < 0.32 && k > 0.22 ? 'white' : TOO && i === 0 && k > 0.12 ? 'wedge' : r() > k / (JAY ? 0.62 : 0.26) ? 'bar' : 'scallop', Object.assign({bias: 3, lift: 0.1, fl: 0.6, br: 0.3}, open(0.02 + k * 0.84 + (r() - 0.5) * 0.05, (i / n) * 0.5, k * 0.6, 2.4 - (i / n) * 1.6), {sw: w * 1.25, sl: l * 1.25})); }
        t -= l * 0.4 / AXL;
      }
      for (let i = 0; i < (BUD ? 13 : 10); i++) {                              // secondaries
        const f = BUD ? bodyFrame(0.6 - 0.024 * i, sd * (82 + 7 * i) * RAD, 3.4 + 0.1 * i, B) : bodyFrame(0.56 - 0.036 * i, sd * (104 + 7 * i) * RAD, 4.2, B), tip = BUD ? bodyFrame(0.2 - 0.03 * i, sd * (112 + 5.2 * i) * RAD, 4.4, B) : bodyFrame(0.2 - 0.026 * i, sd * (132 + 4.5 * i) * RAD, 4.6, B), d = sub(tip.p, f.p), L = Math.hypot(d[0], d[1], d[2]);
        if (BUD) for (let row = 0; row < 2; row++) { const u0 = row ? 0.2 : -0.04, Lc = L * (row ? 0.3 : 0.34) * (0.82 + 0.36 * r()), pp = [f.p[0] + d[0] * u0 + f.n[0] * 0.5, f.p[1] + d[1] * u0 + f.n[1] * 0.5, f.p[2] + d[2] * u0 + f.n[2] * 0.5];   // the middle of the wing: longer coverts of uneven length lying diagonally back over the roots of the flight feathers, between shoulder and tip
          add(bone, {p: pp, n: f.n, t: norm(d)}, 9.5 + 1.5 * r(), Lc, 'covert', Object.assign({anchor: 0.06, bias: 4.6 + i * 0.2 - row * 0.25, lift: 0.03, fl: 0.3, br: 0.2}, open(0.03 + i * 0.056, 0.24 + 0.1 * row, 0.02 + i * 0.04, 1.2 - row * 0.3), {sl: 17 + 4 * r(), sw: 12})); }
        add(bone, {p: f.p, n: f.n, t: norm(d)}, BUD ? 11.5 : 8, L, 'second', Object.assign({anchor: 0.04, bias: 4 + i * 0.2, lift: 0, fl: 0.2, fan: sd * (i - 1) * 0.3, two: 1}, open(0.03 + i * 0.056, 0.4, 0.02 + i * 0.04, 0.6 - i * 0.08), {sl: 42 + i * 0.6, sw: 16}));
      }
      for (let i = 0; i < 10; i++) {                              // primaries, their tips crossing over the base of the tail
        const f = bodyFrame(0.44 - 0.024 * i, sd * (140 + 3.4 * i) * RAD, 4.8, B), tip = G && G.tou ? bodyPos(-0.06 + 0.022 * i, sd * 168 * RAD, 4.6 + i * 0.3, B) : G && G.ag ? bodyPos(-0.4 + 0.036 * i, sd * 172 * RAD, 5 + i * 0.7, B) : TOO ? bodyPos(-0.8 + 0.05 * i, sd * 172 * RAD, 5 + i * 0.8, B) : bodyPos(-0.46 + 0.04 * i, sd * 173 * RAD, 5 + i * 0.8, B), d = sub(tip, f.p), L = Math.hypot(d[0], d[1], d[2]);
        add(bone, {p: f.p, n: f.n, t: norm(d)}, G && G.tou ? 9.5 : TOO ? 8.4 : 6.6, L, 'prim', Object.assign({anchor: 0.04, bias: 5 + i * 0.2, lift: 0, fl: 0.15, fan: sd * (i + 1) * 0.6, two: 1}, open(0.58 + i * 0.044, 0.42 - i * 0.03, 0.4 + i * 0.125, -0.2 - i * 0.1), {sl: 54 - i * 1.2, sw: 14.5}));
      }
    }
    // tail: long feathers from the rump, the middle pair longest
    const TD = norm(G && G.td || [0, -0.8 - (G && G.tailDn || 0), -0.6]), TN = G && G.td ? norm(cross(TD, [1, 0, 0])) : [0, -0.6, 0.8], rump = bodyPos(0.04, PI, -5, B);
    for (const [ix, len, bx] of G ? G.tail : TOO ? [[0.3, 86, 1], [-0.3, 86, -1], [1, 84, 3.2], [-1, 84, -3.2], [2, 81, 5.4], [-2, 81, -5.4], [3, 77, 7.4], [-3, 77, -7.4]] : JAY ? [[0.3, 76, 0.9], [-0.3, 76, -0.9], [1, 74, 2.8], [-1, 74, -2.8], [2, 70, 4.8], [-2, 70, -4.8], [3, 64, 6.6], [-3, 64, -6.6]] : [[0.3, 82, 0.8], [-0.3, 80, -0.8], [1, 63, 2.6], [-1, 63, -2.6], [2, 50, 4.4], [-2, 50, -4.4], [3, 38, 6], [-3, 38, -6]]) {
      const a = ix * 3.2 * RAD, d = norm([TD[0] + Math.sin(a), TD[1], TD[2]]), roof = G && G.ag ? Math.sign(ix) * Math.min(3, Math.abs(ix) + 0.4) * 0.24 : 0;   // an African grey folds its short tail like a roof, so from the side it shows as a broad red block
      add(BONE.tail, {p: [rump[0] + bx * (roof ? 0.8 : 1), rump[1] + 3 - Math.abs(ix) * (roof ? 1.5 : 0.6), rump[2] + 2 - Math.abs(ix) * 0.4], n: roof ? norm([Math.sin(roof), TN[1] * Math.cos(roof), TN[2] * Math.cos(roof)]) : G && G.tailV ? (k => norm([TN[0] * Math.cos(k) + Math.sign(ix) * Math.sin(k), TN[1] * Math.cos(k), TN[2] * Math.cos(k)]))(G.tailV * RAD) : TN, t: d}, G ? G.tailW : TOO ? 17 : JAY ? 10.5 : 7, len * TL, JAY && Math.abs(ix) < 1 ? 'tailM' : 'tail', {anchor: 0.03, lift: 0, fl: 0, fan: ix, two: 1, lag: 0.35 + 0.65 * len / 82, bias: -Math.abs(ix) * 0.6, v: Math.abs(Math.round(ix)) % V});
    }
    if (G && G.ag) for (let i = 0; i < 9; i++) { const x = (i - 4) * 2.2, f = bodyFrame(0.02 + 0.01 * (i % 3), PI - x / 14, -1, B); add(BONE.tail, {p: [x, rump[1] - 4 - Math.abs(x) * 0.25, rump[2] + 4], n: [0, -0.6, 0.8], t: norm([x * 0.02, -0.7, -0.7])}, 11, 26 * TL, 'red', {anchor: 0.05, lift: 0.1, fl: 0.3, lag: 0.3, bias: -4, v: i % V}); }   // the scarlet feathers under the tail
    // neck: a sleeve of feathers from inside the back of the head down to the shoulders. Its top matches the head and its foot
    // matches the back, so the nape is one line from crown to back; it follows the head part-way when the head moves.
    const NK = (y, lo) => { const q = clamp((106 - y) / 36, 0, 1), cz = lerp(13.2, 0.8, q), xr = NKW * lerp(11.5, 20.6, Math.pow(q, 0.75)), zb = NKW * lerp(12.5, 19.4, Math.pow(q, 0.75)) * (G && G.tou ? 1 + 0.62 * Math.pow(1 - q, 0.7) : 1), zf = NKW * lerp(9, 14, q), cl = Math.cos(lo); return [Math.sin(lo) * xr, y, cz + cl * (cl > 0 ? zf : zb)]; };
    // its rows slope: higher at the back than at the sides, steeply near the head and levelling out at the shoulders, so the head's
    // diagonal barring carries on down the neck and turns level only where it meets the back
    const SP = (y0, lo) => { const s = 0.85 * Math.pow(clamp((y0 - 70) / 36, 0, 1), 1.2); return NK(y0 - s * (NK(y0, lo)[2] - 8), lo); };
    for (let y = 106, row = 0; y > 65.5; row++) {
      const q0 = (106 - y) / 36, small = q0 < 0.5, l = lerp(4.2, 5.4, Math.min(1, q0 * 2)) + (small ? 0 : 6 * (q0 - 0.5)), w = lerp(6, 6.8, Math.min(1, q0 * 2)) + (small ? 0 : 3 * (q0 - 0.5)), n = Math.round(2 * PI * lerp(17, 22, q0) / (w * 0.46)), o0 = r() * 6.28;
      for (let i = 0; i < n; i++) {
        const TZ = G && G.tou ? zone(i, n, bsolve(a => TBIB(SP(y, a))), r() - 0.5) : null, lo = TZ ? TZ[0] : o0 + (i + (r() - 0.5) * 0.3) * 2 * PI / n, cl = Math.cos(lo), y0 = y + (r() - 0.5) * (0.2 + 3.2 * sstep(0.7, 1, q0)), P0 = SP(y0, lo), yy = P0[1]; if (yy > 108 || (G && G.tou && ((yy > 95 && cl < 0.4) || G.head([P0[0], yy - 97.5 + 2.5, P0[2] - 14], r) === 'eye' || G.head([P0[0], yy - 97.5, P0[2] - 14], r) === 'eye'))) continue;   // a toucan's low crown must not have the neck's top standing up behind it: the head curves over into the nape in one long arc (Kyle)
        if (y < 70 && (cl < 0.1 || r() < 0.45)) { r(); continue; }      // the last of the neck feathers thin out raggedly over the top of the breast, so no line shows where one ends and the other begins
        const q = clamp((106 - yy) / 36, 0, 1), rw = norm(sub(SP(y0, lo + 0.04), P0)), dn = sub(SP(y0 - 1, lo), P0), dr = dn[0] * rw[0] + dn[1] * rw[1] + dn[2] * rw[2], t = norm([dn[0] - dr * rw[0], dn[1] - dr * rw[1], dn[2] - dr * rw[2]]);
        let nn = norm(cross(rw, t)); if (nn[0] * P0[0] + nn[2] * (P0[2] - 8) < 0) nn = [-nn[0], -nn[1], -nn[2]];
        const edge = lerp(0.55, -0.15, sstep(0.42, 0.95, q)) + 0.06 * noise(yy * 0.9, 5);                       // the blue of the breast rises in a wedge toward the cheek
        const nm = TZ ? (TZ[1] ? 'face' : 'body') : G ? G.neck(yy, cl, r, P0) : JAY ? (jb => jb === 0 ? 'black' : jb < 0 ? (cl > -0.4 ? 'face' : 'body') : r() < sstep(-0.3, 0.2, cl) ? 'belly' : 'mantle')(jband(yy, P0[2], P0[0])) : cl > edge ? 'body' : r() > (q - 0.6) * 2.6 ? (q < 0.8 ? 'hbar' : 'bar') : 'scallop';
        add(BONE.neck, {p: P0, n: nn, t}, nm === 'scallop' ? w * 1.05 : w, nm === 'scallop' ? l * 1.25 : l, nm, {lift: nm === 'hbar' ? 0.03 : 0.08, fl: nm === 'hbar' ? 0.45 : 0.8, thin: nm === 'hbar' ? 1 : 0, anchor: nm === 'hbar' ? 0.36 : 0.22, bias: nm === 'body' ? -1 : 0, sk: sstep(70, 102, yy)});
        if (nm === 'hbar' && i % 2 === 0) add(BONE.neck, {p: [P0[0] - nn[0] * 1.3, P0[1] - nn[1] * 1.3, P0[2] - nn[2] * 1.3], n: nn, t}, 8, 8, 'faceU', {kind: 1, anchor: 0.5, lift: 0, fl: 0.7, bias: -2.5, sk: sstep(70, 102, yy)});   // a pale underlayer, so the stretched neck never shows through
      }
      y -= l * 0.42;
    }
    if (G && G.tou) {                                           // the bib's edge itself (Kyle: "very crisp"): feathers cannot make a hard line, so a close chain of smooth dabs runs along it, white just inside and black just outside
      const R = 2.6, chain = pts => { for (let i = 0; i < pts.length; i++) { const q = pts[i], a = pts[Math.max(0, i - 1)].p, b = pts[Math.min(pts.length - 1, i + 1)].p, tn = norm(sub(b, a)); let sd = norm(cross(q.n, tn)); if (TBIB([q.p[0] + sd[0] * 2, q.p[1] + sd[1] * 2, q.p[2] + sd[2] * 2]) > TBIB([q.p[0] - sd[0] * 2, q.p[1] - sd[1] * 2, q.p[2] - sd[2] * 2])) sd = [-sd[0], -sd[1], -sd[2]];
        for (const [k, mat, bias] of [[-1.5, 'edgeW', 5], [2.5, 'edgeK', 5.5], [1, 'edgeK', 6]]) add(q.bone, {p: [q.p[0] + sd[0] * R * k, q.p[1] + sd[1] * R * k, q.p[2] + sd[2] * R * k], n: q.n, t: tn}, R * (k < 0 ? 3.4 : 2), R * (k < 0 ? 3.4 : 2), mat, {kind: 1, anchor: 0.5, lift: 0, fl: 0, bias, sk: q.sk || 0}); } };
      for (const sg of [1, -1]) { const pts = []; for (let y = 93; y > 66.5; y -= 0.6) { const lb = bsolve(a => TBIB(SP(y, a))); if (lb < 0.05) continue; const lo = sg * lb, P0 = SP(y, lo), rw = norm(sub(SP(y, lo + 0.04), P0)), dn = norm(sub(SP(y - 1, lo), P0)); let nn = norm(cross(rw, dn)); if (nn[0] * P0[0] + nn[2] * (P0[2] - 8) < 0) nn = [-nn[0], -nn[1], -nn[2]]; pts.push({p: [P0[0] + nn[0] * 1.2, P0[1] + nn[1] * 1.2, P0[2] + nn[2] * 1.2], n: nn, bone: BONE.neck, sk: sstep(70, 102, P0[1])}); } chain(pts); }
      const raw = []; for (let t = 0.95; t > 0.4; t -= 0.004) { const lb = bsolve(a => TBIB(bodyFrame(t, a, 0, B).p)); if (lb < 0.02) { if (raw.length) { raw.push([t, 0]); break; } continue; } raw.push([t, lb]); }
      const line = raw.concat(raw.slice(0, -1).reverse().map(q => [q[0], -q[1]])), pts = []; let acc = 0, prev = null;
      for (let i = 0; i + 1 < line.length; i++) for (let k = 0; k < 8; k++) { const u = k / 8, t = lerp(line[i][0], line[i + 1][0], u), ph = lerp(line[i][1], line[i + 1][1], u), f = bodyFrame(t, ph, 1.2, B); if (prev) acc += Math.hypot(f.p[0] - prev[0], f.p[1] - prev[1], f.p[2] - prev[2]); prev = f.p; if (acc >= 1.1 || !pts.length) { acc = 0; pts.push({p: f.p, n: f.n, bone: 0}); } }
      chain(pts);
    }
    // depth in a budgie's face (Kyle, 2026-12-05): the cheeks turn from the light toward the sides, the beak sits in a soft hollow, and the chin under it is in its shadow
    const faceAO = p => { const ax = Math.abs(p[0]), side = sstep(8.5, 13.5, ax) * sstep(-14, 2, p[2]), sock = Math.exp(-Math.pow((ax - 5.2) / 2.4, 2)) * sstep(-11, -7, p[1]) * sstep(3, -1, p[1]) * sstep(7, 11, p[2]), chin = Math.exp(-ax * ax / 40) * sstep(-8, -11, p[1]) * sstep(-19, -13, p[1]) * sstep(5, 10, p[2]); return 1 - 0.12 * side - 0.14 * sock - 0.2 * chin; };
    // head: rings of small feathers spreading back from the beak, so the barring falls into lines the way it does on a real bird
    let ring = 0; const CK = TIEL ? 1.3 : 1 + 0.4 * CAP;
    for (let th = 9 * RAD; th < 174 * RAD; ring++) {
      const l0 = G && G.tou ? 2.9 : G && G.ag ? (th < 0.5 ? 2.9 : 3.2) : th < 0.5 ? 3.9 : 4.4, n = Math.max(6, Math.round(2 * PI * Math.sin(th) * 17.2 / (l0 * 0.5))), o0 = r() * 6.28;
      for (let i = 0; i < n; i++) {
        const ps = o0 + (i + (r() - 0.5) * 0.35) * 2 * PI / n, cp = Math.cos(ps), tj = th + (r() - 0.5) * 0.008 + 0.03 * noise(ps * 4.3 + ring * 1.7, ring * 0.37) * sstep(0.9, 1.15, th), deg = tj / RAD;
        const lim = barLim(cp, ps);
        const f = headFrame(tj, ps, 0); if (f.p[1] < -18.5 && f.p[2] < 3) continue;              // buried in the neck
        if (G && G.wide) { const hd = headDir(tj, ps); if (hd[2] > 0.1 && hd[1] < YR + 0.012 && hd[1] > YR - 0.13) continue; }
        else if (G && G.ag) { if (AGP(deg, ps / RAD) < 1 || (Math.abs(f.p[0]) < 6.6 && f.p[1] > -17 && f.p[1] < 8.2 && f.p[2] > 9)) continue; }   // an African grey's bare face and bill
        else if (G && G.tou) { if (Math.abs(f.p[0]) < 6.6 && f.p[1] > -13.4 && f.p[1] < 12.6 && f.p[2] > 7) continue; }
        else if (G && G.ground) { if (G.ground(f.p)) continue; }
        else if (TOO ? Math.abs(f.p[0]) < 5.2 && f.p[1] > -14 && f.p[1] < 1.5 && f.p[2] > 9 : Math.abs(f.p[0]) < 4.4 * BKX && f.p[1] > BCY - (G && G.cone ? 5.2 : 9.6) * BK && f.p[1] < BCY + 0.5 * BK && f.p[2] > 8) continue;      // the beak's own ground: no feathers across it or in the mouth
        let mat = 'face', l = l0, w = l0 * 0.86;
        if (deg > lim) { if (cp < -0.8) { mat = 'face'; l = 6; w = 5; } else mat = 'bar'; }
        const ap = Math.abs(((ps % (2 * PI)) + 3 * PI) % (2 * PI) - PI) / RAD;                 // 0 = up ... 180 = down
        const cd = TIEL ? Math.hypot((deg - 64) / 15, (ap - 94) * Math.sin(tj) / 17) : Math.hypot((deg - 62) / (9 * CK), (ap - 124) * Math.sin(tj) / (13 * CK));
        if (cd < 1 && (deg < lim + 4 || TIEL) && !JAY && !G) { mat = 'cheek'; l = 5.2; w = 4; }
        if (mat === 'bar') continue;
        if (G) mat = G.head(G.tou || G.crisp ? [f.p[0] + f.t[0] * 1.2, f.p[1] + f.t[1] * 1.2, f.p[2] + f.t[2] * 1.2] : f.p, r);   // a toucan's colours meet on crisp lines (Kyle): each feather takes the colour of the spot its visible half covers
        if (JAY) { const jb = jband(f.p[1] + HC[1], f.p[2] + HC[2], f.p[0]); if (jb === 0 || (deg < 15 && cp > 0) || (Math.abs(ap - 76) * Math.sin(tj) < 2.6 && deg > 15 && deg < 96)) mat = 'black'; else if (jb > 0) mat = 'belly'; }   // black at the base of the bill, a black border round the white face, and a thin line back from the eye                                 // the barred feathers are laid in their own rows below
        const hd0 = headDir(tj, ps), cw = CAP * capW(hd0), top = sstep(0.15, 0.5, hd0[1]); add(1, f, w * (1 + 0.6 * cw), l * (1 + 0.45 * cw), mat, {lift: (mat === 'body' ? 0.12 : 0.07) - 0.035 * top, fl: lerp(0.75, 0.36, top), th: mat === 'face' && cp < -0.5 && deg > 45 ? 1 : 0, ao: (cp < -0.75 && deg > 64 ? 0.92 : 1) * (BUD ? faceAO(f.p) : 1)});
      }
      th += l0 * 0.43 / 17.2;
    }
    // the barring: rows of feathers ringing a line that runs from the forehead back and down through the neck, so the bars cross the crown
    // and sweep diagonally down and back over the side of the head, as on a real budgie, and flatten out toward the nape
    const TILT = lerp(9, 32, sstep(0.05, 0.45, clamp(spec.barStart, 0, 1))) * RAD, P2 = [0, Math.sin(TILT), Math.cos(TILT)], U2 = [0, Math.cos(TILT), -Math.sin(TILT)];
    const tilted = (t2, s2) => { const ct = Math.cos(t2), st = Math.sin(t2), d = [st * Math.sin(s2), P2[1] * ct + st * Math.cos(s2) * U2[1], P2[2] * ct + st * Math.cos(s2) * U2[2]]; return [Math.acos(clamp(-0.12 * d[1] + 0.9928 * d[2], -1, 1)), Math.atan2(d[0], 0.9928 * d[1] + 0.12 * d[2])]; };
    for (let t2 = 4 * RAD, row = 0; t2 < 177 * RAD; row++) {
      const l0 = 3.7, n = Math.max(6, Math.round(2 * PI * Math.sin(t2) * 17.2 / (l0 * 0.5))), o0 = r() * 6.28;
      for (let i = 0; i < n; i++) {
        const s2 = o0 + (i + (r() - 0.5) * 0.2) * 2 * PI / n, tj = t2 + (r() - 0.5) * 0.004 + 0.022 * noise(s2 * 3.1 + row * 1.7, row * 0.37), [th, ps] = tilted(tj, s2), deg = th / RAD, cp = Math.cos(ps);
        const lim = barLim(cp, ps);
        if (deg <= lim || cp < -0.8) continue;
        const ap = Math.abs(((ps % (2 * PI)) + 3 * PI) % (2 * PI) - PI) / RAD; if (Math.hypot((deg - 62) / (9 * CK), (ap - 124) * Math.sin(th) / (13 * CK)) < 1 && deg < lim + 4) continue;
        const f = headFrame(th, ps, 0); if (f.p[1] < -18.5 && f.p[2] < 3) continue;
        if (f.p[2] < 3 && r() < 0.5 * sstep(-13, -18.5, f.p[1])) continue;      // the hood thins out into the neck feathers rather than ending at an edge
        const a = tilted(tj - 0.03, s2), b = tilted(tj + 0.03, s2), d = sub(headPt(b[0], b[1], 0), headPt(a[0], a[1], 0)), dn = d[0] * f.n[0] + d[1] * f.n[1] + d[2] * f.n[2];
        f.t = norm([d[0] - dn * f.n[0], d[1] - dn * f.n[1], d[2] - dn * f.n[2]]);
        if (f.p[1] < BCY + (BUD ? 5.2 : 7.4) * BK && Math.abs(f.p[0]) < (BUD ? 5.4 : 7) * BKX && f.p[2] > 8) continue;                         // nothing across the cere
        const cw = CAP * capW(headDir(th, ps)); add(1, f, l0 * 1.6 * (1 + 0.35 * cw), l0 * 0.95 * (1 + 0.5 * cw), JAY ? (jband(f.p[1] + HC[1], f.p[2] + HC[2], f.p[0]) === 0 ? 'black' : 'hbar') : r() < 0.03 ? 'face' : 'hbar', {lift: 0.03, fl: 0.45, thin: 1, anchor: 0.36});
      }
      t2 += l0 * 0.43 / 17.2;
    }
    for (let th = 14 * RAD; th < 176 * RAD; th += 0.2) for (let i = 0, n = Math.max(5, Math.round(2 * PI * Math.sin(th) * 17 / 3.6)); i < n; i++) {
      const ps = (i + 0.5 * (Math.round(th * 5) % 2)) * 2 * PI / n, cp = Math.cos(ps), f = headFrame(th, ps, -1.3);
      if (f.p[1] < -18.5 && f.p[2] < 3) continue;
      if (G && G.wide) { const hd = headDir(th, ps); if (hd[2] > 0.1 && hd[1] < YR + 0.012 && hd[1] > YR - 0.13) continue; }
      const blue = JAY && th / RAD > barLim(cp, ps); add(1, f, 8, 8, G ? G.head(f.p, () => 0.9) + 'U' : blue ? 'bodyU' : 'faceU', {kind: 1, anchor: 0.5, lift: 0, fl: 0.7, bias: -2.5, hu: 1});
    }
    if (TOO) {                                                    // a cockatoo's crest: long narrow yellow plumes rooted from the forehead to the crown. Each is three lengths, every one bent a little further
      // than the last, so a plume lies back along the head with its tip curling up and forward, and the whole crest opens into a forward-curling fan when the bird is keen
      for (let i = 0; i < 30; i++) { const u = (i + r()) / 30, ps = (r() - 0.5) * 1.1, f = headFrame((22 + 34 * u) * RAD, ps, 0.5); add(1, f, 6, lerp(9, 16, u), 'crestW', {lift: 0.1, fl: 0.2, cr: 0.2 + 0.3 * u, anchor: 0.05, bias: 0.4 + 3 * u}); }   // white feathers of the forehead lie over the roots of the plumes
      const NP = 15; for (let i = 0; i < NP; i++) {
        const u = i / (NP - 1), ps = ((i * 7) % 5 - 2) * 0.13 + (r() - 0.5) * 0.08, f = headFrame((40 + 46 * u) * RAD, ps, 0.6), L = lerp(26, 42, sstep(0, 0.5, u)) * (1 - 0.2 * Math.abs(ps) / 0.3) * (0.94 + 0.12 * r()); f.t = norm([f.t[0] + ps * 2.4, f.t[1], f.t[2]]); const sgl = L / 3, ph = r() * 6.283, cr = 0.75 + 0.55 * sstep(0, 0.6, u);
        const cu = 0.5 + 0.1 * u + 0.06 * (r() - 0.5), k = sstep(0.1, 0.85, u), jt = 0.04 * (r() - 0.5), ra = [lerp(6, 34, k) * RAD + jt, lerp(10, 66, k) * RAD + jt, lerp(16, 104, k) * RAD + jt];   // at rest, each length's angle up from straight back
        for (let k = 0; k < 3; k++) add(1, f, 9 - 0.5 * k, sgl * 1.3, 'crest' + k, {lift: 0.05, fl: 0.15, cr, ph, seg: k, sgl, curl: cu, ra, u, anchor: 0.06, bias: 0.6 + 2.5 * u + 0.25 * k, v: i % V});
      }
    }
    if (TIEL) {                                                   // a cockatiel's crest: a few fine plumes rooted on the crown, sweeping up and back with their tips tilting forward; yellow at the root, grey at the tip
      for (let i = 0; i < 14; i++) { const u = (i + r()) / 14, f = headFrame((40 + 30 * u) * RAD, (r() - 0.5) * 0.8, 0.5); add(1, f, 4.6, lerp(7, 11, u), 'crestW', {lift: 0.14, fl: 0.2, cr: 0.3 + 0.3 * u, anchor: 0.05, bias: 0.4 + u}); }
      const NP = 11; for (let i = 0; i < NP; i++) {
        const u = i / (NP - 1), ps = ((i * 7) % 5 - 2) * 0.07 + (r() - 0.5) * 0.06, f = headFrame((46 + 30 * u) * RAD, ps, 0.6), L = lerp(20, 36, sstep(0, 0.7, u)) * (0.92 + 0.16 * r()), sgl = L / 3, ph = r() * 6.283, cr = 0.6 + 0.6 * sstep(0, 0.6, u);
        for (let k = 0; k < 3; k++) add(1, f, 4.4 - 0.7 * k, sgl * 1.3, 'crest' + k, {lift: 0.22, fl: 0.15, cr, ph, seg: k, sgl, curl: 0.3 + 0.1 * u + 0.06 * (r() - 0.5), anchor: 0.06, bias: 0.6 + 2.5 * u + 0.25 * k, v: i % V});
      }
    }
    if (JAY) for (let i = 0; i < 64; i++) {                       // the crest: long feathers rooted on the crown and lying back to a point; they stand up when the bird is keen
      const u = (i + r()) / 64, ps = (r() - 0.5) * 1.3, th = (50 + 76 * u) * RAD, f = headFrame(th, ps, 0.4), side = 1 - 0.5 * Math.abs(ps) / 0.65;
      add(1, f, 6.2, lerp(8, 27, sstep(0, 0.75, u)) * side, 'crest', {lift: 0.1, fl: 0.25, cr: 0.35 + 0.65 * sstep(0.1, 0.8, u), anchor: 0.05, bias: 0.4 + 2.5 * u});
    }
    if (BUD) for (let k = 0; k < 16; k++) { const ps = PI + (r() * 2 - 1) * 46 * RAD, f = headFrame((63 + 6 * r()) * RAD, ps, 0.4); if (f.p[1] < -18.5 && f.p[2] < 3) continue; add(1, f, 2.6 + 1.1 * r(), 4 + 2.2 * r(), 'face', {lift: 0.06, fl: 0.7, bias: 0.6, anchor: 0.25}); }   // a few longer white feather tips break the lower edge of the mask
    for (const sgn of [1, -1]) for (const [dp, dth] of BUD ? [[12, 52], [35, 54], [57, 59]] : [[12, 56], [35, 58], [56, 62]]) {       // the six throat spots
      const f = headFrame(dth * RAD, PI + sgn * dp * RAD, 1.2); add(1, f, 5.6 * (1 + 0.5 * CAP), 6 * (1 + 0.5 * CAP), 'spot', {kind: 1, anchor: 0.5, lift: 0, fl: 0.6, bias: 1.2, a: JAY || TOO || TIEL || G ? 0 : clamp(spec.markAmt * 4, 0, 1), th: 1});
    }
    AGS = G && G.ag ? [agSkin(1), agSkin(-1)] : null; if (AGS) for (const sgn of [1, -1]) add(1, headFrame(57 * RAD, sgn * 72 * RAD, 1.5), 1, 1, 'spot', {kind: 5, bias: 2.2, lift: 0, fl: 0.4, side: sgn});   // an African grey's bare face, drawn just before the eye on each side
    for (const sgn of [1, -1]) { const e = BUD ? headFrame(72 * RAD, sgn * 76 * RAD, 0.8) : headFrame((G && G.tou ? 72 : 57) * RAD, sgn * (G && G.tou ? 86 : 72) * RAD, 1.5); add(1, e, 1, 1, 'spot', {kind: 2, bias: 2.5, lift: 0, fl: 0.4, side: sgn}); }
    if (BUD && !BEAKV) for (const sd of [1, -1]) for (let k = 0; k < 9; k++) { const u = k / 8, f = headFrame((15 + 15 * u + 3 * r()) * RAD, sd * (112 + 40 * u + 10 * (r() - 0.5)) * RAD, 0.9 - 0.4 * u); f.t = norm([sd * 0.25, -1, 0.15]); add(1, f, 4.6 + r(), 5.2 + r(), 'face', {lift: 0.05, fl: 0.4, thin: 1, anchor: 0.3, bias: 9.5}); }   // the face feathers puff over the sides of a budgie's beak (Kyle)
    add(1, {p: [0, -5, 16.5], n: [0, 0, 1], t: [0, -1, 0]}, 1, 1, 'spot', {kind: 3, bias: G && G.tou ? 15 : 7, lift: 0, fl: 0, two: 1});
    if (wearOf(spec.wear)) { const bs = new Set(wearOf(spec.wear).map(q => q.bone ?? 1)); for (const wb of bs) for (const fr of [0, 1]) add(wb, wb === 1 ? {p: [0, 14, -1], n: [0, 1, 0], t: [0, 0, 1]} : bodyFrame(0.86, 0, 2, 0.5), 1, 1, 'spot', {kind: 4, bias: fr ? (wb === 1 ? 30 : 60) : -22, lift: 0, fl: 0, two: 1, wf: fr, wb}); }   // something worn on the head: its far side is drawn before the head's feathers and its near side after them     // the beak, drawn as one smooth piece
    // the back of the head is skin, not a shell: feathers low on the nape follow the head only part-way, so the neck bends and stretches
    for (const f of list) if (f.bone === 1 && (f.kind === 0 || f.hu)) {
      const pale = !!G || f.m === MATS.face || f.m === MATS.faceU || f.m === MATS.cheek, w = lerp(1, sstep(74, 102, f.y * HS + HC[1]), pale ? sstep(-3, -10, f.z) : sstep(3, -7, f.z));   // the face itself stays in one piece
      if (w < 0.995) { f.x = f.x * HS + HC[0]; f.y = f.y * HS + HC[1]; f.z = f.z * HS + HC[2]; f.w *= HS; f.l *= HS; f.sk = w; f.skh = 1; }
    }
    for (const f of list) if (f.bone === 1 || f.skh) f.hd = 1;
    for (const f of list) if (f.bone === 1 && !f.skh && !f.kind) f.fh = sstep(2, 8, f.y) * sstep(-3, 6, f.z) * (1 - sstep(7, 13, Math.abs(f.x)));   // the forehead and front of the crown
    for (const f of list) if ((f.bone === 1 || f.bone === 2) && !f.skh) { f.x *= HS; f.y *= HS; f.z *= HS; f.w *= HS; f.l *= HS; }
    S = list; NS = S.length; order = new Uint16Array(NS); depth = new Float32Array(NS); scr = new Float32Array(NS * 8); lens = new Float32Array(NS); wids = new Float32Array(NS); pzs = new Float32Array(NS).fill(1);
  }

  // ----- pose: a set of springs, so every change of mind turns into a smooth movement -----
  const ch = {};
  const sp = (n, w, z, x) => { ch[n] = {x: x || 0, v: 0, t: x || 0, w, z}; };
  sp('perch', 9, 0.9); sp('byaw', 4.2, 0.95, -18); sp('bpitch', 6.5, 0.85); sp('broll', 7, 0.85); sp('by', 9.5, 0.8);
  sp('hyaw', 21, 0.88); sp('hpitch', 20, 0.88); sp('hroll', 17, 0.85); sp('hx', 15, 0.75); sp('hy', 15, 0.7); sp('hz', 14, 0.8);
  sp('jaw', 42, 1); sp('lid', 55, 1, 1); sp('fluff', 3.2, 1, 1); sp('ruffle', 9, 1); sp('throat', 30, 0.9);
  sp('tpitch', 10, 0.42); sp('tyaw', 10, 0.4); sp('tfan', 8, 0.8); sp('wingR', 6.5, 0.85); sp('wingL', 6.5, 0.85); sp('spR', 5.2, 0.88); sp('spL', 5.2, 0.88); sp('dim', 1.4, 1, 1); sp('angle', 5, 1); sp('bx', 8, 0.85); sp('crest', 4.5, 1); sp('fore', 7, 0.8); sp('zoom', 1.5, 1);
  let singFn = null, singNow = 0, singX = null, singTilt = 0, stg = {lift: 0, wings: 0, bow: 0, chest: 0};   // stg: a stage pose that a song's sheet holds (an opera singer's raised head, filled chest, opened wings, bow)                                // a song's own singing level for this bird (0 to 1), when it performs with its everyday moves
  let held = false, T = 0, asleep = true, getEnv = () => 0, lively = 1, branchAngle = 0;
  const TOUCH_YAW = 85, TOUCH_PITCH = 40;
  const gaze = {yaw: 0, pitch: 0, roll: 0, ext: 0};
  const post = {byaw: 0, bpitch: 0, broll: 0, by: 0, hy: 0}; let nextPost = 3, nextMicro = 2.5, freezeUntil = 0, micro = null, bphase = 0, gq = [], calm = 1; let baseYaw = -18, nextLook = 0, looks = 0, stillUntil = 0, sleekUntil = 0, nextBlink = 2, blinkUntil = 0, nextIdle = 4, fluffHold = 0, fluffHoldUntil = 0, act = null, queue = [], sleepSide = 1, breath = 0, lastAct = '';
  let musicMode = null;                                         // what the music playing asks of the eyes: 'intense' keeps them wide open, 'calm' lets them drift half shut
  const feet = [{u: -11, from: 0, to: 0, p: 1, lift: 0, flex: 1, grip: 1, tk: 0, tkT: 0, tap: 0}, {u: 11, from: 0, to: 0, p: 1, lift: 0, flex: 1, grip: 1, tk: 0, tkT: 0, tap: 0}];
  const FAST = {byaw: 0, broll: 0, hyaw: 0, hroll: 0, tyaw: 0, bx: 0};   // quick shakes and wags, added straight onto the pose (the springs would swallow anything this fast)
  let foreUntil = 0;
  let tlag = 0, tailBend = 0, mood = 'relaxed', moodUntil = 8, moodAt = 0, sleptAt = 0, heard = 0, heardAt = -99, tuckSide = 0;
  let overlay = false, slotI = 0, slotN = 1, home = 0, peers = null;        // a companion is drawn on its own clear layer over the first bird's picture; each bird has its own stretch of branch
  let near = 0, drift = false, zoomT = 0, nextDrift = 12;      // how close the bird is to the camera: 0 is the whole bird, 1 is head and shoulders filling the view
  let roam = 34;
  // Quick style (Kyle's video of a lively budgie that Queeny watched closely, 2026-12-06): the head snaps to a new spot in about a tenth of a second,
  // stops dead for a third of a second or so, then snaps again, about three times a second; now and then it ducks right down or stretches up tall,
  // the body leans with it, and the bird is filmed close up so it fills the screen
  // How lively each kind of bird is by nature, with a budgie as the yardstick, and how much of the quick, darting style it has. Small finches
  // and parakeets snap about; big parrots move with weight; a potoo hardly moves at all. The Liveliness slider and the Quick switch are the
  // owner's say on top of this: [pace, quickness].
  const PACE = {budgie: [1, 1], canary: [1.2, 1], love: [1.05, 0.9], caique: [1.15, 0.8], lori: [1.1, 0.85], conure: [1, 0.8], jay: [1, 0.85], tiel: [0.9, 0.75], too: [0.8, 0.4], agrey: [0.75, 0.45], toucan: [0.7, 0.35], macaw: [0.65, 0.3], potoo: [0.3, 0]};
  // What each kind of bird does with its time, with a budgie as the yardstick: how much more or less often it picks each move (acts) and
  // falls into each mood (moods). 0 means never on its own (the Moves buttons still work). A cockatiel bobs and preens and is sociable; a macaw
  // is heavy and deliberate, stretching and opening its wings rather than pattering about; a potoo sits frozen like a broken branch, drowsy
  // most of the time, and its one big move is the slow wide gape.
  const HABITS = {
    tiel: {acts: {bob: 1.6, preen: 1.3, stretch: 1.2, shuffle: 0.7, tailwag: 0.7}, moods: {social: 1.4, playful: 0.8}},
    macaw: {acts: {shuffle: 0.4, tailwag: 0.3, bob: 0.6, shake: 0.7, fly: 0.5, preen: 1.4, stretch: 1.5, spread: 1.8, yawn: 1.3, peer: 1.2}, moods: {playful: 0.6, relaxed: 1.3, curious: 1.2}},
    potoo: {acts: {shuffle: 0, bob: 0, tailwag: 0, fly: 0, spread: 0, grind: 0, shake: 0.2, preen: 0.2, stretch: 0.3, turn: 0.3, yawn: 3}, moods: {playful: 0, social: 0.2, grooming: 0.2, curious: 0.5, relaxed: 2, sleepy: 2.5}}
  };
  const habit = (kind, k) => { const h = HABITS[spec.type], v = h && h[kind][k]; return v == null ? 1 : v; };
  const REST = 1.25;   // every pause between unprompted moves is a quarter longer (Kyle, 2026-12-09: how fast she moves is right, how often was about 25% too much)
  let backHook = null;
  let livelyU = 1, qS = 1, qHi = false, quickU = null;   // quickU: your own quickness (0 to 1), or null to go by the kind of bird      // the slider's own value; this kind's quickness (0 to 1); whether the full quick style applies (darting looks, no idle sway)
  function pace() { const p = PACE[spec.type] || PACE.budgie; lively = clamp(livelyU * p[0], 0.2, 2.2); qS = quickU == null ? (spec.quick != null && spec.quick !== '' && isFinite(+spec.quick) ? clamp(+spec.quick, 0, 1) : p[1]) : quickU;   // spec.quick: this bird's own default quickness (More page)
    qHi = quick && qS >= 0.6; }
  let quick = false, qk = null;                                                // how far along the branch the bird may wander

  // Moods: what the bird feels like doing. Each one sets how it carries itself and which movements are likely next,
  // so behaviour comes in runs (a spell of grooming, a nosy spell, a drowsy spell) instead of unrelated clips.
  const MOODS = {
    relaxed: {fl: 0.1, ext: -0.5, look: 0.8, idle: 0.8, micro: 1, crest: 0.25, dur: [12, 28], acts: {fly: 0.35, preen: 3, shuffle: 1.5, tailwag: 1.4, shake: 1.1, stretch: 1, spread: 0.7, yawn: 0.7, peer: 1, turn: 1, bob: 0.3, grind: 0.8}, next: {relaxed: 1.5, curious: 2, grooming: 3, sleepy: 1.7, playful: 1.2}},
    alert: {fl: -0.25, ext: 2.6, look: 1.6, idle: 0.3, micro: 0.4, oneEye: 0.5, dur: [3, 7], acts: {peer: 3, turn: 1.2, shuffle: 1}, next: {curious: 3, relaxed: 2, social: 1.5}},
    curious: {fl: -0.08, ext: 1.4, look: 1.4, idle: 1, micro: 1, oneEye: 0.55, dur: [8, 18], acts: {fly: 0.6, peer: 4, shuffle: 2.5, turn: 2, bob: 1, tailwag: 1, preen: 0.5}, next: {relaxed: 3, playful: 2, social: 1}},
    social: {fl: 0.12, ext: 1, look: 1.2, idle: 1.2, micro: 1, oneEye: 0.5, crest: 1, dur: [9, 20], acts: {bob: 4, peer: 2, shuffle: 2, tailwag: 1.5, turn: 1, preen: 0.6, grind: 0.6}, next: {relaxed: 2.5, playful: 2, curious: 1}},
    playful: {fl: 0, ext: 0.8, look: 1.5, idle: 1.7, micro: 1.3, dur: [8, 16], acts: {fly: 1.1, bob: 3, shuffle: 4, turn: 2.5, tailwag: 2, stretch: 1, peer: 1.5, spread: 0.6, shake: 0.8}, next: {relaxed: 3, curious: 1.5, grooming: 1}},
    grooming: {fl: 0.28, ext: -0.5, look: 0.5, idle: 1.6, micro: 0.7, crest: 0.4, dur: [10, 22], acts: {preen: 8, shake: 1.5, tailwag: 1.2, stretch: 1, spread: 1}, next: {relaxed: 4, sleepy: 1}},
    sleepy: {fl: 0.5, ext: -2, look: 0.3, idle: 0.4, micro: 0.5, lid: 0.42, crest: 0.7, dur: [10, 24], acts: {yawn: 2.5, grind: 3, preen: 1, stretch: 1, shake: 0.5}, next: {relaxed: 3, grooming: 1}}
  };
  const LIVELY_MOODS = {curious: 1, playful: 1, social: 1};
  function pickW(tab, skip, bias) { let tot = 0; const w = k => tab[k] * (bias ? bias(k) : 1); for (const k in tab) if (k !== skip) tot += w(k); let x = rnd() * tot; for (const k in tab) if (k !== skip && (x -= w(k)) <= 0) return k; for (const k in tab) return k; }
  function setMood(m, d) { if (m !== mood) { moodAt = T; tuckSide = rnd() < 0.5 ? 0 : 1; } mood = m; const M = MOODS[m]; moodUntil = T + (d || rr(M.dur[0], M.dur[1])); }
  // Where the head points. A budgie looks in quick darts with the head held dead still between them, and it studies
  // anything interesting with one eye, so many looks turn the head side-on to the viewer instead of facing it.
  const NOLOOK = {fly: 1, preen: 1, shake: 1, tailwag: 1, yawn: 1, grind: 1, stretch: 1, spread: 1};      // moves the bird gives its whole attention to
  function look(big) {
    const prev = {yaw: gaze.yaw, pitch: gaze.pitch, roll: gaze.roll}, wide = big || rnd() < 0.18 * lively, r = rnd(); gq.length = 0;
    if (!big && r < (MOODS[mood].oneEye || 0.3)) { const sd = rnd() < 0.5 ? -1 : 1; gaze.yaw = sd * rr(44, 70); gaze.pitch = rr(-9, 8); gaze.roll = sd * rr(3, 20) * (rnd() < 0.75 ? 1 : -1); }
    else {
      gaze.yaw = clamp((rnd() < 0.3 ? 0 : baseYaw * 0.5) + rr(-1, 1) * (wide ? 66 : 30), -76, 76);
      gaze.pitch = rr(-14, 16) + (rnd() < 0.12 ? rr(14, 28) : 0); gaze.roll = rnd() < 0.35 ? rr(-22, 22) : rr(-6, 6);
    }
    gaze.ext = rr(-1.4, 2.2) + (wide ? 1.2 : 0) - 0.05 * gaze.pitch;
    if (Math.abs(gaze.yaw - baseYaw) > 50) baseYaw = clamp(lerp(baseYaw, gaze.yaw, 0.4), -38, 38);
    looks = looks > 0 ? looks - 1 : (rnd() < 0.28 ? 1 + Math.floor(rnd() * 2) : 0);     // birds often look in quick twos and threes
    nextLook = T + (looks > 0 ? rr(0.22, 0.5) : (rnd() < 0.16 ? rr(3, 6) : rr(0.6, 2.6)) * REST / (lively * MOODS[mood].look));
    if (!big && rnd() < 0.07) { const sd = rnd() < 0.5 ? -1 : 1; gaze.yaw = sd * rr(98, 122); gaze.pitch = rr(4, 14); gaze.roll = sd * rr(0, 8); gaze.ext = rr(-0.5, 0.8); looks = 0; nextLook = T + rr(2.2, 4.5); }   // the long look back over one shoulder, held
    if (quick && !big && rnd() < qS) quickLook();
    const now = {yaw: gaze.yaw, pitch: gaze.pitch, roll: gaze.roll};
    if (!qHi && !looks && rnd() < 0.1 && Math.abs(now.yaw - prev.yaw) > 25) { gq.push({t: T + rr(0.3, 0.45), set: prev}, {t: T + rr(0.75, 0.95), set: now}); nextLook = Math.max(nextLook, T + 1.6); }   // a double take
    else if (!qHi && rnd() < 0.34) gq.push({t: T + rr(0.16, 0.36), d: [rr(-7, 7), rr(-5, 5), rr(-9, 9)]});                 // a small correction just after landing
  }
  function quickLook() {
    const wasFront = Math.abs(gaze.yaw) < 25 && gaze.pitch < 40; let r = rnd(); const sd = rnd() < 0.5 ? -1 : 1; qk = null; looks = 0;
    if (wasFront && r >= 0.62) r = rr(0.24, 0.62);                                     // never two front-on looks in a row: the big side-to-front swings are what the video is full of
    if (r < 0.14) { gaze.yaw = rr(-30, 30); gaze.pitch = rr(52, 72); gaze.roll = rr(-10, 10); gaze.ext = -2.5; qk = {k: 'duck', lean: rr(10, 16)}; }          // a quick duck right down toward the branch, back of the head to the camera
    else if (r < 0.24) { gaze.yaw = rr(-20, 20); gaze.pitch = rr(-24, -12); gaze.roll = rr(-8, 8); gaze.ext = 3.4; qk = {k: 'rise'}; }                       // a stretch up tall
    else if (r < 0.62) { gaze.yaw = sd * rr(55, 88); gaze.pitch = rr(-8, 14); gaze.roll = sd * rr(0, 22); gaze.ext = rr(0, 1.8); }                            // side-on, one eye on you
    else if (r < 0.82) { gaze.yaw = rr(-12, 12); gaze.pitch = rr(-6, 16); gaze.roll = rr(-8, 8) + (rnd() < 0.3 ? sd * rr(15, 28) : 0); gaze.ext = rr(0.5, 2); }   // straight at you, often with a tilt
    else { gaze.yaw = sd * rr(20, 50); gaze.pitch = rr(-10, 28); gaze.roll = sd * rr(-10, 25); gaze.ext = rr(-1, 1.5); }                                 // three-quarter, often looking down
    if (rnd() < 0.45) { post.byaw = rr(-7, 7); post.broll = rr(-3, 3); post.bpitch = rr(-2, 5); nextPost = T + 2; }                                          // the body swings with the head
    nextLook = T + (rnd() < 0.1 ? rr(0.7, 1.3) : rr(0.14, 0.45)) * REST / Math.sqrt(lively);
  }
  function posture() { const L = lively; post.byaw = rr(-3.5, 3.5) * L; post.bpitch = rr(-1.8, 2.2); post.broll = rr(-1.6, 1.6); post.by = rr(-0.8, 0.5); nextPost = T + rr(3, 9) * REST / L; }
  // The small things a resting bird never quite stops doing, picked one at a time at irregular moments.
  const MICRO = [['fore', 1.6], ['toe', 2.2], ['beak', 2], ['tail', 2], ['tilt', 2], ['post', 1.6], ['still', 1.6], ['settle', 1.4], ['neck', 1.2], ['fan', 0.9], ['wing', 0.8], ['slowblink', 0.8]];
  function doMicro() {
    let tot = 0; for (const m of MICRO) tot += m[1]; let x = rnd() * tot, k = 'toe'; for (const m of MICRO) if ((x -= m[1]) <= 0) { k = m[0]; break; }
    const c = ch, sd = rnd() < 0.5 ? -1 : 1;
    if (k === 'toe') { const f = feet[rnd() < 0.5 ? 0 : 1]; if (f.p >= 1) f.flex = 0; }
    else if (k === 'beak') micro = {k, t0: T, dur: rr(0.5, 1.5), hz: rr(5, 8)};
    else if (k === 'fan') micro = {k, t0: T, dur: rr(0.7, 1.3)};
    else if (k === 'tail') c.tyaw.v += sd * rr(60, 150);
    else if (k === 'tilt') { gaze.roll = sd * rr(14, 28); gaze.ext += 0.8; if (!qHi) nextLook = Math.max(nextLook, T + rr(0.7, 1.6)); }
    else if (k === 'post') posture();
    else if (k === 'still') { if (qHi) return; freezeUntil = T + rr(2, 5); nextLook = Math.max(nextLook, T + rr(1.2, 3)); }
    else if (k === 'settle') { fluffHold = 0.2; fluffHoldUntil = T + rr(1.5, 3.2); c.ruffle.v += 2.2; c.tpitch.v += 20; }
    else if (k === 'neck') post.hy = rr(-2.4, 2.2);
    else if (k === 'wing') { c.wingR.v += rr(0.8, 1.4); c.wingL.v += rr(0.8, 1.4); c.by.v += 5; }
    else if (k === 'slowblink') blinkUntil = T + rr(0.35, 0.8);
    else if (k === 'fore') foreUntil = T + rr(1.5, 4);
  }
  const FLY = {x: 0, y: 0, flap: 0};                              // off the perch: where the body is in the air, and how far the wings are through a beat
  const envl = (p, a, b) => Math.min(sstep(0, a, p), 1 - sstep(1 - b, 1, p));
  const bump = (x, a, b) => x <= a || x >= b ? 0 : Math.sin(PI * (x - a) / (b - a));
  // Where the beak goes for each place a budgie grooms (s is the side it reaches round to).
  const PREEN = {
    chest: {yaw: 18, pitch: 62, roll: 6, hy: -7, hx: 0, byaw: 0, wing: 0, tyaw: 0, bp: 2},
    belly: {yaw: 26, pitch: 74, roll: 10, hy: -9.5, hx: 1, byaw: 0, wing: 0, tyaw: 0, bp: 5},
    shoulder: {yaw: 96, pitch: 40, roll: -10, hy: -3.5, hx: 2, byaw: -5, wing: 0.06, tyaw: 0, bp: 0},
    wing: {yaw: 120, pitch: 32, roll: -16, hy: -4, hx: 3, byaw: -9, wing: 0.16, tyaw: 6, bp: 0},
    back: {yaw: 132, pitch: 10, roll: -20, hy: -1.5, hx: 2, byaw: -13, wing: 0, tyaw: 8, bp: -3},
    tail: {yaw: 128, pitch: 50, roll: -18, hy: -8, hx: 4, byaw: -22, wing: 0.1, tyaw: 34, bp: 6}
  };
  const GMOVES = ['nod', 'tilt', 'look', 'tail', 'step', 'wings', 'turn', 'dip', 'up'], DMOVES = ['nod', 'look', 'wings', 'step', 'tilt', 'tail', 'turn', 'dip'], dhash = (a, b) => { const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return x - Math.floor(x); };
  const ACTS = {
    // Dancing to music. The beat comes from the music's own clock, so every move lands on it. All the birds share one groove (a bounce on each beat,
    // a sway over two); on top of it each bird picks its own move bar by bar, and on set bars they all do the same one together.
    dance: {make(d) { gq.length = 0; gaze.yaw = 0; gaze.pitch = 0; gaze.roll = 0; gaze.ext = 1.2; return {dur: d.secs, beat: d.beat, cue: d.cue || null, pf: Object.assign({amp: 1, rate: 1, bob: 1, sway: 1, jaw: 1, lean: 0, up: 0, lids: 0, wing: 0, puff: 0, hop: 0, snap: 0, loose: 0, lag: 0}, d.pf), seed: d.seed | 0, amp: d.amp || 1, lag: d.lag || 0, intro: d.intro || 0, home: ch.perch.t, last: d.last || 1e9}; },
      run(a, p, o) {
        const pf = a.pf, b = a.beat() + a.lag - pf.lag; if (b < 0) { o.hy += 1.5; o.crest = 1; return; }
        // a song with a cue sheet tells each bird, moment by moment, whether it is singing, where to look and which move to do
        const q = a.cue ? a.cue() : null;
        if (q) {
          if (q.look != null) { gaze.yaw = q.look; gaze.pitch = 0; nextLook = T + 1; }
          if (q.on || q.sing > 0.01) { const s = q.sing, h = q.hold || 0; o.jaw = Math.max(o.jaw, 2.3 * s); o.throat = q.thr || 0; o.hpitch -= 2 + 3 * h; o.hroll += (q.sd || 1) * 2.5 * h; o.hy += 0.5 * s + 0.6 * h; o.lidAdd = Math.max(o.lidAdd, 0.2 * h); o.fluffAdd += 0.1 * h; }   // singing with the whole body: beak, throat, lifted head, chest filling on held notes
          if (q.solo) { o.bpitch += 8; o.hz += 2.5; o.by += 1.2; o.fluffAdd += 0.12; }                        // the soloist steps up: leans out toward the room
          if (q.mv === 'freeze') { o.hy += 2.4; o.spR = o.spL = 0.45; o.tfan = 0.8; o.crest = 1; o.lid = 0; return; }
        }
        // each performer has its own way of moving (pf): how big, how fast against the beat, how much nod and sway, snappy or loose, and a habit or two
        const bg = b * pf.rate + (pf.loose ? 0.3 * pf.loose * Math.sin(b * 0.37 + a.seed) : 0), fb = bg - Math.floor(bg), bar = Math.floor(b / 4), intro = b < a.intro, A = a.amp * pf.amp * (intro ? 0.45 : 1) * (q ? q.amp : 1);
        let kb = Math.pow(1 - fb, 2.2), s2 = Math.sin(PI * bg), s4 = Math.sin(PI * bg / 2); if (pf.snap) { kb = fb < 0.3 ? 1 : 0; s2 = Math.tanh(6 * s2); s4 = Math.tanh(6 * s4); }
        const sn = Math.floor(bg) % 2 ? kb : 0;
        o.by -= 3.4 * kb * A; o.hpitch += 9 * kb * A * pf.bob; o.hy += 1 - 1.2 * kb; o.broll += 6.5 * s2 * A * pf.sway; o.bx += 3 * s2 * A * pf.sway; o.tpitch += 5 * kb * A; o.tyaw -= 5 * s2 * A; o.crest = 0.7; o.lid = 0;
        o.bpitch += pf.lean; o.hpitch -= pf.up; if (pf.lean < 0) o.by += 1; if (pf.puff) o.fluffAdd += pf.puff;
        if (pf.lids) o.lidAdd = Math.max(o.lidAdd, pf.lids * sstep(-0.2, 0.3, Math.sin(b * 0.31 + a.seed)));
        if (pf.wing) { const w = pf.wing * sn; o.spR = Math.max(o.spR || 0, w); o.spL = Math.max(o.spL || 0, w); }
        if (pf.hop && !intro && bar % 2 === 1 && Math.floor(b) % 4 === 3) { const h = Math.sin(PI * (b - Math.floor(b))); FLY.y = 12 * pf.hop * h; o.tfan = 0.5 * h; }
        if (q && q.en >= 2) { o.fluffAdd += 0.2; o.spR = o.spL = 0.2 * sn; o.tfan = 0.35 * sn; const ib = Math.floor(b); if (a.kickB !== ib) { a.kickB = ib; SHARED.dipV += 4.5; } }   // the loud parts: chests out, a wing tap on the off beats, and the branch bounces with them
        if (intro) return;
        let uni = bar % 4 === 0 || bar >= a.last, mv = bar >= a.last ? 'wings' : uni ? ['turn', 'wings', 'tail', 'dip'][(bar >> 2) % 4] : DMOVES[Math.floor(dhash(a.seed, bar) * DMOVES.length)], sd = uni ? 1 : dhash(a.seed + 7, bar) < 0.5 ? -1 : 1;
        if (q) { if (q.mv) { mv = q.mv; uni = true; sd = q.sd || 1; } else if (q.uni) { uni = true; sd = 1; mv = ['turn', 'step', 'tail', 'dip'][bar % 4]; } }
        if (mv === 'hop') { const h = Math.floor(b) % 2 ? Math.sin(PI * fb) : 0; FLY.y = 15 * h; o.spR = o.spL = 0.3 * h; o.tfan = 0.6 * h; if (h < 0.05 && fb < 0.1 && !a.hopL) { a.hopL = 1; SHARED.dipV += 26; } if (fb > 0.5) a.hopL = 0; }   // a little jump off the branch and back
        else if (mv === 'lean') { o.bpitch += 9 + 3 * kb; o.hz += 2; o.hy -= 1; o.hpitch += 5; }
        else if (mv === 'bow') { const e = q.prog < 0.5 ? sstep(0, 0.3, q.prog) : 1 - sstep(0.75, 1, q.prog); o.bpitch += 26 * e; o.hpitch += 26 * e; o.by -= 2 * e; o.spR = o.spL = 0.25 * e; }
        else if (mv === 'crouch') { const e = q.prog; o.by -= 5.5 * e; o.bpitch += 8 * e; o.sleek += 0.2; o.hy -= 2 * e; o.tfan = 0.5 * e; }
        else if (mv === 'belt') { o.hpitch -= 10; o.hy += 2.2; o.spR = o.spL = 0.16 + 0.2 * sn; o.tfan = 0.4; }
        else if (mv === 'puff') { o.fluffAdd += 0.45; o.by += 1 + 1.6 * kb; o.hy += 1; o.bpitch -= 5; }
        else if (mv === 'pose') { o.spR = o.spL = 0.42 + 0.14 * kb; o.tfan = 0.9; o.hy += 2; o.fluffAdd += 0.15; o.hroll += 9 * s2; }
        else if (mv === 'wave') { const w = Math.max(0, Math.sin(PI * (b / 2 - (q.slot || 0) / 3))); o.spR = o.spL = 0.62 * w * w; o.hy += 1.6 * w; }
        else if (mv === 'salute') { if (sd > 0) o.spR = 0.66; else o.spL = 0.66; o.hy += 1.5; o.hroll += sd * 6; }
        else
        if (mv === 'nod') { o.hpitch += 11 * kb * A; o.hy -= 1.6 * kb; }
        else if (mv === 'look') { o.hyaw += sd * 44 * Math.tanh(3 * s4); o.hroll += 8 * s2; }
        else if (mv === 'wings') { const w = (uni ? 0.62 : 0.5) * sn * A; if (uni) o.spR = o.spL = w; else if (Math.floor(b / 2) % 2 ? sd > 0 : sd < 0) o.spR = w; else o.spL = w; o.hy += 1.2 * sn; }
        else if (mv === 'step') { o.perch = clamp(a.home + sd * 5 * Math.sin(PI * b / 2), -roam, roam); }
        else if (mv === 'tilt') { o.hroll += sd * 20 * Math.tanh(2.5 * s2); o.hyaw += sd * 10 * s4; }
        else if (mv === 'tail') { o.tfan = 0.9 * kb; o.tyaw += 16 * s2; o.tpitch += 9 * kb; o.bpitch += 3 * kb; }
        else if (mv === 'turn') { o.byaw += sd * 28 * Math.tanh(2 * s4); o.hroll += sd * 6 * s2; }
        else { o.by -= 3.2 * sn * A; o.bpitch += 9 * sn * A; o.hpitch -= 6 * sn; o.tfan = 0.5 * sn; }
      } },
    // sidestepping: the feet do the walking (see the foot code); the head looks where it is going first
    shuffle: {make() { const dir = ch.perch.t > roam * 0.5 ? -1 : ch.perch.t < -roam * 0.5 ? 1 : (rnd() < 0.5 ? -1 : 1), steps = 1 + Math.floor(rnd() * 5), per = rr(0.4, 0.54), lens = []; let tot = 0; for (let i = 0; i < steps; i++) { const l = rr(4.6, 7.6) * (i === steps - 1 ? 0.7 : 1); lens.push(l); tot += l; } return {dur: 0.3 + steps * per, lead: 0.3 / (0.3 + steps * per), steps, dir, from: ch.perch.t, lens, pause: steps > 2 && rnd() < 0.35 ? 1 + Math.floor(rnd() * (steps - 2)) : -1}; },
      run(a, p, o) { const q = clamp((p - a.lead) / (1 - a.lead), 0, 1) * a.steps, i = Math.min(a.steps - 1, Math.floor(q)), f = q - i; let d = 0; for (let k = 0; k < i; k++) d += a.lens[k]; d += a.lens[i] * ease(clamp(f * 1.25, 0, 1));
        o.perch = clamp(a.from + a.dir * d, -roam, roam); o.hyawW = a.dir * 30; o.sleek += 0.12; } },
    // head bobbing: a run of bobs that speeds up and dies away, each one a slightly different size, the head tracing a loop up-and-forward
    // grooving to music, in time with the beat (one every `per` seconds): a light sway all through, and on top of it a different move every
    // four beats (a soft nod, head tilts, looking about, a tail wag, a side step, little wing lifts, a turn, a dip, head up), blended in and out
    groove: {make(e) { const per = clamp((e && e.per) || 1, 0.45, 1.8), n = Math.max(8, 4 * Math.round(clamp(Math.round((e && e.n) || 12), 4, 40) / 4)), seq = [];
        for (let k = 0; k < n / 4; k++) { let m; do m = GMOVES[Math.floor(rnd() * GMOVES.length)]; while (seq.length && (m === seq[seq.length - 1] || (k === 0 && m === 'nod'))); seq.push(m); }
        return {dur: per * n, per, n, seq, home: ch.perch.t, sds: seq.map(() => rnd() < 0.5 ? 1 : -1), fast: !!(e && e.fast), foot: rnd() < 0.5 ? 0 : 1}; },
      run(a, p, o) { const t = p * a.dur, b = t / a.per, fb = b - Math.floor(b), env = clamp(Math.min(t / (1.5 * a.per), (a.dur - t) / (1.5 * a.per)), 0, 1);
        const w = -Math.sin(2 * PI * fb), c = (1 - Math.cos(2 * PI * fb)) * 0.5, s2 = Math.sin(PI * b), s4 = Math.sin(PI * b / 2), sn = Math.floor(b) % 2 ? Math.sin(PI * fb) : 0;
        o.bx += 1.2 * s2 * env; o.broll += 2.6 * s2 * env; o.byaw += 1.4 * s2 * env; o.hroll -= 1.5 * s2 * env; o.by -= 0.6 * c * env; o.hpitch += 1.6 * w * env; o.hy += 0.6 * w * env; o.sleek += 0.15; o.crest = 0.6;
        const k = Math.min(a.seq.length - 1, Math.floor(b / 4)), lb = b - 4 * k, e = env * sstep(0, 0.7, lb) * (1 - sstep(3.3, 4, lb)), mv = a.seq[k], sd = a.sds[k];
        if (a.fast && mv !== 'step') { const q = b % 1, up = Math.pow(Math.sin(PI * q), 2) * env * (1 - (mv === 'step' ? 1 : 0)); o.tap = up; o.tapF = Math.floor(b / 8) % 2 ? 1 - a.foot : a.foot; }   // fast songs: a toe taps once to each groove step (every other beat), swapping feet now and then
        if (mv === 'nod') { o.hpitch += 4.5 * w * e; o.hy += 1.6 * w * e; o.hz += 0.5 * c * e; }
        else if (mv === 'tilt') { o.hroll += sd * 15 * Math.tanh(2.5 * s2) * e; o.hyaw += sd * 6 * s4 * e; }
        else if (mv === 'look') { o.hyaw += sd * 30 * Math.tanh(3 * s4) * e; o.hroll += 5 * s2 * e; }
        else if (mv === 'tail') { o.tfan = Math.max(o.tfan || 0, 0.6 * c * e); o.tyaw += 13 * s2 * e; o.tpitch += 5 * c * e; }
        else if (mv === 'step') { o.perch = clamp(a.home + sd * 4.5 * s4 * e, -roam, roam); o.hyaw += sd * 8 * s4 * e; }
        else if (mv === 'wings') { o.spR = Math.max(o.spR || 0, 0.32 * sn * e); o.spL = Math.max(o.spL || 0, 0.32 * sn * e); o.hy += 0.8 * sn * e; }
        else if (mv === 'turn') { o.byaw += sd * 16 * Math.tanh(2 * s4) * e; o.hroll += sd * 4 * s2 * e; }
        else if (mv === 'dip') { o.by -= 1.8 * c * e; o.bpitch += 4 * c * e; o.tfan = Math.max(o.tfan || 0, 0.3 * c * e); }
        else if (mv === 'up') { o.hpitch -= 7 * e; o.hy += 1.4 * e; o.hroll += sd * 5 * s2 * e; o.fluffAdd += 0.08 * e; } } },
    // headbanging to the loud parts of a rock or dance song: the head snaps down on each beat and springs back up, the body and tail
    // rocking with it, crest up, eyes wide; no toe tapping while it headbangs
    headbang: {make(e) { const per = clamp((e && e.per) || 0.5, 0.36, 1.4), n = clamp(Math.round((e && e.n) || 16), 4, 60), side = rnd() < 0.5 ? 1 : -1;
        gq.length = 0; gaze.yaw = side * rr(28, 40); gaze.pitch = 0; gaze.roll = 0; nextLook = T + per * n;   // turned three-quarters away, so the nod reads from the side, never staring at the viewer
        return {dur: per * n, per, n, side}; },
      run(a, p, o) { const t = p * a.dur, b = t / a.per, fb = b - Math.floor(b), env = clamp(Math.min(t / a.per, (a.dur - t) / a.per), 0, 1), s2 = Math.sin(PI * b / 2) * env;
        // down on the beat: an accelerating snap forward over the last fifth of each stroke, then a slow, easy lift back up
        const d = (fb < 0.78 ? 0.5 + 0.5 * Math.cos(PI * fb / 0.78) : Math.pow((fb - 0.78) / 0.22, 2)) * env, kick = Math.exp(-5 * fb) * env * (b > 0.9 ? 1 : 0);
        o.whip = 1; o.hpitch += 38 * d; o.hy -= 3.4 * d; o.hz += 3.2 * d; o.bpitch += 12 * d; o.by -= 1.8 * d; o.tpitch += 10 * d; o.tfan = Math.max(o.tfan || 0, 0.35 * d);
        o.crest = 0.4 + 2.4 * kick; o.fore = 2.2 * kick;                                  // the crest flings up as the head stops and settles as it lifts
        o.byaw += a.side * 3 * s2; o.hroll += a.side * 4 * s2; o.fluffAdd += 0.08 * env; o.sleek += 0.1; } },
    bob: {make(e) { const en = clamp(e || rr(0.4, 0.9), 0.3, 1.3), n = 3 + Math.round(rr(1, 4) * en), bobs = []; let t = 0; for (let i = 0; i < n; i++) { const d = rr(0.2, 0.3) * (1 - 0.25 * Math.sin(PI * i / n)); bobs.push({t, d, a: (0.55 + 0.45 * Math.sin(PI * (i + 0.6) / n)) * rr(0.75, 1.15)}); t += d; } return {dur: t + 0.12, bobs, e: en, i: 0}; },
      run(a, p, o) { const t = p * a.dur; while (a.i < a.bobs.length - 1 && t > a.bobs[a.i].t + a.bobs[a.i].d) a.i++; const b = a.bobs[a.i], ph = clamp((t - b.t) / b.d, 0, 1), w = Math.sin(2 * PI * ph) * b.a, c2 = (Math.cos(2 * PI * ph) - 1) * -0.5 * b.a, E = a.e;
        o.hy += w * (4 + 5.5 * E); o.hz += c2 * (1.6 + 2 * E); o.hpitch += w * (7 + 7 * E); o.bpitch += w * 3.2 * E; o.by += Math.min(0, w) * 1.6 * E; o.tpitch -= w * 7 * E; o.sleek += 0.3; o.crest = 1; o.fore = 1; } },
    // yawn: a breath in, the neck stretches up, the beak opens wide and holds with the eyes squeezed, then shuts and the bird swallows
    yawn: {make() { const hold = rr(0.45, 1); return {dur: 1.75 + hold, hold, twist: rr(-9, 9)}; },
      run(a, p, o) { const t = p * a.dur, k = sstep(0.3, 0.95, t) * (1 - sstep(0.95 + a.hold, 1.4 + a.hold, t)), ant = bump(t, 0, 0.42), tr = Math.sin(t * 38) * 0.03 * k;
        o.jaw = (2.4 + tr) * k + 0.2 * bump(t, a.dur - 0.33, a.dur - 0.08); o.hpitch -= 14 * k + 3 * ant; o.hroll += a.twist * 0.6 * k; o.hy += 3.4 * k + 1.2 * ant; o.hz += 2.4 * k; o.by += 1 * k; o.bpitch -= 3 * k; o.lid = sstep(0.35, 0.75, k); o.fluffAdd += 0.34 * k; o.throat = 0.5 * k; o.by += 0.8 * ant; } },
    // the one-sided stretch: weight goes onto the other foot, the wing opens from the shoulder outward with the tail fanned toward it and the leg on that side drawn up, a held tremble, then it folds from the tip in
    spread: {make() { const hold = rr(0.5, 1.3); return {dur: 2.5 + hold, hold, side: rnd() < 0.5 ? -1 : 1, amp: rr(0.86, 1)}; },
      run(a, p, o) { const t = p * a.dur, s = a.side, k = ease(sstep(0.3, 1.25, t)) * (1 - ease(sstep(1.25 + a.hold, a.dur - 0.1, t))), ant = bump(t, 0, 0.45), tr = bump(t, 1.1, 1.4 + a.hold) * Math.sin(t * 31) * 0.035;
        o[s > 0 ? 'spR' : 'spL'] = k * a.amp + tr; o.bx -= s * (2.6 * k - 1 * ant); o.broll += s * (1.8 * k - 1.2 * ant); o.byaw = lerp(o.byaw, s * 12, k); o.by += 1.2 * k - 1 * ant; o.tfan = k; o.tyaw -= s * 30 * k; o.hpitch += 4 * k; o.hy += 1.5 * k; o.hyawW = s * 30; o.lidAdd = Math.max(o.lidAdd, 0.35 * k); o.leg = s > 0 ? 1 : 0; o.legK = sstep(0.25, 0.8, k); } },
    // the tall stretch: a small crouch first, then up on the toes with the neck long, one shoulder lifted and the tail swung out, held, and eased back down
    stretch: {make() { const h1 = rr(0.35, 0.8), h2 = rr(0.6, 1.2); return {dur: 4.1 + h1 + h2, h1, h2, amp: rr(0.9, 1.1), lean: rr(-1, 1)}; },
      run(a, p, o) { const t = p * a.dur, e1 = 1.1 + a.h1, k1 = ease(sstep(0.35, 1.1, t)) * (1 - ease(sstep(e1, e1 + 0.7, t))) * a.amp, s2 = e1 + 0.35, e2 = s2 + 0.8 + a.h2, k2 = ease(sstep(s2, s2 + 0.8, t)) * (1 - ease(sstep(e2, a.dur - 0.05, t))) * a.amp, ant = bump(t, 0, 0.5), tr = bump(t, s2 + 0.7, e2 + 0.2) * Math.sin(t * 29);
        // first up on the toes with the neck long, then a deep forward bow with both wings lifted off the back and the tail fanned
        o.by += 5 * k1 - 1.8 * ant - 1.8 * k2; o.hy += 6 * k1 - 1.5 * ant - 1.5 * k2; o.hpitch -= 11 * k1 - 4 * ant + 9 * k2; o.bpitch += -6 * k1 + 3 * ant + 17 * k2; o.broll += a.lean * 4 * k1; o.sleek += 0.35 * k1 + 0.2 * k2; o.tyaw += a.lean * 10 * k1;
        o.wingR = o.wingL = 0.55 * k2 + 0.012 * tr; o.hz += 4 * k2; o.tpitch -= 12 * k2; o.tfan = Math.max(0.5 * k1, 0.85 * k2); o.lidAdd = Math.max(o.lidAdd, 0.4 * Math.max(k1, k2)); } },
    // the ruffle: every feather stands up first, then a fast whole-body shake that the head and tail trail behind, then a slow settle
    shake: {make() { return {dur: rr(2.2, 2.8), hz: rr(7.5, 9.5), amp: rr(0.8, 1.15), len: rr(0.55, 0.95)}; },
      run(a, p, o) { const t = p * a.dur, e = sstep(0, 0.6, t) * (1 - sstep(0.85 + a.len, a.dur, t)), sh = sstep(0.62, 0.85, t) * (1 - sstep(0.65 + a.len, 1 + a.len, t)) * a.amp, w = t * 2 * PI * a.hz, os = Math.sin(w) * sh;
        o.fluffAdd += e * 0.9; o.crest = 1; FAST.broll = 1.5 * os; FAST.byaw = 1.3 * Math.cos(w) * sh; FAST.hroll = -3 * Math.sin(w - 0.9) * sh; FAST.hyaw = 2.4 * Math.sin(w - 1.6) * sh; FAST.tyaw = 14 * Math.sin(w - 2.3) * sh; o.ruffle = Math.max(sh, e * 0.3); o.lid = sh > 0.3 ? 0.8 : 0; o.tfan = sh * 0.5; o.wingR = o.wingL = sh * 0.1 + 0.03 * e; o.by += 1.2 * e - 0.8 * sh; o.hy -= 1.5 * e; },
      end() { fluffHold = 0.4; fluffHoldUntil = T + rr(3, 7); if (rnd() < 0.75 && habit('acts', 'tailwag') > 0) queue.push(['tailwag']); } },
    // tail wag: driven from the rump, the hips rocking the other way and the long feathers trailing behind the base
    tailwag: {make() { return {dur: rr(1.1, 1.9), hz: rr(3.8, 4.8), amp: rr(0.8, 1.15)}; },
      run(a, p, o) { const e = envl(p, 0.12, 0.3), w = Math.sin(p * a.dur * 2 * PI * a.hz) * e * a.amp; FAST.tyaw = 40 * w; FAST.byaw = -3.2 * w; FAST.hyaw = 3.2 * w; FAST.broll = 0.9 * w; FAST.hroll = -0.9 * w; FAST.bx = -0.35 * w; o.tfan = Math.max(o.tfan || 0, 0.6 * e); o.tpitch += 8 * e; } },
    // preening: a run of one to three places, the beak working each with bursts of nibbling and slow pulls along a feather, sometimes stopping to look up between them
    preen: {make() { const side = rnd() < 0.5 ? -1 : 1, n = 1 + Math.floor(rnd() * 3), segs = []; let t = 0.25, last = '';
        for (let i = 0; i < n; i++) { let k; do k = pickW({chest: 2.2, belly: 1, shoulder: 2, wing: 2.4, back: 1.4, tail: 1.3}); while (k === last); last = k; const d = rr(1.3, 2.7); segs.push({k, t, d, s: rnd() < 0.7 ? side : -side, pull: rnd() < 0.55, hz: rr(5, 8), on: rr(0.45, 0.9), off: rr(0.15, 0.4)}); t += d; if (i < n - 1 && rnd() < 0.35) t += rr(0.5, 1); else t += 0.12; }
        return {dur: t + 0.2, segs, i: 0}; },
      run(a, p, o) { const t = p * a.dur; while (a.i < a.segs.length - 1 && t >= a.segs[a.i + 1].t - 0.1) a.i++; const g = a.segs[a.i], u = t - g.t, on = u >= 0 && u < g.d, e = on ? Math.min(sstep(0, 0.3, u), 1 - sstep(g.d - 0.25, g.d, u)) : 0, P = PREEN[g.k], s = g.s;
        const cyc = (u % (g.on + g.off)) / (g.on + g.off), burst = on && cyc < g.on / (g.on + g.off) ? Math.sin(PI * cyc * (g.on + g.off) / g.on) : 0, nb = Math.sin(u * 2 * PI * g.hz) * burst, pu = g.pull ? (u % 0.85) / 0.85 : 0, pull = g.pull ? (pu < 0.8 ? ease(pu / 0.8) : 1 - (pu - 0.8) / 0.2) * (1 - burst) : 0;
        o.hold = sstep(0, 0.6, e) ; o.hyawL = s * P.yaw + 3 * nb; o.hpitchL = P.pitch + 4.5 * nb - 9 * pull; o.hrollL = s * P.roll + 5 * pull; o.hy += (P.hy + 1.6 * pull) * e; o.hx += s * P.hx * e; o.hz += 1.2 * pull * e; o.byaw += s * P.byaw * e; o.bpitch += P.bp * e; o.tyaw += s * P.tyaw * e; if (P.tyaw > 20) o.tfan = 0.45 * e;
        if (P.wing) o[s > 0 ? 'wingR' : 'wingL'] = P.wing * e; o.jaw = (0.24 * (0.5 + 0.5 * nb) * burst + 0.06 * (pull > 0.05 ? 1 : 0)) * e; o.lidAdd = Math.max(o.lidAdd, 0.4 * e); o.fluffAdd += 0.3 * sstep(0, 0.4, t) * (1 - sstep(a.dur - 0.4, a.dur, t)); o.crest = Math.max(o.crest, 0.5); } },
    // peering: the neck reaches toward the viewer and the head turns side-on to study it with one eye, holds dead still, and often swaps to the other eye
    peer: {make() { const swap = rnd() < 0.5; return {dur: rr(1.9, 2.6) + (swap ? 1 : 0), side: rnd() < 0.5 ? -1 : 1, swap, ang: rr(46, 64), tilt: rr(8, 24), reach: rr(0.8, 1.15)}; },
      run(a, p, o) { const t = p * a.dur, e = envl(p, 0.16, 0.22), sd = a.swap && t > a.dur * 0.5 ? -a.side : a.side; o.bpitch += 11 * e * a.reach; o.hz += 5.5 * e * a.reach; o.hy += 1.5 * e; o.hold = e; o.hyawL = -ch.byaw.x + sd * a.ang; o.hpitchL = -3; o.hrollL = sd * a.tilt; o.sleek += 0.4 * e; o.by += 1.5 * e; o.tpitch += 5 * e; o.still = 1; } },
    // off for a fly: a crouch, a leap with the wings beating, out of the picture, and after a little while back in from one side to land
    fly: {make(A) { A = A || {}; const dir = A.dir || (rnd() < 0.5 ? -1 : 1), away = A.away != null ? A.away : rr(2.2, 5.5); gq.length = 0; gaze.yaw = dir * rr(30, 55); gaze.pitch = rr(6, 14); gaze.roll = 0; gaze.ext = 2.4; return {dur: 1.25 + away + 1.75, away, dir, back: A.back || (rnd() < 0.65 ? -dir : dir), hz: rr(8.5, 10), rise: A.rise || rr(0.85, 1.15), xk: A.xk || rr(0.75, 1.15)}; },
      run(a, p, o) {
        const t = p * a.dur, tIn = t - 1.25 - a.away, cr = sstep(0, 0.2, t) * (1 - sstep(0.27, 0.42, t));      // a crouch, wings out, then the legs push off on the first downstroke
        o.by -= 5.4 * cr; o.bpitch += 13 * cr; if (!a.pushed && t > 0.3) { a.pushed = 1; SHARED.dipV += 52 * SZ; } o.sleek = 0.25; o.crest = 0; o.lid = 0;
        if (t < 1.25) {                                            // up and away
          const u = clamp((t - 0.33) / 0.92, 0, 1), k = sstep(0.04, 0.18, t);
          FLY.x = a.dir * 170 * a.xk * Math.pow(u, 1.7); FLY.y = 215 * a.rise * Math.pow(u, 1.35); o.spR = o.spL = k; FLY.flap = k * (18 + 52 * Math.cos((t - 0.26) * 2 * PI * a.hz));
          o.byaw = lerp(o.byaw, a.dir * 62, sstep(0.2, 0.7, t)); o.bpitch += 26 * sstep(0.25, 0.6, t); o.tfan = 0.9 * k; o.tpitch += 14 * k; o.hpitch -= 14 * k; o.hyawW = a.dir * 62;
        } else if (tIn < 0) { FLY.x = a.dir * 400; FLY.y = 400; o.spR = o.spL = 1; o.byaw = a.back * -62; if (!a.turned) { a.turned = true; gaze.yaw = -a.back * 40; baseYaw = clamp(-a.back * rr(6, 24), -38, 38); } }
        else {                                                     // back in from the side, braking with the body reared back, and down onto the branch
          const v = clamp(tIn / 1.15, 0, 1), e = 1 - Math.pow(1 - v, 2.2), k = 1 - sstep(1.12, 1.5, tIn), land = sstep(1.1, 1.2, tIn) * (1 - sstep(1.2, 1.6, tIn));
          FLY.x = a.back * 170 * (1 - e); FLY.y = 190 * Math.pow(1 - e, 1.25); o.spR = o.spL = k; FLY.flap = k * (16 + (40 + 22 * v) * Math.sin(tIn * 2 * PI * a.hz * (1 - 0.15 * v)));
          o.byaw = lerp(a.back * -62, o.byaw, sstep(0.55, 1.15, tIn)); o.bpitch += 12 * (1 - v) - 20 * sstep(0.45, 1, v) * k; o.tfan = k; o.tpitch += 18 * sstep(0.4, 1, v) * k; o.hpitch += 8 * sstep(0.4, 1, v) * k;
          o.by -= 5.6 * land; o.bpitch += 11 * land; if (!a.landed && tIn > 1.12) { a.landed = 1; SHARED.dipV += 70 * SZ; } o.wingR = o.wingL = 0.25 * (1 - k) * (1 - sstep(1.5, 1.75, tIn)); if (tIn > 1.2) o.ruffle = 0.35 * (1 - sstep(1.3, 1.75, tIn));
        }
      },
      end() { const k = rnd() < 0.5 ? 'tailwag' : 'shake'; if (habit('acts', k) > 0) queue.unshift([k]); nextLook = T + 0.2; } },
    turn: {make() { const to = (baseYaw > 0 ? -1 : 1) * rr(14, 40); gq.length = 0; gaze.yaw = to * 1.5; gaze.pitch = rr(-6, 6); gaze.roll = rr(-8, 8); nextLook = Math.max(nextLook, T + 1.1); return {dur: 1.05, to}; },     // the head goes first, then the feet and body come round under it
      run(a, p, o) { if (p > 0.3 && !a.done) { a.done = true; baseYaw = a.to; } o.by += 2.2 * Math.sin(PI * sstep(0.3, 1, p)); } },
    puff: {make() { return {dur: rr(2.4, 3.6)}; }, run(a, p, o) { const e = envl(p, 0.14, 0.3); o.fore = e > 0.3 ? 1 : 0; o.crest = Math.max(o.crest, e); o.hpitch += 3 * e; o.hy += 0.8 * e; } },   // the forehead feathers lifted in a little crest, as a chatty or pleased budgie does
    // beak grinding: the contented, drowsy sound-and-motion of a settled budgie; eyes half shut, feathers loose, the lower beak working in tiny strokes
    grind: {make() { return {dur: rr(2.6, 5.2), hz: rr(5, 6.5)}; },
      run(a, p, o) { const e = envl(p, 0.15, 0.2), t = p * a.dur, g = 0.5 + 0.5 * Math.sin(t * 2 * PI * a.hz); o.jaw = (0.07 + 0.07 * g) * e; o.hx += 0.25 * Math.sin(t * 2 * PI * a.hz + 1) * e; o.lidAdd = Math.max(o.lidAdd, 0.6 * e); o.fluffAdd += 0.25 * e; o.crest = 1; o.fore = e; o.hy -= 1 * e; o.throat = 0.25 * g * e; } }
  };
  function start(name, arg) { const A = ACTS[name]; if (!A) return; if (act && ACTS[act.name].end) ACTS[act.name].end(); act = Object.assign({name, t0: T}, A.make(arg)); lastAct = name; }
  // Away: the bird flies off and stays away, and its branch sinks out of the picture, leaving only the backdrop. Coming back, the branch rises
  // and the bird flies in to land. A sleeping bird rides the branch down and up.
  let gone = false, goneK = 0, goneAt = 0, backDue = false;
  function update(dt) {
    T += dt;
    { const tgt = gone && T >= goneAt ? 1 : 0; goneK += (tgt - goneK) * Math.min(1, dt * 2.4); if (!tgt && goneK < 0.003) goneK = 0;
      if (!gone && backDue && goneK < 0.1) { backDue = false; if (!asleep) { const dir = rnd() < 0.5 ? -1 : 1; queue = []; start('fly', {away: 0.15, dir, back: dir}); act.t0 = T - 1.25; act.pushed = 1; FLY.x = dir * 400; FLY.y = 400; nextIdle = T + 6; } } }
    { const sv = singFn ? singFn() : 0; singX = sv && typeof sv === 'object' ? sv : null; singNow = clamp((singX ? singX.open : sv) || 0, 0, 1); } const env = Math.min(1, getEnv() * 1.3), speaking = env > 0.06, L = lively, c = ch;
    if (!asleep && !held && !act && T > moodUntil) setMood(pickW(MOODS[mood].next, null, k => habit('moods', k) * (LIVELY_MOODS[k] ? lively : k === 'sleepy' ? 1 / (lively * lively) : 1)));
    const MD = MOODS[mood], idle = !asleep && !held && T > stillUntil;
    // now and then the bird comes up close to the camera for a look, stays a while, and backs away again, as one does in a real video
    if (!drift || asleep || singFn) zoomT = near;
    if (quick && !asleep && !overlay && slotN <= 1 && zoomT < 0.3 && !singFn) zoomT = Math.max(near, 0.3);   // close up, like the phone video (not while it performs a song: a soloist on stage is seen whole, wings and all)
    else if (T > nextDrift && !act) { const r0 = rnd(); zoomT = r0 < 0.4 ? near : r0 < 0.75 ? rr(0.25, 0.6) : rr(0.7, 1); nextDrift = T + (zoomT > 0.65 ? rr(7, 16) : rr(14, 38)) * REST / Math.sqrt(lively);
      if (zoomT > c.zoom.x + 0.15) { gq.length = 0; gaze.yaw = rr(-14, 14); gaze.pitch = rr(-4, 6); gaze.roll = rr(-14, 14); gaze.ext = 2; nextLook = T + rr(1.2, 2.4); } }
    while (gq.length && T >= gq[0].t) { const q = gq.shift(); if (!idle && !q.force) continue; if (q.set) { gaze.yaw = q.set.yaw; gaze.pitch = q.set.pitch; gaze.roll = q.set.roll; } else { gaze.yaw = clamp(gaze.yaw + q.d[0], -88, 88); gaze.pitch += q.d[1]; gaze.roll += q.d[2]; } }
    if (idle && T > nextLook && !(act && NOLOOK[act.name])) look(false);
    if (idle && !act && T > nextPost && T > freezeUntil) posture();
    if (idle && !act && !speaking && T > nextMicro && T > freezeUntil) { nextMicro = T + rr(1.1, 4.2) * REST / ((0.45 + 0.55 * L) * MD.micro); doMicro(); }
    calm += ((T < freezeUntil && !act ? 0 : 1) - calm) * Math.min(1, dt * 3);
    if (!asleep && !held && !act && queue.length) start(...queue.shift());
    if (!asleep && !held && !act && !speaking && T > nextIdle && T > stillUntil && T > freezeUntil) { const k = pickW(MD.acts, lastAct, a => habit('acts', a)); if (habit('acts', k) > 0) start(k); else nextIdle = T + rr(2, 5); }   // a move this kind of bird never makes is skipped
    const BR = breathOf(spec.type), rate = (asleep ? 5 : 8.2) * BR[0] * (1 + 0.22 * noise(T * 0.11, 11)); bphase += dt * rate; breath = (Math.sin(bphase) + 0.18 * Math.sin(2 * bphase + 0.6)) * (asleep ? 1.25 : 1) * BR[1];   // never quite regular
    // what the bird would do left alone: breathe, shift its weight, keep its head busy
    const q = calm * L;                                          // the body holds a posture and corrects it now and then, with only a trace of drift between
    const o = {perch: c.perch.t, byaw: baseYaw + post.byaw + 1.3 * noise(T * 0.31, 1) * q, bpitch: post.bpitch + (G ? G.lean || 0 : TOO ? 7 : 0) + 0.7 * noise(T * 0.4, 2) * q, broll: post.broll + 0.6 * noise(T * 0.27, 3) * q, by: post.by + 0.25 * breath - (G && G.sit || 0),
      hyaw: 0.3 * noise(T * 1.5, 5) * calm * (quick ? 1 - qS : 1), hpitch: 0.3 * noise(T * 1.2, 6) * calm * (quick ? 1 - qS : 1) - 0.4 * breath, hroll: 0.3 * noise(T * 0.8, 7) * calm * (quick ? 1 - qS : 1), hx: 0, hy: 0.3 * breath + gaze.ext + post.hy + (G && G.neckUp || 0), hz: G && G.neckFwd || 0, jaw: 0, lid: 0, lidAdd: 0, fluffAdd: 0, sleek: 0, ruffle: 0, throat: 0,
      tpitch: 1.6 * breath + 1.2 * noise(T * 0.6, 8) * calm, tyaw: 1.6 * noise(T * 0.45, 9) * q, tfan: 0, wingR: 0, wingL: 0, spR: 0, spL: 0, hold: 0, hyawL: 0, hpitchL: 0, hrollL: 0, hyawW: null, bx: 0, crest: MD.crest || 0, fore: T < foreUntil ? 1 : 0, leg: -1, legK: 0, tap: 0, tapF: 0, whip: 0};
    o.hy += MD.ext * (T < stillUntil ? 0.3 : 1); o.lidAdd = MD.lid || 0; o.fluffAdd = MD.fl;
    if (micro) { const p = (T - micro.t0) / micro.dur; if (p >= 1 || act || asleep) micro = null; else { const e = envl(p, 0.25, 0.3); if (micro.k === 'beak') o.jaw = 0.15 * e * (0.5 + 0.5 * Math.sin(T * 2 * PI * micro.hz)); else { o.tfan = 0.5 * e; o.tpitch += 4 * e; } } }
    FAST.byaw = FAST.broll = FAST.hyaw = FAST.hroll = FAST.tyaw = FAST.bx = 0; FLY.x = FLY.y = FLY.flap = 0;
    if (act) { const p = (T - act.t0) / act.dur; if (p >= 1) { const A = ACTS[act.name], was = act; act = null; if (A.end) A.end(was); nextIdle = T + (rnd() < 0.22 ? rr(0.25, 0.9) : rr(1.8, 6) / (L * MOODS[mood].idle)) * (quick ? 1 + 2 * qS : 1) * REST; } else ACTS[act.name].run(act, p, o); }
    if (qk && quick && !act && !asleep && !held) { if (qk.k === 'duck') { o.bpitch += qk.lean; o.by -= 1.2; o.hz += 1.5; } else { o.by += 1.4; o.bpitch -= 4; o.tpitch += 4; } } else if (!quick) qk = null;
    // the head keeps its own line of sight while the body moves under it, as a real bird's does
    let gy = gaze.yaw; if (o.hyawW != null && T > stillUntil) gy = lerp(gy, o.hyawW, 0.5);
    let hyaw = clamp(gy - c.byaw.x, -128, 128) + o.hyaw, hpitch = gaze.pitch - 0.8 * c.bpitch.x + o.hpitch, hroll = gaze.roll - 0.8 * c.broll.x + o.hroll;
    if (o.hold) { hyaw = lerp(hyaw, o.hyawL + o.hyaw, o.hold); hpitch = lerp(hpitch, o.hpitchL, o.hold); hroll = lerp(hroll, o.hrollL, o.hold); }
    // A stage pose the song's sheet asks for and holds (Antonio Potootti, 2026-12-18): the head raised on the big notes, the chest filled before a phrase,
    // both wings opened slowly at the climax, and a slow, dignified bow at the end. Each part eases in and out, the wings and the bow slowest, so nothing snaps.
    { const P = singX && singX.pose; for (const k in stg) { const tg = P ? clamp(+P[k] || 0, 0, 1) : 0; stg[k] += (tg - stg[k]) * (1 - Math.exp(-dt / (k === 'wings' || k === 'bow' ? 1.1 : k === 'chest' ? 0.45 : 0.7))); if (!P && stg[k] < 0.002) stg[k] = 0; }
      const L = stg.lift, W = stg.wings, Bw = stg.bow, Cs = stg.chest;
      if (L + W + Bw + Cs > 0) { hpitch -= 17 * L - 30 * Bw; o.hy += 2 * L + 1.2 * Cs - 4 * Bw; o.hz += 3 * Bw; o.bpitch += 26 * Bw - 3 * L; o.by += 0.9 * Cs + 0.5 * L - 2.4 * Bw; o.fluffAdd += 0.28 * Cs;
        o.spR = Math.max(o.spR || 0, 0.85 * W); o.spL = Math.max(o.spL || 0, 0.85 * W); o.tfan = Math.max(o.tfan || 0, 0.6 * W); o.lidAdd = Math.max(o.lidAdd, 0.25 * Bw); } }
    let fluff = spec.fluff + o.fluffAdd + (T < fluffHoldUntil ? fluffHold : 0) - (T < sleekUntil ? 0.3 : 0) - o.sleek, lid = Math.max(o.lid, T < blinkUntil ? 1 : 0, musicMode === 'intense' ? 0 : Math.max(o.lidAdd, musicMode === 'calm' ? 0.38 * sstep(-0.2, 0.5, Math.sin(T * 0.11) + 0.4 * Math.sin(T * 0.29)) : 0));
    if (singX && singX.wide && T >= blinkUntil) lid = Math.min(lid, 0.06 + 0.3 * stg.bow);   // a sheet that asks for a wide stare keeps the eyes open (a potoo otherwise lets its lids droop); blinks still happen
    if (speaking) { o.jaw = Math.max(o.jaw, env * 0.75); hpitch -= 7 * env; o.hy += 1.6 * env; o.by -= 0.8 * env; o.tpitch += 6 * env; o.throat = env; }
    if (singX) { const s = singNow, tl = clamp(singX.tilt || 0, 0, 1); singTilt += (tl - singTilt) * 0.08; o.jaw = Math.max(o.jaw, 2.3 * s * clamp(singX.gape || 1, 1, 1.6)); hpitch -= 2 + 3 * singTilt; hroll += (singX.side || 1) * 2.5 * singTilt; o.hy += 0.5 * s + 0.6 * singTilt; o.throat = Math.max(o.throat || 0, clamp(singX.throat || 0, 0, 0.25)); if (!singX.wide) o.lidAdd = Math.max(o.lidAdd, 0.2 * singTilt); }   // singing a song: quick, small beak movements that follow the syllables, the throat feathers stirring, and the head tipping up and a little aside on the high and the long notes, all laid over whatever move the bird is doing
    else { singTilt *= 0.9; if (singNow > 0.03) { const s = singNow; o.jaw = Math.max(o.jaw, 0.25 + 1.6 * s); hpitch -= 6 * s + 12 * s * s; o.hy += 1.2 * s; o.throat = Math.max(o.throat || 0, s); o.lidAdd = Math.max(o.lidAdd, 0.3 * s); } }
    // the head stays put in space while the body sways and bumps under it
    o.hx += clamp(95 * Math.sin((c.broll.x - branchAngle * 0.12) * RAD) * 0.6, -8, 8); o.hy -= clamp(0.045 * c.by.v, -2.5, 2.5);
    o.tyaw -= 1.1 * (c.broll.x - branchAngle * 0.12);             // and the tail swings out against a lean
    if (asleep) { hyaw = sleepSide * 124; hpitch = 16; hroll = -sleepSide * 6; o.hy = -5 + 0.5 * breath; o.hx = sleepSide * 2; o.by = -2.4 + 0.3 * breath; fluff = Math.max(fluff, 0.95); lid = 1; o.byaw = baseYaw; o.jaw = 0; o.tpitch = 2.2 * breath; o.tyaw = 0; }
    if (!asleep && T > nextBlink) { blinkUntil = T + 0.11; nextBlink = T + (rnd() < 0.2 ? 0.3 : rr(1.6, 5.5)); }
    // one foot drawn up into the belly feathers: for the wing-and-leg stretch, and to rest on one leg when drowsy or asleep
    const rest1 = (asleep ? T - sleptAt > 5 : mood === 'sleepy' && (!act || act.name === 'grind') && T - moodAt > 4) && !speaking;
    for (let i = 0; i < 2; i++) feet[i].tap = o.tapF === i ? clamp(o.tap, 0, 1) : 0;   // a toe tap to the music: the toes lift off the branch and come down on the beat
    for (let i = 0; i < 2; i++) feet[i].tkT = Math.max(o.leg === i ? o.legK : 0, rest1 && tuckSide === i && feet[0].p >= 1 && feet[1].p >= 1 ? 1 : 0);
    let shift = 0; for (let i = 0; i < 2; i++) { const f = feet[i], sd = i ? -1 : 1; if (f.p < 1) shift += sd * (f.p < 0 ? sstep(-0.6, 0, f.p) : 1 - sstep(0.55, 1, f.p)); shift += sd * 2.4 * ease(f.tk) * (o.leg === i ? 0 : 1); }
    o.bx += 1.7 * shift; o.broll -= 1.6 * clamp(shift, -1.6, 1.6);
    const set = {perch: o.perch, bx: o.bx, crest: o.crest, fore: o.fore, byaw: o.byaw, bpitch: o.bpitch, broll: o.broll + branchAngle * 0.12, by: o.by, hyaw, hpitch, hroll, hx: o.hx, hy: o.hy, hz: o.hz, jaw: o.jaw, lid, fluff, ruffle: o.ruffle, throat: o.throat,
      tpitch: o.tpitch - 0.5 * c.bpitch.x, tyaw: o.tyaw - 0.09 * c.byaw.v - 0.25 * c.perch.v, tfan: o.tfan, wingR: o.wingR, wingL: o.wingL, spR: o.spR, spL: o.spL, dim: asleep ? 1 : 0, angle: branchAngle, zoom: zoomT};
    { const W = o.whip; c.crest.w = W ? 26 : 4.5; c.crest.z = W ? 0.42 : 1; c.fore.w = W ? 26 : 7; c.fore.z = W ? 0.42 : 0.8; c.hpitch.w = W ? 34 : 20; }
    { const q = quick && !asleep && !act ? qS : 0, m = (a, b) => a + (b - a) * q; c.hyaw.w = m(21, 46); c.hroll.w = m(17, 40); if (!o.whip) c.hpitch.w = m(20, 44); for (const k of ['hyaw', 'hpitch', 'hroll']) c[k].z = m(k === 'hroll' ? 0.85 : 0.88, 0.74);
      c.hy.w = m(15, 30); c.hz.w = m(14, 28); c.byaw.w = m(4.2, 9); c.bpitch.w = m(6.5, 15); c.broll.w = m(7, 13); c.by.w = m(9.5, 16); }   // how far toward the quick style this kind of bird goes   // quick style: snaps in about 0.1 s with a tiny overshoot   // headbanging: a quick head and a crest that flings and wobbles
    const slow = asleep ? 0.33 : 1, n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n;
    for (const k in c) { const s = c[k], w = s.w * (k === 'dim' || k === 'angle' || k === 'lid' ? 1 : slow); s.t = set[k]; for (let i = 0; i < n; i++) { s.v += (w * w * (s.t - s.x) - 2 * s.z * w * s.v) * h; s.x += s.v * h; } }
    if (!overlay) { SCENE.a += clamp(SCENE.t - SCENE.a, -dt / 1.5, dt / 1.6); if (SCENE.px > 0 && SCENE.img && SCENE.img.complete) { SCENE.px = Math.max(0, SCENE.px - dt / 1.6); if (!SCENE.px) SCENE.pimg = null; } }
    if (!overlay) { const w = 10.5, z = 0.2, n2 = Math.max(1, Math.ceil(dt / 0.012)), h2 = dt / n2; for (let i = 0; i < n2; i++) { SHARED.dipV += (-w * w * SHARED.dip - 2 * z * w * SHARED.dipV) * h2; SHARED.dip += SHARED.dipV * h2; } }   // the branch gives under a push-off or a landing and springs back
    { // things worn have weight of their own: a pendant swings on after the body moves, and a hat lags a tilt of the head
      const hv = c.bx.v + c.perch.v + 0.2 * c.byaw.v, vv = c.by.v, hr = c.hroll.v + 0.35 * c.hyaw.v, hy = c.hy.v + c.by.v, J = JIG;
      J.vx -= 1.9 * (hv - J.lh); J.vy -= 1.7 * (vv - J.lv); J.z += (clamp(c.bpitch.x * 0.16, -1, 4.5) + Math.abs(J.x) * 0.15 - J.z) * Math.min(1, dt * 7); J.va -= (hr - J.lr) * 0.3; J.vh -= (hy - J.ly) * 0.2; J.lh = hv; J.lv = vv; J.lr = hr; J.ly = hy;
      const n2 = Math.max(1, Math.ceil(dt / 0.012)), h2 = dt / n2;
      for (let i = 0; i < n2; i++) { J.vx += (-70 * J.x - 2.2 * J.vx) * h2; J.x += J.vx * h2; J.vy += (-150 * J.y - 5 * J.vy) * h2; J.y += J.vy * h2; J.va += (-260 * J.a - 13 * J.va) * h2; J.a += J.va * h2; J.vh += (-330 * J.h - 18 * J.vh) * h2; J.h += J.vh * h2; }
      J.x = clamp(J.x, -7, 7); J.y = clamp(J.y, -4, 4); J.a = clamp(J.a, -8, 8); J.h = clamp(J.h, -1.3, 1.3);
    }
    { const ty = c.tyaw.x + FAST.tyaw; tlag += (ty - tlag) * Math.min(1, dt * 14); tailBend = clamp((tlag - ty) * RAD * 1.1, -0.45, 0.45); }   // the long tail feathers trail behind the rump
    // feet: each one steps on its own when the body has moved far enough away from it
    const half = 11 * SZ * Math.max(0.62, Math.cos(c.byaw.x * RAD));
    let worst = -1, we = 2.6; const moving = feet[0].p < 1 || feet[1].p < 1;
    for (let i = 0; i < 2; i++) {
      const f = feet[i], rest = c.perch.x + (i ? half : -half) + c.perch.v * 0.1;
      f.tk = clamp(f.tk + Math.sign(f.tkT - f.tk) * dt / 0.55, Math.min(f.tk, f.tkT), Math.max(f.tk, f.tkT)); if (f.tk > 0.02) { if (f.tk < 0.06 && f.tkT === 0) f.grip = 0; continue; }
      if (f.flex < 1) f.flex = Math.min(1, f.flex + dt / 0.5); if (f.grip < 1) f.grip = Math.min(1, f.grip + dt / 0.22);
      if (f.p < 1) {                                             // below zero the foot is still down while the weight moves off it
        const was = f.p; f.p = Math.min(1, f.p + dt / 0.15);
        if (was < 0 && f.p >= 0) { f.from = f.u; f.to = c.perch.x + (i ? half : -half) + c.perch.v * 0.16; }
        if (f.p > 0) { f.u = lerp(f.from, f.to, ease(f.p)); f.lift = Math.sin(PI * f.p); if (f.p >= 1) { f.grip = 0; f.lift = 0; c.by.v -= 5; } }
      } else { f.lift = 0; const e = Math.abs(rest - f.u) + (Math.sign(c.perch.v) === (i ? 1 : -1) ? 0.4 : 0); if (e > we) { we = e; worst = i; } }
    }
    if (worst >= 0 && !moving && feet[1 - worst].tk < 0.02) { const f = feet[worst]; f.p = -0.6; f.flex = 1; c.by.v -= 7; c.tpitch.v += 30; }
  }

  // ----- drawing -----
  let cv, g, visible = false, raf = 0, last = 0, manual = false, bgC = null, branchC = null, cw = 0, ch_ = 0, sc = 1, cx = 0, cy = 0;
  const M = [0, 1, 2, 3, 4, 5, 6].map(() => ({m: new Float64Array(9), t: new Float64Array(3)}));
  function rot(yaw, pitch, roll, out) {
    const cy_ = Math.cos(yaw * RAD), sy = Math.sin(yaw * RAD), cp = Math.cos(pitch * RAD), spn = Math.sin(pitch * RAD), cr = Math.cos(roll * RAD), sr = Math.sin(roll * RAD);
    // Ry * Rx * Rz
    out[0] = cy_ * cr + sy * spn * sr; out[1] = -cy_ * sr + sy * spn * cr; out[2] = sy * cp;
    out[3] = cp * sr; out[4] = cp * cr; out[5] = -spn;
    out[6] = -sy * cr + cy_ * spn * sr; out[7] = sy * sr + cy_ * spn * cr; out[8] = cy_ * cp;
    return out;
  }
  const mul = (a, b, o) => { for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]; return o; };
  const app = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
  const tmpA = new Float64Array(9), tmpB = new Float64Array(9);
  const JIG = {z: 0, x: 0, vx: 0, y: 0, vy: 0, a: 0, va: 0, h: 0, vh: 0, lh: 0, lv: 0, lr: 0, ly: 0};
  const O = [0, 0, 0];                                          // where the body's perch point is, in stage units
  const NL = 12, SK = [], BL = {m: new Float64Array(9), t: new Float64Array(3)}; for (let i = 0; i <= NL; i++) SK.push({m: new Float64Array(9), t: new Float64Array(3)});
  function child(bone, local, piv, off, q0) {                       // a part that turns about a point on its parent (the body)
    const b = M[0], q = q0 || M[bone], lp = app(local, piv), tl = [piv[0] + off[0] - lp[0], piv[1] + off[1] - lp[1], piv[2] + off[2] - lp[2]], w = app(b.m, tl), s = SZ;
    mul(b.m, local, q.m); q.t[0] = b.t[0] + s * w[0]; q.t[1] = b.t[1] + s * w[1]; q.t[2] = b.t[2] + s * w[2];
  }
  function pose() {
    const c = ch, s = SZ, an = c.angle.x * RAD;
    const px = c.perch.x + c.bx.x + FAST.bx; O[0] = px * Math.cos(an) + FLY.x * s; O[1] = px * Math.sin(an) + (c.by.x - 6.5) * s + FLY.y * s; O[2] = 0;
    rot(c.byaw.x + FAST.byaw, c.bpitch.x, c.broll.x + FAST.broll, M[0].m); M[0].t.set(O);
    const hoff = [c.hx.x, c.hy.x, c.hz.x], hyw = c.hyaw.x + FAST.hyaw, hrl = c.hroll.x + FAST.hroll, hl = rot(hyw, c.hpitch.x, hrl, tmpA);
    // head: turns about a point low in the skull; the upper beak lifts a touch when the mouth opens
    const hp = [HC[0] + HPIV[0], HC[1] + HPIV[1], HC[2] + HPIV[2]];
    child(1, hl, hp, hoff); const hm = M[1], hcW = app(hm.m, HC); hm.t[0] += s * hcW[0]; hm.t[1] += s * hcW[1]; hm.t[2] += s * hcW[2];   // head feathers are stored relative to the head's centre
    // jaw: hangs from a hinge behind the beak
    const jl = rot(0, c.jaw.x * (G && G.wide ? 21 : 13), 0, tmpB), hinge = G && G.wide ? [0, -3.4 * HS, 1.5 * HS] : [0, -7.4 * HS, 5 * HS], jh = app(jl, hinge), jt = [hinge[0] - jh[0], hinge[1] - jh[1], hinge[2] - jh[2]], jw = app(hm.m, jt);
    mul(hm.m, jl, M[2].m); M[2].t[0] = hm.t[0] + s * jw[0]; M[2].t[1] = hm.t[1] + s * jw[1]; M[2].t[2] = hm.t[2] + s * jw[2];
    for (let k = 0; k <= NL; k++) {                               // the neck: a run of in-between poses from the shoulders (0) to the skull (1)
      const w = k / NL, u = 1 - w;
      child(0, rot(hyw * w, c.hpitch.x * w, hrl * w, tmpB), [hp[0] * w, 84 * u + hp[1] * w, 9.5 * u + hp[2] * w], [hoff[0] * w, hoff[1] * w, hoff[2] * w], SK[k]);
    }
    child(4, rot(c.tyaw.x + FAST.tyaw, -c.tpitch.x, 0, tmpB), [0, 6, -30], [0, 0, 0]);
    child(5, rot(26 * c.wingR.x, 0, 40 * c.wingR.x + FLY.flap, tmpB), [15, 76, 0], [0, 0, 0]);
    child(6, rot(-26 * c.wingL.x, 0, -40 * c.wingL.x - FLY.flap, tmpB), [-15, 76, 0], [0, 0, 0]);
  }
  const LX = -0.58, LY = 0.72, LZ = 0.38;
  function project() {
    const c = ch, s = SZ, fluff = c.fluff.x, ruf = c.ruffle.x, thr = c.throat.x, jawOpen = c.jaw.x, fanT = c.tfan.x, crest = c.crest.x, tooUp = sstep(0.72, 1, crest), fore = c.fore.x, wR = c.wingR.x, wL = c.wingL.x, spR = c.spR.x, spL = c.spL.x;
    let n = 0;
    for (let i = 0; i < NS; i++) {
      const f = S[i]; let b = M[f.bone];
      if (f.sk >= 0) { const a = f.sk * NL, k = Math.min(NL - 1, a | 0), u = a - k, A = SK[k], B2 = SK[k + 1]; for (let j = 0; j < 9; j++) BL.m[j] = A.m[j] + (B2.m[j] - A.m[j]) * u; for (let j = 0; j < 3; j++) BL.t[j] = A.t[j] + (B2.t[j] - A.t[j]) * u; b = BL; }
      const m = b.m;
      if (f.mouth && jawOpen < 0.08) continue;
      let lift = f.lift + f.fl * (0.3 * fluff + ruf * 0.55 * (0.5 + 0.5 * Math.sin(T * 31 + f.ph * 3))) + 0.02 * Math.sin(T * 1.7 + f.ph) + (f.th ? thr * 0.22 : 0) + (f.hd ? crest * 0.2 * f.fl : 0) + (f.fh ? fore * 0.5 * f.fh : 0) + (f.cr ? (TOO ? f.cr * (0.02 + 0.72 * tooUp) + 0.12 * f.cr * Math.sin(T * 1.1 + f.ph) * tooUp : f.cr * (0.06 + 0.62 * crest)) : 0);
      const dsp = f.fl * 2.6 * fluff + f.br * 1.0 * breath + (f.th ? thr * 1.1 : 0) + (f.fh ? fore * 1.5 * f.fh : 0);
      let tx = f.tx, ty = f.ty, tz = f.tz; if (TOO && f.sgl) tx *= 0.15 + 0.85 * tooUp;   // a resting crest is gathered into one sheaf; raised, it opens into a fan
      if (f.fan) { const a = f.fan * (f.bone === 4 ? 0.05 * fanT + 0.004 * breath : 0.075 * (f.bone === 5 ? wR : wL)); tx += a; }
      if (f.bone === 4) tx += tz * tailBend * f.lag;
      let fnx = f.nx, fny = f.ny, fnz = f.nz, px, py, pz, len = f.l, wid = f.w;
      const w = f.sp ? ease(clamp((f.bone === 5 ? spR : spL) * 1.55 - f.su * 0.55, 0, 1)) : 0;     // the wing opens from the shoulder outward and folds from the tip in
      if (w > 0.002) {                                           // wing feathers slide from their folded place to their open one
        const u = 1 - w; fnx = fnx * u + f.snx * w; fny = fny * u + f.sny * w; fnz = fnz * u + f.snz * w; const nl = Math.hypot(fnx, fny, fnz) || 1; fnx /= nl; fny /= nl; fnz /= nl;
        tx = tx * u + f.stx * w; ty = ty * u + f.sty * w; tz = tz * u + f.stz * w; const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
        px = (f.x + f.nx * dsp) * u + f.sx * w; py = (f.y + f.ny * dsp) * u + f.sy * w; pz = (f.z + f.nz * dsp) * u + f.sz * w; if (f.sl) len = f.l * u + f.sl * w; lift *= u; wid = f.sw ? f.w * u + f.sw * w : f.w;
      } else { px = f.x + f.nx * dsp; py = f.y + f.ny * dsp + (f.up ? jawOpen * 0.5 : 0); pz = f.z + f.nz * dsp; }
      if (TOO && f.sgl) {                                         // (every length of a plume, the first one too)                                         // a cockatoo's crest: at rest it lies back over the crown in one sheaf and only the tips sweep up (as in the photos Kyle's bird was matched to);
        // raised, every length bends a little further than the last, so the plumes open into a forward-curling fan. Each length's direction is a blend of the two
        const L = f.sgl * HS * lerp(lerp(0.4, 0.85, f.u), 1, tooUp), cu = f.curl * tooUp, dir = j => { const a = lift + j * cu, ca = Math.cos(a), sa = Math.sin(a), E = [tx * ca + fnx * sa, ty * ca + fny * sa, tz * ca + fnz * sa]; if (tooUp > 0.999) return E;
          const R = norm([tx * 0.15, Math.sin(f.ra[Math.min(j, 2)]), -Math.cos(f.ra[Math.min(j, 2)])]); return norm([lerp(R[0], E[0], tooUp), lerp(R[1], E[1], tooUp), lerp(R[2], E[2], tooUp)]); };
        for (let j = 0; j < f.seg; j++) { const d = dir(j); px += d[0] * L; py += d[1] * L; pz += d[2] * L; } const d = dir(f.seg); tx = d[0]; ty = d[1]; tz = d[2]; lift = 0; wid *= lerp(0.6, 1, tooUp);   // at rest each length has its own angle up from straight back (f.ra): the rear plumes rise steeply and curl forward at the tip, the front ones lie low beneath them
      } else if (f.seg) { const L = f.sgl * HS, cu = f.curl; for (let j = 0; j < f.seg; j++) { const a = lift + j * cu, ca = Math.cos(a), sa = Math.sin(a); px += (tx * ca + fnx * sa) * L; py += (ty * ca + fny * sa) * L; pz += (tz * ca + fnz * sa) * L; } lift += f.seg * cu; }   // a later length of a crest plume starts where the one before it ends, and bends further
      if (f.two && f.bone !== 4 && w <= 0.002) wid = f.w * (1 + 1.5 * (f.bone === 5 ? wR : wL));     // a lifted wing shows the breadth of its flight feathers
      const cl = Math.cos(lift), sl = Math.sin(lift); tx = tx * cl + fnx * sl; ty = ty * cl + fny * sl; tz = tz * cl + fnz * sl;
      const nx = m[0] * fnx + m[1] * fny + m[2] * fnz, ny = m[3] * fnx + m[4] * fny + m[5] * fnz, both = f.two || f.cr || w > 0.15 || (f.bone === 5 ? wR > 0.08 : f.bone === 6 && wL > 0.08);   // a wing held away from the body shows its underside too
      const X = b.t[0] + s * (m[0] * px + m[1] * py + m[2] * pz), Y = b.t[1] + s * (m[3] * px + m[4] * py + m[5] * pz), Z = b.t[2] + s * (m[6] * px + m[7] * py + m[8] * pz);
      const nz = m[6] * fnx + m[7] * fny + m[8] * fnz;
      if (camL > 0.3 && (f.bone === 5 || f.bone === 6) && w < 0.15 && (f.bone === 5 ? wR : wL) < 0.08 && Z < M[0].t[2] - 3 * s) continue;   // from close up a folded wing on the far side is hidden by the body (it would show through the soft breast feathers)
      if (!both && (f.thin && PK ? nz * (1 - PK * Z) + PK * (nx * (PCX - X) + ny * (PCY - Y)) : nz) < (f.thin ? 0.1 + 0.3 * camL : -0.32)) continue;   // with the camera close, which way a fine barred feather faces it depends on where it is (under the chin they turn away)       // fine barred feathers seen edge-on at the outline are left out, so their bars do not stick out as ticks
      const TX = m[0] * tx + m[1] * ty + m[2] * tz, TY = m[3] * tx + m[4] * ty + m[5] * tz, TZ = m[6] * tx + m[7] * ty + m[8] * tz;
      let BX = ny * TZ - nz * TY, BY = nz * TX - nx * TZ;         // across the feather
      const o8 = i * 8, pzf = PK ? pz1(Z) : 1; scr[o8] = PCX + (X - PCX) * pzf; scr[o8 + 1] = PCY + (Y - PCY) * pzf; pzs[i] = pzf; scr[o8 + 2] = TX; scr[o8 + 3] = TY; scr[o8 + 4] = BX; scr[o8 + 5] = BY;
      let lit = 0.5 + 0.5 * (nx * LX + ny * LY + (both ? Math.abs(nz) : nz) * LZ); lit = Math.pow(lit, 1.25) * f.ao * 1.12 * (1 + 0.1 * Math.min(0, ny));
      scr[o8 + 6] = lit; scr[o8 + 7] = nz; lens[i] = len * pzf; wids[i] = wid * pzf;
      depth[i] = Z + ((camL > 0 && (f.bone === 5 || f.bone === 6) && Z < M[0].t[2] ? f.bias * (1 - Math.min(1, 2 * camL)) : f.bias) - 16 * w) * s; order[n++] = i;   // from close up the far wing hides behind the body rather than lying over its chest    // an open wing sorts behind the body, so the belly always covers its root
    }
    const ord = order.subarray(0, n); ord.sort((a, b2) => depth[a] - depth[b2]);
    return n;
  }
  function drawItems(from, to) {
    const s = SZ * sc;
    for (let q = from; q < to; q++) {
      const i = order[q], f = S[i], o8 = i * 8, X = cx + scr[o8] * sc, Y = cy - scr[o8 + 1] * sc;
      if (f.kind === 2) { drawEye(f, X, Y, o8); continue; }
      if (f.kind === 3) { drawBeak(); continue; }
      if (f.kind === 4) { drawWear(f.wf, f.wb); continue; }
      if (f.kind === 5) { drawSkin(f.side); continue; }
      let tx = scr[o8 + 2], ty = scr[o8 + 3], bx = scr[o8 + 4], by = scr[o8 + 5];
      const m = f.m, k = clamp(Math.round(scr[o8 + 6] * (K - 1) + (f.kind || f.bone === 1 ? 0 : (f.v - 1) * 0.35)), 0, K - 1), sx = (f.v * K + k) * (m.w + 2);
      if (f.kind === 1) {                                      // smooth dab: a disc lying on the surface
        const tl = Math.hypot(tx, ty), bl = Math.hypot(bx, by), mn = 0.45;
        if (tl < mn) { if (tl < 0.01) { tx = 0; ty = mn; } else { tx *= mn / tl; ty *= mn / tl; } } if (bl < mn) { if (bl < 0.01) { bx = mn; by = 0; } else { bx *= mn / bl; by *= mn / bl; } }
      } else {
        const tl = Math.hypot(tx, ty), bl = Math.hypot(bx, by), mt = f.two ? 0.12 : f.thin ? 0.16 : 0.42, mb = f.two ? 0.5 : f.thin ? 0.14 : 0.55;
        if (tl < mt) { if (tl < 0.01) { tx = 0; ty = -mt; } else { tx *= mt / tl; ty *= mt / tl; } } if (bl < mb) { if (bl < 0.01) { bx = mb; by = 0; } else { bx *= mb / bl; by *= mb / bl; } }
      }
      const al = f.dn ? clamp(ch.ruffle.x * 2.2, 0, 0.95) : f.a; if (f.dn && al < 0.03) continue;
      if (al < 1 || f.mouth) g.globalAlpha = f.mouth ? clamp(ch.jaw.x * 3, 0, 1) : al;
      g.setTransform(bx * wids[i] * s, -by * wids[i] * s, tx * lens[i] * s, -ty * lens[i] * s, X, Y);
      g.drawImage(atlas, sx, m.y, m.w, m.h, -0.5, -f.anchor, 1, 1);
      if (al < 1 || f.mouth) g.globalAlpha = 1;
    }
  }
  function drawEye(f, X, Y, o8) {                                // a glossy dark bead standing a little proud of the feathers, in a ring of bare blue-grey lid skin
    const nz = scr[o8 + 7]; if (nz < 0.04) return;
    const a = sstep(0.04, 0.22, nz), s = SZ * sc * pzs[o8 >> 3], R = (G ? G.eyeR : TOO ? 2.6 : BUD ? 2.45 : 2.7) * HS * s, m = M[1].m, lid = clamp(ch.lid.x, 0, 1);
    // the eye's own "up" and "forward" on the head, as they fall on the screen
    let ux = m[1], uy = m[4], fx = m[2] * 0.8 - m[0] * f.side * 0.6, fy = m[5] * 0.8 - m[3] * f.side * 0.6;
    const fl = Math.max(0.3, Math.hypot(fx, fy)), ul = Math.max(0.5, Math.hypot(ux, uy)); if (Math.hypot(fx, fy) < 0.3) { fx = 0.3; fy = 0; } if (Math.hypot(ux, uy) < 0.5) { ux = 0; uy = 0.5; }
    { const sq = 1 - 0.45 * sstep(0.6, 1, lid); ux *= sq; uy *= sq; }                              // shut tight, the eye is a narrow slit, not a disc
    g.setTransform(fx * R, -fy * R, -ux * R, uy * R, X, Y); g.globalAlpha = a;      // local y points down the head
    const IR = G ? G.iris : JAY || TOO || TIEL ? IRD : IRB, SKIN = G ? G.skin : JAY ? [58, 58, 68] : TOO ? [214, 226, 242] : TIEL ? [150, 152, 160] : [176, 184, 204], skinD = G ? G.skinD : JAY ? [30, 30, 38] : TOO ? [176, 184, 198] : TIEL ? [104, 106, 116] : [128, 136, 160];        // a budgie's lid skin is pale blue-grey whatever colour its feathers are
    // the soft shadow the eyeball throws on the feathers below it
    let gr = g.createRadialGradient(0, 0.34, 0.7, 0, 0.34, 1.6); gr.addColorStop(0, 'rgba(60,62,84,.42)'); gr.addColorStop(1, 'rgba(60,62,84,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0.34, 1.6, 0, 7); g.fill();
    // the lid ring
    const LR = G && G.ring ? G.ring : BUD ? 1.08 : G && G.tou ? 1.5 : TOO ? 1.5 : 1.22; gr = g.createRadialGradient(0, 0, 0.78, 0, 0, LR); gr.addColorStop(0, css(skinD, 0.95)); if (G && G.ring) { gr.addColorStop(0.2, css(SKIN, 1)); gr.addColorStop(0.86, css(SKIN, 1)); gr.addColorStop(1, css(SKIN, 0)); } else { gr.addColorStop(0.45, css(SKIN, BUD ? 0.7 : 0.9)); gr.addColorStop(0.8, css(SKIN, BUD ? 0.35 : 0.55)); gr.addColorStop(1, css(SKIN, 0)); }   // a lovebird's ring of bare white skin is broad and has a clean edge
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, LR, 0, 7); g.fill();
    // the eyeball: black pupil, a narrow grey iris, dark at the rim where it curves away under the lids
    gr = g.createRadialGradient(0, 0.02, 0, 0, 0, 0.94); const pk = BUD ? 0.62 : 0.4; gr.addColorStop(0, '#050404'); gr.addColorStop(pk, '#0a0808'); gr.addColorStop(pk + 0.07, IR[0]); gr.addColorStop(pk + 0.12, IR[1]); gr.addColorStop(BUD ? 0.82 : 0.8, IR[2]); gr.addColorStop(0.9, IR[3]); gr.addColorStop(0.97, '#2c2828'); gr.addColorStop(1, 'rgba(34,30,32,.9)');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 0.94, 0, 7); g.fill();
    // its roundness: shade from the brow above, and a faint light creeping round the lower edge
    gr = g.createLinearGradient(0, -0.94, 0, 0.5); gr.addColorStop(0, 'rgba(8,8,14,.6)'); gr.addColorStop(0.5, 'rgba(8,8,14,.15)'); gr.addColorStop(1, 'rgba(8,8,14,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 0.94, 0, 7); g.fill();
    gr = g.createRadialGradient(0, -0.5, 0.95, 0, -0.5, 1.5); gr.addColorStop(0, 'rgba(200,210,230,0)'); gr.addColorStop(0.75, 'rgba(200,210,230,.3)'); gr.addColorStop(1, 'rgba(200,210,230,0)');
    g.save(); g.beginPath(); g.arc(0, 0, 0.9, 0, 7); g.clip(); g.fillStyle = gr; g.fillRect(-1, 0, 2, 1); g.restore();
    {                                                            // two lids, an upper and a lower, meeting on a line that slants down toward the beak; in a blink the lower one does most of the travelling
      const cU = lerp(-1.46, 0.16, lid), cL = lerp(1.74, 0.16, lid), k0 = -0.02, k1 = 0.1;      // the opening is an almond with a corner at the back and one toward the beak
      g.save(); g.rotate(0.36); g.beginPath(); g.arc(0, 0, 1.13, 0, 7); g.clip();
      const lg = g.createLinearGradient(0, -1.1, 0, 1.1); lg.addColorStop(0, css(skinD, 1)); lg.addColorStop(0.3, css(SKIN, 1)); lg.addColorStop(0.62, css(mixc(SKIN, [236, 238, 246], 0.4), 1)); lg.addColorStop(1, css(skinD, 1));
      g.fillStyle = lg;
      g.beginPath(); g.moveTo(-1.12, k0); g.quadraticCurveTo(0, cU, 1.12, k1); g.lineTo(1.3, -1.4); g.lineTo(-1.3, -1.4); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(-1.12, k0); g.quadraticCurveTo(0, cL, 1.12, k1); g.lineTo(1.3, 1.4); g.lineTo(-1.3, 1.4); g.closePath(); g.fill();
      g.lineWidth = 0.09; g.lineCap = 'round'; g.strokeStyle = 'rgba(52,50,70,.8)';
      g.beginPath(); g.moveTo(-1.12, k0); g.quadraticCurveTo(0, cU, 1.12, k1); g.stroke();
      g.strokeStyle = 'rgba(52,50,70,' + (0.45 + 0.3 * lid).toFixed(2) + ')'; g.beginPath(); g.moveTo(-1.12, k0); g.quadraticCurveTo(0, cL, 1.12, k1); g.stroke();
      g.strokeStyle = 'rgba(244,246,252,.35)'; g.lineWidth = 0.06; g.beginPath(); g.moveTo(-1.0, k0 + 0.16); g.quadraticCurveTo(0, cL + 0.2, 1.0, k1 + 0.16); g.stroke();
      g.restore();
    }
    if (lid < 0.7) {                                             // a crisp glint on the side the light comes from, and a softer one beside it from the sky
      g.setTransform(1, 0, 0, 1, X - R * 0.27 * fl, Y - R * 0.36); g.globalAlpha = a * (1 - lid / 0.7) * 0.95;
      let r = R * 0.2; gr = g.createRadialGradient(0, 0, 0, 0, 0, r); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
      g.setTransform(1, 0, 0, 1, X + R * 0.22 * fl, Y - R * 0.1); g.globalAlpha = a * (1 - lid / 0.7) * 0.16; r = R * 0.34; gr = g.createRadialGradient(0, 0, 0, 0, 0, r); gr.addColorStop(0, 'rgba(190,210,240,.8)'); gr.addColorStop(1, 'rgba(190,210,240,0)'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
    }
    g.globalAlpha = 1;
  }
  // a budgie's beak is mostly hidden in its face feathers: the hook is short and curls back under, and the lower mandible sits up inside it (Kyle, 2026-12-05)
  const BEAKV = 1;   // 0: the short pale beak of PR 77; 1: the full-size yellow beak of before, but rooted under the cere
  const budU = (y, z) => { if (BEAKV) { const r = 1 - sstep(-6, -0.5, y); return [y, z - 2.2 * (1 - r) * (1 - r)]; } const r = 1 - sstep(-7.5, -1.2, y); if (y >= BCY) return [y, z - 2.4]; const k = sstep(-4, -12.5, y); return [BCY + (y - BCY) * 0.84, z - 1.1 * k * k - 2.4 * (1 - r) * (1 - r)]; }, budW = y => lerp(BEAKV ? 0.95 : 0.72, 1, sstep(-1.2, -6.5, y)), budL = (y, z) => BEAKV ? [y, z] : [y + 2, z - 2.6];
  // The beak, cere and lower mandible are small smooth meshes rather than feathers, so they keep a clean edge and a soft shine.
  const MESH = (() => {
    const out = [], bz = (u, a, b, c) => (1 - u) * (1 - u) * a + 2 * u * (1 - u) * b + u * u * c;
    function grid(bone, col, nu, nv, fn) { const v = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) v.push(fn(i / nu, j / nv)); out.push({bone, col, nu, nv, v, w: new Float32Array(v.length * 4)}); }
    grid(1, [214, 192, 88], 32, 26, (u, q) => {                 // upper mandible: hooked, wide under the cere, coming to a point
      const cy = bz(u, -1.2, -5.6, -12.5), cz = bz(u, 15.6, 19.2, 16.2), T = norm([0, bz(u + 0.01, -1.2, -5.6, -12.5) - cy, bz(u + 0.01, 15.6, 19.2, 16.2) - cz]), N = [0, T[2], -T[1]];
      const tipR = Math.sqrt(Math.min(1, (1 - u) * 5)), w = 4.7 * Math.pow(1 - Math.pow(u, 1.7), 0.7) * tipR + 0.05, d = 4.1 * (1 - 0.62 * u) * tipR + 0.05, al = (-138 + 276 * q) * RAD, sa = Math.sin(al), ca = Math.cos(al);
      return [w * sa, cy + N[1] * d * ca, cz + N[2] * d * ca, ...norm([sa / w, N[1] * ca / d + T[1] * 0.3 * u, N[2] * ca / d + T[2] * 0.3 * u])];
    });
    grid(2, [200, 182, 96], 14, 20, (u, q) => {                   // lower mandible: a small cup tucked under the hook
      const la = (-88 + 150 * u) * RAD, lo = (-92 + 184 * q) * RAD, d = [Math.sin(lo) * Math.cos(la), Math.sin(la), Math.cos(lo) * Math.cos(la)];
      const fw = Math.max(0, d[2]), tp = 1 - 0.55 * fw * fw;      // a scoop that narrows and shallows toward its front, which tucks in behind the hook
      return [d[0] * 3.0 * tp, -8.3 + (d[1] > 0 ? d[1] * 1.2 : d[1] * 2.8 * tp), 13.6 + d[2] * 3.5, ...norm([d[0] / 4.6, d[1] / 3.6, d[2] / 3.6])];
    });
    grid(1, null, 22, 44, (u, q) => {                            // cere: one fleshy band saddling the top of the beak, flattish in front, a shallow groove down its middle and its lower edge dipping at the sides
      const la = (-80 + 170 * u) * RAD, lo = (-100 + 200 * q) * RAD, cl = Math.pow(Math.cos(la), 0.5), sl = Math.sin(la), d = [Math.sin(lo) * cl, sl, Math.cos(lo) * cl];
      const x = d[0] * 5.1, ax = Math.abs(x), mid = Math.exp(-x * x / 1.4), side = sstep(1.5, 5, ax), yy = sl > 0 ? sl * 2.9 * (1 - 0.1 * mid - 0.22 * side * side) : sl * (2.1 + 1.3 * side);
      return [x, 1.5 + yy, 15.7 + d[2] * 1.9 * (1 - 0.07 * mid) * Math.pow(Math.max(0.05, Math.cos(lo)), 0.25), ...norm([d[0] / 5.1 - Math.sign(x) * 0.05 * mid * Math.min(1, ax), d[1] / 3.4, d[2] / 2.2])];
    });
    return out;
  })();
  // A cockatoo's bill: deep and strongly hooked, the upper half arching well out from the face and curling down and back to a sharp point over a broad, rounded lower half.
  // There is no bare cere: the face feathers grow down over the root of the bill, so the bill comes straight out of the feathers as one dark grey piece.
  const MESHT = (() => {
    const out = [], cb = (u, a, b, c, d) => { const v = 1 - u; return v * v * v * a + 3 * v * v * u * b + 3 * v * u * u * c + u * u * u * d; }, C = [0, -4, 11];
    // each half is a surface between two curves seen from the side: the upper half between its ridge and its cutting edge, the lower half between its rim and its chin.
    // Across it the surface bows out to the full width at the middle, so it reads as one solid piece of horn, not a tube
    function surf(bone, col, nu, nv, P, cf) {
      const v = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = i / nu, q = j / nv, e = 0.004, p = P(u, q), a = sub(P(Math.min(1, u + e), q), P(Math.max(0, u - e), q)), b = sub(P(u, Math.min(1, q + e)), P(u, Math.max(0, q - e)));
        let n = norm(cross(a, b)); if (n[0] * (p[0] - C[0]) + n[1] * (p[1] - C[1]) + n[2] * (p[2] - C[2]) < 0) n = [-n[0], -n[1], -n[2]]; v.push([p[0], p[1], p[2], n[0], n[1], n[2]]); }
      out.push({bone, col, nu, nv, v, w: new Float32Array(v.length * 4), cf});
    }
    const Ry = u => cb(u, 4.6, 4.6, -4.6, -13.6), Rz = u => cb(u, 17.0, 22.4, 24.4, 19.8);           // the ridge: out from the feathers, over in a high arch, down to the point
    const Ey = u => cb(u, -5.4, -6.6, -9.6, -13.4), Ez = u => cb(u, 15.2, 17.4, 19.4, 19.8);         // the cutting edge, from the corner of the mouth to the same point
    surf(1, [56, 56, 62], 40, 32, (u, q) => { const al = (2 * q - 1) * PI / 2, c = Math.pow(Math.cos(al), 0.55), w = 4.9 * Math.pow(Math.max(0, 1 - Math.pow(u, 1.6)), 0.6) * Math.min(1, (1 - u) * 3.2) + 0.05;
      return [w * Math.sin(al), lerp(Ey(u), Ry(u), c), lerp(Ez(u), Rz(u), c) - 1.6 * (1 - c) * (1 - u)]; }, (u, q) => { const e = Math.abs(2 * q - 1); return mixc(mixc([64, 66, 74], [104, 108, 118], 0.55 * sstep(0.55, 1, u) * (1 - e)), [22, 22, 26], 0.75 * sstep(0.86, 1, e)); });   // slate grey, paler toward the point, darkening to the cutting edge
    const Ty = u => cb(u, -5.2, -6.0, -8.4, -10.6), Tz = u => cb(u, 14.4, 16.2, 17.6, 18.2);          // the lower half's rim, tucked inside the upper's cutting edge
    const By = u => cb(u, -11.2, -14.6, -14.2, -10.6), Bz = u => cb(u, 12.8, 14.2, 17.0, 18.2);        // and its rounded chin
    surf(2, [50, 50, 56], 22, 24, (u, q) => { const al = (2 * q - 1) * PI / 2, c = Math.pow(Math.cos(al), 0.7), w = 4.8 * Math.pow(Math.max(0, 1 - Math.pow(u, 2.2)), 0.55) + 0.05;
      return [w * Math.sin(al), lerp(Ty(u), By(u), c), lerp(Tz(u), Bz(u), c) + 0.8 * c * (1 - u)]; }, (u, q) => { const e = Math.abs(2 * q - 1); return mixc([72, 74, 82], [26, 26, 30], 0.7 * sstep(0.8, 1, e)); });
    return out;
  })();
  // A lovebird's beak is big for its size: deep and broad at the root, its ridge bowing well forward before the short hook, and a heavy rounded lower beak
  // under it. There is no bare cere to see: the red feathers of the forehead come right down onto the root of the beak (photos of wild birds).
  const MESHL = (() => {
    const out = [], bz = (u, a, b, c) => (1 - u) * (1 - u) * a + 2 * u * (1 - u) * b + u * u * c;
    function grid(bone, col, nu, nv, fn) { const v = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) v.push(fn(i / nu, j / nv)); out.push({bone, col, nu, nv, v, w: new Float32Array(v.length * 4)}); }
    const CY = [-1.6, -4.6, -12.6], CZ = [14.6, 20.6, 16.6];
    grid(1, [226, 214, 176], 34, 28, (u, q) => {
      const cy = bz(u, ...CY), cz = bz(u, ...CZ), T = norm([0, bz(u + 0.01, ...CY) - cy, bz(u + 0.01, ...CZ) - cz]), N = [0, T[2], -T[1]];
      const tipR = Math.sqrt(Math.min(1, (1 - u) * 5)), w = 5.2 * Math.pow(1 - Math.pow(u, 1.5), 0.62) * tipR + 0.05, d = 5.4 * (1 - 0.58 * u) * tipR + 0.05, al = (-136 + 272 * q) * RAD, sa = Math.sin(al), ca = Math.cos(al);
      return [w * sa, cy + N[1] * d * ca, cz + N[2] * d * ca, ...norm([sa / w, N[1] * ca / d + T[1] * 0.3 * u, N[2] * ca / d + T[2] * 0.3 * u])];
    });
    grid(2, [214, 200, 160], 16, 22, (u, q) => {                   // the lower beak: a broad rounded scoop, wider than a budgie's and showing below the hook
      const la = (-88 + 150 * u) * RAD, lo = (-94 + 188 * q) * RAD, d = [Math.sin(lo) * Math.cos(la), Math.sin(la), Math.cos(lo) * Math.cos(la)];
      const fw = Math.max(0, d[2]), tp = 1 - 0.45 * fw * fw;
      return [d[0] * 2.4 * tp, -7.8 + (d[1] > 0 ? d[1] * 1.1 : d[1] * 2.3 * tp), 15 + d[2] * 3.2, ...norm([d[0] / 4.4, d[1] / 3.8, d[2] / 3.6])];
    });
    return out;
  })();
  // A potoo's mouth is nothing like a parrot's beak: a slit running right round the front of its broad head from below one eye to below the other, with only a
  // small hooked nail of bill at the middle. The upper lip is part of the skull; the lower lip is the rim of a wide jaw that drops away like a frog's, showing a cavern of pink.
  let MESHP = null; const YR = -0.15, SPAN = 82 * RAD;
  function potooMesh() {
    const out = [], P = [0, -0.12, 0.9928], U = [0, 0.9928, 0.12], body = hex(spec.body), face = hex(spec.face), dark = mixc(body, K3, 0.6), horn = [58, 50, 44];
    const at = (a, yk, off) => { const d = norm([Math.sin(a), yk, Math.cos(a)]), th = Math.acos(clamp(d[1] * P[1] + d[2] * P[2], -1, 1)), ps = Math.atan2(d[0], d[1] * U[1] + d[2] * U[2]); return [headPt(th, ps, off), d]; };
    const grid = (bone, nu, nv, fn, cf, extra) => { const v = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) v.push(fn(i / nu, j / nv)); out.push(Object.assign({bone, col: null, nu, nv, v, w: new Float32Array(v.length * 4), cf}, extra)); };
    const tipK = a => Math.exp(-a * a / 0.045), bark = (u, q, k) => mixc(mixc(mixc(face, body, 0.5 + 0.35 * noise(u * 13, q * 2.2)), dark, clamp(0.22 + 0.3 * noise(u * 9 + 2, q * 3 + 1), 0, 1) * 0.55), horn, k);
    // the back of the mouth, seen only when the jaw drops
    grid(1, 40, 6, (u, q) => { const a = (2 * u - 1) * SPAN * 0.97, [p, d] = at(a, lerp(YR + 0.02, YR - 0.3, q), -2.6); return [p[0], p[1], p[2], d[0], d[1] + 0.5, d[2]]; }, (u, q) => mixc([226, 150, 150], [120, 44, 60], clamp(0.25 + 1.1 * q - 0.6 * Math.abs(2 * u - 1), 0, 1)), {inner: 1});
    // the floor of the mouth and the tongue, riding on the jaw
    grid(2, 40, 6, (u, q) => { const a = (2 * u - 1) * SPAN * 0.95, [p] = at(a, YR - 0.03, 0.4), k = 1 - q; return [p[0] * (1 - 0.8 * q), p[1] - 3.2 * Math.sin(PI * q * 0.8), lerp(p[2], 1, q * 0.85), 0, 1, 0.25]; }, (u, q) => mixc([238, 170, 168], [150, 62, 78], clamp(0.2 + q * 0.9, 0, 1)), {inner: 1});
    // the lower lip and chin: the front of the jaw
    grid(2, 44, 12, (u, q) => { const a = (2 * u - 1) * SPAN, k = tipK(a), [p, d] = at(a, lerp(YR - 0.012, YR - 0.3, q), (q < 0.5 ? lerp(1.0, 0.1, q * 2) : lerp(0.1, -1.6, (q - 0.5) * 2)) + 0.8 * k * Math.max(0, 1 - 2 * q)); return [p[0], p[1], p[2], d[0], d[1] - 0.25 * Math.max(0, 1 - 2 * q), d[2]]; }, (u, q) => q < 0.07 ? mixc(bark(u, q, 0), [40, 32, 28], 0.6) : mixc(mixc(bark(u, q, 0), face, 0.3 * sstep(0.12, 0.4, q)), dark, 0.7 * sstep(0.12, 0.4, q) * sstep(0.42, 0.62, noise(u * 13, q * 3.5 + 7)))); // the chin reaches well down the throat, so the open mouth's back wall never shows below it (Kyle, 2026-12-18)
    // the upper lip, with the little hooked bill at its middle
    grid(1, 44, 7, (u, q) => { const a = (2 * u - 1) * SPAN, k = tipK(a), [p, d] = at(a, lerp(YR, YR + 0.06, q), lerp(1.5, 0.1, q) + 3.4 * k * (1 - q) * (1 - q)); return [p[0], p[1] - 2.6 * k * (1 - q) * (1 - q), p[2], d[0], d[1] + 0.25 * (1 - q), d[2]]; }, (u, q) => { const k = tipK((2 * u - 1) * SPAN) * (1 - 0.5 * q); return q < 0.14 ? mixc(bark(u, q, k), [34, 28, 24], 0.65) : bark(u, q, k); });
    return out;
  }
  // A toucan's bill: far longer than its head, deep and narrow like a blade, gently curving down to a blunt tip. Orange, redder along the ridge and on the lower half,
  // with a black band where it meets the face and a black oval at the tip.
  function toucanMesh() {
    const out = [], c = hex(spec.cheek), yel = mixc(c, [252, 204, 64], 0.6), red = mixc(c, [224, 66, 22], 0.65), blk = [8, 8, 10], LEN = 86, Z0 = 11;
    const grid = (bone, nu, nv, fn, cf, extra) => { const v = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) v.push(fn(i / nu, j / nv)); out.push(Object.assign({bone, col: [1, 1, 1], nu, nv, v, w: new Float32Array(v.length * 4), cf}, extra)); };
    // the line where the two halves meet runs almost straight out from the face and dips only near the tip; the top ridge is a long, even arch above it
    const cy = u => -3.4 + 7 * u * (1 - u) - 9 * u * u * u, dU = u => 17 * Math.pow(1 - Math.pow(u, 3.4), 0.52) * (1 - 0.12 * u) + 0.05, wU = u => 6.8 * Math.pow(1 - Math.pow(u, 3), 0.55) * (1 - 0.3 * u) + 0.05;
    grid(1, 6, 6, (u, q) => [wU(0) * 0.9 * (2 * u - 1), cy(0) + 3 - 13 * q, Z0 + 0.8, 0, 0, 1], (u, q) => mixc([40, 12, 14], [16, 6, 8], clamp(0.3 + 0.9 * Math.abs(q - 0.35), 0, 1)), {inner: 1});   // the back of the mouth, so an open bill shows a throat and not the face feathers behind it
    for (const sd of [1, -1]) grid(1, 6, 3, (u, q) => [sd * (wU(0) * (1 - 0.08 * u) + 0.25), cy(0) - 0.2 + (q - 0.5) * 1.5 * (1 - u) - 0.5 * u, Z0 + 0.6 - 4.6 * u, sd, 0, 0.2], () => [14, 12, 14]);
    const dL = u => 10.2 * Math.pow(1 - Math.pow(u, 3), 0.55) * (1 - 0.3 * u) + 0.05, wL = u => 6.2 * Math.pow(1 - Math.pow(u, 3), 0.55) * (1 - 0.3 * u) + 0.05, LK = 1;
    // the roof and floor of the mouth, seen only when the bill opens
    grid(1, 30, 4, (u, q) => [wU(u) * 0.92 * (2 * q - 1), cy(u) + 1.2 * (1 - Math.pow(2 * q - 1, 2)), Z0 + LEN * u, 0, -1, 0.1], u => mixc([150, 70, 30], [60, 30, 20], 0.3 + 0.5 * (1 - u)), {inner: 1});
    grid(2, 30, 4, (u, q) => [wL(u) * 0.92 * (2 * q - 1), cy(u * LK) - 0.4 - 1.0 * (1 - Math.pow(2 * q - 1, 2)), Z0 + LEN * LK * u, 0, 1, 0.1], u => mixc([226, 120, 50], [120, 50, 30], 0.2 + 0.6 * (1 - u)), {inner: 1});
    grid(2, 70, 22, (u, q) => { const al = (-94 + 188 * q) * RAD, sa = Math.sin(al), ca = Math.cos(al), w = wL(u), d = dL(u); return [w * sa, cy(u * LK) - 0.3 - d * ca, Z0 + LEN * LK * u, ...norm([sa / w, -ca / d, 0.08 + 0.4 * u * u])]; },
      (u, q) => { const side = Math.abs(2 * q - 1); return mixc(mixc(mixc(mixc(c, [232, 52, 14], clamp(0.6 + 0.4 * sstep(0.2 + 0.4 * noise(u * 40, 5.3), 0.9, 1 - side) + 0.2 * sstep(0.6, 1, u), 0, 1)), yel, 0.15 * sstep(0.6, 1, u)), [70, 26, 14], 0.85 * sstep(0.9, 0.985, side)), blk, 1 - sstep(0.045, 0.055, u + 0.012 * side)); }, {glow: 1});
    grid(1, 110, 44, (u, q) => { const al = (-97 + 194 * q) * RAD, sa = Math.sin(al), ca = Math.cos(al), w = wU(u), d = dU(u); return [w * sa, cy(u) + d * ca, Z0 + LEN * u, ...norm([sa / w, ca / d, 0.08 + 0.5 * u * u])]; },
      (u, q) => { const side = Math.abs(2 * q - 1), tip = sstep(1.04, 0.96, Math.hypot((u - 0.93) / 0.19, (side - 1) / 0.86)), base = 1 - sstep(0.04, 0.05, u + 0.012 * side), ridge = (1 - sstep(0.03, 0.16, side)) * sstep(0.04, 0.2, u), edge = sstep(0.34 + 0.34 * noise(u * 46, 3.1) + 0.12 * noise(u * 110, 7.7), 0.98, side) * (0.75 + 0.25 * sstep(0.3, 0.9, u)), cut = sstep(0.93, 0.99, side);
        return mixc(mixc(mixc(mixc(mixc(yel, c, sstep(0.05, 0.6, u) * 0.45), red, 0.8 * ridge), [232, 48, 14], edge), [60, 22, 12], 0.9 * cut), blk, Math.max(tip, base)); }, {glow: 1});
    return out;
  }
  // An African grey's bill: big, black and heavily hooked. The upper half rises from under a small bare cere, arches forward and curls down into a long
  // pointed hook that reaches well past the lower half; the lower half is a deep, broad scoop tucked inside it. Shut, the hook covers its front.
  function agMesh() {
    const out = [], grid = (bone, nu, nv, fn, cf, extra) => { const v = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) v.push(fn(i / nu, j / nv));
      if (extra && extra.nn) for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const P = (a, b) => v[clamp(a, 0, nu) * (nv + 1) + clamp(b, 0, nv)], du = sub(P(i + 1, j), P(i - 1, j)), dv = sub(P(i, j + 1), P(i, j - 1)); let n = norm(cross(du, dv)); if (i === nu) n = norm(sub(P(i, j), P(i - 1, j))); const q = v[i * (nv + 1) + j]; v[i * (nv + 1) + j] = [q[0], q[1], q[2], ...n]; }
      out.push(Object.assign({bone, col: null, nu, nv, v, w: new Float32Array(v.length * 4), cf}, extra)); };
    const cub = (u, a, b, c, d) => { const k = 1 - u; return k * k * k * a + 3 * k * k * u * b + 3 * k * u * u * c + u * u * u * d; };
        // the inside of the mouth, seen only when it opens: a dark throat and a thick dark-grey tongue
    grid(1, 6, 6, (u, q) => [4.2 * (2 * u - 1), -4.5 - 5 * q, 12.6, 0, 0, 1], (u, q) => mixc([52, 26, 30], [26, 14, 16], q), {inner: 1});
    grid(2, 10, 12, (u, q) => { const la = (-80 + 160 * u) * RAD, lo = (-90 + 180 * q) * RAD, d = [Math.sin(lo) * Math.cos(la), Math.sin(la), Math.cos(lo) * Math.cos(la)]; return [d[0] * 2.6, -8.4 + d[1] * 1.3, 14.4 + d[2] * 2.6, ...norm([d[0], d[1] + 0.6, d[2]])]; }, () => [70, 66, 72], {inner: 1});
    // the lower half: a deep cup, broad at the back, narrowing to a chisel edge at the front
    grid(2, 18, 24, (u, q) => { const la = (-88 + 150 * u) * RAD, lo = (-94 + 188 * q) * RAD, d = [Math.sin(lo) * Math.cos(la), Math.sin(la), Math.cos(lo) * Math.cos(la)], fw = Math.max(0, d[2]), tp = 1 - 0.45 * fw * fw;
      return [d[0] * AGB.lw * tp, AGB.ly + (d[1] > 0 ? d[1] * 1.6 : d[1] * AGB.ld * tp), AGB.lz + d[2] * AGB.ll, ...norm([d[0] / AGB.lw, d[1] / AGB.ld, d[2] / AGB.ll])]; },
      (u, q) => mixc(mixc([30, 30, 36], [60, 60, 66], 0.35 * sstep(0.55, 1, u)), [14, 14, 18], 0.5 * sstep(0.8, 1, Math.abs(2 * q - 1))));
    // the upper half: an arch of horn over the lower one. Its top line (the ridge) rises from the cere, curves forward and down into the hook; its lower edge
    // runs from the corner of the mouth to the same point, so the hook is a thick, solid claw. Each slice across it is a rounded arch, open underneath.
    const bz3 = (u, P) => [cub(u, P[0][0], P[1][0], P[2][0], P[3][0]), cub(u, P[0][1], P[1][1], P[2][1], P[3][1])];
    grid(1, 48, 26, (u, q) => { const T = bz3(u, AGB.top), Bt = bz3(u, AGB.bot), k = Math.sqrt(Math.min(1, (1 - u) * 5)), w = AGB.w * Math.pow(1 - u * u, 0.55) * k + 0.06, al = (-90 + 180 * q) * RAD, c = Math.cos(al), bul = 1 + 0.12 * Math.sin(PI * q) * (1 - u);
      return [w * Math.sin(al) * bul, Bt[0] + (T[0] - Bt[0]) * Math.pow(c, 0.7), Bt[1] + (T[1] - Bt[1]) * Math.pow(c, 0.7)]; },
      (u, q) => { const side = Math.abs(2 * q - 1); return mixc(mixc(mixc([36, 36, 42], [76, 76, 84], 0.55 * sstep(0.6, 1, u)), [92, 92, 100], 0.22 * (1 - sstep(0.04, 0.25, side)) * sstep(0.15, 0.7, u)), [16, 16, 20], 0.55 * sstep(0.86, 1, side)); }, {glow: 1, nn: 1});
    // the cere: a small band of bare pale skin over the root of the bill, with the two nostrils in it
    const cer = (u, q) => { const la = (-70 + 160 * u) * RAD, lo = (-100 + 200 * q) * RAD, cl = Math.pow(Math.cos(la), 0.5), d = [Math.sin(lo) * cl, Math.sin(la), Math.cos(lo) * cl]; return [d, d[0] * AGB.cw, AGB.cy + d[1] * (d[1] > 0 ? 2.0 : 1.4)]; };
    grid(1, 14, 30, (u, q) => { const [d, x, y] = cer(u, q); return [x, y, AGB.cz + d[2] * 2.2, ...norm([d[0] / AGB.cw, d[1] / 2, d[2] / 2.2])]; },
      (u, q) => { const [, x, y] = cer(u, q), dx = Math.abs(x) - 1.7, dy = y - AGB.cy - 0.9, nr = Math.exp(-(dx * dx + dy * dy) / 0.45); return mixc(mixc(mixc([232, 230, 224], [190, 188, 184], 0.35 * sstep(0.4, 1, Math.abs(x) / AGB.cw)), [150, 148, 146], 0.35 * sstep(0.3, -1.4, y - AGB.cy)), [40, 34, 34], 0.9 * nr); });   // the same pale skin as the face patch, so the two read as one
    return out;
  }
  const AGB = {top: [[5.2, 14.2], [7.8, 21.6], [3.8, 28.6], [-10.8, 23.2]], bot: [[-4.4, 14.6], [-4.4, 20.6], [-5.4, 24.6], [-10.8, 23.2]], w: 4.8, lw: 3.8, ly: -6.6, ld: 5, lz: 16.8, ll: 5.4, cw: 6.2, cy: 5.3, cz: 14.0};
  // ... and its bare face. AGP(th, ps), in degrees round the head from the beak: under 1 inside the patch. It reaches from the root of the beak back past the eye,
  // deepest in front where it meets the beak. The patch is drawn as smooth skin with a clean edge (Kyle: colour borders on real birds are crisp).
  const AGF = {u: 46, back: 40, front: 35, v: 0.5, h: 18, hf: 6};
  const agUV = (th, ps) => { const a = Math.abs(((ps % 360) + 540) % 360 - 180); return [th, (a - 72) * Math.sin(Math.max(8, th) * RAD)]; };
  const agH = u => AGF.h + AGF.hf * clamp((AGF.u - u) / AGF.front, 0, 1);
  const AGP = (th, ps) => { const [u, v] = agUV(th, ps), x = (u - AGF.u) / (u < AGF.u ? AGF.front : AGF.back), y = (v - AGF.v) / agH(u); return x * x + y * y; };
  let AGS = null;
  function agSkin(side) {
    const nr = 12, na = 64, v = [], col = [];
    for (let i = 0; i <= nr; i++) for (let j = 0; j <= na; j++) {
      const r = i / nr, a = j / na * 2 * PI, x = r * Math.cos(a), y = r * Math.sin(a), u = AGF.u + x * (x < 0 ? AGF.front : AGF.back), vv = AGF.v + y * agH(u), th = u * RAD, ps = side * (72 + vv / Math.sin(Math.max(8, u) * RAD)) * RAD, f = headFrame(th, ps, 0.35);
      v.push([f.p[0], f.p[1], f.p[2], f.n[0], f.n[1], f.n[2]]);
      const de = Math.hypot(u - 57, vv), wr = Math.pow(Math.max(0, Math.sin(de * 1.5 + 0.6 * Math.sin(a * 5))), 10) * sstep(4, 7, de);   // fine creases ringing the eye
      col.push(mixc(mixc(mixc([236, 234, 228], [198, 196, 192], 0.22 * wr), [186, 186, 186], 0.35 * sstep(24, 14, u)), [150, 150, 152], 0.3 * sstep(0.84, 1, r)));
    }
    return {v, col, nu: nr, nv: na, w: new Float32Array(v.length * 4)};
  }
  function drawSkin(side) {
    if (!AGS) return; const ms = AGS[side > 0 ? 0 : 1], b = M[1], m = b.m, s = SZ, w = ms.w, hl = Math.hypot(LX, LY, LZ + 1), qs = [];
    for (let i = 0; i < ms.v.length; i++) { const v = ms.v[i], x = v[0] * HS, y = v[1] * HS, z = v[2] * HS, zr = m[6] * x + m[7] * y + m[8] * z, Z = b.t[2] + s * zr;
      w[i * 4] = SX(b.t[0] + s * (m[0] * x + m[1] * y + m[2] * z), Z); w[i * 4 + 1] = SY(b.t[1] + s * (m[3] * x + m[4] * y + m[5] * z), Z); w[i * 4 + 2] = zr;
      const nx = m[0] * v[3] + m[1] * v[4] + m[2] * v[5], ny = m[3] * v[3] + m[4] * v[4] + m[5] * v[5], nz = m[6] * v[3] + m[7] * v[4] + m[8] * v[5];
      w[i * 4 + 3] = nz < -0.1 ? -1 : Math.pow(0.5 + 0.5 * (nx * LX + ny * LY + nz * LZ), 0.9) + 0.12 * Math.pow(Math.max(0, (nx * LX + ny * LY + nz * (LZ + 1)) / hl), 12); }
    const W = ms.nv + 1; g.setTransform(1, 0, 0, 1, 0, 0); g.lineJoin = 'round'; g.lineWidth = Math.max(0.5, 0.1 * s * sc);
    for (let i = 0; i < ms.nu; i++) for (let j = 0; j < ms.nv; j++) {
      const a = i * W + j, bq = a + 1, c = a + W + 1, d = a + W, la = w[a * 4 + 3], lb = w[bq * 4 + 3], lc = w[c * 4 + 3], ld = w[d * 4 + 3]; if (la < 0 || lb < 0 || lc < 0 || ld < 0) continue;
      const lit = (la + lb + lc + ld) / 4, cc = shade(ms.col[a], 0.1 + 0.82 * lit); g.fillStyle = g.strokeStyle = css(cc);
      g.beginPath(); g.moveTo(w[a * 4], w[a * 4 + 1]); g.lineTo(w[bq * 4], w[bq * 4 + 1]); g.lineTo(w[c * 4], w[c * 4 + 1]); g.lineTo(w[d * 4], w[d * 4 + 1]); g.closePath(); g.fill(); g.stroke(); }
  }
  // A sun conure's bill: a parrot's, black and heavy. The upper half is a deep arched hood whose ridge curves over and down into a sharp hook; its sides come
  // down to a cutting edge that runs back to the corner of the mouth. The lower half is a deep rounded scoop that sits up inside the hook and drops with the jaw.
  function conureMesh() {
    const out = [], bz = (u, a, b, c, d) => { const v = 1 - u; return v * v * v * a + 3 * v * v * u * b + 3 * v * u * u * c + u * u * u * d; };
    const grid = (bone, nu, nv, P, cf, extra) => { const v = [], C = [0, -7, 12]; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = i / nu, q = j / nv, p = P(u, q), e = 1e-3,
        du = sub(P(Math.min(1, u + e), q), P(Math.max(0, u - e), q)), dq = sub(P(u, Math.min(1, q + e)), P(u, Math.max(0, q - e))); let n = norm(cross(du, dq)); const o = extra && extra.inner ? -1 : 1;
        if ((n[0] * (p[0] - C[0]) + n[1] * (p[1] - C[1]) + n[2] * (p[2] - C[2])) * o < 0) n = [-n[0], -n[1], -n[2]]; v.push([p[0], p[1], p[2], n[0], n[1], n[2]]); }
      out.push(Object.assign({bone, col: [1, 1, 1], nu, nv, v, w: new Float32Array(v.length * 4), cf}, extra)); };
    // the ridge (culmen) and the cutting edge (tomium) of the upper half, as y, z curves from the face to the point of the hook
    const CU = u => [bz(u, 3.6, 4.2, -3, -16.8), bz(u, 15.2, 23.4, 28.2, 22.2)], TU = u => [bz(u, -6.8, -8.4, -10.6, -16.8), bz(u, 13.8, 19.4, 23.6, 22.2)];
    const WU = u => 6.1 * Math.pow(Math.max(0, 1 - Math.pow(u, 1.5)), 0.62) + 0.08;
    const up = (u, q) => { const sd = q < 0.5 ? -1 : 1, s = Math.abs(2 * q - 1), c = CU(u), t = TU(u), k = Math.pow(s, 1.6), bulge = Math.sin(PI * s) * 0.9 * (1 - u);
      return [sd * WU(u) * Math.pow(Math.sin(s * PI / 2), 0.55), lerp(c[0], t[0], k), lerp(c[1], t[1], k) + bulge]; };
    const dark = (u, q) => { const s = Math.abs(2 * q - 1); return mixc(mixc([74, 78, 84], [36, 38, 42], sstep(0.45, 1, u)), [86, 86, 94], 0.35 * (1 - s) * sstep(0.1, 0.6, u) * (1 - sstep(0.75, 1, u))); };
    // the inside of the mouth, seen only when the jaw drops
    grid(1, 10, 8, (u, q) => { const t = TU(u * 0.8), x = (2 * q - 1) * WU(u * 0.8) * 0.85; return [x, t[0] + 1.6 * (1 - Math.pow(2 * q - 1, 2)), t[1] - 0.4]; }, () => [70, 30, 36], {inner: 1});
    grid(2, 8, 8, (u, q) => { const x = (2 * q - 1) * 4 * (1 - 0.6 * u); return [x, -8.8 - 1.2 * (1 - Math.pow(2 * q - 1, 2)), lerp(13, 19.5, u)]; }, (u, q) => mixc([180, 90, 100], [96, 40, 52], 0.4 + 0.5 * Math.abs(2 * q - 1)), {inner: 1});
    // the lower half: its top edge runs under the upper edge, its chin (gonys) curves up to a blunt front tucked inside the hook
    const LT = u => [bz(u, -7.2, -8, -9.1, -10.4), bz(u, 13.2, 16.6, 19.6, 21.4)], LB = u => [bz(u, -16.2, -17.6, -16.2, -11.2), bz(u, 12.4, 15.8, 19.8, 21.6)], WL = u => 5.6 * Math.pow(Math.max(0, 1 - Math.pow(u, 2.4)), 0.55) + 0.08;
    grid(2, 30, 26, (u, q) => { const a = PI * q, t = LT(u), b = LB(u), k = Math.pow(Math.sin(a), 0.8); return [-Math.cos(a) * WL(u) * (0.75 + 0.25 * Math.sin(a)), lerp(t[0], b[0], k), lerp(t[1], b[1], k) + 0.6 * Math.sin(a) * (1 - u)]; },
      (u, q) => mixc([56, 58, 64], [86, 90, 96], 0.3 * Math.sin(PI * q) * (1 - u)), {});
    grid(1, 40, 34, up, dark, {});
    return out;
  }
  // A rainbow lorikeet's bill: short and deep, curving hard down from a narrow root to a fine hook, coral red deepening at the base and paler at the tip,
  // with a broad lower mandible that shows below it. The small dark cere sits flush on top and is the same piece: the bill's colour runs up into it.
  function loriMesh() {
    const out = [], bz = (u, a, b, c) => (1 - u) * (1 - u) * a + 2 * u * (1 - u) * b + u * u * c, cU = hex(spec.cheek), red = mixc(cU, [214, 44, 34], 0.62), pale = mixc(cU, [250, 176, 96], 0.55), cere = G.cere;
    const grid = (bone, nu, nv, fn, cf, extra) => { const v = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) v.push(fn(i / nu, j / nv)); out.push(Object.assign({bone, col: [1, 1, 1], nu, nv, v, w: new Float32Array(v.length * 4), cf}, extra)); };
    grid(1, 6, 6, (u, q) => [3.2 * (2 * u - 1), -2 - 7 * q, 12.6, 0, 0, 1], (u, q) => mixc([70, 22, 26], [28, 10, 12], q), {inner: 1});   // the back of the mouth, seen only when the bill opens
    const Y = u => bz(u, 0.6, -2.4, -12.6), Z = u => bz(u, 14.6, 23.6, 18.2);
    grid(1, 34, 26, (u, q) => {                                   // upper mandible: deep at the root, pinched at the sides, arching over into a hook
      const cy = Y(u), cz = Z(u), T = norm([0, Y(u + 0.01) - cy, Z(u + 0.01) - cz]), N = [0, T[2], -T[1]];
      const tipR = Math.sqrt(Math.min(1, (1 - u) * 6)), w = 4.4 * Math.pow(1 - Math.pow(u, 1.5), 0.75) * tipR + 0.05, d = 4.6 * (1 - 0.6 * u) * tipR + 0.05, al = (-136 + 272 * q) * RAD, sa = Math.sin(al), ca = Math.cos(al);
      return [w * sa * (ca > 0 ? 1 - 0.16 * ca : 1), cy + N[1] * d * ca, cz + N[2] * d * ca, ...norm([sa / w, N[1] * ca / d + T[1] * 0.3 * u, N[2] * ca / d + T[2] * 0.3 * u])];
    }, (u, q) => mixc(mixc(red, pale, 0.85 * sstep(0.35, 1, u)), cere, 0.85 * (1 - sstep(0.02, 0.11, u))));
    grid(2, 16, 20, (u, q) => {                                   // lower mandible: a broad scoop under the hook, its front edge showing as a pale rim
      const la = (-84 + 148 * u) * RAD, lo = (-94 + 188 * q) * RAD, dd = [Math.sin(lo) * Math.cos(la), Math.sin(la), Math.cos(lo) * Math.cos(la)];
      const fw = Math.max(0, dd[2]), tp = 1 - 0.45 * fw * fw;
      return [dd[0] * 3.5 * tp, -8.4 + (dd[1] > 0 ? dd[1] * 1.4 : dd[1] * 3.1 * tp), 14.6 + dd[2] * 4.2, ...norm([dd[0] / 4.6, dd[1] / 3.6, dd[2] / 3.6])];
    }, (u, q) => mixc(mixc(red, [150, 30, 26], 0.25), pale, 0.5 * sstep(0.55, 1, u) * sstep(0.2, 0.6, 1 - Math.abs(2 * q - 1))));
    grid(1, 14, 30, (u, q) => {                                   // the cere: a narrow dark saddle over the root of the bill, half hidden in the forehead feathers
      const la = (-70 + 160 * u) * RAD, lo = (-100 + 200 * q) * RAD, cl = Math.pow(Math.cos(la), 0.5), sl = Math.sin(la), dd = [Math.sin(lo) * cl, sl, Math.cos(lo) * cl];
      return [dd[0] * 3.9, 1.6 + sl * (sl > 0 ? 1.6 : 1.3), 15 + dd[2] * 1.4 * Math.pow(Math.max(0.05, Math.cos(lo)), 0.25), ...norm([dd[0] / 3.9, dd[1] / 2.2, dd[2] / 1.6])];
    }, (u, q) => mixc(cere, red, 0.35 * (1 - sstep(0.1, 0.5, u))));
    return out;
  }
  const MESHJ = (() => {                                        // a jay's bill: straight, stout and black, the upper half overlapping the lower
    const out = [];
    function grid(bone, col, nu, nv, fn) { const v = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) v.push(fn(i / nu, j / nv)); out.push({bone, col, nu, nv, v, w: new Float32Array(v.length * 4), jay: 1}); }
    const cyU = u => -3.4 - 1.5 * u - 1.5 * u * u, zU = u => 15 + 19 * u;
    grid(1, [50, 50, 58], 24, 22, (u, q) => { const al = (-104 + 208 * q) * RAD, sa = Math.sin(al), ca = Math.cos(al), k = Math.pow(1 - u, 0.68), w = 4.3 * k + 0.05, d = 4.0 * k + 0.05; return [w * sa, cyU(u) + d * ca, zU(u), ...norm([sa / w, ca / d, 0.22])]; });
    grid(2, [42, 42, 50], 18, 18, (u, q) => { const al = (-96 + 192 * q) * RAD, sa = Math.sin(al), ca = Math.cos(al), k = Math.pow(1 - u, 0.68), w = 3.8 * k + 0.05, d = 3.0 * k + 0.05; return [w * sa, cyU(u * 0.9) - 0.15 - d * ca, 15 + 17 * u, ...norm([sa / w, -ca / d, 0.22])]; });
    return out;
  })();
  // Things the bird can wear. Each is a small smooth mesh fixed to the skull, so it rides every bob, tilt and yawn with the head.
  // Everything worn is built again for each kind of bird (and body build), so a hat sits on that bird's crown and glasses wrap round its own eyes.
  let WEAR = {}, WEARKEY = '', HT = {dy: 0, k: 1}, REF0 = null;
  const headRef = () => { const sv = CAP; CAP = 0; let top = -99; for (let d = 60; d <= 130; d += 5) top = Math.max(top, headPt(d * RAD, 0, 0)[1]); const wid = headPt(95 * RAD, 90 * RAD, 0)[0]; CAP = sv; return {top, wid}; };
  function wearRefit() {
    if (!spec.wear) return;                                     // built only when something is worn (it takes a moment), and again only for another kind of bird or a clearly different build
    const key = [spec.type || '', Math.round(clamp(spec.build, 0, 1) * 4)].join(); if (key === WEARKEY) return; WEARKEY = key;
    if (!REF0) { const sv = [G, TOO, JAY, TIEL]; G = null; TOO = JAY = TIEL = false; REF0 = headRef(); [G, TOO, JAY, TIEL] = sv; }
    const r = headRef(); HT = {dy: r.top - REF0.top, k: r.wid / REF0.wid}; const sv = CAP; CAP = 0; WEAR = makeWear(); CAP = sv;
  }
  function makeWear() {
    const TI = 9 * RAD, ct = Math.cos(TI), st = Math.sin(TI), C = [0, 13.6, -1.6], hk = HT.k;
    const place = (x, y, z, nx, ny, nz) => [C[0] + x * hk, C[1] + HT.dy + (y * ct + z * st) * hk, C[2] + (-y * st + z * ct) * hk, ...norm([nx, ny * ct + nz * st, -ny * st + nz * ct])];   // set on the crown of the head, tipped a little back
    const mk = (nu, nv, fn, col, extra) => { const v = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) v.push(fn(i / nu, j / nv)); return Object.assign({nu, nv, v, w: new Float32Array(v.length * 4), col}, extra); };
    const NP = 5, peak = u => Math.pow(1 - Math.abs(2 * ((u * NP + 0.5) % 1) - 1), 1.25), crownH = u => 3.1 + 5.4 * peak(u);
    const ring = (u, h) => { const a = u * 2 * PI, fl = 1 + 0.05 * h; return [Math.sin(a) * 8.9 * fl, h, Math.cos(a) * 9.7 * fl, a]; };
    const gems = []; for (let k = 0; k < NP; k++) { const u = k / NP, t = ring(u, crownH(u) + 0.5), b = ring(u, 1.6); gems.push({p: place(t[0], t[1], t[2], Math.sin(t[3]), 0.2, Math.cos(t[3])), r: 1.15, c: [246, 242, 232]}, {p: place(b[0] * 1.02, b[1], b[2] * 1.02, Math.sin(b[3]), 0, Math.cos(b[3])), r: 1.0, c: k % 2 ? [60, 96, 200] : [196, 40, 58]}); }
    const crown = mk(80, 6, (u, v) => { const q = ring(u, v * crownH(u)); return place(q[0], q[1], q[2], Math.sin(q[3]), 0.12, Math.cos(q[3])); },
      (u, v) => { const h = (v + 0.5 / 6) * crownH(u); return h < 0.75 || (h > 2.7 && h < 3.3) ? [188, 138, 40] : [232, 186, 64]; }, {gems, inner: [150, 104, 34], spec: 0.75, open: 1});
    const HH = 17, cone = (u, v) => { const a = u * 2 * PI, r = 7.4 * (1 - v) + 0.15; return [Math.sin(a) * r, v * HH, Math.cos(a) * r * 1.06, a]; };
    const party = mk(48, 8, (u, v) => { const q = cone(u, v); return place(q[0], q[1], q[2], Math.sin(q[3]), 0.42, Math.cos(q[3])); },
      (u, v) => v < 0.07 ? [246, 240, 228] : (Math.floor((u + v * 0.45) * 8) % 2 ? [232, 78, 96] : [250, 214, 92]), {gems: [{p: place(0, HH + 0.8, 0, 0, 1, 0), r: 2.3, c: [246, 240, 228], soft: 1, top: 1}], spec: 0.15});
    // a shape turned on a lathe (hats): pf(u, v) gives [x, y, z] before it is set on the head; normals come from the surface itself
    const HD = 1.2, placeH = (x, y, z, nx, ny, nz) => place(x, y - HD, z + 0.4, nx, ny, nz);   // hats are pulled down onto the head
    const lathe = (nu, nv, pf, col, extra) => { const e = 0.004, m = mk(nu, nv, (u, v) => { const v0 = clamp(v, e, 1 - e), q = pf(u, v), a = sub(pf(u + e, v0), pf(u - e, v0)), b = sub(pf(u, v0 + e), pf(u, v0 - e)), n = norm(cross(a, b)); return placeH(q[0], q[1], q[2], n[0], n[1], n[2]); }, col, extra); return m; };
    const seg = (v, pts) => { let i = 0; while (i < pts.length - 2 && v > pts[i + 1][0]) i++; const a = pts[i], b = pts[i + 1], k = clamp((v - a[0]) / (b[0] - a[0]), 0, 1); return [lerp(a[1], b[1], k), lerp(a[2], b[2], k)]; };
    // an old-time fedora: snap brim, black band, creased top
    const FP = [[0, 0.01, 1.4], [0.04, 9.0, 0.5], [0.12, 16.2, 0.2], [0.14, 16.4, 0.7], [0.3, 9.8, 1.1], [0.42, 9.6, 3.6], [0.72, 8.6, 9.6], [0.8, 7.6, 10.5], [1, 0.01, 10.7]];
    const fed = (u, v) => { const a = u * 2 * PI, q = seg(v, FP), r = q[0], out = clamp((r - 9.6) / 6.6, 0, 1), top = sstep(0.7, 1, v), x = Math.sin(a) * r * 0.93, z = Math.cos(a) * r * 1.04;
      return [x, q[1] + out * out * (1.1 - 2.2 * Math.max(0, Math.cos(a))) - top * 2.1 * Math.exp(-x * x / 9) * sstep(-9, 2, z) - top * 1.1 * sstep(1, 8, z), z]; };
    const mkFed = (felt, band, stripe) => lathe(64, 30, fed, (u, v) => v < 0.04 ? [12, 12, 15] : v < 0.135 ? mixc(felt, [0, 0, 0], 0.5) : v >= 0.305 && v < 0.42 ? band : (v >= 0.42 && v < 0.74 && Math.floor(u * 64) % 4 === 0 ? stripe : felt), {gems: [], spec: 0.1, under: 0.3});
    const fedora = mkFed([66, 66, 76], [16, 16, 20], [104, 104, 114]);
    // a witch's hat: wide brim, tall crooked point, orange band and a gold buckle
    const WH = 25, WP = [[0, 0.01, 1.4], [0.04, 9.0, 0.5], [0.12, 18, 0.1], [0.14, 18.2, 0.6], [0.3, 9.6, 1.2], [0.4, 8.6, 4.2], [1, 0.05, WH]];
    const wit = (u, v) => { const a = u * 2 * PI, q = seg(v, WP), k = clamp((q[1] - 4) / (WH - 4), 0, 1), out = clamp((q[0] - 9.6) / 8.4, 0, 1); return [Math.sin(a) * q[0] * 0.93 + 5.5 * k * k, q[1] - 2.5 * k * k * k + out * out * (0.6 + 1.2 * Math.sin(a * 3 + 1)), Math.cos(a) * q[0] * 1.04 - 7 * k * k * k]; };
    const witch = lathe(56, 30, wit, (u, v) => v < 0.04 ? [10, 8, 14] : v < 0.135 ? [22, 18, 30] : v >= 0.305 && v < 0.4 ? [236, 122, 32] : [44, 36, 58], {gems: [{p: placeH(0, 2.7, 9.9, 0, 0.2, 1), r: 1.9, c: [240, 196, 70]}, {p: placeH(0, 2.7, 10.3, 0, 0.2, 1), r: 0.95, c: [236, 122, 32], soft: 1}], spec: 0.12, under: 0.3});
    // dark glasses: a lens over each eye, a bridge over the cere and arms running back
    const shades = [], GOLD = [226, 178, 62];
    for (const sg of [1, -1]) {
      const e = headFrame(55 * RAD, sg * 70 * RAD, 1.5), n = norm([e.n[0] * 0.8, e.n[1] * 0.8 + 0.05, e.n[2] * 0.8 + 0.42]), t = norm(cross([0, 1, 0], n)), b = cross(n, t), c0 = [e.p[0] + e.n[0] * 2.6, e.p[1] + e.n[1] * 2.6 + 0.2, e.p[2] + e.n[2] * 2.6 + 0.8];
      const sh = a => { const ca = Math.cos(a), sa = Math.sin(a); return 1 / Math.pow(Math.pow(Math.abs(ca) / 5.6, 3) + Math.pow(Math.abs(sa) / (sa > 0 ? 3.6 : 4.6), 3), 1 / 3); };   // a rounded, slightly teardrop lens, wider than tall
      shades.push(mk(32, 6, (u, v) => { const a = u * 2 * PI, r = sh(a) * v, ca = Math.cos(a), sa = Math.sin(a), w = 0.12 * v; return [c0[0] + r * (ca * t[0] + sa * b[0]), c0[1] + r * (ca * t[1] + sa * b[1]), c0[2] + r * (ca * t[2] + sa * b[2]), ...norm([n[0] + w * (ca * t[0] + sa * b[0]), n[1] + w * (ca * t[1] + sa * b[1]), n[2] + w * (ca * t[2] + sa * b[2])])]; },
        (u, v) => { if (v > 0.8) return GOLD; const a = u * 2 * PI, x = Math.cos(a) * v * sg, y = Math.sin(a) * v, gl = Math.abs(x * 0.7 + y - 0.25) < 0.1 && v < 0.7; return gl ? [150, 164, 190] : mixc([12, 14, 22], [58, 42, 32], clamp(0.5 - y * 0.9, 0, 1)); }, {gems: [], spec: 0.5, flat: 1, two: 1, face: 1}));
      shades.push(mk(14, 1, (u, v) => { const f = headFrame(lerp(66, 126, u) * RAD, sg * lerp(68, 80, u) * RAD, 2.8 - 1.6 * u); return [f.p[0], f.p[1] + 2.4 + (v - 0.5) * 0.9, f.p[2], ...f.n]; }, () => GOLD, {gems: [], spec: 0.6, flat: 1, face: 1}));
    }
    for (const dy of [0, 2.2]) shades.push(mk(16, 1, (u, v) => { const f = headFrame(lerp(44, 37 - dy * 2.2, Math.sin(u * PI)) * RAD, lerp(-58, 58, u) * RAD, 1.6); return [f.p[0], f.p[1] + dy * 0.5 + (v - 0.5) * 0.8, f.p[2] + 0.6, ...f.n]; }, () => GOLD, {gems: [], spec: 0.6, flat: 1, face: 1}));
    // a heavy gold chain round the neck with a medallion on the chest
    const beads = [], NB = 54; for (let k = 0; k < NB; k++) { const ph = (k + 0.5) / NB * 2 * PI - PI, c = 0.5 + 0.5 * Math.cos(ph), f = bodyFrame(lerp(1.0, 0.74, c * c), ph, 2.4 + 2.8 * c, 0.5); if (Math.abs(ph) < 1.45) { const q = [...f.p, ...f.n]; q.sw = c * c * c; beads.push({p: q, r: 1.9, c: k % 2 ? [246, 196, 52] : [222, 160, 30], ol: 1}); } }
    { const f = bodyFrame(0.69, 0, 6.5, 0.5); const q1 = [...f.p, ...f.n], q2 = [f.p[0], f.p[1], f.p[2] + 0.6, ...f.n]; q1.sw = q2.sw = 1.3; beads.push({p: q1, r: 5.6, c: [246, 198, 56], ol: 1, top: 1}, {p: q2, r: 4.3, c: [226, 166, 34], top: 1, txt: '$'}); }
    const chain = {nu: 0, nv: 0, v: [], w: new Float32Array(0), gems: beads, bone: 0, spec: 0};
    // ----- the wardrobe for musical acts: more hats off the same lathe, and more things strung round the neck -----
    // a hat from a few numbers: brim width, height, the crown's outline as [v, radius, height] points, and a colour for the outside
    const mkHat = o => { const B = o.brim || 0, pts = [[0, 0.01, 1.4], [0.04, 9.0, 0.5], [0.12, 9.7 + B, 0.2], [0.14, 9.9 + B, 0.7], [0.3, 9.8, 1.1], [0.42, o.r || 9.6, 3.6]].concat(o.crown, [[1, 0.01, o.h]]), k = o.s || 1, ct2 = Math.cos(o.tilt || 0), st2 = Math.sin(o.tilt || 0);
      const pf = (u, v) => { const a = u * 2 * PI, q = seg(v, pts); let r = q[0];
        if (o.bill != null && v > 0.04 && v < 0.3) r = 9.7 + (r - 9.7) * Math.pow(Math.max(0, Math.cos(a - o.bill)), 0.7);          // a peak on one side only
        if (o.fuzz && v > 0.3) r *= 1 + o.fuzz * Math.sin(a * 11 + v * 23) * Math.sin(a * 7 - v * 31) * sstep(0.3, 0.45, v);
        const x = Math.sin(a) * r * 0.93 * k, y = q[1] * k + (o.up || 0), z = Math.cos(a) * r * 1.04 * k; return [x * ct2 - y * st2 + (o.dx || 0), x * st2 + y * ct2, z]; };
      return lathe(56, 30, pf, (u, v) => v < 0.04 ? [12, 12, 15] : v < 0.135 ? mixc(o.col(u, 0.5), [0, 0, 0], 0.55) : o.col(u, v), {gems: o.gems || [], spec: o.spec ?? 0.1, under: k < 0.8 ? 0 : 0.3}); };
    const DOME = [[0.7, 9.3, 9], [0.88, 6, 11.6]], band = (v, a, b) => v >= 0.305 && v < 0.42 ? a : b, hsh = (u, v) => Math.abs(Math.sin(u * 311.7 + v * 173.3) * 43758.5453) % 1;
    const beanie = mkHat({h: 12, brim: 0.5, crown: DOME, col: (u, v) => band(v, [44, 46, 54], Math.floor(u * 56) % 2 ? [58, 60, 70] : [70, 72, 84])});
    const cap = c => mkHat({h: 10, brim: 7.5, bill: 0, crown: [[0.7, 9.2, 8], [0.88, 6, 9.8]], col: (u, v) => v < 0.3 ? mixc(c, [0, 0, 0], 0.12) : Math.floor(u * 6 + 0.5) !== Math.floor(u * 6 + 0.46) ? mixc(c, [0, 0, 0], 0.3) : c, gems: [{p: placeH(0, 10.2, 0, 0, 1, 0), r: 1.1, c: mixc(c, [255, 255, 255], 0.25)}]});
    const visor = mkHat({h: 4.6, brim: 8, bill: PI, crown: [[0.6, 9.5, 4.2], [0.8, 7, 4.5]], col: (u, v) => v > 0.45 ? [40, 74, 150] : [58, 110, 214]});
    const tophat = mkHat({h: 17.2, brim: 5, crown: [[0.46, 9.3, 4], [0.8, 9.8, 17], [0.86, 8.6, 17.2]], col: (u, v) => band(v, [150, 110, 190], hsh(u, v) < 0.5 ? [64, 28, 84] : [74, 34, 96]), spec: 0.2,
      gems: [0, 1, 2, 3].map(i => ({p: placeH(9.2 + i * 0.9, 6 + i * 3.2, 2 - i * 0.4, 1, 0.3, 0.2), r: 2.4 - i * 0.35, c: i % 2 ? [88, 196, 150] : [60, 150, 190], soft: 1}))});
    const minitop = mkHat({h: 17.2, brim: 5, s: 0.5, up: 4.2, tilt: -0.3, dx: 3.2, crown: [[0.46, 9.3, 4], [0.8, 9.8, 17], [0.86, 8.6, 17.2]], col: (u, v) => band(v, [190, 40, 46], [30, 30, 36]), spec: 0.2});
    // a full helmet: a shell right round the head, down past the chin, with a dark visor across the face
    const helmet = (c, hi) => { const pts = [[0, 13, -31], [0.08, 17.5, -27], [0.3, 19.6, -17], [0.55, 19.6, -7], [0.75, 16.5, 1], [0.9, 9.5, 6], [1, 0.01, 7.5]];
      return lathe(56, 30, (u, v) => { const a = u * 2 * PI, q = seg(v, pts); return [Math.sin(a) * q[0] * 0.93, q[1], Math.cos(a) * q[0] * 1.1 + 2]; },
        (u, v) => { const fr = Math.cos(u * 2 * PI); return v > 0.17 && v < 0.56 && fr > 0.05 ? mixc([10, 12, 20], [70, 80, 110], Math.pow(Math.max(0, Math.sin(u * 2 * PI * 1.5 + v * 7)), 6) * 0.5) : (v > 0.6 && v < 0.64) || (fr < -0.1 && fr > -0.2) ? hi : mixc(c, hi, 0.5 + 0.5 * Math.sin(u * 2 * PI * 2 + v * 5)); }, {gems: [], spec: 0.85, under: 0.3}); };
    const afro = (c, big, fz) => { const m = big ? 1.6 : 1.25; return mkHat({h: 15 * m, r: 11.5 * m, fuzz: fz || 0.07, crown: [[0.5, 13 * m, 5 * m], [0.72, 13.6 * m, 10.4 * m], [0.9, 8.6 * m, 14.2 * m]], spec: 0.02, col: (u, v) => mixc(c, hsh(u * 3, v * 3) < 0.5 ? [0, 0, 0] : [255, 255, 255], 0.1 + 0.16 * hsh(u, v))}); };
    const bandana = mkHat({h: 6.6, brim: 0.3, crown: [[0.7, 9.3, 5.6], [0.88, 6, 6.4]], col: (u, v) => hsh(Math.floor(u * 18), Math.floor(v * 14)) < 0.16 ? [244, 240, 232] : [196, 44, 50], gems: [{p: placeH(-6, 2.6, -8.4, -0.5, 0, -1), r: 2.2, c: [196, 44, 50]}, {p: placeH(-8.2, 0.6, -9.6, -0.5, 0, -1), r: 1.7, c: [176, 36, 44]}]});
    const none = extra => Object.assign({nu: 0, nv: 0, v: [], w: new Float32Array(0), spec: 0}, extra);
    const FLW = [[240, 110, 150], [250, 214, 92], [246, 244, 236], [150, 120, 220], [240, 140, 70]];
    const flowers = none({gems: [].concat(...Array.from({length: 11}, (_, k) => { const q = ring(k / 11, 2.2 + 0.5 * (k % 2)), c = FLW[k % FLW.length]; return [{p: place(q[0] * 1.03, q[1], q[2] * 1.03, Math.sin(q[3]), 0.3, Math.cos(q[3])), r: 2.5, c, soft: 1}, {p: place(q[0] * 1.09, q[1], q[2] * 1.09, Math.sin(q[3]), 0.3, Math.cos(q[3])), r: 0.9, c: [250, 200, 60]}]; }))});
    const bow = none({gems: [{p: place(-3.6, 6.4, 3, -0.3, 0.8, 0.5), r: 3.4, c: [206, 30, 48], ol: 1}, {p: place(3.6, 6.4, 3, 0.3, 0.8, 0.5), r: 3.4, c: [206, 30, 48], ol: 1}, {p: place(0, 6.2, 3.6, 0, 0.8, 0.6), r: 1.7, c: [226, 226, 234], top: 1}]});
    // beads round the neck: where they sit (hi at the nape, lo at the front), how big, what colours, and anything hanging at the front
    const necklace = o => { const out = [], N = o.n || 54; for (let k = 0; k < N; k++) { const ph = (k + 0.5) / N * 2 * PI - PI, c = 0.5 + 0.5 * Math.cos(ph), f = bodyFrame(lerp(o.hi ?? 1.0, o.lo, c * c), ph, 2.4 + 2.8 * c + (o.out || 0), 0.5);
        if (Math.abs(ph) < (o.lim || 1.45)) { const q = [...f.p, ...f.n]; q.sw = c * c * c * (o.sw ?? 1); out.push({p: q, r: o.r, c: o.cols[k % o.cols.length], ol: o.ol ?? 1, soft: o.soft}); } }
      for (const d of o.drop || []) { const f = bodyFrame(d[0], d[1], d[2], 0.5), q = [...f.p, ...f.n]; q.sw = d[5] ?? 1.2; out.push({p: q, r: d[3], c: d[4], ol: 1, top: 1}); }
      return none({gems: out, bone: 0}); };
    const SILV = [[226, 230, 238], [176, 182, 196]], collar = (a, b) => necklace({lo: 0.9, hi: 1.0, r: 3.1, n: 30, cols: [a, b], sw: 0.2});
    const scarf = (a, b) => necklace({lo: 0.88, hi: 1.0, r: 3.5, n: 26, cols: [a, b, a], sw: 0.25, ol: 0, drop: [[0.8, 0.2, 5.2, 3.4, a, 0.9], [0.72, 0.24, 5.6, 3.1, b, 1.2], [0.64, 0.26, 5.8, 2.7, a, 1.5]]});
    const tie = (c, c2, bowt) => none({bone: 0, gems: (bowt ? [[0.9, -0.2, 5.4, 3.3, c], [0.9, 0.2, 5.4, 3.3, c], [0.9, 0, 5.9, 1.8, c2]] : [[0.9, 0, 5.4, 2.2, c2], [0.83, 0, 5.8, 2.4, c], [0.76, 0, 6.1, 2.7, c], [0.69, 0, 6.3, 3, c], [0.62, 0, 6.3, 2.6, c2]]).map(d => { const f = bodyFrame(d[0], d[1], d[2], 0.5), q = [...f.p, ...f.n]; q.sw = bowt ? 0.15 : (1 - d[0]) * 3; return {p: q, r: d[3], c: d[4], ol: 1, top: 1}; })});
    const MORE = {fedora_grey: mkFed([150, 152, 162], [16, 16, 20], [176, 178, 188]), fedora_black: mkFed([30, 30, 36], [84, 84, 96], [46, 46, 54]), chain: [chain], beanie, cap_red: cap([206, 40, 44]), visor_blue: visor, tophat, minitop, helmet_silver: helmet([150, 156, 168], [236, 240, 248]), helmet_gold: helmet([190, 140, 40], [252, 226, 130]),
      afro: afro([52, 36, 28]), afro_big: afro([40, 28, 22], 1), afro_green: afro([60, 150, 70]), fro_wild: afro([214, 170, 80], 0, 0.15), bandana, flowers, bow,
      chain_silver: necklace({lo: 0.74, r: 1.7, cols: SILV}), pearls: necklace({lo: 0.8, r: 1.9, n: 40, cols: [[250, 246, 238], [236, 228, 216]]}), choker: necklace({lo: 0.95, hi: 1.02, r: 1.5, n: 44, cols: [[26, 24, 30], [120, 60, 60], [26, 24, 30]], sw: 0.1}),
      collar_purple: collar([150, 70, 200], [226, 190, 250]), collar_green: collar([60, 170, 90], [200, 240, 190]), collar_plaid: collar([176, 50, 44], [40, 60, 50]),
      scarf: scarf([210, 120, 80], [240, 214, 170]), scarf_floral: scarf([226, 110, 150], [120, 190, 150]), scarf_lace: scarf([36, 30, 44], [86, 70, 100]),
      tie_silver: tie([196, 200, 212], [236, 240, 248]), bowtie: tie([30, 30, 38], [70, 70, 84], 1), bowtie_gold: tie([226, 178, 62], [252, 226, 130], 1)};
    // ===== the wardrobe, catalog v2 (2026-12-05): four places to wear things (head, eyes and face, neck, chest), each item built on the bird's own head or body =====
    const BLD = Math.round(clamp(spec.build, 0, 1) * 4) / 4, hf = (th, ps, off) => headFrame(th * RAD, ps * RAD, off), bf = (t, phi, off) => bodyFrame(t, phi, off, BLD);
    const add3 = (a, b, k) => [a[0] + b[0] * (k ?? 1), a[1] + b[1] * (k ?? 1), a[2] + b[2] * (k ?? 1)], scl = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const basis = (n, up) => { let t = cross(up || [0, 1, 0], n); if (Math.hypot(t[0], t[1], t[2]) < 0.1) t = cross([0, 0, 1], n); t = norm(t); return [t, cross(n, t)]; };
    const hsh2 = (a, b) => Math.abs(Math.sin(a * 127.1 + b * 311.7) * 43758.5453) % 1;
    const sw = (m, f) => { for (let i = 0; i <= m.nu; i++) for (let j = 0; j <= m.nv; j++) m.v[i * (m.nv + 1) + j].sw = f(i / m.nu, j / m.nv); return m; };   // how much each part swings with the bird
    // a small flat piece lying on a surface: an outline r(a) round a centre, domed a little (badges, petals, bow loops, knots)
    const patch = (c, n, R, shp, col, o = {}) => { const [t0, b0] = basis(n, o.up), ra = o.rot || 0, t = add3(scl(t0, Math.cos(ra)), b0, Math.sin(ra)), b = cross(n, t), sx = o.sx || 1, dome = o.dome || 0, lift = o.lift || 0;
      const at = (u, v) => { const a = u * 2 * PI, r = shp(a) * v; return [Math.cos(a) * r * sx, Math.sin(a) * r]; };
      return mk(o.nu || 40, o.nv || 5, (u, v) => { const [x, y] = at(u, v), h = lift + dome * (1 - v * v); const p = add3(add3(add3(c, n, h), t, x * R), b, y * R), a = u * 2 * PI;
        return [...p, ...norm(add3(n, add3(scl(t, Math.cos(a)), b, Math.sin(a)), (dome * 2 * v / R + (o.tilt || 0) * v)))]; }, (u, v) => { const [x, y] = at(u, v); return col(x, y, u, v); }, Object.assign({gems: [], spec: o.spec ?? 0.3, flat: 1, two: o.two, zb: o.zb || 0}, o.extra)); };
    // a band laid along a path on the head or body: straps, cords, chains, ties, scarf tails. path(u) gives {p, n}; w(u) its width
    const strip = (nu, path, wf, col, o = {}) => mk(nu, o.nv || 3, (u, v) => { const f = path(u), tg = norm(sub(path(Math.min(1, u + 0.01)).p, path(Math.max(0, u - 0.01)).p)), sd = norm(cross(tg, f.n)), s = (v - 0.5) * wf(u), k = 2 * v - 1, h = (o.lift || 0) + (o.bulge || 0) * (1 - k * k);
      return [...add3(add3(f.p, sd, s), f.n, h), ...norm(add3(f.n, sd, k * (o.round || 0)))]; }, col, Object.assign({gems: [], spec: o.spec ?? 0.2, flat: 1, two: o.two, zb: o.zb || 0}, o.extra));
    // a short cylinder standing on a surface (goggle cups, ear cups, slides): its side and its face
    const puck = (c, n, R, depth, shp, side, face, o = {}) => { const [t, b] = basis(n, o.up), sx = o.sx || 1;
      const wall = mk(o.nu || 36, 2, (u, v) => { const a = u * 2 * PI, r = shp(a) * R, d = add3(scl(t, Math.cos(a) * sx), b, Math.sin(a)); return [...add3(add3(c, n, depth * v), d, r), ...norm(d)]; }, side, {gems: [], spec: o.spec ?? 0.5, zb: o.zb || 0});
      return [wall, patch(add3(c, n, depth), n, R, shp, face, Object.assign({}, o, {lift: 0, zb: (o.zb || 0) + 0.2}))]; };
    // a cone (spikes, horn tips)
    const spike = (c, n, r, h, col, o = {}) => { const [t, b] = basis(n); return mk(14, 4, (u, v) => { const a = u * 2 * PI, d = add3(scl(t, Math.cos(a)), b, Math.sin(a)); return [...add3(add3(c, n, h * v), d, r * (1 - v)), ...norm(add3(scl(d, h), n, r))]; }, col, Object.assign({gems: [], spec: o.spec ?? 0.3, zb: o.zb || 0})); };
    // a tube along a path (horns, cords): radius r(u)
    const tube = (nu, path, rf, col, o = {}) => mk(nu, 12, (u, v) => { const p = path(u), tg = norm(sub(path(Math.min(1, u + 0.01)), path(Math.max(0, u - 0.01)))), [t, b] = basis(tg, o.up || [0, 0, 1]), a = v * 2 * PI, d = add3(scl(t, Math.cos(a)), b, Math.sin(a)); return [...add3(p, d, rf(u)), ...d]; }, col, {gems: [], spec: o.spec ?? 0.3, zb: o.zb || 0});
    const bez = (a, b, c) => u => [0, 1, 2].map(i => (1 - u) * (1 - u) * a[i] + 2 * u * (1 - u) * b[i] + u * u * c[i]);
    const headN = p => norm(p);                                                   // near enough, the way out of the head at a point
    const RIM = (w, c) => ({w, c});
    // a cut: the head's feathers under something worn close to it are left out, so none show through
    const dirOf = p => { const d = norm(p), th = Math.acos(clamp(d[1] * -0.12 + d[2] * 0.9928, -1, 1)) / RAD, ps = Math.atan2(d[0], d[1] * 0.9928 + d[2] * 0.12) / RAD; return [th, ps]; };

    // ---------- headwear ----------
    const fedT = (felt, band, stripe, s, tf, dn) => lathe(64, 30, (u, v) => { const q = fed(u, v), x = q[0] * s, y = q[1] * s, z = q[2] * s, c = Math.cos(tf), sn = Math.sin(tf); return [x, y * c - z * sn - dn, y * sn + z * c]; },
      (u, v) => v < 0.04 ? [12, 12, 15] : v < 0.135 ? mixc(felt, [0, 0, 0], 0.5) : v >= 0.305 && v < 0.42 ? band : (v >= 0.42 && v < 0.74 && stripe && Math.floor(u * 64) % 4 === 0 ? stripe : felt), {gems: [], spec: 0.1, under: 0.3});
    const FED = (felt, band, stripe) => fedT(felt, band, stripe, 1.2, 10 * RAD, 1.6);       // a size bigger than before, tipped forward over the brow
    const WP2 = [[0, 0.01, 1.4], [0.04, 9.0, 0.5], [0.12, 20.5, 0.1], [0.14, 20.7, 0.6], [0.3, 9.6, 1.2], [0.4, 8.6, 4.2], [1, 0.05, WH]];
    const wit2 = (u, v) => { const a = u * 2 * PI, q = seg(v, WP2), k = clamp((q[1] - 4) / (WH - 4), 0, 1), out = clamp((q[0] - 9.6) / 10.9, 0, 1); return [Math.sin(a) * q[0] * 0.93 + 5.5 * k * k, q[1] - 2.5 * k * k * k + out * out * (0.6 + 1.4 * Math.sin(a * 3 + 1)), Math.cos(a) * q[0] * 1.04 - 7 * k * k * k]; };
    const witch2 = lathe(60, 30, wit2, (u, v) => v < 0.04 ? [10, 8, 14] : v < 0.135 ? [22, 18, 30] : v >= 0.305 && v < 0.4 ? [236, 122, 32] : [44, 36, 58], {gems: [{p: placeH(0, 2.7, 9.9, 0, 0.2, 1), r: 1.9, c: [240, 196, 70]}, {p: placeH(0, 2.7, 10.3, 0, 0.2, 1), r: 0.95, c: [236, 122, 32], soft: 1}], spec: 0.12, under: 0.3});
    const tophat2 = mkHat({h: 17.2, brim: 5, up: -1.8, crown: [[0.46, 9.3, 4], [0.8, 9.8, 17], [0.86, 8.6, 17.2]], col: (u, v) => band(v, [150, 110, 190], hsh(u, v) < 0.5 ? [64, 28, 84] : [74, 34, 96]), spec: 0.2,
      gems: [0, 1, 2, 3].map(i => ({p: placeH(9.2 + i * 0.9, 4.2 + i * 3.2, 2 - i * 0.4, 1, 0.3, 0.2), r: 2.4 - i * 0.35, c: i % 2 ? [88, 196, 150] : [60, 150, 190], soft: 1}))});
    // the robot helmet, now open below the visor so the beak shows and every word can be seen
    const HP = [[0, 13, -31], [0.08, 17.5, -27], [0.3, 19.6, -17], [0.55, 19.6, -7], [0.75, 16.5, 1], [0.9, 9.5, 6], [1, 0.01, 7.5]];
    const helmet2 = (c, hi) => { const yOf = v => seg(v, HP)[1], hole = (u, v) => { const a = Math.atan2(Math.sin(u * 2 * PI), Math.cos(u * 2 * PI)), y = yOf(v); return Math.pow(a / 0.42, 2) + Math.pow((y + 18.6) / 8.8, 2) < 1; }, edge = (u, v) => !hole(u, v) && (hole(u + 2 / 110, v) || hole(u - 2 / 110, v) || hole(u, v + 2 / 64) || hole(u, v - 2 / 64));
      return lathe(110, 64, (u, v) => { const a = u * 2 * PI, q = seg(v, HP); return [Math.sin(a) * q[0] * 0.93, q[1], Math.cos(a) * q[0] * 1.1 + 2]; },
        (u, v) => { const fr = Math.cos(u * 2 * PI); if (edge(u, v)) return hi; return v > 0.17 && v < 0.56 && fr > 0.05 ? mixc([10, 12, 20], [70, 80, 110], Math.pow(Math.max(0, Math.sin(u * 2 * PI * 1.5 + v * 7)), 6) * 0.5) : (v > 0.6 && v < 0.64) || (fr < -0.1 && fr > -0.2) ? hi : mixc(c, hi, 0.5 + 0.5 * Math.sin(u * 2 * PI * 2 + v * 5)); }, {gems: [], spec: 0.85, under: 0.3, hole}); };
    // the bandana: thicker cloth with a rolled edge, and the two ends of its knot hanging at the back
    const bandana2 = c => { const c2 = mixc(c, [0, 0, 0], 0.35), dots = (u, v) => hsh(Math.floor(u * 18), Math.floor(v * 14)) < 0.16 ? [244, 240, 232] : c;
      const cap = mkHat({h: 7.2, brim: 1.1, crown: [[0.7, 9.6, 6], [0.88, 6.2, 6.9]], col: (u, v) => v < 0.3 ? c2 : dots(u, v), gems: [{p: placeH(-6.4, 2.4, -8.8, -0.5, 0, -1), r: 2.3, c}]});
      const knot = placeH(-6.4, 2.4, -8.8, 0, 0, 0), tail = (dx, dz, L) => strip(14, u => ({p: add3(add3(knot.slice(0, 3), [-0.55, 0.1, -1], 1.2 + 1.4 * u), [dx * u - 0.6 * Math.sin(u * 4), -L * u, dz * u]), n: norm([-0.55, 0.1, -1])}), u => lerp(2.6, 1.0, u), (u, v) => v < 0.12 || v > 0.88 ? c2 : dots(u * 0.6, v), {two: 1, bulge: 0.3, round: 0.4, zb: -0.5});
      return [cap, sw(tail(-2.4, -3, 8.5), u => u * 0.6), sw(tail(-0.6, -4.4, 10), u => u * 0.7)]; };
    // the glitter bow: two puffed loops and a knot, sparkling
    const bow2 = c => { const k = 1.15, out = [], n0 = norm([0, 0.75, 0.66]), glit = (x, y, u, v) => { const h = hsh2(Math.floor(x * 9), Math.floor(y * 9)); return h > 0.9 ? mixc(c, [255, 255, 255], 0.75) : h < 0.15 ? mixc(c, [0, 0, 0], 0.2) : c; };
      for (const sg of [1, -1]) { const ctr = place(sg * 3.8 * k, 6.6, 3.2, 0, 0, 0).slice(0, 3), n = norm([sg * 0.28, 0.72, 0.62]);
        out.push(patch(ctr, n, 3.4 * k, a => { const o = Math.cos(a) * sg; return 0.5 + 0.5 * Math.pow((1 + o) / 2, 0.7) - 0.12 * Math.abs(Math.sin(a)) * (o < 0 ? 1 : 0); }, (x, y, u, v) => mixc(glit(x, y, u, v), [0, 0, 0], 0.25 * (1 - v)), {dome: 1.6, nu: 40, nv: 6, spec: 0.6, two: 1}));
        out.push(sw(strip(10, u => ({p: add3(place(sg * 1.2, 5.4, 4.6, 0, 0, 0).slice(0, 3), [sg * 2.4 * u, -3.2 * u, 0.6 * u]), n: norm([0, 0.3, 1])}), u => lerp(1.8, 1.4, u), (u, v) => c, {two: 1, zb: -0.6}), u => 0));
      }
      out.push(patch(place(0, 6.4, 3.9, 0, 0, 0).slice(0, 3), n0, 1.5 * k, a => 1, (x, y) => mixc(c, [0, 0, 0], 0.15), {dome: 1.0, zb: 0.8, spec: 0.6}));
      return out; };
    // DJ headphones: a padded band over the crown and a cup over each ear
    const phones = (() => { const out = [], TH = 92, BLK = [30, 30, 36], ACC = [214, 40, 60];
      out.push(strip(40, u => { const f = hf(TH, lerp(-98, 98, u), 2.0); return {p: f.p, n: f.n}; }, u => 3.0, (u, v) => v < 0.18 || v > 0.82 ? [150, 154, 166] : (Math.abs(u - 0.5) < 0.25 ? mixc(BLK, [70, 70, 80], 0.3) : BLK), {bulge: 0.8, round: 0.6, spec: 0.5}));
      for (const sg of [1, -1]) { const f = hf(TH + 2, sg * 102, 0.6), n = f.n, oval = a => 1 / Math.sqrt(Math.pow(Math.cos(a) / 1.0, 2) + Math.pow(Math.sin(a) / 1.18, 2));
        out.push(...puck(f.p, n, 5.6, 1.4, oval, () => [56, 50, 52], (x, y, u, v) => [46, 42, 44], {spec: 0.1}));                                 // the cushion
        out.push(...puck(add3(f.p, n, 1.4), n, 5.0, 2.4, oval, (u, v) => v > 0.5 ? [70, 72, 82] : BLK, (x, y, u, v) => v > 0.84 ? [160, 164, 176] : v > 0.55 ? BLK : v > 0.4 ? ACC : [24, 24, 28], {spec: 0.7, zb: 0.3}));
        out.push(strip(8, u => { const q = hf(lerp(TH, TH + 2, u), sg * lerp(96, 102, u), lerp(2.0, 4.4, u)); return {p: q.p, n: norm([0, 0, 1])}; }, u => 1.3, () => [176, 180, 190], {two: 1, spec: 0.8}));   // the slider down to each cup
      }
      out[0].cut = (th, ps) => Math.abs(th - TH) < 7 && Math.abs(ps) < 100; return out; })();
    // a rocker's mohawk: spikes in a row from just above the cere back to the nape
    const mohawk = (() => { const out = [], N = 9; for (let i = 0; i < N; i++) { const u = i / (N - 1), f = hf(lerp(32, 168, u), 0, -0.4), n = norm(add3(f.n, f.t, 0.35)), h = lerp(5, 9.5, Math.sin(PI * lerp(0.12, 0.92, u))), r = lerp(2.4, 3.2, Math.sin(PI * u));
      out.push(spike(f.p, n, r, h, (uu, v) => mixc([236, 46, 148], [255, 176, 222], v * 0.9), {spec: 0.35})); } out[0].cut = (th, ps) => th > 30 && th < 172 && Math.abs(ps) < 26; return out; })();
    // a beret, tipped across one side of the brow
    const beret = c => mkHat({h: 6.6, r: 11.8, tilt: -0.32, dx: 2.6, up: -0.6, crown: [[0.6, 12.8, 4.8], [0.8, 10.2, 6.1], [0.95, 3, 6.5]], col: (u, v) => v < 0.3 ? mixc(c, [0, 0, 0], 0.3) : mixc(c, [255, 255, 255], 0.06 * hsh(u * 5, v * 5)), spec: 0.05,
      gems: [{p: placeH(-1.3, 7.6, 0, 0, 1, 0), r: 0.9, c: mixc(c, [0, 0, 0], 0.2)}]});
    // a ten-gallon cowboy hat: a wide brim curled up at the sides, a tall crown pinched at the front
    const CBP = [[0, 0.01, 1.4], [0.04, 9.2, 0.5], [0.12, 18.5, 0.2], [0.14, 18.7, 0.9], [0.3, 9.8, 1.2], [0.42, 9.8, 3.8], [0.72, 9.2, 11], [0.82, 7.8, 12.2], [1, 0.01, 11.6]];
    const cowboy = lathe(64, 30, (u, v) => { const a = u * 2 * PI, q = seg(v, CBP), r = q[0], out = clamp((r - 9.8) / 8.9, 0, 1), side = Math.pow(Math.sin(a), 2), top = sstep(0.6, 1, v); let x = Math.sin(a) * r * 0.93, z = Math.cos(a) * r * 1.04;
      const fr = sstep(-2, 7, z); x *= 1 - 0.3 * top * fr; const y = q[1] + out * out * (5.2 * side - 1.2 * (1 - side)) - top * 2.4 * Math.exp(-x * x / 9) * sstep(-9, 2, z); return [x, y, z]; },
      (u, v) => v < 0.04 ? [40, 26, 16] : v < 0.135 ? [150, 112, 72] : v >= 0.305 && v < 0.4 ? [70, 40, 24] : mixc([196, 156, 104], [168, 128, 82], hsh(u * 3, v * 3) * 0.5), {gems: [{p: placeH(0, 2.5, 10.6, 0, 0.1, 1), r: 1.0, c: [210, 210, 220]}], spec: 0.08, under: 0.3});
    // a leather pilot's cap that hugs the head, with ear flaps, and goggles pushed up on the forehead
    const pilot = (() => { const keep = (th, ps) => { const a = Math.abs(ps); return th > 40 + 38 * sstep(18, 82, a) && th < 178 && (a < 92 || (th > 74 && th < 126 && a < 126 - 30 * Math.pow(Math.abs(th - 100) / 26, 2))); };
      const shell = mk(96, 60, (u, v) => { const ps = lerp(-128, 128, u), th = lerp(36, 179, v), f = hf(th, ps, 1.5 + 0.4 * Math.sin(PI * v)); return [...f.p, ...f.n]; }, (u, v) => { const ps = lerp(-128, 128, u), th = lerp(36, 179, v), edge = !keep(th - 4, ps) || !keep(th, ps * 1.06 + Math.sign(ps) * 3);
          return edge ? [236, 222, 196] : Math.abs(ps) < 1.6 || (Math.abs(Math.abs(ps) - 60) < 1.2 && th < 150) ? [82, 50, 28] : mixc([132, 84, 46], [104, 64, 34], hsh(u * 4, v * 4) * 0.6); },
        {gems: [], spec: 0.35, flat: 1, hug: 1, hole: (u, v) => !keep(lerp(36, 179, v), lerp(-128, 128, u))});
      const out = [shell]; for (const sg of [1, -1]) { const f = hf(34, sg * 34, 2.6), n = norm(add3(f.n, [0, 0.4, 0])); out.push(...puck(f.p, n, 3.3, 2.0, () => 1, (u, v) => v > 0.6 ? [206, 160, 72] : [150, 104, 44], (x, y, u, v) => v > 0.78 ? [214, 170, 80] : [226, 150, 60, 0.82], {spec: 0.9, zb: 0.6, hug: 1})); }
      out.push(strip(8, u => { const p = hf(36, lerp(-22, 22, u), 3.6); return {p: p.p, n: p.n}; }, () => 1.1, () => [176, 130, 56], {zb: 0.4}));
      out.forEach(m => { m.hug = 1; }); out[0].cut = (th, ps) => keep(th + 3, ps); return out; })();
    // a pirate's tricorne: the brim turned up on three sides, trimmed in gold
    const tricorne = lathe(72, 30, (u, v) => { const a = u * 2 * PI, q = seg(v, [[0, 0.01, 1.4], [0.04, 9.4, 0.5], [0.12, 16, 0.2], [0.14, 16.2, 0.8], [0.3, 9.8, 1.2], [0.42, 9.8, 3.6], [0.75, 9.2, 8], [0.88, 6, 9.8], [1, 0.01, 10]]), out = clamp((q[0] - 9.8) / 6.4, 0, 1), cor = Math.pow((1 + Math.cos(3 * a)) / 2, 3);
      const r = q[0] > 9.8 ? 9.8 + (q[0] - 9.8) * (0.45 + 0.75 * cor) * (1 - 0.35 * out * (1 - cor)) : q[0], y = q[1] + out * (6.6 - 5.2 * cor) * (0.4 + 0.6 * out); return [Math.sin(a) * r * 0.93, y, Math.cos(a) * r * 1.04]; },
      (u, v) => v < 0.04 ? [12, 12, 16] : v >= 0.105 && v < 0.17 ? [232, 186, 64] : v < 0.105 ? [22, 20, 26] : [32, 30, 36], {gems: [{p: placeH(0, 7.4, 13.4, 0, 0.2, 1), r: 1.4, c: [244, 240, 232]}], spec: 0.15, under: 0.3, open: 1, inner: [20, 18, 24]});
    // a sea captain's hat: white top, navy band with gold braid, a shiny black peak and an anchor badge
    const captain = mkHat({h: 7.6, brim: 6.5, bill: 0, r: 10, crown: [[0.5, 10.2, 3.9], [0.6, 10.4, 4.3], [0.66, 12.6, 6.6], [0.8, 12.4, 7.5], [0.92, 6, 7.7]], spec: 0.35,
      col: (u, v) => v < 0.3 ? [14, 14, 18] : v < 0.47 ? (Math.abs(v - 0.43) < 0.02 ? [232, 186, 64] : [26, 34, 70]) : v < 0.62 ? [26, 34, 70] : [246, 246, 242], gems: [{p: placeH(0, 2.6, 11.0, 0, 0.1, 1), r: 1.3, c: [236, 192, 72], ol: 1}]});
    // a Viking helmet: a riveted metal dome with two curved horns
    const viking = (() => { const dome = mkHat({h: 11.4, brim: 0.6, crown: [[0.7, 9.8, 8.4], [0.88, 6.6, 10.8]], spec: 0.75, col: (u, v) => v < 0.3 || (v > 0.3 && v < 0.4) ? [150, 116, 62] : Math.floor(u * 8 + 0.5) !== Math.floor(u * 8 + 0.47) ? [126, 128, 134] : mixc([170, 172, 180], [140, 142, 150], hsh(u, v)),
        gems: Array.from({length: 12}, (_, i) => { const a = i / 12 * 2 * PI; return {p: placeH(Math.sin(a) * 10.2 * 0.93, 2.3, Math.cos(a) * 10.2 * 1.04, Math.sin(a), 0, Math.cos(a)), r: 0.6, c: [196, 160, 90]}; })});
      const out = [dome]; for (const sg of [1, -1]) { const b0 = placeH(sg * 9.4, 6.2, -0.5, 0, 0, 0).slice(0, 3), path = bez(b0, add3(b0, [sg * 8, 1.5, 0.8]), add3(b0, [sg * 10.5, 10.5, -0.6]));
        out.push(tube(16, path, u => 2.4 * (1 - u) + 0.15, (u, v) => mixc([240, 230, 206], [120, 96, 70], sstep(0.65, 1, u)), {up: [0, 0, 1], spec: 0.4})); }
      return out; })();
    // a chef's toque: a tall pleated white hat with a puffed top
    const toque = lathe(72, 30, (u, v) => { const a = u * 2 * PI, q = seg(v, [[0, 0.01, 1.4], [0.04, 9.6, 0.4], [0.1, 10, 0.2], [0.14, 10, 3.6], [0.55, 10.6, 12.5], [0.7, 13.4, 15.8], [0.85, 11.6, 19.6], [1, 0.01, 20.6]]), pl = v > 0.14 ? 1 + 0.045 * Math.sin(a * 18) * sstep(0.14, 0.2, v) : 1, pf = v > 0.55 ? 1 + 0.08 * Math.sin(a * 7) * Math.sin(PI * sstep(0.55, 1, v)) : 1, r = q[0] * pl * pf;
      return [Math.sin(a) * r * 0.93, q[1], Math.cos(a) * r * 1.04]; }, (u, v) => v < 0.04 ? [200, 200, 196] : v < 0.14 ? [236, 236, 232] : mixc([250, 250, 246], [214, 214, 210], 0.5 + 0.5 * Math.sin(u * 2 * PI * 18) * sstep(0.14, 0.2, v) * (1 - sstep(0.5, 0.6, v))), {gems: [], spec: 0.05, under: 0.3});
    // a graduation cap: a black skullcap under a flat square board, with a gold tassel hanging over the edge
    const mortar = (() => { const skull = mkHat({h: 6.2, brim: 0.2, crown: [[0.7, 9.6, 5.4], [0.88, 7, 6]], col: () => [26, 26, 32], spec: 0.2}), H = 6.6, S = 13.5, rot = 45 * RAD, k = (x, z) => [x * Math.cos(rot) - z * Math.sin(rot), x * Math.sin(rot) + z * Math.cos(rot)];
      const board = (dy, up) => mk(12, 12, (u, v) => { const [x, z] = k((2 * u - 1) * S, (2 * v - 1) * S); return placeH(x, H + dy, z, 0, up, 0); }, () => [22, 22, 28], {gems: [], spec: 0.35, flat: 1, two: 1});
      const edge = (i) => { const c0 = k(...[[-S, -S], [S, -S], [S, S], [-S, S]][i]), c1 = k(...[[S, -S], [S, S], [-S, S], [-S, -S]][i]), mid = [(c0[0] + c1[0]) / 2, (c0[1] + c1[1]) / 2], nl = Math.hypot(mid[0], mid[1]);
        return mk(8, 1, (u, v) => placeH(lerp(c0[0], c1[0], u), H - 0.8 + v * 0.8, lerp(c0[1], c1[1], u), mid[0] / nl, 0, mid[1] / nl), () => [36, 36, 44], {gems: [], spec: 0.2, flat: 1}); };
      const top = placeH(0, H + 0.3, 0, 0, 0, 0).slice(0, 3), cor = k(S, 0), endP = placeH(cor[0] * 0.95, H + 0.2, cor[1] * 0.95, 0, 0, 0).slice(0, 3), low = add3(endP, [0, -9, 0.6]);
      const cord = sw(strip(16, u => ({p: u < 0.5 ? add3(top, sub(endP, top), u * 2) : add3(endP, sub(low, endP), (u - 0.5) * 2), n: u < 0.5 ? [0, 1, 0] : norm([cor[0], 0, cor[1]])}), () => 0.7, () => [236, 190, 70], {two: 1, spec: 0.5, zb: 0.5}), u => Math.max(0, u - 0.5) * 1.6);
      const tassel = sw(strip(6, u => ({p: add3(low, [0, -4 * u, 0]), n: norm([cor[0], 0, cor[1]])}), u => lerp(1.2, 2.6, u), (u, v) => Math.floor(v * 7) % 2 ? [244, 200, 80] : [208, 160, 50], {two: 1, spec: 0.4, zb: 0.6}), u => 1.6 + u);
      return [skull, board(0, 1), board(-0.8, -1), edge(0), edge(1), edge(2), edge(3), cord, tassel, Object.assign(none({gems: [{p: placeH(0, H + 0.5, 0, 0, 1, 0), r: 1.0, c: [236, 190, 70]}]}))]; })();
    // a propeller beanie: coloured panels, a button, and a little propeller that spins
    const prop = (() => { const C4 = [[220, 40, 44], [250, 206, 60], [40, 110, 210], [60, 170, 80]], cap = mkHat({h: 10.5, brim: 0.4, crown: DOME, spec: 0.25, col: (u, v) => v < 0.3 ? [236, 236, 236] : C4[Math.floor(u * 8) % 4]}), axis = place(0, 10.5 + 2.6, 0, 0, 1, 0);
      const stalk = tube(4, u => placeH(0, 9.8 + 3.2 * u, 0, 0, 0, 0).slice(0, 3), () => 0.45, () => [200, 200, 210], {up: [0, 0, 1]});
      const blades = [0, 1].map(i => { const a0 = i * PI; return mk(14, 4, (u, v) => { const r = 0.6 + 7 * u, a = a0 + (v - 0.5) * 0.38 * (1 - 0.6 * u) + 0.1 * Math.sin(PI * u); return placeH(Math.cos(a) * r, 13.1 + 1.8 * (v - 0.5) * (1 - 0.4 * u), Math.sin(a) * r, 0, 1, 0); }, () => [238, 64, 60], {gems: [], spec: 0.5, flat: 1, two: 1, spin: {c: axis.slice(0, 3), k: axis.slice(3), w: 7}}); });
      return [cap, stalk, ...blades, none({gems: [{p: placeH(0, 13.2, 0, 0, 1, 0), r: 0.9, c: [250, 206, 60]}]})]; })();
    // a flower or a feather plume tucked behind one cheek, like a flower behind an ear
    const tuck = kind => { const f = hf(96, -108, 1.4), n = kind === 'flower' ? norm(add3(f.n, [0, 0.3, 0.9])) : norm(add3(f.n, [0, 0.2, -0.3])), out = [];
      if (kind === 'flower') { const R = 7, pet = a => 0.45 + 0.55 * Math.pow(Math.abs(Math.cos(2.5 * a)), 0.6);
        out.push(patch(f.p, n, R, pet, (x, y, u, v) => mixc([255, 224, 120], mixc([236, 40, 80], [255, 120, 150], hsh2(Math.floor(u * 5), 3) * 0.5), sstep(0.12, 0.4, v)), {dome: 0.8, nv: 8, spec: 0.25, two: 1, zb: 0.3}));
        out.push(strip(8, u => ({p: add3(add3(f.p, n, 0.8 + 3.4 * u), f.t, 2 * u), n: norm([0, 0, 1])}), () => 0.5, () => [250, 210, 80], {two: 1, zb: 0.8}));
        out.push(none({gems: [{p: [...add3(add3(f.p, n, 4.3), f.t, 2.5), ...n], r: 0.8, c: [250, 196, 50]}]}));
      } else for (let i = 0; i < 3; i++) { const b = add3(add3(f.p, n, 1.2), f.t, 1.2 * i), path = u => { const p = add3(add3(add3(b, [0, 1, 0], 19 * u + 2 * i * u), f.t, (6 + 3 * i) * u * u), n, 3 * u); return {p, n}; };
        out.push(strip(18, path, u => 4.4 * Math.sin(PI * Math.pow(u, 0.7)) + 0.3, (u, v) => { const eye = Math.hypot((u - 0.8) * 7, (v - 0.5) * 2); return eye < 0.35 ? [20, 30, 90] : eye < 0.6 ? [40, 150, 140] : eye < 0.8 ? [210, 170, 60] : Math.abs(v - 0.5) < 0.04 ? [220, 220, 200] : mixc([30, 120, 100], [90, 170, 90], hsh2(Math.floor(u * 40), Math.floor(v * 3)) * 0.6); }, {two: 1, spec: 0.4, zb: 0.2 - i * 0.1})); }
      return out; };
    // a floating gold halo, glowing, hovering above the crown
    const halo = (() => { const c = place(0, 13.5, -0.8, 0, 0, 0).slice(0, 3), n = norm([0, 1, -0.25]), [t, b] = basis(n, [0, 0, 1]), R = 8.4, rr2 = 0.7;
      const ring = mk(48, 8, (u, v) => { const a = u * 2 * PI, d = add3(scl(t, Math.cos(a)), b, Math.sin(a)), q = v * 2 * PI, e = add3(scl(d, Math.cos(q)), n, Math.sin(q)); return [...add3(add3(c, d, R), e, rr2), ...e]; }, () => [255, 214, 90], {gems: [], spec: 0.9, emit: 0.6, open: 1, bob: 1});
      ring.gems = Array.from({length: 12}, (_, i) => { const a = i / 12 * 2 * PI, p = add3(add3(c, t, Math.cos(a) * R), b, Math.sin(a) * R); return {p: [...p, ...n], r: 3.2, c: [255, 220, 120], glow: 1, top: 1}; });
      return [ring]; })();

    // ---------- eyewear and face: frames that wrap round eyes set on the sides of the head, about 120 degrees between the lenses ----------
    // o.shape(a): the lens outline (radius in head units; a = 0 points to the back of the head), o.inside(x, y) a custom outline, o.lens(x, y, sg) its colour [r, g, b, alpha],
    // o.rim {w, c(u)}: the frame round each lens; o.bridge: 'one', 'two' or 'none'; o.arms; o.only: one side only (a monocle)
    const glasses = o => { const out = [], ends = {};
      for (const sg of (o.only ? [o.only] : [1, -1])) {
        const e = hf(55, sg * 70, 1.5), n = norm([sg * 0.866, e.n[1] * 0.5 + 0.05 + (o.ny || 0), 0.5]), [t, b] = basis(n), c0 = add3(add3(e.p, e.n, 2.6 + (o.out || 0)), [0, 0.2 + (o.dy || 0), 0.8]);
        const shp = a => o.shape(sg > 0 ? a : PI - a), M = 1.15 * Math.max(...Array.from({length: 24}, (_, i) => shp(i / 24 * 2 * PI))), ins = o.inside ? (x, y) => o.inside(x * sg, y) : (x, y) => Math.hypot(x, y) <= shp(Math.atan2(y, x));
        const curve = (x, y) => -0.025 * (x * x + y * y);                                             // lenses bow out a little
        const at = (x, y, h) => add3(add3(add3(c0, t, x), b, y), n, curve(x, y) + (h || 0));
        if (o.lens) out.push(mk(28, 20, (u, v) => { const x = (2 * u - 1) * M, y = (1 - 2 * v) * M; return [...at(x, y, 0.15), ...norm(add3(n, add3(scl(t, x), b, y), 0.04))]; }, (u, v) => o.lens((2 * u - 1) * M * sg, (1 - 2 * v) * M, sg), {gems: [], spec: o.lspec ?? 0.8, flat: 1, two: 1, face: 1, hole: (u, v) => !ins((2 * u - 1) * M, (1 - 2 * v) * M), zb: 0.1}));
        if (o.rim) out.push(mk(64, 2, (u, v) => { const a = u * 2 * PI, r = shp(a) + (v - 0.5) * o.rim.w, x = Math.cos(a) * r, y = Math.sin(a) * r; return [...at(x, y, 0.25 + 0.25 * Math.sin(PI * v) * o.rim.w), ...norm(add3(n, add3(scl(t, Math.cos(a)), b, Math.sin(a)), (v - 0.5) * 1.2))]; }, (u, v) => o.rim.c(sg > 0 ? u : (1.5 - u) % 1, v, sg), {gems: [], spec: o.rspec ?? 0.5, flat: 1, two: 1, face: 1, zb: 0.5}));
        const io = a => { const r = shp(a) + (o.rim ? o.rim.w * 0.3 : 0); return at(Math.cos(a) * r, Math.sin(a) * r, 0.3); };
        ends[sg] = {inner: io(sg > 0 ? PI : 0), outer: io(sg > 0 ? 0 : PI), top: io(PI / 2), c0, n, t, b, at, shp};
        if (o.arms !== false) { const p0 = ends[sg].outer, p1 = hf(84, sg * 84, 1.8).p, p2 = hf(104, sg * 90, 1.0).p, path = bez(p0, p1, p2);
          out.push(strip(16, u => ({p: path(u), n: headN(path(u))}), () => o.armW || 0.9, (u, v) => (o.armC || o.rim.c)(u, 0.5, sg), {two: 1, face: 1, spec: 0.5, zb: 0.2})); }
        if (o.gems) out.push(none({face: 1, gems: o.gems(ends[sg], sg)}));
      }
      if (!o.only && o.bridge !== 'none') { const mid = hf(36, 0, 2.6 + (o.bout || 0)).p;
        for (const dy of o.bridge === 'two' ? [0, 1.7] : [0]) { const a = add3(ends[-1].inner, [0, dy, 0]), c = add3(ends[1].inner, [0, dy, 0]), path = bez(a, add3(mid, [0, dy + (o.bdy || 0), 0]), c);
          out.push(strip(14, u => ({p: path(u), n: norm(add3(headN(path(u)), [0, 0, 1]))}), () => o.bridgeW || 0.8, (u, v) => (o.bridgeC || o.rim.c)(u, v, 1), {two: 1, face: 1, spec: 0.5, zb: 0.4})); } }
      out.forEach(m => { m.face = 1; m.hug = 1; }); return out; };
    const polyR = (a, n, ri) => { const s = 2 * PI / n, b0 = ((a - PI / 2) % s + s) % s, h = s / 2, x = b0 < h ? b0 : s - b0, p1 = [1, 0], p2 = [ri * Math.cos(h), ri * Math.sin(h)], d = [Math.cos(x), Math.sin(x)], e = [p2[0] - p1[0], p2[1] - p1[1]], den = d[0] * e[1] - d[1] * e[0]; return (p1[0] * e[1] - p1[1] * e[0]) / den; };   // a star's outline: n points, inner radius ri
    const supE = (A, B2, p) => a => 1 / Math.pow(Math.pow(Math.abs(Math.cos(a)) / A, p) + Math.pow(Math.abs(Math.sin(a)) / B2, p), 1 / p);
    const solid = c => () => c, grad = (top, bot, al) => (x, y) => [...mixc(top, bot, clamp(0.5 - y / 8, 0, 1)), al];
    const glint = (L, al) => (x, y, sg) => { const s = Math.abs(x * 0.6 * sg + y - 0.6) < 0.35 && Math.abs(x) < 3 ? 1 : 0; return s ? [...mixc(L, [255, 255, 255], 0.7), Math.max(al, 0.55)] : [...L, al]; };
    // gold-rimmed aviators: teardrop lenses that dip toward the beak, a double bar over the cere
    const aviator = (top, bot, al, mirror) => glasses({shape: a => { const c = Math.cos(a), s = Math.sin(a); return supE(5.8, s > 0 ? 3.6 : 4.4 + 1.3 * Math.max(0, -c), 2.4)(a); }, rim: RIM(0.55, solid([228, 182, 70])), bridge: 'two', armW: 0.7,
      lens: (x, y, sg) => { const L = mixc(top, bot, clamp(0.5 - y / 9, 0, 1)), st = mirror ? 0.35 * Math.pow(Math.max(0, Math.sin(x * 0.9 + y * 1.4)), 4) : 0; return [...mixc(L, [255, 250, 220], st), al]; }});
    // tortoiseshell cat-eye frames: thick rims sweeping up at the outer corners, clear lenses so every blink shows
    const tort = (u, v, sg) => mixc([70, 36, 18], [196, 120, 48], clamp(0.5 + 0.9 * noise(u * 40, 3) * noise(u * 17 + v * 3, 7), 0, 1));
    const cateye = glasses({shape: a => { const c = Math.cos(a), s = Math.sin(a); return supE(5.3, 3.7, 2.4)(a) + 2.3 * Math.pow(Math.max(0, c), 3) * Math.pow(Math.max(0, s), 1.4); }, rim: RIM(1.4, tort), lens: (x, y) => glint([210, 225, 240], 0.08)(x, y, 1), armC: tort, bridgeC: tort, bridgeW: 1.1});
    // round wire specs with tinted lenses
    const wire = tint => glasses({shape: () => 4.0, rim: RIM(0.36, solid([214, 186, 108])), lens: (x, y, sg) => glint(tint, 0.45)(x, y, sg), armW: 0.45, bridgeW: 0.45, bdy: 0.8, rspec: 0.9});
    // horn-rims: bold black square frames, clear lenses, silver rivets at the corners
    const horn = glasses({shape: supE(5.5, 4.2, 4.5), rim: RIM(1.5, solid([20, 20, 24])), lens: (x, y) => glint([220, 230, 240], 0.08)(x, y, 1), bridgeW: 1.2, rspec: 0.7,
      gems: (e, sg) => [0.18, -0.18].map(da => { const a = (sg > 0 ? 0 : PI) + da + (sg > 0 ? 0.5 : -0.5), r = e.shp(a); return {p: [...e.at(Math.cos(a) * r, Math.sin(a) * r, 0.9), ...e.n], r: 0.42, c: [220, 224, 232]}; }).slice(0, 1)});
    // 90s oval clout goggles: thick coloured oval frames, dark lenses
    const clout = c => glasses({shape: supE(5.8, 3.3, 2), rim: RIM(1.6, solid(c)), lens: (x, y, sg) => glint([18, 18, 24], 0.95)(x, y, sg), bridgeW: 1.2, rspec: 0.4});
    // Elton-style rhinestone frames: big butterfly lenses, a pink-to-purple fade, stones all round
    const eltonShape = a => { const c = Math.cos(a), s = Math.sin(a); return supE(6.4, 5.0, 2.2)(a) * (1 + 0.22 * Math.max(0, c) * Math.max(0, s) - 0.12 * Math.max(0, -c) * Math.max(0, -s)); };
    const elton = glasses({shape: eltonShape, out: 0.6, rim: RIM(1.2, (u, v) => mixc([236, 120, 196], [255, 220, 240], 0.3 * Math.sin(u * 60))), lens: grad([110, 40, 150], [250, 110, 170], 0.78), bridgeW: 1.1,
      gems: (e, sg) => Array.from({length: 22}, (_, i) => { const a = i / 22 * 2 * PI, r = e.shp(a); return {p: [...e.at(Math.cos(a) * r, Math.sin(a) * r, 1.0), ...e.n], r: 0.48, c: i % 3 ? [236, 240, 255] : [160, 220, 255]}; })});
    // 80s shutter shades: slats across, see-through between them
    const shutter = c => glasses({shape: supE(5.9, 3.9, 6), rim: RIM(0.9, solid(c)), lens: (x, y) => (((y + 8) % 1.3) < 0.62 ? [...c, 1] : [0, 0, 0, 0]), lspec: 0.4, bridgeW: 1.0});
    // pixel "deal with it" shades: chunky blocks, white pixel glints
    const PX = 1.15, pixIn = (x, y) => { const cx2 = Math.floor((x + 5.2) / PX), ry = Math.floor((2.4 - y) / PX); if (cx2 < 0 || cx2 > 8 || ry < 0) return false; return ry < 2 || (ry === 2 && cx2 >= 1 && cx2 <= 7) || (ry === 3 && cx2 >= 2 && cx2 <= 5); };
    const pixel = glasses({shape: supE(5.4, 3.0, 8), inside: pixIn, lens: (x, y) => { const cx2 = Math.floor((x + 5.2) / PX), ry = Math.floor((2.4 - y) / PX); return (ry === 1 && (cx2 === 2 || cx2 === 3)) || (ry === 2 && cx2 === 3) ? [250, 250, 250, 1] : [10, 10, 12, 1]; }, lspec: 0.1, bridge: 'one', bridgeW: 1.2, bridgeC: solid([10, 10, 12]), armC: solid([10, 10, 12]), armW: 1.0});
    // red and cyan 3D glasses with a white card frame
    const paper = glasses({shape: supE(5.4, 3.6, 8), rim: RIM(1.7, solid([244, 242, 236])), lens: (x, y, sg) => sg > 0 ? [40, 210, 226, 0.6] : [228, 40, 44, 0.6], lspec: 0.2, rspec: 0.02, bridgeW: 1.6, armW: 1.2});
    // steampunk brass goggles, over the eyes or pushed up on the forehead, on a leather strap
    const brass = (u, v) => Math.floor(u * 36) % 2 ? [196, 146, 60] : [160, 110, 44];
    const steam = up => { const out = []; for (const sg of [1, -1]) { const e = up ? hf(33, sg * 30, 2.2) : hf(55, sg * 70, 1.6), n = up ? norm(add3(e.n, [0, 0.35, 0])) : norm([sg * 0.866, 0.05, 0.5]), c0 = add3(e.p, e.n, up ? 0.3 : 0.9);
        out.push(...puck(c0, n, 3.9, 2.9, () => 1, brass, (x, y, u, v) => v > 0.8 ? [214, 170, 80] : [...mixc([150, 80, 30], [230, 150, 70], clamp(0.5 + y / 6, 0, 1)), 0.72], {spec: 0.9, zb: 0.5}));
        const s0 = up ? 30 : 72, path = u => hf(lerp(up ? 40 : 66, 178, u), sg * lerp(s0, 60, u), 1.2); out.push(strip(18, u => { const f = path(u); return {p: f.p, n: f.n}; }, () => 2.0, (u, v) => v < 0.15 || v > 0.85 ? [60, 36, 20] : [96, 60, 34], {two: 1, spec: 0.3})); }
      const a = up ? hf(33, -14, 3.2).p : hf(50, -54, 3.4).p, c = up ? hf(33, 14, 3.2).p : hf(50, 54, 3.4).p, mid = up ? hf(33, 0, 3.8).p : hf(37, 0, 3.6).p; out.push(strip(10, u => { const p = bez(a, mid, c)(u); return {p, n: norm(add3(headN(p), [0, 0, 1]))}; }, () => 1.2, brass, {two: 1, spec: 0.8}));
      out.forEach(m => { m.face = 1; m.hug = 1; }); return out; };
    // a one-piece visor right round the face, covering both eyes
    const visorC = (() => { const ctr = ps => lerp(40, 57, sstep(0, 72, Math.abs(ps))) + 6 * sstep(72, 125, Math.abs(ps)), HW = 9;
      const m = mk(60, 10, (u, v) => { const ps = lerp(-122, 122, u), th = ctr(ps) + (v - 0.5) * 2 * HW, f = hf(th, ps, 3.2 + 0.6 * Math.cos(PI * (u - 0.5))); return [...f.p, ...f.n]; }, (u, v) => { if (v < 0.1 || v > 0.9) return [210, 214, 226]; const L = mixc([20, 40, 90], [120, 180, 255], clamp(1 - v * 1.3 + 0.3 * Math.sin(u * 9), 0, 1)); return [...mixc(L, [255, 255, 255], Math.abs(v - 0.35 - 0.1 * Math.sin(u * 6)) < 0.05 ? 0.7 : 0), 0.8]; }, {gems: [], spec: 0.95, flat: 1, two: 1});
      return [Object.assign(m, {face: 1, hug: 1})]; })();
    // a monocle on a fine chain, and a handlebar moustache over the beak
    const monocle = (() => { const out = glasses({only: 1, shape: () => 3.8, rim: RIM(0.6, solid([226, 184, 72])), lens: (x, y, sg) => glint([220, 230, 240], 0.1)(x, y, sg), arms: false, rspec: 0.9});
      const e = out.length; const lo = hf(66, 108, 3.0).p, path = bez(lo, hf(100, 140, 3.0).p, hf(126, 166, 2.0).p);
      out.push(strip(18, u => ({p: path(u), n: headN(path(u))}), () => 0.5, (u, v) => Math.floor(u * 30) % 2 ? [226, 184, 72] : [170, 130, 40], {two: 1, face: 1, spec: 0.8}));
      const mus = strip(40, u => { const s = 2 * u - 1, a = Math.abs(s), curl = sstep(0.72, 1, a), x = s * (9 - 1.6 * curl), y = -0.6 + 1.0 * a * a + 3.4 * curl * curl, z = 20.4 - 5.8 * a * a - 0.6 * curl; return {p: [x, y, z], n: norm([s * 0.7, 0.05, 1])}; }, u => { const a = Math.abs(2 * u - 1); return 0.45 + 1.9 * Math.pow(1 - a, 0.8); },
        (u, v) => mixc([66, 44, 30], [30, 20, 14], 0.5 + 0.5 * Math.sin((v * 9 + u * 30))), {two: 1, bulge: 0.5, round: 0.8, spec: 0.3});
      out.push(mus); out.forEach(m => { m.face = 1; m.hug = 1; }); return out; })();
    // big novelty frames: hearts or stars
    const heartTab = (() => { const tab = new Float32Array(73); tab.fill(0); for (let i = 0; i < 2000; i++) { const t = i / 2000 * 2 * PI, x = 16 * Math.pow(Math.sin(t), 3), y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 3, a = (Math.atan2(y, x) + 2 * PI) % (2 * PI), k = Math.round(a / (2 * PI) * 72); tab[k] = Math.max(tab[k], Math.hypot(x, y) / 16); } for (let k = 0; k < 73; k++) if (!tab[k]) tab[k] = tab[(k + 72) % 73] || 0.6; tab[72] = tab[0]; return tab; })();
    const heartS = a => { const k = ((a % (2 * PI)) + 2 * PI) % (2 * PI) / (2 * PI) * 72, i = Math.floor(k); return 6.4 * lerp(heartTab[i], heartTab[Math.min(72, i + 1)], k - i); }, starS = a => 6.8 * polyR(a, 5, 0.47);
    const novelty = kind => glasses({shape: kind === 'heart' ? heartS : starS, out: 0.6, rim: RIM(1.1, (u, v) => { const c = kind === 'heart' ? [236, 60, 140] : [240, 196, 60]; return hsh2(Math.floor(u * 90), Math.floor(v * 3)) > 0.82 ? mixc(c, [255, 255, 255], 0.7) : c; }), lens: kind === 'heart' ? grad([200, 40, 110], [250, 140, 190], 0.6) : grad([200, 110, 20], [250, 200, 90], 0.6), bridgeW: 1.0, rspec: 0.7});

    // ---------- neck and throat ----------
    const neckPath = (lo, hi, out, lim) => u => { const ph = lerp(-lim, lim, u), c = 0.5 + 0.5 * Math.cos(ph), f = bf(lerp(hi, lo, c * c), ph, 2.4 + 2.8 * c + (out || 0)); return {p: f.p, n: f.n}; };
    const swF = lim => u => { const c = 0.5 + 0.5 * Math.cos(lerp(-lim, lim, u)); return c * c * c; };
    // the bow tie, bigger, made of cloth: two loops and a knot
    const bowtie2 = (c, pat) => { const f = bf(0.9, 0, 5.6), [t] = basis(f.n), out = [], k = 1.25, cl = (x, y, u, v) => { let q = c; if (pat === 'polka') q = Math.hypot(((x + 20) % 1.3) - 0.65, ((y + 20) % 1.3) - 0.65) < 0.33 ? [246, 246, 240] : c; return mixc(q, [0, 0, 0], 0.3 * (1 - v) + 0.08 * Math.sin(y * 3)); };
      for (const sg of [1, -1]) out.push(patch(add3(f.p, t, sg * 2.9 * k), f.n, 1, a => { const o = Math.cos(a) * sg; return 1 / Math.pow(Math.pow(Math.abs(Math.cos(a)) / (3.0 * k), 3) + Math.pow(Math.abs(Math.sin(a)) / (lerp(1.2, 3.1, (1 + o) / 2) * k), 3), 1 / 3); }, cl, {dome: 0.8, nv: 6, spec: pat === 'gold' ? 0.8 : 0.25, lift: 0.3}));
      out.push(patch(f.p, f.n, 1.25 * k, supE(1, 1.2, 3), (x, y, u, v) => mixc(pat === 'polka' ? c : c, [0, 0, 0], 0.2), {dome: 0.9, lift: 0.6, zb: 0.6, spec: 0.3}));
      out.forEach(m => { m.bone = 0; sw(m, () => 0.15); }); return out; };
    // the gold chain: flat Cuban links lying on the chest, with a soft shadow under it, and the dollar medallion
    const cuban = (() => { const lo = 0.74, path = neckPath(lo, 1.0, 0.2, 1.45), sh = strip(54, neckPath(lo, 1.0, -0.4, 1.45), () => 4.2, () => [20, 30, 40, 0.22], {zb: -1});
      const ch2 = strip(108, path, () => 2.7, (u, v) => { const k = (u * 54) % 1, gap = k < 0.08 ? 0.45 : 1, tilt = 0.75 + 0.25 * Math.sin(PI * ((k + (v - 0.5) * 0.6) % 1)); return mixc([120, 84, 14], [250, 206, 70], clamp(gap * tilt * (0.75 + 0.35 * (1 - Math.abs(2 * v - 1))), 0, 1)); }, {bulge: 0.7, round: 0.7, spec: 0.9});
      const f = bf(0.69, 0, 6.5, 0.5), q1 = [...f.p, ...f.n], q2 = [f.p[0], f.p[1], f.p[2] + 0.6, ...f.n], q0 = [f.p[0], f.p[1] - 0.6, f.p[2] - 0.8, ...f.n]; q0.sw = q1.sw = q2.sw = 1.3;
      const med = none({bone: 0, gems: [{p: q0, r: 6.4, c: [20, 30, 40], shadow: 1, top: 1}, {p: q1, r: 5.6, c: [246, 198, 56], ol: 1, top: 1}, {p: q2, r: 4.3, c: [226, 166, 34], top: 1, txt: '$'}]});
      [sh, ch2].forEach(m => { m.bone = 0; sw(m, swF(1.45)); }); return [sh, ch2, med]; })();
    // a draped scarf: a soft band round the neck and a fringed tail down one side of the chest
    const drape = (a, b) => { const stripe = (u, v, L) => Math.floor(u * L) % 3 === 0 ? b : a, band = strip(48, neckPath(0.9, 1.0, 0.4, 1.5), () => 4.4, (u, v) => mixc(stripe(u, v, 24), [0, 0, 0], 0.12 * Math.abs(2 * v - 1)), {bulge: 1.2, round: 0.6, spec: 0.08});
      const tail = strip(24, u => { const f = bf(lerp(0.9, 0.5, u), lerp(0.42, 0.55, u), lerp(5.6, 4.6, u)); return {p: f.p, n: f.n}; }, u => lerp(3.4, 3.8, u), (u, v) => u > 0.9 && Math.floor(v * 14) % 2 ? [0, 0, 0, 0] : mixc(stripe(u, v, 10), [0, 0, 0], 0.15 * Math.abs(2 * v - 1)), {bulge: 0.5, round: 0.4, spec: 0.08, zb: 0.5});
      band.bone = tail.bone = 0; sw(band, swF(1.5)); sw(tail, u => 0.4 + 1.6 * u); return [band, tail]; };
    // a Hawaiian lei: flat flowers overlapping all round the neck
    const lei = (() => { const out = [], N = 26, LC = [[240, 90, 150], [252, 214, 70], [250, 248, 240], [246, 140, 60], [170, 110, 220], [230, 50, 70]];
      for (let i = 0; i < N; i++) { const ph = lerp(-1.4, 1.4, i / (N - 1)), c = 0.5 + 0.5 * Math.cos(ph), f = bf(lerp(1.0, 0.76, c * c), ph, 2.6 + 3.2 * c), col = LC[(i * 7) % LC.length];
        const m = patch(f.p, f.n, 2.5, a => 0.5 + 0.5 * Math.pow(Math.abs(Math.cos(2.5 * a)), 0.7), (x, y, u, v) => v < 0.22 ? [250, 210, 70] : mixc(col, [255, 255, 255], 0.25 * v), {rot: i * 1.7, dome: 0.5, nv: 5, nu: 30, spec: 0.2, zb: (i % 2) * 0.3});
        m.bone = 0; sw(m, () => c * c * c); out.push(m); } return out; })();
    // a proper necktie: a knot at the throat and a flat blade lying down the chest
    const necktie = (c, s) => { const f = bf(0.92, 0, 5.8), knot = patch(f.p, f.n, 1.4, a => supE(1.5, 1.4, 2.5)(a) * (Math.sin(a) > 0 ? 1.15 : 0.85), () => mixc(c, [0, 0, 0], 0.15), {dome: 0.8, lift: 0.5, zb: 0.6});
      const blade = strip(26, u => { const q = bf(lerp(0.9, 0.55, u), 0, lerp(5.6, 4.4, u)); return {p: q.p, n: q.n}; }, u => u < 0.86 ? lerp(3.2, 5.8, u / 0.86) : 5.8 * (1 - (u - 0.86) / 0.14) + 0.05, (u, v) => (Math.floor((u * 30 + v * 3) % 3) === 0 ? s : c), {bulge: 0.3, round: 0.3, spec: 0.3});
      knot.bone = blade.bone = 0; sw(knot, () => 0.2); sw(blade, u => 0.3 + 1.8 * u); return [blade, knot]; };
    // a western bolo tie: braided leather cord, a silver slide with a turquoise stone, metal tips
    const bolo = (() => { const out = [], braid = (u, v) => (Math.floor(u * 60 + v * 2) % 2 ? [92, 56, 30] : [130, 84, 46]);
      for (const sg of [1, -1]) { const up = strip(24, u => { const f = bf(lerp(1.0, 0.86, Math.pow(u, 1.5)), sg * lerp(1.45, 0.16, u), lerp(2.6, 5.4, u)); return {p: f.p, n: f.n}; }, () => 0.8, braid, {bulge: 0.3, round: 0.8});
        const dn = strip(14, u => { const f = bf(lerp(0.85, 0.66, u), sg * lerp(0.16, 0.2, u), lerp(5.4, 4.8, u)); return {p: f.p, n: f.n}; }, () => 0.8, braid, {bulge: 0.3, round: 0.8});
        const tip = bf(0.645, sg * 0.2, 4.8); out.push(sw(up, swF(1.45)), sw(dn, u => 0.5 + u), sw(spike(add3(tip.p, tip.t, -0.2), norm(scl(tip.t, -1)), 0.6, 2.2, () => [214, 218, 228], {spec: 0.9}), () => 1.6)); }
      const s = bf(0.85, 0, 5.6); out.push(...puck(s.p, s.n, 2.4, 0.9, supE(1, 1.3, 2), () => [190, 194, 204], (x, y, u, v) => v < 0.62 ? mixc([40, 180, 170], [120, 220, 210], clamp(0.5 + y / 3, 0, 1)) : (Math.floor(u * 24) % 2 ? [226, 230, 238] : [176, 180, 192]), {spec: 0.9, zb: 0.4}).map(m => sw(m, () => 0.4)));
      out.forEach(m => { m.bone = 0; }); return out; })();
    // a triangular bandana bib pointing down the front of the chest
    const bib = c => { const m = mk(44, 40, (u, v) => { const t = lerp(0.9, 0.6, v), hw = 1.05 * Math.pow(1 - v, 0.95) + 0.002, f = bf(t, (2 * u - 1) * hw, lerp(5.6, 4.6, v) + 0.4 * Math.sin(PI * u) * (1 - v)); return [...f.p, ...f.n]; },
      (u, v) => { const hem = v > 0.95 || (v < 0.06) || Math.abs(2 * u - 1) > 0.93; const x = (2 * u - 1) * (1 - v) * 9, y = v * 9, d = Math.hypot(((x + 30) % 1.6) - 0.8, (y % 1.6) - 0.8); return hem ? mixc(c, [0, 0, 0], 0.3) : d < 0.26 ? [246, 240, 230] : Math.abs(d - 0.6) < 0.07 ? [236, 200, 170] : c; }, {gems: [], spec: 0.1, flat: 1, bone: 0});
      const knot = strip(36, neckPath(0.9, 1.0, 0.3, 1.5), () => 2.2, () => mixc(c, [0, 0, 0], 0.15), {bulge: 0.6, round: 0.6}); knot.bone = 0; sw(m, (u, v) => 0.3 + v * 1.2); sw(knot, swF(1.5)); return [knot, m]; };
    // a scout or sailor neckerchief: rolled cloth round the neck, tied in a square knot below the throat spots
    const kerchief = (() => { const NV = [28, 44, 104], WH2 = [240, 240, 236], roll = strip(48, neckPath(0.88, 1.0, 0.5, 1.5), () => 2.6, (u, v) => Math.abs(v - 0.5) < 0.1 ? WH2 : NV, {bulge: 1.3, round: 0.9, spec: 0.15});
      const k = bf(0.8, 0, 6.2), knot = patch(k.p, k.n, 2.6, supE(1, 0.9, 3), (x, y, u, v) => mixc(NV, [0, 0, 0], 0.3 * (1 - v)), {dome: 1.2, zb: 0.6, nv: 6});
      const tails = [1, -1].map(sg => strip(12, u => { const f = bf(lerp(0.81, 0.68, u), sg * lerp(0.1, 0.32, u), lerp(6, 5, u)); return {p: f.p, n: f.n}; }, u => lerp(3.4, 0.3, u * u), (u, v) => Math.abs(v - 0.5) > 0.34 ? WH2 : NV, {bulge: 0.3, round: 0.3, zb: 0.3}));
      const out = [roll, knot, ...tails]; out.forEach(m => { m.bone = 0; sw(m, () => 0.5); }); sw(roll, swF(1.5)); return out; })();
    // a fluffy white ruff: a pleated collar sitting round the base of the neck
    const ruff = (() => { const N = 30, m = mk(120, 4, (u, v) => { const ph = lerp(-PI, PI, u), c = 0.5 + 0.5 * Math.cos(ph), f = bf(lerp(1.0, 0.9, c * c), ph, 2.4 + 2.0 * c + v * 5.6), pl = Math.sin(u * N * 2 * PI) * v * 1.6, p = add3(add3(f.p, f.t, -pl - v * 1.6), f.n, 0); return [...p, ...norm(add3(f.n, f.t, -0.5 - Math.cos(u * N * 2 * PI) * 0.5))]; },
      (u, v) => mixc([252, 252, 250], [196, 196, 206], 0.5 * (0.5 + 0.5 * Math.cos(u * N * 2 * PI)) + 0.15 * (1 - v)), {gems: [], spec: 0.1, flat: 1, two: 1, bone: 0}); sw(m, (u, v) => 0.3 * v); return [m]; })();

    // ---------- chest and body ----------
    // a guitar strap running across the body from one shoulder
    const gstrap = (() => { const m = strip(40, u => { const f = bf(lerp(0.97, 0.32, u), lerp(1.6, -1.5, u), 4.2 + 1.2 * Math.sin(PI * u)); return {p: f.p, n: f.n}; }, () => 4.4, (u, v) => { if (v < 0.12 || v > 0.88) return [34, 24, 18]; const z = (u * 26 + Math.abs(v - 0.5) * 3) % 1; return z < 0.4 ? [196, 40, 44] : z < 0.6 ? [236, 222, 190] : [26, 26, 30]; }, {bulge: 0.3, round: 0.3, spec: 0.15});
      m.bone = 0; return [m]; })();
    // a VIP backstage pass on a lanyard, its card lying on the lower chest
    const lanyard = (() => { const out = [], cf = bf(0.6, 0, 4.9), [t, b] = basis(cf.n, cf.t.map(x => -x)), W = 4.6, H = 5.8, top = add3(cf.p, b, H + 0.4);
      for (const sg of [1, -1]) out.push(sw(strip(24, u => { const f = bf(lerp(1.0, 0.66, Math.pow(u, 1.3)), sg * lerp(1.45, 0.18, u), lerp(2.8, 5.3, u)); return {p: f.p, n: f.n}; }, () => 0.9, () => [120, 40, 160], {bulge: 0.1}), u => u));
      const card = mk(10, 12, (u, v) => [...add3(add3(add3(cf.p, t, (2 * u - 1) * W), b, (1 - 2 * v) * H), cf.n, 0.4), ...cf.n], (u, v) => v < 0.25 ? [120, 40, 160] : [246, 246, 242], {gems: [], spec: 0.8, flat: 1, zb: 0.2,
        cards: [{c: add3(cf.p, cf.n, 0.5), t, b, w: W, h: H, lines: [['BACKSTAGE', '#ffffff', 0.68, -0.73, 1.2], ['FLOCK', '#222', 0.0, 0.15, 2.0], ['ALL ACCESS', '#7a2aa0', 0.5, 0.62, 0.95]]}]});
      out.push(sw(card, () => 1.2), sw(patch(top, cf.n, 0.9, supE(1, 0.6, 3), () => [200, 204, 214], {lift: 0.5, spec: 0.9, zb: 0.4}), () => 1.1));
      out.forEach(m => { m.bone = 0; }); card.cards[0].sw = 1.2; return out; })();
    // a sheriff's tin star pinned on the breast
    const star = (() => { const f = bf(0.72, 0.42, 4.9), R = 6, shp = a => polyR(a, 6, 0.58);
      const m = patch(f.p, f.n, R, shp, (x, y, u, v) => { const r = Math.hypot(x, y); return Math.abs(r - 0.38) < 0.05 ? [140, 144, 152] : mixc([224, 228, 236], [160, 164, 174], clamp(0.5 - (x + y) * 0.4, 0, 1)); }, {dome: 0.6, nv: 6, nu: 72, spec: 0.9});
      const [t, b] = basis(f.n); m.gems = Array.from({length: 6}, (_, i) => { const a = PI / 2 + i * PI / 3, p = add3(add3(add3(f.p, t, Math.cos(a) * R * 1.02), b, Math.sin(a) * R * 1.02), f.n, 0.4); return {p: [...p, ...f.n], r: 0.62, c: [226, 230, 238]}; });
      m.bone = 0; return [m]; })();
    // fitted garments over the upper body: an open denim jacket, a tweed vest
    const garment = (o) => { const out = []; for (const sg of [1, -1]) { const m = mk(22, 20, (u, v) => { const t = lerp(o.t1, o.t0, v), inner = o.inner(v), ph = sg * lerp(inner, o.outer, u), f = bf(t, ph, o.off + 0.4 * Math.sin(PI * u)); return [...f.p, ...f.n]; },
        (u, v) => { const e = u < 0.07 || v > 0.94 || v < 0.05; if (e) return o.edge; return o.col(u, v, sg); }, {gems: [], spec: o.spec ?? 0.1, flat: 1, bone: 0}); out.push(m); }
      if (o.collar) for (const sg of [1, -1]) out.push(Object.assign(strip(14, u => { const f = bf(lerp(o.t1 - 0.01, 0.99, u), sg * lerp(o.inner(0), 1.6, u), o.off + 1.2); return {p: f.p, n: f.n}; }, u => lerp(3.0, 2.2, u), (u, v) => v > 0.82 ? o.edge : mixc(o.col(u, v, sg), [0, 0, 0], 0.12), {bulge: 0.6, round: 0.5, zb: 0.4}), {bone: 0}));
      if (o.buttons) out.push(none({bone: 0, gems: o.buttons.map(([t, ph]) => { const f = bf(t, ph, o.off + 0.8); return {p: [...f.p, ...f.n], r: 0.62, c: o.btn}; })}));
      return out; };
    const denim = garment({t0: 0.5, t1: 0.95, outer: 2.0, off: 3.4, inner: v => lerp(0.42, 0.62, v), edge: [214, 150, 70], collar: 1, col: (u, v) => mixc([66, 98, 150], [96, 130, 182], 0.4 * (0.5 + 0.5 * Math.sin((u * 40 + v * 40) * PI)) + 0.2 * hsh2(u * 9, v * 9)), btn: [200, 204, 214], buttons: [[0.66, 0.6], [0.78, 0.56], [0.88, 0.5]]});
    const vest = garment({t0: 0.52, t1: 0.92, outer: 1.35, off: 3.0, inner: v => lerp(0.62, 0.06, Math.pow(v, 0.8)), edge: [60, 44, 32], col: (u, v) => { const hb = ((u * 26 + (Math.floor(v * 30) % 2 ? v : -v) * 26) % 2) < 1; return hb ? [120, 98, 74] : [98, 80, 60]; }, btn: [44, 30, 22], buttons: [[0.58, 0.07], [0.66, 0.08], [0.74, 0.12]]});
    // a pink feather boa draped round the neck, its ends down the chest
    const boa = (() => { const g2 = [], r = rng(77); for (const sg of [1, -1]) for (let i = 0; i < 240; i++) { const u = r(), f = bf(lerp(1.0, 0.46, u), sg * lerp(1.5, 0.5, Math.pow(u, 0.7)), 5.4 + 2 * (r() - 0.5)), j = [r() - 0.5, r() - 0.5, r() - 0.5], p = add3(f.p, j, 3.4), q = [...p, ...f.n]; q.sw = 0.4 + u * 1.4;
        g2.push({p: q, r: 0.7 + r() * 1.1, c: mixc([236, 96, 168], [255, 214, 234], r()), soft: 1}); }
      g2.sort((a, b) => a.p[2] - b.p[2]);
      return [none({bone: 0, gems: g2})]; })();

    const NEW = {fedora: FED([66, 66, 76], [16, 16, 20], [104, 104, 114]), fedora_grey: FED([150, 152, 162], [16, 16, 20], [176, 178, 188]), fedora_black: FED([30, 30, 36], [84, 84, 96], [46, 46, 54]), fedora_tan: FED([182, 146, 102], [70, 44, 28], null),
      witch: witch2, tophat: tophat2, helmet_silver: helmet2([150, 156, 168], [236, 240, 248]), helmet_gold: helmet2([190, 140, 40], [252, 226, 130]),
      bandana: bandana2([196, 44, 50]), bandana_blue: bandana2([44, 84, 170]), bandana_black: bandana2([30, 30, 34]), bow: bow2([206, 30, 48]), bow_pink: bow2([240, 110, 170]), bow_gold: bow2([232, 186, 64]),
      phones, mohawk, beret: beret([30, 30, 34]), beret_red: beret([170, 30, 40]), cowboy, pilot, tricorne, captain, viking, toque, mortar, prop, flower_side: tuck('flower'), plume_side: tuck('plume'), halo,
      aviator_amber: aviator([176, 96, 24], [240, 184, 90], 0.86), aviator_green: aviator([36, 48, 38], [92, 104, 84], 0.93), aviator_gold: aviator([196, 146, 40], [252, 226, 130], 1, 1),
      cateye, wire_blue: wire([90, 150, 236]), wire_rose: wire([240, 120, 150]), wire_amber: wire([240, 170, 60]), horn, clout_white: clout([244, 244, 240]), clout_red: clout([214, 40, 44]), clout_yellow: clout([250, 214, 50]),
      elton, shutter_pink: shutter([255, 60, 170]), shutter_white: shutter([246, 246, 246]), shutter_gold: shutter([230, 185, 60]), pixel, paper3d: paper, steam: steam(0), steam_up: steam(1), visor_cyc: visorC, monocle, heart: novelty('heart'), star_glasses: novelty('star'),
      bowtie: bowtie2([30, 30, 38]), bowtie_gold: bowtie2([226, 178, 62], 'gold'), bowtie_red: bowtie2([196, 30, 44]), bowtie_white: bowtie2([244, 244, 240]), bowtie_polka: bowtie2([30, 44, 110], 'polka'), chain: cuban,
      scarf_drape: drape([206, 64, 52], [246, 226, 190]), lei, necktie: necktie([176, 30, 40], [30, 40, 90]), bolo, bib: bib([196, 44, 50]), bib_blue: bib([44, 84, 170]), kerchief, ruff,
      gstrap, lanyard, star, denim, vest, boa};
    return Object.assign({crown, party, fedora, witch, shades, gangster: shades.concat([chain])}, MORE, NEW, {gangster: shades.concat(NEW.chain)});
  }
  // what a bird is wearing may be several things at once, joined with '+'
  const wearOf = k => { const out = []; for (const id of String(k || '').split('+')) if (WEAR[id]) out.push(...[].concat(WEAR[id])); return out.length ? out : null; };
  const WEARS_OLD = [['crown', 'Crown'], ['party', 'Party hat'], ['fedora', 'Mafia fedora'], ['fedora_grey', 'Grey fedora'], ['fedora_black', 'Black fedora'], ['gangster', 'Gangster shades and gold chain'], ['shades', 'Dark shades'], ['chain', 'Gold chain'], ['witch', 'Halloween witch hat'], ['beanie', 'Beanie'], ['cap_red', 'Red cap'], ['visor_blue', 'Backwards blue visor'], ['tophat', 'Velvet top hat'], ['minitop', 'Crooked mini top hat'], ['helmet_silver', 'Silver robot helmet'], ['helmet_gold', 'Gold robot helmet'], ['afro', 'Afro'], ['afro_big', 'Big afro'], ['afro_green', 'Green afro'], ['fro_wild', 'Wild fuzzy hair'], ['bandana', 'Bandana'], ['flowers', 'Flower crown'], ['bow', 'Glitter bow'], ['chain_silver', 'Silver chain'], ['pearls', 'Pearls'], ['choker', 'Beaded choker'], ['collar_purple', 'Purple disco collar'], ['collar_green', 'Green disco collar'], ['collar_plaid', 'Plaid collar'], ['scarf', 'Silk scarf'], ['scarf_floral', 'Floral scarf'], ['scarf_lace', 'Dark lace scarf'], ['tie_silver', 'Silver tie'], ['bowtie', 'Bow tie'], ['bowtie_gold', 'Gold bow tie']];
  // The catalog (v2, 2026-12-05): what is offered in the four places something can be worn. Each item: [place, name, [[id, colour name, colour]...]]
  const CATALOG = [
    ['head', 'Gold crown', [['crown']]], ['head', 'Party hat', [['party']]], ['head', 'Flower crown', [['flowers']]],
    ['head', 'Classic fedora', [['fedora_black', 'Black', '#24242a'], ['fedora', 'Charcoal', '#4a4a56'], ['fedora_grey', 'Grey', '#9a9ca6'], ['fedora_tan', 'Tan', '#b6926a']]],
    ['head', 'Halloween witch hat', [['witch']]], ['head', 'Velvet top hat', [['tophat']]], ['head', 'Robot helmet', [['helmet_silver', 'Silver', '#c8ccd6'], ['helmet_gold', 'Gold', '#e0b040']]],
    ['head', 'Brow bandana', [['bandana', 'Red', '#c42c32'], ['bandana_blue', 'Blue', '#2c54aa'], ['bandana_black', 'Black', '#1e1e22']]], ['head', 'Glitter bow', [['bow', 'Red', '#ce1e30'], ['bow_pink', 'Pink', '#f06eaa'], ['bow_gold', 'Gold', '#e8ba40']]],
    ['head', 'DJ headphones', [['phones']]], ['head', 'Rocker mohawk', [['mohawk']]], ['head', 'Artist beret', [['beret', 'Black', '#1e1e22'], ['beret_red', 'Red', '#aa1e28']]], ['head', 'Ten-gallon cowboy hat', [['cowboy']]],
    ['head', 'Pilot cap and goggles', [['pilot']]], ['head', 'Pirate tricorne', [['tricorne']]], ['head', "Captain's hat", [['captain']]], ['head', 'Viking helmet', [['viking']]], ['head', "Chef's hat", [['toque']]],
    ['head', 'Graduation cap', [['mortar']]], ['head', 'Propeller beanie', [['prop']]], ['head', 'Flower or plume by the cheek', [['flower_side', 'Flower', '#ec3c64'], ['plume_side', 'Plume', '#2a9a8a']]], ['head', 'Gold halo', [['halo']]],
    ['eyes', 'Gold aviators', [['aviator_amber', 'Amber', '#e0a040'], ['aviator_green', 'Green-grey', '#4a5a48'], ['aviator_gold', 'Mirror gold', '#f0cc60']]], ['eyes', 'Tortoiseshell cat-eyes', [['cateye']]],
    ['eyes', 'Round wire specs', [['wire_blue', 'Blue', '#5a96ec'], ['wire_rose', 'Rose', '#f07896'], ['wire_amber', 'Amber', '#f0aa3c']]], ['eyes', 'Horn-rimmed glasses', [['horn']]],
    ['eyes', '90s oval goggles', [['clout_white', 'White', '#f4f4f0'], ['clout_red', 'Red', '#d6282c'], ['clout_yellow', 'Yellow', '#fad632']]], ['eyes', 'Rhinestone stage frames', [['elton']]],
    ['eyes', '80s shutter shades', [['shutter_pink', 'Pink', '#ff3caa'], ['shutter_white', 'White', '#f6f6f6'], ['shutter_gold', 'Gold', '#e6b93c']]], ['eyes', 'Pixel shades', [['pixel']]], ['eyes', '3D glasses', [['paper3d']]],
    ['eyes', 'Steampunk goggles', [['steam', 'Over the eyes', '#c4923c'], ['steam_up', 'On the forehead', '#9c6e2c']]], ['eyes', 'Visor', [['visor_cyc']]], ['eyes', 'Monocle and moustache', [['monocle']]],
    ['eyes', 'Heart or star glasses', [['heart', 'Hearts', '#ec3c8c'], ['star_glasses', 'Stars', '#f0c43c']]],
    ['neck', 'Bow tie', [['bowtie_gold', 'Gold', '#e2b23e'], ['bowtie_red', 'Red', '#c41e2c'], ['bowtie_white', 'White', '#f4f4f0'], ['bowtie_polka', 'Polka dot', '#1e2c6e'], ['bowtie', 'Black', '#1e1e26']]],
    ['neck', 'Gold chain and medallion', [['chain']]], ['neck', 'Draped scarf', [['scarf_drape']]], ['neck', 'Flower lei', [['lei']]], ['neck', 'Necktie', [['necktie']]], ['neck', 'Bolo tie', [['bolo']]],
    ['neck', 'Bandana bib', [['bib', 'Red', '#c42c32'], ['bib_blue', 'Blue', '#2c54aa']]], ['neck', 'Sailor neckerchief', [['kerchief']]], ['neck', 'Feather ruff', [['ruff']]],
    ['chest', 'Guitar strap', [['gstrap']]], ['chest', 'Backstage pass', [['lanyard']]], ['chest', "Sheriff's star", [['star']]], ['chest', 'Denim jacket', [['denim']]], ['chest', 'Tweed vest', [['vest']]], ['chest', 'Feather boa', [['boa']]]];
  const WEARS = []; for (const [, nm, sws] of CATALOG) for (const [id, sn] of sws) WEARS.push([id, nm + (sn && sws.length > 1 ? ' (' + sn.toLowerCase() + ')' : '')]);
  for (const x of WEARS_OLD) if (!WEARS.some(y => y[0] === x[0])) WEARS.push(x);
  const wq = [], lq = []; let LYR = null; const add3w = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  // a propeller turns, a halo floats: both moved here, each frame, before they are drawn
  function wearMove(ms) {
    if (!ms.mv) ms.mv = ms.v.map(v => { const q = v.slice(); q.sw = v.sw; return q; });
    if (ms.spin) { const {c, k, w} = ms.spin, a = T * w, ca = Math.cos(a), sa = Math.sin(a), rot = (x, y, z) => { const d = x * k[0] + y * k[1] + z * k[2], cx2 = k[1] * z - k[2] * y, cy2 = k[2] * x - k[0] * z, cz2 = k[0] * y - k[1] * x; return [x * ca + cx2 * sa + k[0] * d * (1 - ca), y * ca + cy2 * sa + k[1] * d * (1 - ca), z * ca + cz2 * sa + k[2] * d * (1 - ca)]; };
      ms.v.forEach((v, i) => { const p = rot(v[0] - c[0], v[1] - c[1], v[2] - c[2]), n = rot(v[3], v[4], v[5]), q = ms.mv[i]; q[0] = p[0] + c[0]; q[1] = p[1] + c[1]; q[2] = p[2] + c[2]; q[3] = n[0]; q[4] = n[1]; q[5] = n[2]; }); }
    if (ms.bob) { const dy = 0.7 * Math.sin(T * 1.6); ms.v.forEach((v, i) => { ms.mv[i][1] = v[1] + dy; }); ms.gems.forEach(jm => { if (jm.p0 == null) jm.p0 = jm.p[1]; jm.p[1] = jm.p0 + dy; }); }
    return ms.mv;
  }
  function drawWear(front, bone) {
    const parts = wearOf(spec.wear); if (!parts) return;
    const s = SZ, ss = s * sc * pz1(M[bone].t[2]), b = M[bone], m = b.m, HX = LX, HY = LY, HZ = LZ + 1, hl = Math.hypot(HX, HY, HZ);
    const P = v => { const x = v[0] * HS, y = v[1] * HS, z = v[2] * HS; const zr = m[6] * x + m[7] * y + m[8] * z, Z = b.t[2] + s * zr; return [SX(b.t[0] + s * (m[0] * x + m[1] * y + m[2] * z), Z), SY(b.t[1] + s * (m[3] * x + m[4] * y + m[5] * z), Z), zr]; };
    const N = v => [m[0] * v[3] + m[1] * v[4] + m[2] * v[5], m[3] * v[3] + m[4] * v[4] + m[5] * v[5], m[6] * v[3] + m[7] * v[4] + m[8] * v[5]];
    // a bigger forehead lifts and widens whatever sits on it, so a hat always rests on the head and never sinks in or floats
    let fy = 0, fz = 0, fk = 1; const fit = ms => { ja = jh = 0; if (bone !== 1) { fy = fz = 0; fk = 1; } else if (ms.face || ms.hug) { fy = 0.6 * CAP; fz = 1.1 * CAP; fk = 1; ja = JIG.a * 0.25 * RAD; } else { fy = 3.0 * CAP + 0.9 * ch.fore.x; fz = 1.3 * CAP; fk = 1 + 0.12 * CAP; ja = JIG.a * RAD; jh = JIG.h; } };
    let ja = 0, jh = 0; const PF = v => { const x = v[0] * fk, y = (v[1] - 12) * fk, c = Math.cos(ja), s2 = Math.sin(ja), sw = v.sw || 0; return P([x * c - y * s2 + JIG.x * sw, x * s2 + y * c + 12 + fy + jh + JIG.y * sw * 0.7, (v[2] + 1.6) * fk - 1.6 + fz + JIG.z * sw]); };
    wq.length = 0; const zc = bone === 1 ? P([0, 13.6 + 3 * CAP, -1.6])[2] : 0;
    for (const ms of [].concat(parts)) {
      if ((ms.bone ?? 1) !== bone) continue; const w = ms.w; fit(ms); const vs = ms.spin || ms.bob ? wearMove(ms) : ms.v; ms.vs = vs;
      for (let i = 0; i < vs.length; i++) { const v = vs[i], q = PF(v), n = N(v); w[i * 4] = q[0]; w[i * 4 + 1] = q[1]; w[i * 4 + 2] = q[2]; w[i * 4 + 3] = n[2]; }
      const W = ms.nv + 1;
      for (let i = 0; i < ms.nu; i++) for (let j = 0; j < ms.nv; j++) {
        if (ms.hole && ms.hole((i + 0.5) / ms.nu, (j + 0.5) / ms.nv)) continue;
        const a = i * W + j, bq = a + 1, c = a + W + 1, d = a + W, nz = (w[a * 4 + 3] + w[c * 4 + 3]) / 2, near = nz >= 0, z = (w[a * 4 + 2] + w[c * 4 + 2]) / 2 + (ms.zb || 0) * HS;
        let fr = near; if (ms.flat) { if (!near && !ms.two) continue; } else if (ms.under) { if (!near) continue; const vv = (j + 0.5) / ms.nv; fr = !(vv < 0.04 || (vv < ms.under && z < zc)); }   // the dark inside of the hat also sits behind the head   // the underside of a brim on the far side belongs behind the head
        if (fr !== !!front) continue; if (!near && !ms.open && !ms.flat) continue;
        const v = ms.vs[a], n = N(v), sg = near ? 1 : -1, lit = Math.pow(0.5 + 0.5 * sg * (n[0] * LX + n[1] * LY + n[2] * LZ), 0.9), sp = near ? Math.pow(Math.max(0, (n[0] * HX + n[1] * HY + n[2] * HZ) / hl), 18) : 0;
        const base = near || !ms.inner ? ms.col(i / ms.nu, j / ms.nv) : ms.inner, al = base.length > 3 ? base[3] : 1; if (al <= 0.01) continue;
        const cc = mixc(ms.emit ? mixc(shade(base, 0.3 + 0.75 * lit), base, ms.emit) : shade(base, (0.3 + 0.75 * lit) * (near ? 1 : 0.8)), [255, 250, 226], sp * ms.spec);
        if (al < 1) { lq.push({ms, w, a, b: bq, c, d, col: css(cc), al}); continue; }
        wq.push({z, w, a, b: bq, c, d, col: css(cc, al), al});
      }
    }
    wq.sort((p, q) => p.z - q.z);
    g.setTransform(1, 0, 0, 1, 0, 0); g.lineJoin = 'round'; g.lineWidth = Math.max(0.5, 0.1 * ss);
    if (lq.length) {                                             // see-through lenses and visors: each painted solid on a layer of its own, then laid down see-through in one go, so no seams show between its pieces
      if (!LYR || LYR.width !== cv.width || LYR.height !== cv.height) { LYR = document.createElement('canvas'); LYR.width = cv.width; LYR.height = cv.height; }
      const lg = LYR.getContext('2d'); lg.lineJoin = 'round'; lg.lineWidth = g.lineWidth;
      for (const ms of new Set(lq.map(q => q.ms))) { const qs = lq.filter(q => q.ms === ms); lg.clearRect(0, 0, LYR.width, LYR.height); let sa = 0;
        for (const q of qs) { const w = q.w; lg.fillStyle = lg.strokeStyle = q.col; lg.beginPath(); lg.moveTo(w[q.a * 4], w[q.a * 4 + 1]); lg.lineTo(w[q.b * 4], w[q.b * 4 + 1]); lg.lineTo(w[q.c * 4], w[q.c * 4 + 1]); lg.lineTo(w[q.d * 4], w[q.d * 4 + 1]); lg.closePath(); lg.fill(); lg.stroke(); sa += q.al; }
        g.globalAlpha = sa / qs.length; g.drawImage(LYR, 0, 0); g.globalAlpha = 1; }
      lq.length = 0; }
    for (const q of wq) { const w = q.w; g.fillStyle = g.strokeStyle = q.col; g.beginPath(); g.moveTo(w[q.a * 4], w[q.a * 4 + 1]); g.lineTo(w[q.b * 4], w[q.b * 4 + 1]); g.lineTo(w[q.c * 4], w[q.c * 4 + 1]); g.lineTo(w[q.d * 4], w[q.d * 4 + 1]); g.closePath(); g.fill(); if (q.al >= 1) g.stroke(); }
    for (const ms of [].concat(parts)) { if ((ms.bone ?? 1) !== bone || !ms.cards || !front) continue; fit(ms); for (const cd of ms.cards) {           // printed words on a card or badge, laid on its face
      const sw0 = cd.sw || 0, at = p => { const q = p.slice(0, 3); q.sw = sw0; return PF(q); }, o = at(cd.c), ex = at(add3w(cd.c, cd.t, 1)), ey = at(add3w(cd.c, cd.b, -1)), nz = N([0, 0, 0, ...cross(cd.t, cd.b)])[2]; if (nz < 0) continue;
      g.setTransform((ex[0] - o[0]) / 10, (ex[1] - o[1]) / 10, (ey[0] - o[0]) / 10, (ey[1] - o[1]) / 10, o[0], o[1]); g.textAlign = 'center'; g.textBaseline = 'middle';
      for (const [txt, col, x, y, sz] of cd.lines) { g.fillStyle = col; g.font = '800 ' + (sz * 10) + 'px Arial, sans-serif'; g.fillText(txt, 0, y * cd.h * 10, cd.w * 18); }
      g.setTransform(1, 0, 0, 1, 0, 0); } }
    for (const ms of [].concat(parts)) { if ((ms.bone ?? 1) !== bone) continue; fit(ms); for (const jm of ms.gems) {                                   // pearls, stones, chain links and the like: little shaded beads
      const n = N(jm.p), near = jm.top ? n[2] >= -0.5 || bone === 1 : n[2] >= (bone === 1 ? 0 : -0.25); if (near !== !!front) continue; if (!near && bone !== 1) continue;
      const q = PF(jm.p), r = jm.r * HS * ss * fk;
      if (jm.glow || jm.shadow) { const gg = g.createRadialGradient(q[0], q[1], 0, q[0], q[1], r); gg.addColorStop(0, css(jm.c, jm.glow ? 0.3 + 0.08 * Math.sin(T * 2.4 + q[0]) : 0.26)); gg.addColorStop(1, css(jm.c, 0)); g.fillStyle = gg; g.beginPath(); g.arc(q[0], q[1], r, 0, 7); g.fill(); continue; }
      const gr = g.createRadialGradient(q[0] - r * 0.3, q[1] - r * 0.35, r * 0.05, q[0], q[1], r);
      gr.addColorStop(0, css(mixc(jm.c, [255, 255, 255], jm.soft ? 0.3 : 0.75), 1)); gr.addColorStop(0.35, css(jm.c, 1)); gr.addColorStop(1, css(shade(jm.c, near ? 0.55 : 0.4), 1));
      g.fillStyle = gr; g.beginPath(); g.arc(q[0], q[1], r, 0, 7); g.fill();
      if (jm.ol) { g.strokeStyle = 'rgba(70,40,6,0.85)'; g.lineWidth = Math.max(0.6, 0.32 * ss); g.stroke(); }
      if (jm.txt) { g.fillStyle = 'rgba(92,56,8,0.95)'; g.font = '700 ' + (r * 1.55) + 'px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(jm.txt, q[0], q[1] + r * 0.06); }
    } }
  }
  const quads = []; let UA = 0, UC = 1, US = 0; const UH = [3.4, 13.0], upr = (y, z) => { const dy = y - UH[0], dz = z - UH[1]; return [UH[0] + dy * UC + dz * US, UH[1] - dy * US + dz * UC]; };
  function drawBeak() {
    const s = SZ, ss = s * sc * pz1(M[1].t[2]), HX = LX, HY = LY, HZ = LZ + 1, hl = Math.hypot(HX, HY, HZ), STR = JAY || !!(G && (G.cone || G.wide || G.tou || G.mesh || G.ag)), WIDE = !!(G && G.wide), OWN = !!(G && (G.wide || G.tou || G.mesh || G.ag)), MC = G ? mixc(G.beakL, [20, 16, 16], 0.3) : TOO ? [44, 44, 50] : TIEL ? [92, 92, 98] : [138, 124, 62], cere = G ? G.cere : TOO ? [84, 84, 92] : TIEL ? [158, 156, 160] : hex(spec.cere);   // a cockatoo's cere is dark like its beak, whatever cere colour was chosen for a budgie
    quads.length = 0; UA = OWN ? 0 : clamp(ch.jaw.x * 5 + 19 * sstep(0.9, 2.3, ch.jaw.x), 0, 33) * RAD; UC = Math.cos(UA); US = Math.sin(UA);   // a little for a chirp, a lot for a yawn
    for (const ms of OWN ? MESHP : STR ? MESHJ : G && G.lb ? MESHL : TOO ? MESHT : MESH) { if (ms.inner && ch.jaw.x < 0.03) continue;
      const b = M[ms.bone], m = b.m, w = ms.w, col = ms.col || cere, up1 = ms.bone === 1;       // the cere is part of the upper beak: both swing up and out together on a hinge at the forehead when the beak opens
      for (let i = 0; i < ms.v.length; i++) { let v = ms.v[i]; if (BUD && ms.col) { const q = up1 ? budU(v[1], v[2]) : budL(v[1], v[2]); v = [v[0] * (up1 ? budW(v[1]) : BEAKV ? 1 : 0.85), q[0], q[1], v[3], v[4], v[5]]; }
        else if (BUD && !ms.col && !ms.cf && !ms.jay) { const ax = Math.abs(v[0]), lo = sstep(2.2, -1.2, v[1]), sd = sstep(1.5, 5, ax); v = BEAKV ? [v[0] * lerp(0.95, 0.88, lo), v[1] < 1.5 ? 1.5 + (v[1] - 1.5) * (1 - 0.32 * sd) : v[1], 15.7 + (v[2] - 15.7) * 0.62 - 0.5 * sstep(2.5, 5.2, ax), v[3], v[4], v[5]] : [v[0] * 1.08, v[1] - 1.1 * sd * lo, 15.7 + (v[2] - 15.7) * 0.62 - 0.5 * sstep(2.5, 5.2, ax), v[3], v[4], v[5]]; }   // one piece with the beak (Kyle): the cere is barely wider than the beak's root and its lower edge runs straight into it   // a budgie's cere: a smooth flat saddle whose sides wrap down round the root of the beak   // a budgie's hook is short and curls back under the face (Kyle)
        if (up1 && UA) { const q = upr(v[1], v[2]), n = [v[4] * UC + v[5] * US, -v[4] * US + v[5] * UC]; v = [v[0], q[0], q[1], v[3], n[0], n[1]]; } const x = v[0] * BKX * HS, y = (BCY + (v[1] - BCY) * BK) * HS, z = (BCZ + (v[2] - BCZ) * (ms.jay ? BKZ : BK)) * HS;
        { const zr = m[6] * x + m[7] * y + m[8] * z, Z = b.t[2] + s * zr; w[i * 4] = SX(b.t[0] + s * (m[0] * x + m[1] * y + m[2] * z), Z); w[i * 4 + 1] = SY(b.t[1] + s * (m[3] * x + m[4] * y + m[5] * z), Z); w[i * 4 + 2] = zr; }
        const nx = m[0] * v[3] + m[1] * v[4] + m[2] * v[5], ny = m[3] * v[3] + m[4] * v[4] + m[5] * v[5], nz = m[6] * v[3] + m[7] * v[4] + m[8] * v[5];
        w[i * 4 + 3] = nz < -0.15 ? -1 : Math.pow(0.5 + 0.5 * (nx * LX + ny * LY + nz * LZ), 0.9) + 2 * Math.floor(100 * Math.pow(Math.max(0, (nx * HX + ny * HY + nz * HZ) / hl), 26)); }
      const W = ms.nv + 1;
      for (let i = 0; i < ms.nu; i++) for (let j = 0; j < ms.nv; j++) {
        const a = i * W + j, bq = a + 1, c = a + W + 1, d = a + W, la = w[a * 4 + 3], lb = w[bq * 4 + 3], lc = w[c * 4 + 3], ld = w[d * 4 + 3];
        if (la < 0 && lb < 0 && lc < 0 && ld < 0) continue;
        const dec = x => x < 0 ? [0.3, 0] : [x % 2, Math.floor(x / 2) / 100], A = dec(la), Bq = dec(lb), C = dec(lc), D = dec(ld), lit = (A[0] + Bq[0] + C[0] + D[0]) / 4, spc = (A[1] + Bq[1] + C[1] + D[1]) / 4;
        let base = col, occ = 1; const bc = ms._bs === beakStamp ? ms._bc : (ms._bs = beakStamp, ms._bc = []), hit = bc[a];   // battery: each patch's own colour is worked out once per bird, not every frame; only the light changes
        if (hit) { base = hit[0]; occ = hit[1]; } else {
        if (ms.cf) { base = ms.cf(i / ms.nu, j / ms.nv); occ = ms.inner ? 0.9 : 1; } else if (ms.jay) { occ = 1; if (G) base = ms.bone === 1 ? mixc(G.beakU, G.beakT, sstep(0.3, 1, i / ms.nu)) : G.beakL; } else if (G && ms.col) { base = ms.bone === 1 ? mixc(G.beakU, G.beakT, 0.6 * sstep(0.45, 1, i / ms.nu)) : G.beakL; occ = ms.bone === 1 ? lerp(0.75, 1, sstep(0, 0.18, i / ms.nu)) : 0.85; } else if ((TOO || TIEL) && ms.col) { base = TIEL ? (ms.bone === 1 ? mixc([128, 128, 134], [84, 84, 92], 0.6 * sstep(0.45, 1, i / ms.nu)) : [112, 112, 118]) : ms.bone === 1 ? mixc([56, 56, 62], [96, 96, 104], 0.5 * sstep(0.5, 1, i / ms.nu)) : [50, 50, 56]; occ = ms.bone === 1 ? lerp(0.75, 1, sstep(0, 0.18, i / ms.nu)) : 0.85; } else if (ms.bone === 1 && ms.col) {                             // horn: a touch olive and shaded under the cere, paler and faintly grey toward the tip, with fine streaks running its length
          const u = i / ms.nu, st = 0.5 + 0.5 * Math.sin(j * 2.7 + 1.3 * Math.sin(j * 0.9));
          const rq = (j / ms.nv - 0.5) / 0.11; if (BEAKV) base = mixc(mixc(mixc(col, [156, 150, 92], 0.5 * (1 - sstep(0, 0.2, u))), [232, 222, 160], 0.7 * sstep(0.4, 1, u)), cere, 0.42 * (1 - sstep(0.0, 0.26, u))); else base = mixc(mixc(mixc([214, 204, 160], mixc(cere, [236, 232, 226], 0.45), 0.85 * (1 - sstep(0.02, 0.3, u))), [242, 238, 214], 0.6 * sstep(0.45, 1, u)), [150, 144, 120], 0.12 * (1 - sstep(0, 0.12, u))); base = mixc(mixc(base, [176, 156, 70], 0.06 * st * (1 - 0.6 * u)), [236, 224, 150], 0.22 * Math.exp(-rq * rq)); occ = lerp(0.88, 1, sstep(0, 0.18, u));
        } else if (!ms.col) {                                      // cere: waxy, paler round each nostril, a darker crease between the two lobes
          const v = ms.v[a], dx = Math.abs(v[0]) - 1.9, dy = v[1] - 2.2, nr = Math.exp(-(dx * dx + dy * dy) / 1.6) * (v[2] > 15.8 ? 1 : 0);
          base = mixc(mixc(col, [255, 250, 244], 0.12 * nr), [40, 30, 40], 0.07 * Math.exp(-v[0] * v[0] / 0.4) + 0.07 * noise(v[0] * 2.6 + 7, v[1] * 2.6)); if (BUD) base = mixc(base, BEAKV ? [196, 180, 104] : [196, 184, 136], (BEAKV ? 0.45 : 0.4) * sstep(BEAKV ? 1.6 : 1.2, -0.8, v[1]));   // a budgie's cere fades into the horn of the beak rather than ending on a line occ = lerp(0.86, 1, sstep(-1, 1.2, v[1]));
        } else occ = 0.8;
        bc[a] = [base, occ]; }
        const cc = mixc(shade(base, (0.06 + 0.8 * (ms.glow ? 0.55 + 0.45 * lit : lit)) * occ), [255, 252, 236], spc * (ms.col ? 0.5 : 0.22));
        quads.push({z: (w[a * 4 + 2] + w[c * 4 + 2]) / 2 + (BUD && !ms.col && !ms.cf ? 50 : 0), a, b: bq, c, d, w, col: css(cc)});   // a budgie's cere always lies over the root of its beak
      }
    }
    quads.sort((p, q) => p.z - q.z);
    g.setTransform(1, 0, 0, 1, 0, 0); g.lineJoin = 'round';
    if (!STR) {                                                            // the space between the two beaks is never feathers: shut, it is horn in shadow; open, it is the dark mouth: one dark shape running from the corners of the mouth, under the upper beak, down to the rim of the lower one
      const P = [], gp = clamp(ch.jaw.x * 2.5, 0, 1), ptu = (x, y, z) => { if (BUD) [y, z] = budU(y, z); const q = upr(y, z); pt(M[1], x, q[0], q[1]); }, pt = (b, x, y, z) => { if (BUD && b === M[2]) [y, z] = budL(y, z); const m = b.m, t = b.t; x *= BKX * HS; y = (BCY + (y - BCY) * BK) * HS; z = (BCZ + (z - BCZ) * BK) * HS; const Z = t[2] + s * (m[6] * x + m[7] * y + m[8] * z); P.push([SX(t[0] + s * (m[0] * x + m[1] * y + m[2] * z), Z), SY(t[1] + s * (m[3] * x + m[4] * y + m[5] * z), Z)]); };
      for (const sd of [-1, 1]) { pt(M[1], sd * lerp(2.2, 3.1, gp), -8.7, lerp(14.4, 11.6, gp)); ptu(sd * 2.7, -9.3, 14.2); ptu(sd * 1.2, -11.2, 16); ptu(sd * 0.4, -12.2, 16.1); ptu(sd * 3.2, -6.5, 15.5); pt(M[2], sd * 1.6, -10.6, 15.2); pt(M[2], sd * 2.2, -8.6, 16.2); pt(M[2], sd * 2.4, -9, lerp(14.4, 12.4, gp)); pt(M[2], sd * 2.4, -9.2, 15.4); pt(M[2], 0, -9.6, 16.4); }
      P.sort((a, b2) => a[0] - b2[0] || a[1] - b2[1]); const cr = (o, a, b2) => (a[0] - o[0]) * (b2[1] - o[1]) - (a[1] - o[1]) * (b2[0] - o[0]), H = [];
      for (const q of P) { while (H.length >= 2 && cr(H[H.length - 2], H[H.length - 1], q) <= 0) H.pop(); H.push(q); } const lo = H.length + 1;
      for (let i = P.length - 2; i >= 0; i--) { const q = P[i]; while (H.length >= lo && cr(H[H.length - 2], H[H.length - 1], q) <= 0) H.pop(); H.push(q); }
      { const m = M[1].m, t0 = M[1].t, tz_ = t0[2] + s * (m[7] * (BCY - 7.9 * BK) + m[8] * (BCZ - 2.9 * BK)) * HS, tx = SX(t0[0] + s * (m[1] * (BCY - 7.9 * BK) + m[2] * (BCZ - 2.9 * BK)) * HS, tz_), ty = SY(t0[1] + s * (m[4] * -8.9 + m[5] * 10.6) * HS, tz_), rr2 = 9 * BK * HS * ss, mg = g.createRadialGradient(tx, ty, 0, tx, ty, rr2), k2 = clamp(ch.jaw.x * 2.5, 0, 1); mg.addColorStop(0, css(mixc(MC, [58, 16, 26], k2), 0.97)); mg.addColorStop(0.6, css(mixc(MC, [136, 44, 62], k2), 0.97)); mg.addColorStop(1, css(mixc(MC, [172, 80, 92], k2), 0.97)); g.fillStyle = mg; } g.beginPath(); g.moveTo(H[0][0], H[0][1]); for (const q of H) g.lineTo(q[0], q[1]); g.closePath(); g.fill();
      if (ch.jaw.x > 0.3) {                                      // the tongue: rooted at the back of the mouth and pointing out between the two beaks, thick at the root and blunt at the tip
        const al = clamp((ch.jaw.x - 0.3) * 2.2, 0, 1), tp = (b, x, y, z) => { const m = b.m, t = b.t; x *= BKX * HS; y = (BCY + (y - BCY) * BK) * HS; z = (BCZ + (z - BCZ) * BK) * HS; const Z = t[2] + s * (m[6] * x + m[7] * y + m[8] * z); return [SX(t[0] + s * (m[0] * x + m[1] * y + m[2] * z), Z), SY(t[1] + s * (m[3] * x + m[4] * y + m[5] * z), Z)]; };
        const uq = upr(-10.4, 15), U = tp(M[1], 0, uq[0], uq[1]), L = tp(M[2], 0, -8.6, 15.2), A = tp(M[1], 0, -8.9, 10.6), C = [A[0] + 0.66 * (U[0] * 0.25 + L[0] * 0.75 - A[0]), A[1] + 0.66 * (U[1] * 0.25 + L[1] * 0.75 - A[1])];
        const dx = C[0] - A[0], dy = C[1] - A[1], ln = Math.hypot(dx, dy) || 1, nx = -dy / ln, ny = dx / ln, wb = 2.2 * BK * HS * ss, wt = 1.6 * BK * HS * ss;
        g.save(); g.clip(); g.globalAlpha = al;
        const tg = g.createLinearGradient(A[0], A[1], C[0], C[1]); tg.addColorStop(0, '#7c3c48'); tg.addColorStop(0.5, '#c4868f'); tg.addColorStop(1, '#dba6ad');
        g.fillStyle = tg; g.beginPath(); g.moveTo(A[0] + nx * wb, A[1] + ny * wb); g.lineTo(C[0] + nx * wt, C[1] + ny * wt); g.arc(C[0], C[1], wt, Math.atan2(ny, nx), Math.atan2(-ny, -nx), true); g.lineTo(A[0] - nx * wb, A[1] - ny * wb); g.closePath(); g.fill();
        g.strokeStyle = 'rgba(236,206,206,.35)'; g.lineWidth = wt * 0.5; g.lineCap = 'round'; g.beginPath(); g.moveTo(A[0] + dx * 0.55, A[1] + dy * 0.55); g.lineTo(A[0] + dx * 0.95, A[1] + dy * 0.95); g.stroke();
        g.restore();
      }
    }
    g.lineWidth = Math.max(0.5, 0.1 * ss);
    for (const q of quads) { const w = q.w; g.fillStyle = g.strokeStyle = q.col; g.beginPath(); g.moveTo(w[q.a * 4], w[q.a * 4 + 1]); g.lineTo(w[q.b * 4], w[q.b * 4 + 1]); g.lineTo(w[q.c * 4], w[q.c * 4 + 1]); g.lineTo(w[q.d * 4], w[q.d * 4 + 1]); g.closePath(); g.fill(); g.stroke(); }
    if (!STR && !TOO && !(G && G.lb)) for (const sg of [1, -1]) {                                  // nostrils (a lovebird's and a cockatoo's are hidden in the feathers over the beak)
      const m = M[1].m, t = M[1].t, uq = upr(2.2, 17.55), p = [sg * 1.9 * BKX * HS, (BCY + (uq[0] - BCY) * BK) * HS, (BCZ + (uq[1] - BCZ) * BK) * HS], nz = m[6] * sg * 0.25 + m[7] * 0.1 + m[8] * 0.96; if (nz < 0.25) continue;
      const Z_ = t[2] + s * (m[6] * p[0] + m[7] * p[1] + m[8] * p[2]), X = SX(t[0] + s * (m[0] * p[0] + m[1] * p[1] + m[2] * p[2]), Z_), Y = SY(t[1] + s * (m[3] * p[0] + m[4] * p[1] + m[5] * p[2]), Z_), r = 0.44 * HS * ss, sq = clamp(nz * 1.15, 0.35, 1);
      g.save(); g.translate(X, Y); g.scale(sq, 1);                 // a round hole with a soft raised rim, narrowing as the head turns away
      let gr = g.createRadialGradient(0, 0, r * 0.7, 0, 0, r * 1.9); gr.addColorStop(0, 'rgba(255,250,244,' + (0.16 * nz).toFixed(2) + ')'); gr.addColorStop(1, 'rgba(255,250,244,0)'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r * 1.9, 0, 7); g.fill();
      gr = g.createRadialGradient(0, r * 0.15, 0, 0, 0, r); gr.addColorStop(0, 'rgba(62,34,30,' + (0.85 * nz).toFixed(2) + ')'); gr.addColorStop(0.6, 'rgba(76,44,38,' + (0.6 * nz).toFixed(2) + ')'); gr.addColorStop(1, 'rgba(46,28,24,0)'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.restore();
    }
  }
  let zoomK = 0, PK = 0, PCX = 0, PCY = 0, PF = 1, ZF = 0, HXs = 0, HYs = 90, camL = 0, lensAt = 0, lensB = 0, VW = 0, VH = 0;   // camL: 0 a far camera (flat), 1 a camera a few centimetres away with a wide view; lensB the setting the scenes were last painted for
  const bgS = l => 1 - 0.3 * l;                                   // with a wide lens the scene behind looks further off and more of it shows                        // close up the camera itself comes nearer: PK is one over its distance, (PCX, PCY) the middle of the view in the bird's own units
  const pz1 = Z => PF / (1 - clamp(PK * Z, -1.5, 0.62)), SX = (X, Z) => cx + (PCX + (X - PCX) * pz1(Z)) * sc, SY = (Y, Z) => cy - (PCY + (Y - PCY) * pz1(Z)) * sc;
  let quality = 1, slowAvg = 0.016, slowAt = 0;
  const RB = 7.6;                                               // half the branch's thickness
  function paintBranch() {
    // under 4096 pixels wide: a wider picture is more than many phone graphics chips can hold at once, and the branch (with the feathers drawn
    // before it) could vanish now and then
    const res = 2.6, L = 1500, Hh = 44, c0 = document.createElement('canvas'); c0.width = L * res; c0.height = Hh * res;
    const c = c0.getContext('2d'), r = rng(31); c.scale(res, res);
    const top = x => Hh / 2 - RB + 0.7 * Math.sin(x * 0.021) + 0.45 * Math.sin(x * 0.067 + 1) + 0.2 * Math.sin(x * 0.19), bot = x => Hh / 2 + RB + 0.8 * Math.sin(x * 0.017 + 2) + 0.4 * Math.sin(x * 0.081) + 0.2 * Math.sin(x * 0.23);
    c.beginPath(); c.moveTo(0, top(0)); for (let x = 0; x <= L; x += 4) c.lineTo(x, top(x)); for (let x = L; x >= 0; x -= 4) c.lineTo(x, bot(x)); c.closePath(); c.save(); c.clip();
    let gr = c.createLinearGradient(0, Hh / 2 - RB, 0, Hh / 2 + RB); gr.addColorStop(0, '#c2a680'); gr.addColorStop(0.3, '#a2835e'); gr.addColorStop(0.7, '#6f573f'); gr.addColorStop(1, '#43342a');
    c.fillStyle = gr; c.fillRect(0, 0, L, Hh); c.lineCap = 'round';
    for (let i = 0; i < 2600; i++) {                             // bark: many thin strokes running with the grain
      const x = r() * L, y = Hh / 2 + (r() * 2 - 1) * RB, l = 6 + r() * 34, lt = r() < 0.42, wv = (r() - 0.5) * 1.6;
      c.strokeStyle = lt ? 'rgba(232,212,176,' + (0.05 + r() * 0.13) + ')' : 'rgba(44,30,20,' + (0.06 + r() * 0.16) + ')'; c.lineWidth = 0.3 + r() * 0.8;
      c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + l / 2, y + wv, x + l, y + (r() - 0.5) * 0.8); c.stroke();
    }
    for (let i = 0; i < 9; i++) {                                // knots
      const x = 60 + r() * (L - 120), y = Hh / 2 + (r() - 0.4) * RB, a = 2 + r() * 2.4;
      for (let k = 3; k > 0; k--) { c.strokeStyle = 'rgba(50,34,24,' + (0.16 + 0.07 * k) + ')'; c.lineWidth = 0.5; c.beginPath(); c.ellipse(x, y, a * k * 0.5, a * k * 0.3, 0.1, 0, 7); c.stroke(); }
      c.fillStyle = 'rgba(48,32,24,.5)'; c.beginPath(); c.ellipse(x, y, a * 0.35, a * 0.22, 0.1, 0, 7); c.fill();
    }
    for (let i = 0; i < 60; i++) { const x = r() * L, y = Hh / 2 - RB + r() * RB, a = 2 + r() * 7; gr = c.createRadialGradient(x, y, 0, x, y, a); gr.addColorStop(0, 'rgba(176,190,150,.22)'); gr.addColorStop(1, 'rgba(176,190,150,0)'); c.fillStyle = gr; c.fillRect(x - a, y - a, 2 * a, 2 * a); }   // lichen
    gr = c.createLinearGradient(0, Hh / 2 - RB, 0, Hh / 2 + RB); gr.addColorStop(0, 'rgba(255,240,206,.34)'); gr.addColorStop(0.22, 'rgba(255,240,206,0)'); gr.addColorStop(0.62, 'rgba(20,12,18,0)'); gr.addColorStop(1, 'rgba(20,12,24,.5)');
    c.fillStyle = gr; c.fillRect(0, 0, L, Hh); c.restore();
    branchC = {c: c0, L, H: Hh}; SHARED.branch = branchC;
  }
  let bgCol = '', homeWall = '', homeCurt = '';   // the plain backdrop's colour; Home's wall and curtains have their own
  const SCENE = {img: null, a: 0, t: 0};                         // a picture that fades in over the usual background, as a stage for a song
  // ---- a window behind the bird: rain falls outside, beads on the glass and runs down it. All of it is drawn live, so it never loops ----
  const RAIN = {on: false, amt: 0.5, view: 'street', wx: 'rain', a: 0, key: '', t0: 0, beads: [], run: [], str: [], acc: 0, racc: 0, G: null};
  function rainBuild() {
    const W = cw, H = ch_, ww = Math.round(Math.min(W * 0.8, H * 0.8)), wh = Math.round(Math.min(H * 0.64, ww * 1.55)), x0 = Math.round((W - ww) / 2), y0 = Math.round(H * 0.1), u = ww / 400, ft = 17 * u, bar = 10 * u;
    const mk = (w, h) => { const c0 = document.createElement('canvas'); c0.width = Math.max(2, Math.round(w)); c0.height = Math.max(2, Math.round(h)); return c0; };
    const soft = (c, col, blur, fn) => { c.save(); c.shadowColor = col; c.shadowBlur = blur; c.shadowOffsetX = 20000; c.fillStyle = '#000'; c.translate(-20000, 0); c.beginPath(); fn(c); c.fill(); c.restore(); };   // a shape with soft edges, as if out of focus
    const blob = (c, x, y, a, col) => { const gr = c.createRadialGradient(x, y, 0, x, y, a); gr.addColorStop(0, 'rgba(' + col + ')'); gr.addColorStop(1, 'rgba(' + col.replace(/[\d.]+$/, '0') + ')'); c.fillStyle = gr; c.fillRect(x - a, y - a, 2 * a, 2 * a); };
    RAIN.G = {x: x0, y: y0, w: ww, h: wh, u};
    // the view outside, soft and far away: a grey sky, trees, a house with a lit window, a street lamp, wet ground
    const ow = Math.round(ww / 2), oh = Math.round(wh / 2), o0 = mk(ow, oh), q = ow / 200, r = rng(11); let c = o0.getContext('2d');
    let gr = c.createLinearGradient(0, 0, 0, oh); gr.addColorStop(0, '#dde4e6'); gr.addColorStop(0.45, '#bcc7c9'); gr.addColorStop(0.72, '#93a19b'); gr.addColorStop(1, '#62726a'); c.fillStyle = gr; c.fillRect(0, 0, ow, oh); const hck = () => RAIN.wx === 'clear' ? cloudLayers(oh, 0, oh * 0.42, 25, 0.55, [255, 255, 255], [170, 186, 206]) : cloudLayers(oh, 0, oh * 0.48, 27, 0.4, [226, 230, 234], [128, 138, 150]); drawClouds(c, hck(), ow);
    for (let i = 0; i < 22; i++) blob(c, r() * ow, r() * oh * 0.5, (30 + r() * 60) * q, r() < 0.5 ? '226,232,234,.16' : '120,132,138,.14');
    for (let i = 0; i < 17; i++) { const x = (i / 16 + (r() - 0.5) * 0.05) * ow, y = (0.55 + (r() - 0.5) * 0.07) * oh, a = (15 + r() * 14) * q, b = (16 + r() * 22) * q; soft(c, 'rgba(112,132,124,.8)', 9 * q, k => k.ellipse(x, y, a, b, 0, 0, 7)); }
    soft(c, 'rgba(92,96,104,.95)', 5 * q, k => k.rect(0.57 * ow, 0.5 * oh, 0.33 * ow, 0.3 * oh));
    soft(c, 'rgba(66,64,72,.95)', 5 * q, k => { k.moveTo(0.52 * ow, 0.515 * oh); k.lineTo(0.735 * ow, 0.37 * oh); k.lineTo(0.95 * ow, 0.515 * oh); k.closePath(); });
    blob(c, 0.675 * ow, 0.62 * oh, 34 * q, '255,204,128,.34'); soft(c, 'rgba(255,214,140,.97)', 3.5 * q, k => k.rect(0.64 * ow, 0.58 * oh, 0.07 * ow, 0.075 * oh));
    soft(c, 'rgba(44,50,54,.8)', 2.5 * q, k => k.rect(0.2 * ow, 0.46 * oh, 2.4 * q, 0.4 * oh)); blob(c, 0.206 * ow, 0.45 * oh, 30 * q, '255,222,160,.5'); blob(c, 0.206 * ow, 0.45 * oh, 8 * q, '255,244,214,.95');
    gr = c.createLinearGradient(0, 0.72 * oh, 0, oh); gr.addColorStop(0, 'rgba(64,82,70,0)'); gr.addColorStop(0.5, 'rgba(60,78,66,.85)'); gr.addColorStop(1, 'rgba(44,58,50,.95)'); c.fillStyle = gr; c.fillRect(0, 0.72 * oh, ow, oh);
    blob(c, 0.206 * ow, 0.9 * oh, 26 * q, '255,222,160,.2'); blob(c, 0.675 * ow, 0.9 * oh, 22 * q, '255,204,128,.14');   // the lights again in the wet ground
    for (let i = 0; i < 12; i++) { const x = r() * ow, y = (0.9 + r() * 0.12) * oh, a = (18 + r() * 20) * q; soft(c, 'rgba(46,66,54,.88)', 8 * q, k => k.ellipse(x, y, a, a * 0.8, 0, 0, 7)); }
    RAIN.out = o0;
    if (RAIN.view && RAIN.view !== 'street') {                // other views out of the window: soft and far away like the street
      const V = RAIN.view, wxS = RAIN.wx === 'snow', clr = RAIN.wx === 'clear', sky = clr ? ['#b8d4ea', '#d8e6ee'] : wxS ? ['#e4e8ec', '#cfd6dc'] : ['#d6dee2', '#b8c4c8'];
      gr = c.createLinearGradient(0, 0, 0, oh); gr.addColorStop(0, sky[0]); gr.addColorStop(0.6, sky[1]); gr.addColorStop(1, sky[1]); c.fillStyle = gr; c.fillRect(0, 0, ow, oh); drawClouds(c, hck(), ow);
      for (let i = 0; i < 14; i++) blob(c, r() * ow, r() * oh * 0.45, (30 + r() * 60) * q, clr ? '255,255,255,.35' : '226,232,234,.18');
      const peaks = (y0, amp, n, col, cap, seed) => { const rq = rng(seed), pts = []; for (let i = 0; i <= n; i++) pts.push([ow * i / n + (rq() - 0.5) * ow / n * 0.5, y0 - (i % 2 ? amp * (0.6 + rq() * 0.4) : amp * rq() * 0.2)]);
        soft(c, col, 3 * q, k => { k.moveTo(-5, oh); for (const p of pts) k.lineTo(p[0], p[1]); k.lineTo(ow + 5, oh); k.closePath(); });
        if (cap) for (let i = 1; i < n; i += 2) { const p = pts[i]; soft(c, cap, 2.5 * q, k => { k.moveTo(p[0], p[1]); k.lineTo(p[0] + amp * 0.32, p[1] + amp * 0.42); k.lineTo(p[0] + amp * 0.1, p[1] + amp * 0.34); k.lineTo(p[0] - amp * 0.05, p[1] + amp * 0.44); k.lineTo(p[0] - amp * 0.3, p[1] + amp * 0.4); k.closePath(); }); } };
      const pines = (y, n, h, col, snow) => { for (let i = 0; i < n; i++) { const x = (i + r() * 0.8) / n * ow, s = h * (0.7 + r() * 0.6); soft(c, col, 3 * q, k => { k.moveTo(x, y - s); k.lineTo(x + s * 0.28, y); k.lineTo(x - s * 0.28, y); k.closePath(); }); if (snow) soft(c, 'rgba(245,247,250,.85)', 2 * q, k => { k.moveTo(x, y - s); k.lineTo(x + s * 0.1, y - s * 0.7); k.lineTo(x - s * 0.1, y - s * 0.68); k.closePath(); }); } };
      const ground = (y, a, b) => { gr = c.createLinearGradient(0, y, 0, oh); gr.addColorStop(0, a); gr.addColorStop(1, b); c.fillStyle = gr; c.fillRect(0, y, ow, oh - y); };
      if (V === 'mountain') { peaks(0.42 * oh, 0.26 * oh, 6, 'rgba(120,134,150,.9)', 'rgba(236,240,244,.9)', 4); peaks(0.56 * oh, 0.16 * oh, 8, 'rgba(84,104,100,.95)', 0, 9); pines(0.72 * oh, 16, 0.14 * oh, 'rgba(46,70,58,.9)'); ground(0.7 * oh, '#6c8a64', '#4a6448'); }
      else if (V === 'snow') { peaks(0.5 * oh, 0.14 * oh, 6, 'rgba(214,222,230,.95)', 0, 5); pines(0.66 * oh, 14, 0.16 * oh, 'rgba(52,72,70,.9)', 1); ground(0.64 * oh, '#eef2f5', '#d4dce4');
        soft(c, 'rgba(110,84,74,.95)', 4 * q, k => k.rect(0.56 * ow, 0.6 * oh, 0.28 * ow, 0.2 * oh)); soft(c, 'rgba(246,248,250,.97)', 4 * q, k => { k.moveTo(0.52 * ow, 0.61 * oh); k.lineTo(0.7 * ow, 0.47 * oh); k.lineTo(0.88 * ow, 0.61 * oh); k.closePath(); });
        blob(c, 0.66 * ow, 0.7 * oh, 30 * q, '255,204,128,.4'); soft(c, 'rgba(255,214,140,.97)', 3 * q, k => k.rect(0.63 * ow, 0.66 * oh, 0.07 * ow, 0.07 * oh)); }
      else if (V === 'lake') { peaks(0.5 * oh, 0.16 * oh, 5, 'rgba(110,128,136,.85)', 0, 6); pines(0.56 * oh, 18, 0.08 * oh, 'rgba(60,84,76,.9)');
        gr = c.createLinearGradient(0, 0.56 * oh, 0, 0.82 * oh); gr.addColorStop(0, clr ? '#8fb4c8' : '#9eb0b6'); gr.addColorStop(1, clr ? '#5e8aa0' : '#738890'); c.fillStyle = gr; c.fillRect(0, 0.56 * oh, ow, 0.26 * oh);
        for (let i = 0; i < 18; i++) soft(c, 'rgba(230,240,244,.35)', 2 * q, k => k.rect(r() * ow, (0.58 + r() * 0.22) * oh, (8 + r() * 30) * q, 1.2 * q));
        soft(c, 'rgba(96,74,56,.95)', 2.5 * q, k => k.rect(0.12 * ow, 0.72 * oh, 0.3 * ow, 0.025 * oh)); for (let i = 0; i < 4; i++) soft(c, 'rgba(80,60,46,.95)', 2 * q, k => k.rect((0.14 + i * 0.08) * ow, 0.74 * oh, 2.4 * q, 0.06 * oh));
        ground(0.82 * oh, '#5c7650', '#44583c'); for (let i = 0; i < 10; i++) soft(c, 'rgba(60,90,54,.9)', 4 * q, k => k.ellipse(r() * ow, (0.84 + r() * 0.1) * oh, (14 + r() * 18) * q, (10 + r() * 12) * q, 0, 0, 7)); }
      else if (V === 'forest') { for (let i = 0; i < 12; i++) { const x = r() * ow, w = (4 + r() * 10) * q; soft(c, r() < 0.5 ? 'rgba(80,70,62,.9)' : 'rgba(104,94,84,.85)', 3 * q, k => k.rect(x - w, 0, 2 * w, oh)); }
        for (let i = 0; i < 40; i++) soft(c, r() < 0.5 ? 'rgba(84,116,78,.8)' : 'rgba(58,90,60,.85)', 8 * q, k => k.ellipse(r() * ow, r() * oh * 0.6, (16 + r() * 24) * q, (12 + r() * 18) * q, 0, 0, 7));
        ground(0.78 * oh, '#5a7048', '#3e5034'); for (let i = 0; i < 14; i++) soft(c, 'rgba(70,104,60,.85)', 5 * q, k => k.ellipse(r() * ow, (0.8 + r() * 0.15) * oh, (14 + r() * 20) * q, (8 + r() * 12) * q, 0, 0, 7)); }
      else if (V === 'city') { for (let i = 0; i < 26; i++) { const w = (14 + r() * 26) * q, h = (0.18 + r() * 0.45) * oh, x = r() * ow, far = r() < 0.5, col = far ? 'rgba(140,150,160,.85)' : 'rgba(84,90,102,.95)'; soft(c, col, 2.5 * q, k => k.rect(x, 0.78 * oh - h, w, h));
          if (!far) for (let y = 0.78 * oh - h + 5 * q; y < 0.76 * oh; y += 7 * q) for (let xx = x + 3 * q; xx < x + w - 4 * q; xx += 6 * q) if (r() < 0.3) soft(c, 'rgba(255,222,150,.85)', 1.2 * q, k => k.rect(xx, y, 2.6 * q, 3 * q)); }
        ground(0.78 * oh, '#555a62', '#3c4048'); for (let i = 0; i < 6; i++) { const x = r() * ow; blob(c, x, 0.8 * oh, 18 * q, '255,214,150,.4'); } }
      if (wxS) { gr = c.createLinearGradient(0, 0.7 * oh, 0, oh); gr.addColorStop(0, 'rgba(240,244,248,0)'); gr.addColorStop(1, 'rgba(240,244,248,.6)'); c.fillStyle = gr; c.fillRect(0, 0.7 * oh, ow, 0.3 * oh); }
      RAIN.out = o0;
    }
    camFx(RAIN.out, {tex: 0.12, vig: 0, grain: 0.02, bloom: 0.22});
    // a bough close to the window, which sways in the wind
    const b0 = mk(ow, oh); c = b0.getContext('2d');
    for (let i = 0; i < 18; i++) { const t = r(), x = (-0.04 + t * 0.5) * ow, y = (0.02 + t * 0.14 + (r() - 0.5) * 0.12) * oh, a = (10 + r() * 16) * q; soft(c, r() < 0.4 ? 'rgba(104,132,104,.7)' : 'rgba(78,104,84,.75)', 7 * q, k => k.ellipse(x, y, a * 1.1, a * 0.8, 0.3, 0, 7)); }
    RAIN.bough = b0;
    // the room: a wall, and the window frame and sill, with the panes cut clear
    const rm = mk(W / 2, H / 2); c = rm.getContext('2d'); c.scale(rm.width / W, rm.height / H);
    const wb = homeWall ? mixc(hex(homeWall), [58, 46, 44], 0.15) : [222, 208, 180], rr = rng(5);   // Home's wall is always a light beige (Kyle, 2026-12-11); the wall colours belong to the Plain backdrop only
    gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, css(mixc(wb, [255, 250, 240], 0.1))); gr.addColorStop(0.55, css(wb)); gr.addColorStop(1, css(mixc(wb, [30, 24, 30], 0.32))); c.fillStyle = gr; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 30; i++) { const col = mixc(wb, rr() < 0.5 ? [255, 246, 228] : [40, 32, 36], 0.4).map(Math.round).join(','); blob(c, rr() * W, rr() * H, (0.1 + rr() * 0.24) * Math.max(W, H), col + ',.1'); }
    gr = c.createRadialGradient(W / 2, y0 + wh * 0.5, ww * 0.45, W / 2, y0 + wh * 0.5, Math.max(W, H) * 0.95); gr.addColorStop(0, 'rgba(24,18,24,0)'); gr.addColorStop(1, 'rgba(24,18,24,.5)'); c.fillStyle = gr; c.fillRect(0, 0, W, H);
    { const fy = H * 0.9; c.fillStyle = vlin(c, 0, fy, 0, H, [[0, '#5a3e2c'], [1, '#3a2618']]); c.fillRect(0, fy, W, H - fy); persp(c, grainTex(7), fy, H, W, 0.9, null, 1.3); c.fillStyle = vlin(c, 0, fy - 16 * u, 0, fy, [[0, css(mixc(wb, [255, 255, 255], 0.3))], [1, css(mixc(wb, [40, 30, 30], 0.2))]]); c.fillRect(0, fy - 16 * u, W, 16 * u); for (let x = rr() * 40 * u; x < W; x += 70 * u) { c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(x, fy, 1.2 * u, H - fy); } }
    const lamp = () => { const L = Math.max(W, H), gl = c.createRadialGradient(W * 1.02, H * 0.6, 0, W * 1.02, H * 0.6, L * 0.62); gl.addColorStop(0, 'rgba(255,186,104,.46)'); gl.addColorStop(0.5, 'rgba(255,186,104,.16)'); gl.addColorStop(1, 'rgba(255,186,104,0)'); c.fillStyle = gl; c.fillRect(0, 0, W, H); }; lamp();   // a lamp somewhere to the right warms the room
    const X = x0 - ft, Y = y0 - ft, FW = ww + 2 * ft, FH = wh + 2 * ft, pw = (ww - bar) / 2, ph = (wh - bar) / 2, panes = [[x0, y0], [x0 + pw + bar, y0], [x0, y0 + ph + bar], [x0 + pw + bar, y0 + ph + bar]];
    c.save(); c.shadowColor = 'rgba(20,14,18,.5)'; c.shadowBlur = 16 * u * rm.width / W; c.shadowOffsetY = 5 * u * rm.width / W; gr = c.createLinearGradient(X, Y, X + FW, Y + FH); gr.addColorStop(0, '#bdb7ad'); gr.addColorStop(1, '#a39c93'); c.fillStyle = gr; c.fillRect(X, Y, FW, FH); c.restore();   // seen from inside, the frame is in shade against the daylight
    c.strokeStyle = 'rgba(255,250,240,.22)'; c.lineWidth = 1.6 * u; c.strokeRect(X + u, Y + u, FW - 2 * u, FH - 2 * u); c.strokeStyle = 'rgba(60,54,58,.32)'; c.lineWidth = 1.2 * u; c.strokeRect(X + 5 * u, Y + 5 * u, FW - 10 * u, FH - 10 * u);
    { const sp = c.createRadialGradient(W / 2, y0 + wh * 0.5, ww * 0.3, W / 2, y0 + wh * 0.6, Math.max(ww, wh) * 1.1); sp.addColorStop(0, 'rgba(236,240,244,.28)'); sp.addColorStop(1, 'rgba(236,240,244,0)'); c.fillStyle = sp; c.fillRect(0, 0, W, H); }   // daylight from the window spills onto the wall round it
    c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000'; for (const [px, py] of panes) c.fillRect(px, py, pw, ph); c.globalCompositeOperation = 'source-over';
    for (const [px, py] of panes) {                           // the depth of the frame round each pane: shaded at the top and the left, lit along the bottom
      gr = c.createLinearGradient(0, py, 0, py + 7 * u); gr.addColorStop(0, 'rgba(40,40,48,.42)'); gr.addColorStop(1, 'rgba(40,40,48,0)'); c.fillStyle = gr; c.fillRect(px, py, pw, 7 * u);
      gr = c.createLinearGradient(px, 0, px + 5 * u, 0); gr.addColorStop(0, 'rgba(40,40,48,.3)'); gr.addColorStop(1, 'rgba(40,40,48,0)'); c.fillStyle = gr; c.fillRect(px, py, 5 * u, ph);
      c.fillStyle = 'rgba(246,248,248,.55)'; c.fillRect(px, py + ph - 1.6 * u, pw, 1.6 * u);
    }
    const sx = X - 12 * u, sy = Y + FH, sw = FW + 24 * u, sh = 13 * u;
    gr = c.createLinearGradient(0, sy + sh, 0, sy + sh + 22 * u); gr.addColorStop(0, 'rgba(20,14,18,.42)'); gr.addColorStop(1, 'rgba(20,14,18,0)'); c.fillStyle = gr; c.fillRect(sx + 6 * u, sy + sh, sw - 12 * u, 22 * u);
    gr = c.createLinearGradient(0, sy, 0, sy + sh); gr.addColorStop(0, '#e6e8e6'); gr.addColorStop(0.3, '#c6c2ba'); gr.addColorStop(1, '#8f8880'); c.fillStyle = gr; c.fillRect(sx, sy, sw, sh);
    { const pr = rng(17), px = X + FW - 30 * u, ph = 26 * u, pw = 24 * u;                                                     // a pot plant on the sill, and daylight from the window on the wall and sill
      c.save(); c.shadowColor = 'rgba(20,14,18,.4)'; c.shadowBlur = 8 * u * rm.width / W; c.fillStyle = vlin(c, px - pw / 2, 0, px + pw / 2, 0, [[0, '#c87a52'], [0.4, '#b0603c'], [1, '#6e3420']]); c.beginPath(); c.moveTo(px - pw / 2, sy - ph); c.lineTo(px + pw / 2, sy - ph); c.lineTo(px + pw * 0.38, sy); c.lineTo(px - pw * 0.38, sy); c.fill(); c.restore();
      c.fillStyle = '#9a4c30'; c.fillRect(px - pw / 2 - 2 * u, sy - ph - 4 * u, pw + 4 * u, 5 * u);
      for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (pr() - 0.5) * 2.2, l = (30 + pr() * 30) * u; c.strokeStyle = '#3e6a30'; c.lineWidth = 1.6 * u; c.beginPath(); c.moveTo(px, sy - ph); c.quadraticCurveTo(px + Math.cos(a) * l * 0.4, sy - ph - l * 0.6, px + Math.cos(a) * l, sy - ph + Math.sin(a) * l * 0.8); c.stroke(); leafCluster(c, px + Math.cos(a) * l, sy - ph + Math.sin(a) * l * 0.8, 9 * u, [62, 118, 52], pr, 6); }
      const lg = c.createLinearGradient(0, sy, 0, sy + sh); lg.addColorStop(0, 'rgba(255,255,250,.35)'); lg.addColorStop(1, 'rgba(255,255,250,0)'); c.fillStyle = lg; c.fillRect(X, sy, FW, sh); }
    // curtains on a rod, drawn back to either side: the plainest sign that this is a room
    const ry = Y - 30 * u, cwd = ft + 0.15 * ww + 34 * u, cc = homeCurt ? hex(homeCurt) : [156, 80, 62];
    for (const sd of [-1, 1]) {
      const xo = sd < 0 ? X - 34 * u : X + FW + 34 * u, dir = -sd, nf = 6, fw = cwd / nf;                      // from the outer edge in towards the glass
      c.save(); c.shadowColor = 'rgba(20,12,14,.45)'; c.shadowBlur = 14 * u * rm.width / W; c.fillStyle = css(cc); c.fillRect(Math.min(xo, xo + dir * cwd), ry, cwd, H - ry + 20); c.restore();
      for (let i = 0; i < nf; i++) { const xa = xo + dir * i * fw, xb = xa + dir * fw * (1.04), lit = i / (nf - 1), hi = mixc(cc, [255, 196, 150], 0.16 + 0.3 * lit), lo = mixc(cc, [40, 14, 16], 0.5 - 0.14 * lit);
        gr = c.createLinearGradient(xa, 0, xb, 0); gr.addColorStop(0, css(lo)); gr.addColorStop(0.3, css(mixc(cc, hi, 0.6))); gr.addColorStop(0.55, css(hi)); gr.addColorStop(0.8, css(cc)); gr.addColorStop(1, css(lo)); c.fillStyle = gr; c.fillRect(Math.min(xa, xb), ry, Math.abs(xb - xa), H - ry + 20); }
      gr = c.createLinearGradient(0, ry, 0, ry + 30 * u); gr.addColorStop(0, 'rgba(30,12,14,.5)'); gr.addColorStop(1, 'rgba(30,12,14,0)'); c.fillStyle = gr; c.fillRect(Math.min(xo, xo + dir * cwd), ry, cwd, 30 * u);   // gathered and darker under the rod
    }
    lamp();
    gr = c.createLinearGradient(0, ry - 4 * u, 0, ry + 4 * u); gr.addColorStop(0, '#8a6a48'); gr.addColorStop(0.35, '#c9a26e'); gr.addColorStop(1, '#4e3826'); c.fillStyle = gr; c.fillRect(X - 46 * u, ry - 4 * u, FW + 92 * u, 8 * u);
    for (const fx of [X - 48 * u, X + FW + 48 * u]) { gr = c.createRadialGradient(fx - 2 * u, ry - 2 * u, 0, fx, ry, 8 * u); gr.addColorStop(0, '#d8b480'); gr.addColorStop(1, '#4e3826'); c.fillStyle = gr; c.beginPath(); c.arc(fx, ry, 7.5 * u, 0, 7); c.fill(); }
    RAIN.room = camFx(rm, {bloom: 0, vig: 0, grain: 0.03, alpha: 1});
    // one bead of water: it turns the view upside down, so it is dark at the top and bright below, with a glint
    const d0 = mk(64, 72); c = d0.getContext('2d'); gr = c.createLinearGradient(0, 4, 0, 68); gr.addColorStop(0, 'rgba(26,36,40,.66)'); gr.addColorStop(0.5, 'rgba(120,136,140,.3)'); gr.addColorStop(1, 'rgba(242,247,249,.9)');
    c.fillStyle = gr; c.beginPath(); c.ellipse(32, 36, 27, 31, 0, 0, 7); c.fill(); c.strokeStyle = 'rgba(18,26,30,.4)'; c.lineWidth = 3; c.stroke(); c.fillStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.ellipse(22, 20, 7, 5, -0.5, 0, 7); c.fill();
    RAIN.drop = d0;
    const R = Math.random; RAIN.str = []; for (let i = 0; i < 280; i++) RAIN.str.push({x: R() * 1.3 - 0.15, y: R(), z: R()});
    RAIN.beads = []; RAIN.run = []; for (let i = 0; i < 70 + 150 * RAIN.amt; i++) RAIN.beads.push({x: R() * ww, y: R() * wh, r: (0.9 + 2.4 * R() * R()) * u * 1.7, life: 4 + R() * 50});
  }
  function rainDraw() {
    const now = performance.now() / 1000, dt = clamp(now - RAIN.t0, 0, 0.05); RAIN.t0 = now; RAIN.a = clamp(RAIN.a + (RAIN.on ? 1 : -1) * dt * 1.1, 0, 1); if (RAIN.a <= 0 || SCENE.a > 0.985) return;
    const key = cw + 'x' + ch_ + homeWall + homeCurt + RAIN.view + RAIN.wx; if (RAIN.key !== key) { RAIN.key = key; rainBuild(); }
    const G = RAIN.G, u = G.u * 1.7, amt = RAIN.amt, k = 1 + 0.08 * zoomK, R = Math.random, fade = RAIN.a * RAIN.a * (3 - 2 * RAIN.a), beads = RAIN.beads, run = RAIN.run;
    g.save(); g.setTransform(k, 0, 0, k, cw / 2 * (1 - k), ch_ * 0.45 * (1 - k)); g.globalAlpha = fade;
    g.drawImage(RAIN.out, G.x, G.y, G.w, G.h);
    g.beginPath(); g.rect(G.x, G.y, G.w, G.h); g.clip();
    const gust = Math.sin(now * 0.8) + 0.5 * Math.sin(now * 1.9 + 1) + 0.3 * Math.sin(now * 3.1), m = 10 * u;
    g.drawImage(RAIN.bough, G.x - m + gust * 2.4 * u * (0.5 + amt), G.y - m + Math.sin(now * 1.3) * 1.4 * u * (0.5 + amt), G.w + 2 * m, G.h + 2 * m);
    const WX = RAIN.wx; if (WX !== 'clear') { g.fillStyle = 'rgba(190,201,206,' + (0.05 + 0.24 * amt).toFixed(3) + ')'; g.fillRect(G.x, G.y, G.w, G.h); }          // heavier rain (or snow) hides more of the view
    if (WX === 'snow') { const n = Math.round(40 + 240 * amt), S = RAIN.str, d = RAIN.flake || (RAIN.flake = (() => { const s0 = document.createElement('canvas'); s0.width = s0.height = 16; const c = s0.getContext('2d'), gg = c.createRadialGradient(8, 8, 0, 8, 8, 8); gg.addColorStop(0, 'rgba(255,255,255,1)'); gg.addColorStop(0.4, 'rgba(255,255,255,.8)'); gg.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gg; c.fillRect(0, 0, 16, 16); return s0; })());
      for (let i = 0; i < n; i++) { const s = S[i], z = s.z, v = (30 + 60 * z) * u / G.h; s.y += v * dt; s.x += (0.04 + 0.08 * amt + Math.sin(now * 1.2 + i) * 0.05) * v * dt * 3; if (s.y > 1.05) { s.y = -0.05; s.x = R() * 1.3 - 0.15; } const r0 = (0.8 + 2.2 * z) * u; g.globalAlpha = fade * 0.9; g.drawImage(d, G.x + s.x * G.w - r0, G.y + s.y * G.h - r0, 2 * r0, 2 * r0); }
      g.globalAlpha = fade; }
    if (WX === 'rain') {
    // the rain itself, falling outside: three depths, leaning with the wind
    const wind = 0.1 + 0.08 * Math.sin(now * 0.23) + 0.04 * Math.sin(now * 0.71) + 0.1 * amt, n = Math.round(22 + 250 * amt), S = RAIN.str; g.lineCap = 'round';
    for (let b = 0; b < 3; b++) {
      g.beginPath();
      for (let i = b; i < n; i += 3) { const s = S[i], z = (b + s.z) / 3, len = (9 + 24 * z) * u, v = (420 + 600 * z) * u * (0.8 + 0.45 * amt) / G.h; s.y += v * dt; s.x += wind * v * dt * G.h / G.w;
        if (s.y * G.h > G.h + len) { s.y = -R() * 0.2; s.x = R() * 1.3 - 0.25; }
        const x = G.x + s.x * G.w, y = G.y + s.y * G.h; g.moveTo(x, y); g.lineTo(x - wind * len, y - len); }
      g.strokeStyle = 'rgba(232,239,243,' + ((0.13 + 0.13 * b) * fade).toFixed(3) + ')'; g.lineWidth = (0.45 + 0.4 * b) * u; g.stroke();
    }
    { const gr = g.createLinearGradient(0, G.y + G.h * 0.35, 0, G.y + G.h); gr.addColorStop(0, 'rgba(216,224,228,0)'); gr.addColorStop(1, 'rgba(216,224,228,.17)'); g.fillStyle = gr; g.fillRect(G.x, G.y, G.w, G.h); }   // a little mist on the lower glass
    // new drops land on the glass; one that lands on another joins it
    RAIN.acc += dt * (2 + 12 * amt + 46 * amt * amt);
    while (RAIN.acc >= 1) { RAIN.acc -= 1; const x = R() * G.w, y = R() * G.h, r = (0.9 + 2.3 * R() * R()) * u; let hit = null;
      for (const b of beads) { const dx = b.x - x, dy = b.y - y, d = b.r + r; if (dx * dx + dy * dy < d * d * 0.8) { hit = b; break; } }
      if (hit) { hit.r = Math.sqrt(hit.r * hit.r + r * r); hit.life = Math.max(hit.life, 8); } else beads.push({x, y, r, life: 22 + R() * 45, born: 0}); }
    const max = 70 + 190 * amt; for (let i = 0, over = beads.length - max; i < over && i < beads.length; i++) if (beads[i].life > 1) beads[i].life = 1;
    // now and then a heavy drop lets go and runs down, taking the drops in its way and leaving a trail
    RAIN.racc += dt * (0.12 + 1.7 * amt);
    for (let i = beads.length - 1; i >= 0; i--) { const b = beads[i]; if (b.r > (4.3 - 0.7 * amt) * u || (RAIN.racc >= 1 && b.r > 2 * u && b.y < G.h * 0.7 && R() < 0.2)) { if (RAIN.racc >= 1) RAIN.racc -= 1; beads.splice(i, 1); if (run.length < 26) run.push({x: b.x, y: b.y, r: Math.max(b.r, 2.6 * u), v: 0, vx: 0, pause: R() * 0.3, tr: [[b.x, b.y, now]], gone: 0, lay: 0}); } }
    if (RAIN.racc > 2) RAIN.racc = 2;
    for (let i = run.length - 1; i >= 0; i--) { const p = run[i];
      if (!p.gone) {
        if (p.pause > 0) { p.pause -= dt; p.v *= 1 - Math.min(1, 9 * dt); } else { const tv = clamp(50 + 85 * (p.r / u - 2), 40, 430) * u; p.v += (tv - p.v) * Math.min(1, 3 * dt); if (R() < dt * (1.3 - 0.25 * Math.min(4, p.r / u))) p.pause = 0.1 + R() * 0.6; }
        p.vx += (R() - 0.5) * 520 * u * dt; p.vx *= 1 - Math.min(1, 5 * dt); const dy = p.v * dt; p.y += dy; p.x += p.vx * dt * Math.min(1, p.v / (60 * u)); p.r -= 0.22 * u * dt * (p.v > 5 * u ? 1 : 0); p.lay += dy;
        const l = p.tr[p.tr.length - 1]; if (p.y - l[1] > 3 * u) p.tr.push([p.x, p.y, now]);
        if (p.lay > 16 * u) { p.lay = -R() * 14 * u; beads.push({x: p.x + (R() - 0.5) * u, y: p.y - p.r * 1.3, r: (0.7 + 0.7 * R()) * u, life: 6 + R() * 14}); }
        for (const b of beads) { const dx = b.x - p.x, dy2 = b.y - p.y, d = b.r + p.r; if (b.life > 0 && dy2 > -p.r && dx * dx + dy2 * dy2 < d * d) { p.r = Math.min(6.5 * u, Math.sqrt(p.r * p.r + 0.6 * b.r * b.r)); b.life = 0; } }
        if (p.y > G.h + 8 * u) p.gone = 1; else if (p.r < 1.7 * u) { p.gone = 1; beads.push({x: p.x, y: p.y, r: p.r, life: 10 + R() * 20}); }
      }
      while (p.tr.length > (p.gone ? 0 : 1) && now - p.tr[0][2] > 2.6) p.tr.shift();
      if (p.gone && p.tr.length < 2) { run.splice(i, 1); continue; }
      const t0 = p.tr[0]; if (t0 && (p.gone ? p.tr[p.tr.length - 1][1] : p.y) - t0[1] > 2 * u) {
        const hy = p.gone ? p.tr[p.tr.length - 1][1] : p.y, gr = g.createLinearGradient(0, G.y + t0[1], 0, G.y + hy), age = clamp((now - p.tr[p.tr.length - 1][2]) / 2.6, 0, 1);
        gr.addColorStop(0, 'rgba(230,238,242,0)'); gr.addColorStop(1, 'rgba(230,238,242,' + (0.3 * (p.gone ? 1 - age : 1)).toFixed(3) + ')');
        g.beginPath(); g.moveTo(G.x + t0[0], G.y + t0[1]); for (let j = 1; j < p.tr.length; j++) g.lineTo(G.x + p.tr[j][0], G.y + p.tr[j][1]); if (!p.gone) g.lineTo(G.x + p.x, G.y + p.y);
        g.strokeStyle = gr; g.lineWidth = Math.max(u, p.r * 0.85); g.lineJoin = 'round'; g.stroke();
      }
      if (!p.gone) g.drawImage(RAIN.drop, G.x + p.x - p.r, G.y + p.y - p.r * 1.7, 2 * p.r, 2.9 * p.r);
    }
    for (let i = beads.length - 1; i >= 0; i--) { const b = beads[i]; b.life -= dt; if (b.life <= 0) { beads.splice(i, 1); continue; } b.born = Math.min(1, (b.born == null ? 1 : b.born) + dt * 8);
      const a = Math.min(1, b.life) * b.born; if (a < 1) g.globalAlpha = fade * a; g.drawImage(RAIN.drop, G.x + b.x - b.r, G.y + b.y - b.r * 1.1, 2 * b.r, 2.25 * b.r); if (a < 1) g.globalAlpha = fade; }
    }
    g.restore(); g.save(); g.setTransform(k, 0, 0, k, cw / 2 * (1 - k), ch_ * 0.45 * (1 - k)); g.globalAlpha = fade; g.drawImage(RAIN.room, 0, 0, cw, ch_); g.restore();
  }
  // ---- other live places behind the bird: a fireplace, a snowy mountain, a forest, a desert, a jungle, a rainforest.
  // Each is a soft still picture, painted once and laid down out of focus, with live things drawn over it every frame (flames, snow, leaves...), so it never loops ----
  const VIEW = {id: '', want: '', amt: 0.5, a: 0, key: '', t0: 0, L: null};
  const vmk = (w, h) => { const c0 = document.createElement('canvas'); c0.width = Math.max(2, Math.round(w)); c0.height = Math.max(2, Math.round(h)); return c0; };
  const vblob = (c, x, y, a, col, al) => { if (a <= 0) return; const gr = c.createRadialGradient(x, y, 0, x, y, a); gr.addColorStop(0, 'rgba(' + col + ',' + al + ')'); gr.addColorStop(1, 'rgba(' + col + ',0)'); c.fillStyle = gr; c.fillRect(x - a, y - a, 2 * a, 2 * a); };
  const vlin = (c, x0, y0, x1, y1, st) => { const gr = c.createLinearGradient(x0, y0, x1, y1); for (const s of st) gr.addColorStop(s[0], s[1]); return gr; };
  const VDOT = {};
  function vdot(col) { if (VDOT[col]) return VDOT[col]; const s = vmk(32, 32), c = s.getContext('2d'), gr = c.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(' + col + ',1)'); gr.addColorStop(0.35, 'rgba(' + col + ',.75)'); gr.addColorStop(1, 'rgba(' + col + ',0)'); c.fillStyle = gr; c.fillRect(0, 0, 32, 32); return (VDOT[col] = s); }
  // ---- fractal noise: the endlessly varied pattern found in clouds, rock, sand and water, used in place of smooth fills ----
  function vnoise(seed) { const P = new Float32Array(4096), r = rng(seed); for (let i = 0; i < 4096; i++) P[i] = r();
    return (x, y, px) => { let xi = Math.floor(x); const yi = Math.floor(y), xf = x - xi, yf = y - yi, sx = xf * xf * (3 - 2 * xf), sy = yf * yf * (3 - 2 * yf); let x2 = xi + 1; if (px) { xi = ((xi % px) + px) % px; x2 = (xi + 1) % px; }
      const h = (a, b) => P[((a * 73856093) ^ (b * 19349663)) & 4095], a = h(xi, yi), b = h(x2, yi), c = h(xi, yi + 1), d = h(x2, yi + 1); return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy; }; }
  const NIMG = {};
  function noiseImg(w, h, o, key) {                          // o: cx, cy (cells across and down), oct, seed, wrap (tiles left to right), map(v, x, y) -> [r, g, b, a]
    if (key && NIMG[key]) return NIMG[key];
    const s = vmk(w, h), c = s.getContext('2d'), d = c.createImageData(s.width, s.height), n = vnoise(o.seed || 1), oct = o.oct || 5, D = d.data;
    for (let y = 0; y < s.height; y++) for (let x = 0; x < s.width; x++) { let v = 0, a = 0.5, f = 1, tot = 0;
      for (let k = 0; k < oct; k++, a *= 0.5, f *= 2) { v += a * n(x / s.width * o.cx * f, y / s.height * o.cy * f + k * 17, o.wrap ? o.cx * f : 0); tot += a; }
      const m = o.map(v / tot, x / s.width, y / s.height), i = (y * s.width + x) * 4; D[i] = m[0]; D[i + 1] = m[1]; D[i + 2] = m[2]; D[i + 3] = m[3]; }
    c.putImageData(d, 0, 0); if (key) NIMG[key] = s; return s;
  }
  // a band of cloud that tiles left to right: bright tops, greyer undersides, thinning at the edges of the band
  function cloudStrip(seed, cover, lit, shade, flat) {
    return noiseImg(640, flat ? 110 : 200, {cx: flat ? 7 : 5, cy: flat ? 1.2 : 1.8, oct: 6, seed, wrap: 1, map(v, x, t) { const edge = Math.sin(Math.PI * t), a = sstep(cover, cover + 0.2, v) * edge * edge, k = clamp((v - cover) * 3 + (0.55 - t) * 0.8, 0, 1);
      return [lit[0] * k + shade[0] * (1 - k), lit[1] * k + shade[1] * (1 - k), lit[2] * k + shade[2] * (1 - k), 255 * a]; }}, 'cl' + seed + cover + lit + shade + (flat ? 1 : 0));
  }
  // cloud layers for a sky between top and bottom: a big near layer high up and a flatter far one near the horizon (perspective)
  function cloudLayers(H, top, bot, seed, cover, lit, shade) { return [{img: cloudStrip(seed, cover, lit, shade, 0), y: top, h: (bot - top) * 0.62, x: (seed % 7) / 7, v: 0.0035, a: 0.95},
    {img: cloudStrip(seed + 5, cover + 0.04, lit, shade, 1), y: top + (bot - top) * 0.55, h: (bot - top) * 0.42, x: (seed % 3) / 3, v: 0.002, a: 0.8}]; }
  function drawClouds(c, ck, W, scroll) { const a0 = c.globalAlpha; for (const k of ck) { const w = Math.max(W, k.img.width / k.img.height * k.h * 0.9), x0 = -((k.x + (scroll ? k.ofs || 0 : 0)) % 1) * w; c.globalAlpha = a0 * k.a; for (let x = x0; x < W; x += w) c.drawImage(k.img, x, k.y, w + 1, k.h); } c.globalAlpha = a0; }
  // lay a texture over a flat ground or water, squeezed towards the horizon the way the real thing is
  function persp(c, img, y0, y1, W, a, op, pw) { c.save(); c.globalAlpha = a; if (op) c.globalCompositeOperation = op; const N = 30, ih = img.height;
    for (let i = 0; i < N; i++) { const t0 = Math.pow(i / N, pw || 2), t1 = Math.pow((i + 1) / N, pw || 2); c.drawImage(img, 0, ih * i / N, img.width, ih / N, 0, y0 + (y1 - y0) * t0, W, (y1 - y0) * (t1 - t0) + 1); } c.restore(); }
  const waterTex = (seed, lt, dk) => noiseImg(320, 240, {cx: 3, cy: 40, oct: 4, seed, map(v) { return v > 0.55 ? [lt[0], lt[1], lt[2], Math.min(255, (v - 0.55) * 900)] : v < 0.44 ? [dk[0], dk[1], dk[2], Math.min(200, (0.44 - v) * 700)] : [0, 0, 0, 0]; }}, 'wa' + seed + lt + dk);
  const rippleTex = (seed) => noiseImg(320, 240, {cx: 6, cy: 14, oct: 4, seed, map(v, x, t) { const s = Math.sin((t * 70 + v * 9) * Math.PI); return s > 0.55 ? [255, 236, 204, (s - 0.55) * 160] : s < -0.4 ? [110, 56, 30, (-s - 0.4) * 110] : [0, 0, 0, 0]; }}, 'rp' + seed);
  const speckle = (seed, col, a) => noiseImg(256, 256, {cx: 40, cy: 40, oct: 2, seed, map(v) { return v > 0.62 ? [col[0], col[1], col[2], (v - 0.62) * a] : v < 0.38 ? [col[0] * 0.5, col[1] * 0.5, col[2] * 0.5, (0.38 - v) * a] : [0, 0, 0, 0]; }}, 'sp' + seed + col + a);
  const rockTex = (seed) => noiseImg(256, 256, {cx: 9, cy: 3, oct: 6, seed, map(v, x, t) { const a = clamp((0.47 - v) * 7, 0, 1); return [78 + v * 60, 86 + v * 60, 102 + v * 60, 225 * a]; }}, 'rk' + seed);
  const grainTex = (seed) => noiseImg(256, 128, {cx: 1.5, cy: 30, oct: 4, seed, map(v) { const s = Math.sin(v * 16 * Math.PI); return s > 0 ? [40, 20, 8, s * 70] : [255, 224, 176, -s * 30]; }}, 'gr' + seed);
  const mossTex = (seed) => noiseImg(256, 256, {cx: 8, cy: 8, oct: 5, seed, map(v) { return v > 0.5 ? [150, 180, 90, (v - 0.5) * 300] : [10, 24, 8, (0.5 - v) * 340]; }}, 'ms' + seed);
  function tiled(c, img, x, y, w, h, s, a, op) { c.save(); c.globalAlpha = a; if (op) c.globalCompositeOperation = op; c.beginPath(); c.rect(x, y, w, h); c.clip(); for (let yy = y; yy < y + h; yy += s) for (let xx = x; xx < x + w; xx += s * img.width / img.height) c.drawImage(img, xx, yy, s * img.width / img.height + 1, s + 1); c.restore(); }
  // what makes a painted picture read as a photograph: uneven surfaces (no flat fills), light that blooms a little, a faint vignette and fine grain
  let NZ = null;
  function noiseTex(n, seed) { const s = vmk(n, n), c = s.getContext('2d'), d = c.createImageData(n, n), r = rng(seed); for (let i = 0; i < n * n; i++) { const v = Math.round(128 + (r() - 0.5) * 255); d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v; d.data[i * 4 + 3] = 255; } c.putImageData(d, 0, 0); return s; }
  function camFx(o, opt) {
    opt = Object.assign({tex: 0.22, bloom: 0.16, grain: 0.03, vig: 0.22}, opt || {});
    if (!NZ) NZ = {a: noiseTex(24, 3), b: noiseTex(90, 7), c: noiseTex(256, 11)};
    const c = o.getContext('2d'), W = o.width, H = o.height; let keep = null; if (opt.alpha) { keep = vmk(W, H); keep.getContext('2d').drawImage(o, 0, 0); } c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingEnabled = true;
    if (opt.tex) { c.globalCompositeOperation = 'soft-light'; const M = Math.max(W, H), m = M / 3; c.globalAlpha = opt.tex; c.drawImage(NZ.a, (W - M) / 2, (H - M) / 2, M, M); c.globalAlpha = opt.tex * 0.6; for (let y = 0; y < H; y += m) for (let x = 0; x < W; x += m) c.drawImage(NZ.b, x, y, m + 1, m + 1); }   // kept square, or the unevenness would run in streaks   // large and middle sized unevenness, like light and wear on real surfaces
    if (opt.bloom && 'filter' in c) { const t = vmk(W / 3, H / 3), tc = t.getContext('2d'); tc.filter = 'blur(' + Math.max(2, W / 90).toFixed(1) + 'px) brightness(1.25) contrast(1.4)'; tc.drawImage(o, 0, 0, t.width, t.height); c.globalCompositeOperation = 'screen'; c.globalAlpha = opt.bloom; c.drawImage(t, 0, 0, W, H); }
    if (opt.vig) { c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; const gr = c.createRadialGradient(W / 2, H * 0.48, Math.min(W, H) * 0.35, W / 2, H * 0.48, Math.hypot(W, H) * 0.62); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,' + opt.vig + ')'); c.fillStyle = gr; c.fillRect(0, 0, W, H); }
    if (opt.grain) { c.imageSmoothingEnabled = false; c.globalCompositeOperation = 'overlay'; c.globalAlpha = opt.grain; for (let y = 0; y < H; y += 256) for (let x = 0; x < W; x += 256) c.drawImage(NZ.c, x, y); }
    if (keep) { c.imageSmoothingEnabled = true; c.globalCompositeOperation = 'destination-in'; c.globalAlpha = 1; c.drawImage(keep, 0, 0); }   // a picture with holes in it (the window panes) keeps its holes
    c.restore(); return o;
  }
  // a cluster of leaves rather than a smooth blob: many small leaves in a few greens, lit from above, darker inside
  function leafCluster(c, x, y, R, col, r, n) {
    n = n || Math.round(14 + R / 3); const lit = mixc(col, [235, 245, 190], 0.35), dk = mixc(col, [8, 20, 8], 0.45);
    for (let i = 0; i < n; i++) { const a = r() * 7, d = Math.sqrt(r()) * R, lx = x + Math.cos(a) * d, ly = y + Math.sin(a) * d * 0.8, up = clamp(0.5 - (ly - y) / (2 * R), 0, 1), s = R * (0.16 + r() * 0.14);
      c.fillStyle = css(mixc(mixc(dk, lit, up), col, 0.3 + r() * 0.4)); c.beginPath(); c.ellipse(lx, ly, s, s * 0.55, r() * 3.2, 0, 7); c.fill(); }
  }
  // out of focus, a bright point becomes a soft-edged disc
  function bokeh(c, x, y, R, col, a) { const gr = c.createRadialGradient(x, y, 0, x, y, R); gr.addColorStop(0, 'rgba(' + col + ',' + (a * 0.75) + ')'); gr.addColorStop(0.82, 'rgba(' + col + ',' + a + ')'); gr.addColorStop(1, 'rgba(' + col + ',0)'); c.fillStyle = gr; c.beginPath(); c.arc(x, y, R, 0, 7); c.fill(); }
  function vbok(c, list) { for (const b of list || []) bokeh(c, b[0], b[1], b[2], b[3], b[4]); }
  // bark: a trunk with streaks running up it and light from one side
  function trunk(c, x, w, y0, y1, col, r) { c.fillStyle = vlin(c, x - w, 0, x + w, 0, [[0, css(mixc(col, [230, 236, 210], 0.22))], [0.35, css(col)], [1, css(mixc(col, [6, 6, 4], 0.5))]]); c.fillRect(x - w, y0, 2 * w, y1 - y0);
    c.lineWidth = Math.max(0.6, w * 0.08); for (let i = 0; i < w * 0.8; i++) { const xx = x - w + r() * 2 * w; c.strokeStyle = r() < 0.5 ? 'rgba(20,14,10,.28)' : 'rgba(230,220,200,.12)'; c.beginPath(); c.moveTo(xx, y0 + r() * (y1 - y0)); c.lineTo(xx + (r() - 0.5) * w * 0.2, y0 + r() * (y1 - y0)); c.stroke(); } }
  // paint sharp at half size, then lay it down blurred (a camera focused on the bird sees the room out of focus)
  function vsoft(W, H, blur, paint, post, fx) {
    const s = vmk(W / 2, H / 2), c = s.getContext('2d'); c.scale(s.width / W, s.height / H); paint(c); if (!blur) return camFx(s, fx);
    const o = vmk(s.width, s.height), oc = o.getContext('2d'); oc.drawImage(s, 0, 0);
    if ('filter' in oc) { oc.filter = 'blur(' + blur.toFixed(1) + 'px)'; oc.drawImage(s, 0, 0); oc.filter = 'none'; }
    else { const t = vmk(s.width / 4, s.height / 4); t.getContext('2d').drawImage(s, 0, 0, t.width, t.height); oc.drawImage(t, 0, 0, o.width, o.height); }
    if (post) { oc.save(); oc.scale(o.width / W, o.height / H); post(oc); oc.restore(); }   // things that stay crisp after the blur, such as bokeh discs
    return camFx(o, fx);
  }
  const vstep = (c, x0, y0, x1, y1, n, col, wob, r) => { c.fillStyle = col; c.beginPath(); c.moveTo(x0, y1); for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n; c.lineTo(x, y0 + (r() - 0.5) * wob); } c.lineTo(x1, y1); c.closePath(); c.fill(); };
  function leafSprite(len, wid, col, dark, blur) {         // one big tropical leaf with its midrib, for the swaying leaves at the edges
    const s = vmk(len + 40, wid * 2 + 40), c = s.getContext('2d'); c.translate(20, wid + 20);
    if ('filter' in c && blur) c.filter = 'blur(' + blur + 'px)';
    c.fillStyle = vlin(c, 0, -wid, 0, wid, [[0, css(mixc(col, [255, 255, 220], 0.12))], [0.5, css(col)], [1, css(mixc(col, [0, 10, 0], 0.35))]]);
    c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(len * 0.25, -wid * 1.1, len * 0.7, -wid * 0.9, len, 0); c.bezierCurveTo(len * 0.7, wid * 0.9, len * 0.25, wid * 1.1, 0, 0); c.fill();
    c.strokeStyle = css(dark, 0.55); c.lineWidth = Math.max(1, wid * 0.06); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(len * 0.5, -wid * 0.08, len, 0); c.stroke();
    c.lineWidth = Math.max(0.6, wid * 0.025); for (let i = 1; i < 9; i++) { const x = len * i / 10; for (const sd of [-1, 1]) { c.beginPath(); c.moveTo(x, 0); c.quadraticCurveTo(x + len * 0.06, sd * wid * 0.4, x + len * 0.1, sd * wid * 0.78 * Math.sin(Math.PI * (i / 10 + 0.04))); c.stroke(); } }
    return {s, ox: 20, oy: wid + 20};
  }
  const SCN = {
    // a warm room at night with a fire in the grate
    fire: {
      build(W, H, u) {
        const L = {}, FW = Math.min(W * 0.78, 230 * u), v = FW / 150, FH = 98 * v, cx = W / 2, by = H * 0.93, mt = by - FH - 46 * v, r = rng(21);
        L.box = {x: cx - FW / 2, y: by - FH, w: FW, h: FH, cx, by}; L.cand = [[cx - FW / 2 - 28 * v, mt - 2 * v], [cx + FW / 2 + 28 * v, mt - 2 * v]]; L.v = v;
        L.back = vsoft(W, H, 2.2 * u, c => {
          c.fillStyle = vlin(c, 0, 0, 0, H, [[0, '#3a2a22'], [0.55, '#4a3428'], [1, '#241812']]); c.fillRect(0, 0, W, H);
          const lx = W * 0.86, ly = H * 0.2; vblob(c, lx, ly, 120 * u, '255,196,120', 0.35); c.fillStyle = '#6a4a2a'; c.fillRect(lx - 3 * u, ly, 6 * u, 26 * u); c.fillStyle = vlin(c, 0, ly - 22 * u, 0, ly, [[0, '#f8e2b0'], [1, '#e0a860']]); c.beginPath(); c.moveTo(lx - 10 * u, ly - 22 * u); c.lineTo(lx + 10 * u, ly - 22 * u); c.lineTo(lx + 16 * u, ly); c.lineTo(lx - 16 * u, ly); c.fill();
          
          c.fillStyle = vlin(c, 0, H * 0.66, 0, H * 0.9, [[0, '#2b1d17'], [1, '#22160f']]); c.fillRect(0, H * 0.66, W, H * 0.24);
          c.fillStyle = 'rgba(210,160,110,.22)'; c.fillRect(0, H * 0.66, W, 3 * u); for (let x = 12 * u; x < W; x += 70 * u) { c.strokeStyle = 'rgba(0,0,0,.3)'; c.lineWidth = 2 * u; c.strokeRect(x, H * 0.68, 56 * u, H * 0.19); }
          c.fillStyle = vlin(c, 0, H * 0.9, 0, H, [[0, '#4a2e1c'], [1, '#2a180e']]); c.fillRect(0, H * 0.9, W, H * 0.1); persp(c, grainTex(3), H * 0.9, H, W, 0.9, null, 1.3);
          for (let x = -r() * 60 * u; x < W; x += 60 * u) { c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(x, H * 0.9, 1.5 * u, H * 0.1); }
          // a picture over the mantel, dim in the firelight
          const px = W * 0.06, py = H * 0.1; c.fillStyle = '#6a4f2a'; c.fillRect(px - 8 * u, py - 8 * u, 140 * u, 106 * u);
          c.fillStyle = vlin(c, 0, py, 0, py + 90 * u, [[0, '#4a5466'], [0.6, '#7a6a52'], [1, '#3a3a2a']]); c.fillRect(px, py, 124 * u, 90 * u);
          // the stone surround, the mantel shelf, the hearth
          const sx = cx - FW / 2 - 46 * v, sw = FW + 92 * v, sy = mt + 8 * v;
          c.fillStyle = '#3a302c'; c.fillRect(sx, sy, sw, by - sy);
          for (let y = sy; y < by; y += 15 * v) { let x = sx - r() * 20 * v; while (x < sx + sw) { const w = (22 + r() * 22) * v, n = Math.round(r() * 26); c.fillStyle = 'rgb(' + (92 + n) + ',' + (80 + n) + ',' + (72 + n) + ')'; c.fillRect(Math.max(sx, x) + v, y + v, Math.min(w, sx + sw - x) - 2 * v, 13 * v); x += w; } }
          const b = L.box; c.fillStyle = '#0e0806'; c.beginPath(); c.moveTo(b.x, by); c.lineTo(b.x, b.y + 24 * v); c.quadraticCurveTo(cx, b.y - 14 * v, b.x + FW, b.y + 24 * v); c.lineTo(b.x + FW, by); c.fill();
          c.fillStyle = vlin(c, 0, b.y, 0, by, [[0, 'rgba(40,20,12,.0)'], [1, 'rgba(70,30,14,.7)']]); c.fill();
          c.fillStyle = vlin(c, 0, mt, 0, mt + 12 * u, [[0, '#7a5232'], [1, '#3e2614']]); c.fillRect(sx - 14 * v, mt, sw + 28 * v, 12 * v);
          c.fillStyle = '#5e524a'; c.fillRect(sx - 10 * v, by, sw + 20 * v, 8 * v);
          // logs in the grate, with the grate bars over them
          for (const [lx, ly, lw, ro] of [[-30, -9, 70, -0.08], [26, -10, 64, 0.1], [-2, -21, 58, 0.02]]) { c.save(); c.translate(cx + lx * v, by + ly * v); c.rotate(ro); c.fillStyle = '#2a1a10'; c.beginPath(); c.ellipse(0, 0, lw * v / 2, 7 * v, 0, 0, 7); c.fill(); c.fillStyle = '#5a3a22'; c.beginPath(); c.ellipse(lw * v / 2, 0, 3.5 * v, 6.5 * v, 0, 0, 7); c.fill(); c.restore(); }
          c.strokeStyle = '#111'; c.lineWidth = 3 * v; for (let i = 0; i < 7; i++) { const x = cx - 48 * v + i * 16 * v; c.beginPath(); c.moveTo(x, by - 3 * v); c.lineTo(x, by - 18 * v); c.stroke(); }
          // candles on the mantel
          for (const [x, y] of L.cand) { c.fillStyle = vlin(c, x - 5 * v, 0, x + 5 * v, 0, [[0, '#d8ccb0'], [0.5, '#f4ecd8'], [1, '#b8a888']]); c.fillRect(x - 4.5 * v, y - 34 * v, 9 * v, 34 * v); c.fillStyle = '#8a7048'; c.fillRect(x - 8 * v, y - 3 * v, 16 * v, 3 * v); }
          // an armchair at the side, its arm caught by the fire
          c.fillStyle = '#2a1a1a'; c.beginPath(); c.ellipse(W * 0.02, H * 0.8, 70 * u, 90 * u, 0, 0, 7); c.fill(); c.fillStyle = 'rgba(200,110,60,.25)'; c.beginPath(); c.ellipse(W * 0.02 + 50 * u, H * 0.78, 18 * u, 60 * u, 0, 0, 7); c.fill();
          const gr = c.createRadialGradient(W / 2, H * 0.55, Math.min(W, H) * 0.3, W / 2, H * 0.55, Math.max(W, H) * 0.85); gr.addColorStop(0, 'rgba(10,6,6,0)'); gr.addColorStop(1, 'rgba(10,6,6,.6)'); c.fillStyle = gr; c.fillRect(0, 0, W, H);
        });
        L.sp = []; return L;
      },
      draw(L, now, dt, amt, fade, u, W, H) {
        const b = L.box, R = Math.random, v = L.v, fl = 0.8 + 0.12 * noise(now * 2.3, 1) + 0.08 * noise(now * 7.1, 3), big = 0.45 + 0.55 * amt;
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = fade * (0.1 + 0.12 * amt) * fl; g.drawImage(vdot('255,140,60'), b.cx - Math.max(W, H) * 0.7, b.by - 30 * v - Math.max(W, H) * 0.7, Math.max(W, H) * 1.4, Math.max(W, H) * 1.4);
        g.globalAlpha = fade * 0.35 * fl; g.drawImage(vdot('255,150,70'), b.cx - b.w * 0.9, b.by - b.h * 0.75, b.w * 1.8, b.h * 1.2);
        g.save(); g.beginPath(); g.rect(b.x, b.y - 10 * v, b.w, b.h + 10 * v); g.clip();
        for (let i = 0; i < 5; i++) { const x = b.cx + (i - 2) * 16 * v, p = 0.55 + 0.45 * Math.sin(now * (1.3 + i * 0.37) + i * 2); g.globalAlpha = fade * 0.55 * p; g.drawImage(vdot('255,90,20'), x - 16 * v, b.by - 22 * v, 32 * v, 16 * v); }
        const n = 7 + Math.round(6 * amt);
        for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) {
          const f = (i + 0.5) / n - 0.5, core = pass === 1, w = b.w * (core ? 0.05 : 0.085) * (0.8 + 0.4 * amt), bx = b.cx + f * b.w * (core ? 0.5 : 0.72), by = b.by - 16 * v,
            h = b.h * big * (core ? 0.42 : 0.78) * (1 - 1.1 * f * f) * (0.55 + 0.45 * (0.5 + 0.5 * noise(now * 3.3 + i * 1.7, i + pass * 9))), sw = noise(now * 4.4 + i * 3.1, i + 7) * w * 1.3;
          if (h < 3 * u) continue;
          g.globalAlpha = fade * (core ? 0.75 : 0.6);
          g.fillStyle = core ? vlin(g, 0, by, 0, by - h, [[0, 'rgba(255,250,220,.95)'], [0.45, 'rgba(255,214,120,.7)'], [1, 'rgba(255,150,40,0)']]) : vlin(g, 0, by, 0, by - h, [[0, 'rgba(255,200,90,.85)'], [0.35, 'rgba(250,130,40,.6)'], [0.75, 'rgba(200,60,20,.3)'], [1, 'rgba(150,30,10,0)']]);
          g.beginPath(); g.moveTo(bx - w, by); g.bezierCurveTo(bx - w * 1.1, by - h * 0.45, bx + sw * 0.4 - w * 0.5, by - h * 0.7, bx + sw, by - h); g.bezierCurveTo(bx + sw * 0.4 + w * 0.5, by - h * 0.7, bx + w * 1.1, by - h * 0.45, bx + w, by); g.fill();
        }
        // sparks fly up from the logs
        L.acc = (L.acc || 0) + dt * (1.5 + 9 * amt); while (L.acc >= 1 && L.sp.length < 40) { L.acc -= 1; L.sp.push({x: b.cx + (R() - 0.5) * b.w * 0.5, y: b.by - 20 * v, vy: -(40 + 70 * R()) * v, ph: R() * 9, t: 0, life: 0.8 + 1.6 * R(), s: (1 + 1.4 * R()) * v}); } if (L.acc > 1) L.acc = 1;
        const sp = vdot('255,170,70');
        for (let i = L.sp.length - 1; i >= 0; i--) { const p = L.sp[i]; p.t += dt; if (p.t > p.life) { L.sp.splice(i, 1); continue; } p.y += p.vy * dt; p.x += Math.sin(now * 5 + p.ph) * 18 * v * dt; g.globalAlpha = fade * (1 - p.t / p.life) * (0.6 + 0.4 * Math.sin(now * 20 + p.ph)); g.drawImage(sp, p.x - p.s * 2, p.y - p.s * 2, p.s * 4, p.s * 4); }
        g.restore(); g.save();
        for (const [x, y] of L.cand) { const u = L.v, s = 1 + 0.12 * noise(now * 6 + x, 2), hh = 13 * u * s, sw = noise(now * 3 + x, 5) * 1.4 * u; g.globalCompositeOperation = 'lighter'; g.globalAlpha = fade * 0.35; g.drawImage(vdot('255,190,110'), x - 40 * u, y - 34 * u - 44 * u, 80 * u, 80 * u);
          g.globalAlpha = fade * 0.9; g.fillStyle = vlin(g, 0, y - 34 * u, 0, y - 34 * u - hh, [[0, 'rgba(255,240,200,.95)'], [0.6, 'rgba(255,190,90,.8)'], [1, 'rgba(255,140,40,0)']]); g.beginPath(); g.moveTo(x - 2.4 * u, y - 35 * u); g.quadraticCurveTo(x - 2.6 * u, y - 34 * u - hh * 0.5, x + sw, y - 34 * u - hh); g.quadraticCurveTo(x + 2.6 * u, y - 34 * u - hh * 0.5, x + 2.4 * u, y - 35 * u); g.fill(); }
        g.restore();
      }
    },
    // high in the mountains, snow falling and blowing in gusts
    snow: {
      build(W, H, u) {
        const L = {}, r = rng(31);
        L.back = vsoft(W, H, 2.6 * u, c => {
          c.fillStyle = vlin(c, 0, 0, 0, H, [[0, '#7d9cc2'], [0.38, '#b4c7dc'], [0.6, '#e2e9f1'], [1, '#eef2f6']]); c.fillRect(0, 0, W, H);
          vblob(c, W * 0.75, H * 0.18, Math.max(W, H) * 0.35, '255,250,236', 0.35); drawClouds(c, cloudLayers(H, H * 0.02, H * 0.3, 21, 0.54, [248, 250, 252], [150, 162, 186]), W);
          const ridge = (y0, amp, n, lit, shade, seed) => { const rq = rng(seed); let pts = []; for (let i = 0; i <= n; i++) pts.push([W * (i / n) + (rq() - 0.5) * W / n * 0.6, y0 - (i % 2 ? amp * (0.55 + rq() * 0.5) : amp * rq() * 0.2)]);
            for (let k = 0, d = amp * 0.22; k < 5; k++, d *= 0.55) { const q = []; for (let i = 0; i < pts.length - 1; i++) { q.push(pts[i]); q.push([(pts[i][0] + pts[i + 1][0]) / 2 + (rq() - 0.5) * d * 0.4, (pts[i][1] + pts[i + 1][1]) / 2 + (rq() - 0.5) * d]); } q.push(pts[pts.length - 1]); pts = q; }   // jagged ridgelines
            c.fillStyle = vlin(c, 0, y0 - amp, 0, H * 0.75, [[0, lit[0]], [1, lit[1]]]); c.beginPath(); c.moveTo(-10, H); for (const p of pts) c.lineTo(p[0], p[1]); c.lineTo(W + 10, H); c.fill(); c.save(); c.clip(); c.drawImage(rockTex(seed), (seed % 3) * -20 * u, y0 - amp * 1.1, W + 60 * u, H * 0.75 - y0 + amp * 1.1); c.restore();
            for (let i = 0; i < pts.length - 1; i++) { const p = pts[i], q = pts[i + 1]; if (q[1] <= p[1]) continue; const dn = (H * 0.72 - p[1]) * (0.5 + rq() * 0.5); c.fillStyle = shade; c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.lineTo(q[0] + dn * 0.45, q[1] + dn); c.lineTo(p[0] + dn * 0.3, p[1] + dn * 0.8); c.fill(); }
            c.strokeStyle = 'rgba(70,84,104,.22)'; c.lineWidth = 1.5 * u; for (let i = 0; i < pts.length; i += 3) { const p = pts[i]; if (rq() < 0.5) continue; c.beginPath(); c.moveTo(p[0], p[1] + 4 * u); c.lineTo(p[0] + (rq() - 0.5) * 10 * u, p[1] + (16 + rq() * 30) * u); c.stroke(); } };
          ridge(H * 0.4, H * 0.17, 7, ['#f4f7fb', '#cfdbe8'], 'rgba(120,142,176,.32)', 3);
          c.fillStyle = 'rgba(226,234,242,.55)'; c.fillRect(0, H * 0.42, W, H * 0.2);
          ridge(H * 0.56, H * 0.12, 9, ['#ffffff', '#dfe7f0'], 'rgba(130,152,184,.3)', 8);
          // dark pines below, dusted with snow
          for (let row = 0; row < 3; row++) for (let x = -10 * u; x < W + 10 * u; x += (7 + r() * 9) * u) { const s = (14 + r() * 16 + row * 10) * u, y = H * (0.66 + row * 0.035) + r() * 10 * u, col = row === 2 ? '#24383a' : row ? '#33494c' : '#4d6366';
            c.fillStyle = col; c.beginPath(); c.moveTo(x, y - s * 2.2); c.lineTo(x + s * 0.55, y); c.lineTo(x - s * 0.55, y); c.fill(); c.fillStyle = 'rgba(240,245,250,.75)'; c.beginPath(); c.moveTo(x, y - s * 2.2); c.lineTo(x + s * 0.2, y - s * 1.6); c.lineTo(x - s * 0.18, y - s * 1.55); c.fill(); }
          c.fillStyle = vlin(c, 0, H * 0.76, 0, H, [[0, '#e8eef5'], [1, '#c6d2e0']]); c.beginPath(); c.moveTo(0, H * 0.78); c.quadraticCurveTo(W * 0.3, H * 0.74, W * 0.6, H * 0.79); c.quadraticCurveTo(W * 0.85, H * 0.83, W, H * 0.77); c.lineTo(W, H); c.lineTo(0, H); c.fill();
          for (let i = 0; i < 8; i++) vblob(c, r() * W, H * (0.82 + r() * 0.15), (40 + r() * 70) * u, '150,170,200', 0.18); persp(c, noiseImg(256, 256, {cx: 5, cy: 9, oct: 5, seed: 4, map(v) { return v > 0.5 ? [255, 255, 255, (v - 0.5) * 400] : [120, 140, 176, (0.5 - v) * 300]; }}, 'sdrift'), H * 0.76, H, W, 0.6, null, 1.4);
        }, null, {tex: 0.08, grain: 0.02});
        L.f = []; const R = Math.random; for (let i = 0; i < 300; i++) L.f.push({x: R(), y: R(), z: R(), ph: R() * 9});
        L.d = []; for (let i = 0; i < 4; i++) L.d.push({x: R(), y: 0.5 + R() * 0.3, s: 0.3 + R() * 0.3});
        return L;
      },
      draw(L, now, dt, amt, fade, u, W, H) {
        const gust = Math.max(0, Math.sin(now * 0.21) + 0.6 * Math.sin(now * 0.53 + 1)) * (0.4 + amt), wind = (10 + 50 * amt) * u + gust * 90 * u, n = Math.round(60 + 240 * amt), d = vdot('255,255,255');
        for (const s of L.d) { s.x += (wind / W) * dt * 0.8; if (s.x > 1.4) { s.x = -0.4; s.y = 0.5 + Math.random() * 0.3; } g.globalAlpha = fade * clamp(gust * 0.35, 0, 0.4); g.drawImage(d, s.x * W - s.s * W, s.y * H - s.s * W * 0.25, s.s * W * 2, s.s * W * 0.5); }
        for (let i = 0; i < n; i++) { const f = L.f[i], z = f.z, vy = (18 + 60 * z) * u * (0.8 + 0.5 * amt), sz = (0.8 + 3.4 * z * z) * u * 1.4;
          f.y += vy * dt / H; f.x += (wind * (0.35 + z) + Math.sin(now * 1.3 + f.ph) * 14 * u * (0.3 + z)) * dt / W;
          if (f.y > 1.03) { f.y = -0.03; f.x = Math.random() * 1.4 - 0.4; } if (f.x > 1.05) f.x -= 1.1; else if (f.x < -0.05) f.x += 1.1;
          g.globalAlpha = fade * (z > 0.8 ? 0.55 : 0.85); g.drawImage(d, f.x * W - sz, f.y * H - sz, sz * 2, sz * 2); }
      }
    },
    // deep in a summer wood: sunbeams, drifting motes, leaves coming down
    forest: {
      build(W, H, u) {
        const L = {}, r = rng(41);
        L.back = vsoft(W, H, 3 * u, c => {
          c.fillStyle = vlin(c, 0, 0, 0, H, [[0, '#d6e4b4'], [0.35, '#8fae6a'], [0.7, '#56763e'], [1, '#33482a']]); c.fillRect(0, 0, W, H);
          L.bk = []; for (let i = 0; i < 60; i++) { const x = r() * W, y = r() * H * 0.55, lt = r() < 0.4; if (lt) { vblob(c, x, y, (20 + r() * 40) * u, '240,248,200', 0.45); if (r() < 0.6) L.bk.push([x, y, (4 + r() * 9) * u, '250,252,220', 0.16 + r() * 0.2]); } else leafCluster(c, x, y, (22 + r() * 40) * u, r() < 0.5 ? [70, 110, 50] : [40, 74, 36], r); }
          const tr = []; for (let i = 0; i < 11; i++) tr.push({x: r() * W, d: r()}); tr.sort((a, b) => a.d - b.d);
          for (const t of tr) { const w = (8 + 34 * t.d * t.d) * u, col = mixc([150, 160, 140], [56, 44, 34], t.d); trunk(c, t.x, w, 0, H * (0.8 + t.d * 0.15), col, r);
            for (let k = 0; k < 4; k++) leafCluster(c, t.x + (r() - 0.5) * w * 2, r() * H * 0.4, (20 + r() * 34) * u * (0.5 + t.d), mixc([60, 100, 44], [150, 160, 140], 1 - t.d), r); }
          c.fillStyle = vlin(c, 0, H * 0.78, 0, H, [[0, '#5a7a3e'], [1, '#2e4022']]); c.fillRect(0, H * 0.8, W, H * 0.2); persp(c, mossTex(2), H * 0.8, H, W, 0.7, null, 1.4);
          for (let i = 0; i < 26; i++) { const x = r() * W, y = H * (0.82 + r() * 0.2), s = (24 + r() * 40) * u; c.strokeStyle = r() < 0.5 ? 'rgba(70,110,50,.85)' : 'rgba(46,80,36,.9)'; c.lineWidth = 3 * u;
            for (let k = 0; k < 7; k++) { const a = -Math.PI / 2 + (k - 3) * 0.32 + (r() - 0.5) * 0.2; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * s * 0.6, y + Math.sin(a) * s * 0.6 - 6 * u, x + Math.cos(a) * s, y + Math.sin(a) * s * 0.7 + 8 * u); c.stroke(); } }
          for (let i = 0; i < 10; i++) vblob(c, r() * W, H * (0.82 + r() * 0.1), (16 + r() * 30) * u, '230,240,170', 0.3);
          for (let i = 0; i < 18; i++) leafCluster(c, r() * W, H * (0.86 + r() * 0.14), (14 + r() * 20) * u, r() < 0.5 ? [60, 96, 44] : [40, 70, 34], r);
        }, c => vbok(c, L.bk));
        const R = Math.random; L.lv = []; for (let i = 0; i < 28; i++) L.lv.push({x: R(), y: R(), rot: R() * 7, sp: 1 + R() * 3, ph: R() * 9, c: ['112,150,60', '170,170,70', '190,130,50', '140,90,40'][i % 4], s: 0.8 + R() * 0.7, z: R()});
        L.m = []; for (let i = 0; i < 36; i++) L.m.push({x: R(), y: R(), ph: R() * 9});
        return L;
      },
      draw(L, now, dt, amt, fade, u, W, H) {
        g.save(); g.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 4; i++) { const x = W * (0.12 + i * 0.24), a = (0.05 + 0.04 * Math.sin(now * 0.31 + i * 1.7)) * fade, w0 = 20 * u, w1 = 70 * u, sk = H * 0.4;
          g.globalAlpha = 1; g.fillStyle = vlin(g, 0, 0, 0, H, [[0, 'rgba(255,250,210,' + a.toFixed(3) + ')'], [1, 'rgba(255,250,210,0)']]); g.beginPath(); g.moveTo(x - w0, 0); g.lineTo(x + w0, 0); g.lineTo(x + sk + w1, H); g.lineTo(x + sk - w1, H); g.fill(); }
        const d = vdot('255,250,220');
        for (const m of L.m) { m.y -= 0.004 * dt; m.x += 0.003 * Math.sin(now * 0.4 + m.ph) * dt; if (m.y < 0) m.y = 1; g.globalAlpha = fade * (0.25 + 0.25 * Math.sin(now * 1.7 + m.ph)); const s = 1.6 * u; g.drawImage(d, m.x * W - s, m.y * H - s, 2 * s, 2 * s); }
        g.restore();
        const n = Math.round(4 + 22 * amt), wind = (8 + 30 * amt) * u * (0.6 + 0.4 * Math.sin(now * 0.27));
        for (let i = 0; i < n; i++) { const l = L.lv[i], s = (3 + 5 * l.z) * u * l.s;
          l.y += (16 + 22 * l.z) * u * dt / H; l.x += (wind + Math.sin(now * 1.4 + l.ph) * 26 * u) * dt / W; l.rot += l.sp * dt;
          if (l.y > 1.05) { l.y = -0.05; l.x = Math.random() * 1.2 - 0.2; } if (l.x > 1.05) l.x = -0.05;
          g.save(); g.translate(l.x * W, l.y * H); g.rotate(Math.sin(now * 1.4 + l.ph) * 0.9); g.scale(Math.cos(l.rot), 1); g.globalAlpha = fade * 0.9; g.fillStyle = 'rgb(' + l.c + ')'; g.beginPath(); g.ellipse(0, 0, s * 0.55, s, 0, 0, 7); g.fill(); g.restore(); }
      }
    },
    // dusk in the dunes: a low sun, the air shimmering in the heat, sand on the wind, a tumbleweed now and then
    desert: {
      build(W, H, u) {
        const L = {}, r = rng(51), hz = H * 0.62; L.hz = hz;
        L.back = vsoft(W, H, 1.4 * u, c => {
          c.fillStyle = vlin(c, 0, 0, 0, hz, [[0, '#26386a'], [0.4, '#6a6896'], [0.75, '#e2906a'], [1, '#f8cc8c']]); c.fillRect(0, 0, W, H);
          vblob(c, W * 0.26, hz - 30 * u, Math.max(W, H) * 0.5, '255,190,120', 0.5); vblob(c, W * 0.26, hz - 30 * u, 60 * u, '255,236,190', 0.9);
          c.fillStyle = '#fff0cc'; c.beginPath(); c.arc(W * 0.26, hz - 30 * u, 16 * u, 0, 7); c.fill(); drawClouds(c, cloudLayers(H, H * 0.05, hz - 60 * u, 9, 0.56, [255, 196, 168], [104, 74, 116]), W);
          for (let i = 0; i < 4; i++) { c.fillStyle = 'rgba(250,200,170,.25)'; c.fillRect(0, hz * (0.55 + i * 0.08), W, 3 * u); }
          c.fillStyle = '#9a6462'; c.beginPath(); c.moveTo(0, hz); for (const [x0, w, h] of [[0.02, 0.18, 40], [0.5, 0.14, 58], [0.66, 0.08, 34], [0.86, 0.2, 48]]) { c.lineTo(W * x0, hz); c.lineTo(W * x0 + 14 * u, hz - h * u * 0.55); c.lineTo(W * x0 + 20 * u, hz - h * u); c.lineTo(W * (x0 + w) - 24 * u, hz - h * u); c.lineTo(W * (x0 + w) - 16 * u, hz - h * u * 0.6); c.lineTo(W * (x0 + w), hz); } c.lineTo(W, hz); c.lineTo(W, hz + 4 * u); c.lineTo(0, hz + 4 * u); c.fill();
          c.fillStyle = 'rgba(248,200,150,.35)'; c.fillRect(0, hz - 40 * u, W, 44 * u);
          const dune = (y, amp, ph, lit, shade) => { c.fillStyle = vlin(c, 0, y - amp, 0, H, [[0, lit], [1, shade]]); c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 6 * u) c.lineTo(x, y - amp * (0.5 + 0.5 * Math.sin(x / W * 5 + ph)) * (0.6 + 0.4 * Math.sin(x / W * 2.3 + ph * 2))); c.lineTo(W, H); c.fill();
            c.strokeStyle = 'rgba(255,230,190,.5)'; c.lineWidth = 2 * u; c.beginPath(); for (let x = 0; x <= W; x += 6 * u) { const yy = y - amp * (0.5 + 0.5 * Math.sin(x / W * 5 + ph)) * (0.6 + 0.4 * Math.sin(x / W * 2.3 + ph * 2)); x ? c.lineTo(x, yy) : c.moveTo(x, yy); } c.stroke(); };
          dune(hz + 18 * u, 16 * u, 1, '#e0a070', '#b8744c'); dune(hz + 70 * u, 30 * u, 3, '#d89460', '#a6603c'); dune(H * 0.94, 50 * u, 5, '#c98250', '#8a4a2c'); persp(c, rippleTex(4), hz + 6 * u, H, W, 0.45, null, 1.7); tiled(c, speckle(5, [255, 214, 170], 380), 0, hz, W, H - hz, 50 * u, 0.6);
          const cactus = (x, y, s) => { c.fillStyle = '#3c4430'; c.lineCap = 'round'; c.strokeStyle = '#3c4430'; c.lineWidth = 14 * s * u; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 110 * s * u); c.stroke(); c.lineWidth = 9 * s * u;
            c.beginPath(); c.moveTo(x, y - 46 * s * u); c.lineTo(x - 26 * s * u, y - 46 * s * u); c.lineTo(x - 26 * s * u, y - 82 * s * u); c.stroke(); c.beginPath(); c.moveTo(x, y - 60 * s * u); c.lineTo(x + 24 * s * u, y - 60 * s * u); c.lineTo(x + 24 * s * u, y - 92 * s * u); c.stroke();
            c.strokeStyle = 'rgba(255,170,110,.35)'; c.lineWidth = 3 * s * u; c.beginPath(); c.moveTo(x - 4 * s * u, y); c.lineTo(x - 4 * s * u, y - 108 * s * u); c.stroke(); };
          cactus(W * 0.84, H * 0.97, 1.3); cactus(W * 0.1, hz + 40 * u, 0.45);
        }, null, {tex: 0.08, grain: 0.02});
        const R = Math.random; L.st = []; for (let i = 0; i < 40; i++) L.st.push({x: R(), y: R() * 0.32, ph: R() * 9, s: 0.5 + R()});
        L.sd = []; for (let i = 0; i < 50; i++) L.sd.push({x: R(), y: 0.7 + R() * 0.3, l: 10 + R() * 40, v: 0.6 + R()});
        L.tw = null; L.next = performance.now() / 1000 + 6;
        const t = vmk(64, 64), c = t.getContext('2d'); c.strokeStyle = 'rgba(120,84,52,.9)'; c.lineWidth = 1.6; for (let i = 0; i < 40; i++) { const a = R() * 7, b = a + 1 + R() * 2.5, rad = 10 + R() * 20; c.beginPath(); c.arc(32 + (R() - 0.5) * 8, 32 + (R() - 0.5) * 8, rad, a, b); c.stroke(); } L.twS = t;
        return L;
      },
      draw(L, now, dt, amt, fade, u, W, H) {
        const d = vdot('255,250,235'), hz = L.hz;
        for (const s of L.st) { g.globalAlpha = fade * (0.35 + 0.35 * Math.sin(now * 2.1 * s.s + s.ph)) * (1 - s.y * 2.4); const z = 1.6 * u * s.s; g.drawImage(d, s.x * W - z, s.y * H - z, 2 * z, 2 * z); }
        // the heat makes the horizon waver: slices of the picture redrawn a little to the side
        const B = L.back, sy0 = (hz - 36 * u) / H, sy1 = (hz + 26 * u) / H, N = 22; g.globalAlpha = fade;
        for (let i = 0; i < N; i++) { const a = sy0 + (sy1 - sy0) * i / N, b = sy0 + (sy1 - sy0) * (i + 1) / N, dx = Math.sin(a * 220 + now * 3.2) * (0.8 + 1.2 * amt) * u; g.drawImage(B, 0, a * B.height, B.width, (b - a) * B.height + 1, dx, a * H, W, (b - a) * H + 1); }
        const wind = (0.04 + 0.18 * amt) * (0.6 + 0.4 * Math.sin(now * 0.4)); g.strokeStyle = 'rgba(250,214,170,.35)'; g.lineWidth = 1.2 * u; g.beginPath();
        const n = Math.round(6 + 44 * amt); for (let i = 0; i < n; i++) { const s = L.sd[i]; s.x += wind * s.v * dt; if (s.x > 1.1) { s.x = -0.1; s.y = 0.7 + Math.random() * 0.3; } const x = s.x * W, y = s.y * H + Math.sin(now + i) * 2 * u; g.moveTo(x, y); g.lineTo(x - s.l * u * (0.5 + amt), y + 0.6 * u); }
        g.globalAlpha = fade * (0.3 + 0.7 * amt); g.stroke();
        if (!L.tw && now > L.next) L.tw = {x: -0.15, t: 0, rot: 0, s: (26 + Math.random() * 14) * u, y: H * (0.84 + Math.random() * 0.08)};
        if (L.tw) { const t = L.tw, v = (0.06 + 0.1 * amt); t.x += v * dt; t.t += dt; t.rot += v * W * dt / t.s; const hop = Math.abs(Math.sin(t.t * 2.6)) * 18 * u;
          g.save(); g.globalAlpha = fade * 0.25; g.fillStyle = '#5a2c18'; g.beginPath(); g.ellipse(t.x * W, t.y + t.s * 0.45, t.s * 0.5, t.s * 0.08, 0, 0, 7); g.fill(); g.globalAlpha = fade;
          g.translate(t.x * W, t.y - hop); g.rotate(t.rot); g.drawImage(L.twS, -t.s / 2, -t.s / 2, t.s, t.s); g.restore();
          if (t.x > 1.15) { L.tw = null; L.next = now + (30 - 20 * amt) * (0.6 + Math.random() * 0.8); } }
      }
    },
    // inside a jungle: huge leaves, hanging vines, light falling through, mist, a big blue butterfly now and then
    jungle: {
      build(W, H, u) {
        const L = {}, r = rng(61);
        L.back = vsoft(W, H, 3.2 * u, c => {
          c.fillStyle = vlin(c, 0, 0, 0, H, [[0, '#4e7a3e'], [0.45, '#2c5a32'], [1, '#0f2a1a']]); c.fillRect(0, 0, W, H);
          vblob(c, W * 0.62, H * 0.04, Math.max(W, H) * 0.32, '226,244,170', 0.75); vblob(c, W * 0.3, H * 0.12, 90 * u, '200,236,150', 0.5);
          for (let i = 0; i < 12; i++) { const x = r() * W, w = (6 + r() * 24) * u; trunk(c, x, w, 0, H, r() < 0.5 ? [58, 74, 48] : [42, 54, 38], r); }
          for (let i = 0; i < 30; i++) leafCluster(c, r() * W, r() * H, (24 + r() * 40) * u, r() < 0.5 ? [50, 100, 50] : [34, 76, 40], r);
          const leaf = (x, y, len, wid, rot, col) => { c.save(); c.translate(x, y); c.rotate(rot); c.fillStyle = col; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(len * 0.25, -wid, len * 0.7, -wid * 0.9, len, 0); c.bezierCurveTo(len * 0.7, wid * 0.9, len * 0.25, wid, 0, 0); c.fill(); c.strokeStyle = 'rgba(10,30,10,.35)'; c.lineWidth = 2 * u; c.beginPath(); c.moveTo(0, 0); c.lineTo(len, 0); c.stroke(); c.restore(); };
          const cols = ['#3f7a3a', '#2f6a34', '#5a9446', '#24502a', '#6aa050'];
          for (let i = 0; i < 70; i++) { const y = r() * H, dk = y / H; leaf(r() * W, y, (40 + r() * 90) * u, (12 + r() * 26) * u, r() * 7, css(mixc(hex(cols[i % 5]), [8, 24, 12], dk * 0.5))); }
          for (let i = 0; i < 8; i++) { c.strokeStyle = 'rgba(40,60,30,.8)'; c.lineWidth = (2 + r() * 3) * u; const x = r() * W; c.beginPath(); c.moveTo(x, 0); c.bezierCurveTo(x + (r() - 0.5) * 80 * u, H * 0.3, x + (r() - 0.5) * 80 * u, H * 0.5, x + (r() - 0.5) * 40 * u, H * (0.5 + r() * 0.4)); c.stroke(); }
          L.bk = []; for (let i = 0; i < 22; i++) L.bk.push([r() * W, r() * H * 0.6, (4 + r() * 10) * u, '236,252,200', 0.14 + r() * 0.22]);
          c.fillStyle = vlin(c, 0, H * 0.75, 0, H, [[0, 'rgba(10,30,16,0)'], [1, 'rgba(8,22,12,.7)']]); c.fillRect(0, H * 0.75, W, H * 0.25);
        }, c => vbok(c, L.bk));
        const R = Math.random, s = Math.min(W, H);
        L.edge = [[0, H * 0.18, 0.25, leafSprite(s * 0.55, s * 0.12, [36, 84, 40], [10, 30, 12], 3 * u)], [W, H * 0.62, Math.PI + 0.35, leafSprite(s * 0.6, s * 0.13, [28, 70, 34], [8, 24, 10], 3 * u)], [0, H * 0.86, -0.45, leafSprite(s * 0.5, s * 0.11, [44, 92, 44], [10, 30, 12], 3 * u)], [W, H * 0.06, Math.PI - 0.5, leafSprite(s * 0.45, s * 0.1, [30, 74, 36], [8, 24, 10], 3 * u)]].map(e => ({x: e[0], y: e[1], a: e[2], sp: e[3], ph: R() * 9}));
        L.vn = [0.15, 0.4, 0.78, 0.92].map(x => ({x, l: 0.3 + R() * 0.35, ph: R() * 9}));
        L.mist = []; for (let i = 0; i < 4; i++) L.mist.push({x: R(), y: 0.55 + R() * 0.35, s: 0.35 + R() * 0.3});
        L.m = []; for (let i = 0; i < 24; i++) L.m.push({x: R(), y: R(), ph: R() * 9});
        L.bf = null; L.next = performance.now() / 1000 + 8;
        return L;
      },
      draw(L, now, dt, amt, fade, u, W, H) {
        g.save(); g.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 3; i++) { const x = W * (0.5 + i * 0.12), a = (0.045 + 0.035 * Math.sin(now * 0.27 + i * 2.1)) * fade, w0 = 14 * u, w1 = 60 * u;
          g.fillStyle = vlin(g, 0, 0, 0, H, [[0, 'rgba(240,255,200,' + a.toFixed(3) + ')'], [1, 'rgba(240,255,200,0)']]); g.beginPath(); g.moveTo(x - w0, 0); g.lineTo(x + w0, 0); g.lineTo(x - H * 0.25 + w1, H); g.lineTo(x - H * 0.25 - w1, H); g.fill(); }
        const d = vdot('240,255,210'); for (const m of L.m) { m.y -= 0.006 * dt; m.x += 0.004 * Math.sin(now * 0.5 + m.ph) * dt; if (m.y < 0) m.y = 1; g.globalAlpha = fade * (0.2 + 0.2 * Math.sin(now * 1.3 + m.ph)); const s = 1.5 * u; g.drawImage(d, m.x * W - s, m.y * H - s, 2 * s, 2 * s); }
        g.restore();
        const w = vdot('210,230,214'); for (const m of L.mist) { m.x += 0.008 * dt; if (m.x > 1.4) m.x = -0.4; g.globalAlpha = fade * 0.16; g.drawImage(w, (m.x - m.s) * W, m.y * H - m.s * W * 0.3, m.s * W * 2, m.s * W * 0.6); }
        const sway = 0.03 + 0.07 * amt;
        g.globalAlpha = fade; g.strokeStyle = 'rgba(30,48,24,.9)'; g.lineWidth = 2.6 * u;
        for (const v of L.vn) { const sw = Math.sin(now * 0.6 + v.ph) * (20 + 40 * amt) * u, x = v.x * W, l = v.l * H; g.beginPath(); g.moveTo(x, -5); g.bezierCurveTo(x + sw * 0.2, l * 0.4, x + sw * 0.7, l * 0.75, x + sw, l); g.stroke(); g.fillStyle = 'rgba(46,80,34,.9)'; for (let k = 1; k < 6; k++) { const t = k / 6, lx = x + sw * t * t, ly = l * t; g.beginPath(); g.ellipse(lx + 4 * u, ly, 5 * u, 2.4 * u, 0.5, 0, 7); g.fill(); } }
        for (const e of L.edge) { const a = e.a + Math.sin(now * 0.7 + e.ph) * sway + Math.sin(now * 1.9 + e.ph) * sway * 0.3; g.save(); g.translate(e.x, e.y); g.rotate(a); g.drawImage(e.sp.s, -e.sp.ox, -e.sp.oy); g.restore(); }
        if (!L.bf && now > L.next) { const dir = Math.random() < 0.5 ? 1 : -1; L.bf = {x: dir > 0 ? -0.1 : 1.1, y: 0.25 + Math.random() * 0.4, dir, t: 0, ph: Math.random() * 9}; }
        if (L.bf) { const b = L.bf, s = 14 * u; b.t += dt; b.x += b.dir * 0.07 * dt; const y = (b.y + 0.06 * Math.sin(b.t * 0.9 + b.ph)) * H + Math.sin(b.t * 7) * 5 * u, fl = Math.abs(Math.sin(b.t * 11)) * 0.85 + 0.15;
          g.save(); g.translate(b.x * W, y); g.scale(b.dir, 1); g.rotate(-0.2);
          for (const sd of [-1, 1]) { g.save(); g.scale(sd * fl, 1); g.fillStyle = vlin(g, 0, 0, s, 0, [[0, '#2a5cd8'], [0.7, '#4a9cff'], [1, '#101830']]); g.beginPath(); g.ellipse(s * 0.55, -s * 0.25, s * 0.6, s * 0.45, -0.4, 0, 7); g.fill(); g.beginPath(); g.ellipse(s * 0.4, s * 0.3, s * 0.42, s * 0.35, 0.5, 0, 7); g.fill(); g.restore(); }
          g.fillStyle = '#1a1410'; g.fillRect(-1 * u, -s * 0.4, 2 * u, s * 0.9); g.restore();
          if (b.x < -0.15 || b.x > 1.15) { L.bf = null; L.next = now + 18 + Math.random() * 25; } }
      }
    },
    // inside a wooden treehouse: plank walls, an open window full of leaves, a lantern, sunlight dappling the boards
    treehouse: {
      build(W, H, u) {
        const L = {}, r = rng(81), wx = W * 0.5, wy = H * 0.26, ww = Math.min(W * 0.9, 300 * u), wh = Math.min(H * 0.34, 220 * u); L.win = {x: wx - ww / 2, y: wy - wh / 2, w: ww, h: wh};
        L.back = vsoft(W, H, 2.2 * u, c => {
          for (let y = 0; y < H; y += 22 * u) { const n = Math.round(r() * 22); c.fillStyle = 'rgb(' + (120 + n) + ',' + (82 + n) + ',' + (52 + n * 0.6) + ')'; c.fillRect(0, y, W, 22 * u); c.fillStyle = 'rgba(40,24,14,.5)'; c.fillRect(0, y + 20.5 * u, W, 1.5 * u);
            for (let x = r() * 200 * u; x < W; x += (120 + r() * 160) * u) { c.fillStyle = 'rgba(40,24,14,.45)'; c.fillRect(x, y, 1.5 * u, 22 * u); } for (let k = 0; k < 3; k++) { c.fillStyle = 'rgba(60,36,20,.12)'; c.fillRect(r() * W, y + r() * 18 * u, (40 + r() * 120) * u, 1 * u); } }
          tiled(c, grainTex(5), 0, 0, W, H, 22 * u, 0.85); const b = L.win; c.fillStyle = vlin(c, 0, b.y, 0, b.y + b.h, [[0, '#cfe6f2'], [0.5, '#a6cf8a'], [1, '#5f8f48']]); c.fillRect(b.x, b.y, b.w, b.h);
          for (let i = 0; i < 30; i++) leafCluster(c, b.x + r() * b.w, b.y + r() * b.h, (14 + r() * 26) * u, r() < 0.5 ? [70, 120, 50] : [110, 158, 72], r); L.bk = []; for (let i = 0; i < 10; i++) L.bk.push([b.x + r() * b.w, b.y + r() * b.h * 0.6, (3 + r() * 7) * u, '250,252,230', 0.2 + r() * 0.2]);
          c.strokeStyle = '#5a3a20'; c.lineWidth = 12 * u; c.strokeRect(b.x, b.y, b.w, b.h); c.fillStyle = '#6e4826'; c.fillRect(b.x - 16 * u, b.y + b.h, b.w + 32 * u, 12 * u);
          c.fillStyle = 'rgba(30,18,10,.3)'; c.fillRect(0, H * 0.86, W, H * 0.14);
          for (let i = 0; i < 3; i++) { c.fillStyle = '#4a2e18'; c.fillRect(W * (0.08 + i * 0.42) - 6 * u, 0, 12 * u, H); }
          const gr = c.createRadialGradient(W / 2, H * 0.4, Math.min(W, H) * 0.3, W / 2, H * 0.4, Math.max(W, H) * 0.85); gr.addColorStop(0, 'rgba(20,10,4,0)'); gr.addColorStop(1, 'rgba(20,10,4,.5)'); c.fillStyle = gr; c.fillRect(0, 0, W, H);
        }, c => vbok(c, L.bk));
        const R = Math.random; L.lf = []; for (let i = 0; i < 16; i++) L.lf.push({x: R(), y: R(), s: 0.5 + R(), ph: R() * 9, c: R() < 0.5 ? '64,112,44' : '104,150,64'});
        L.dp = []; for (let i = 0; i < 14; i++) L.dp.push({x: R(), y: 0.45 + R() * 0.5, s: 0.5 + R(), ph: R() * 9});
        return L;
      },
      draw(L, now, dt, amt, fade, u, W, H) {
        const b = L.win, sw = 0.3 + amt;
        g.save(); g.beginPath(); g.rect(b.x + 6 * u, b.y + 6 * u, b.w - 12 * u, b.h - 12 * u); g.clip();
        for (const l of L.lf) { const x = b.x + l.x * b.w + Math.sin(now * 0.9 + l.ph) * 8 * u * sw, y = b.y + l.y * b.h + Math.sin(now * 1.3 + l.ph) * 3 * u * sw; g.globalAlpha = fade * 0.75; g.drawImage(vdot(l.c), x - 26 * u * l.s, y - 18 * u * l.s, 52 * u * l.s, 36 * u * l.s); }
        g.restore(); g.save(); g.globalCompositeOperation = 'lighter';
        for (const d of L.dp) { const a = 0.06 + 0.06 * Math.sin(now * (0.8 + d.s) + d.ph) * sw; if (a <= 0) continue; g.globalAlpha = fade * a; const s = 40 * u * d.s; g.drawImage(vdot('255,236,170'), d.x * W - s + Math.sin(now * 0.7 + d.ph) * 10 * u * sw, d.y * H - s * 0.6, 2 * s, 1.2 * s); }
        const lx = W * 0.86 + Math.sin(now * 0.9) * 4 * u * sw, ly = H * 0.12; g.globalAlpha = fade * (0.35 + 0.05 * noise(now * 5, 2)); g.drawImage(vdot('255,190,100'), lx - 70 * u, ly - 70 * u, 140 * u, 140 * u);
        g.restore(); g.save(); g.globalAlpha = fade; g.strokeStyle = '#2a1a10'; g.lineWidth = 1.5 * u; g.beginPath(); g.moveTo(W * 0.86, 0); g.lineTo(lx, ly - 14 * u); g.stroke();
        g.fillStyle = '#2a1e16'; g.fillRect(lx - 9 * u, ly - 14 * u, 18 * u, 4 * u); g.fillStyle = 'rgba(255,210,130,.95)'; g.fillRect(lx - 7 * u, ly - 10 * u, 14 * u, 18 * u); g.fillStyle = '#2a1e16'; g.fillRect(lx - 9 * u, ly + 8 * u, 18 * u, 4 * u); g.restore();
      }
    },
    // a bright beach seen from the dunes: the sea rolling in, palms in the breeze, gulls far off, glitter on the water
    beach: {
      build(W, H, u) {
        const L = {}, r = rng(91), hz = H * 0.46; L.hz = hz; L.ck = cloudLayers(H, H * 0.03, hz - 6 * u, 3, 0.5, [255, 255, 255], [168, 186, 210]);
        L.back = vsoft(W, H, 1.8 * u, c => {
          c.fillStyle = vlin(c, 0, 0, 0, hz, [[0, '#4a9ad8'], [0.7, '#9ccbe8'], [1, '#d8ecf4']]); c.fillRect(0, 0, W, hz + 2);
          c.fillStyle = vlin(c, 0, hz, 0, H * 0.7, [[0, '#2c7aa8'], [0.6, '#3aa0b8'], [1, '#6cc6c4']]); c.fillRect(0, hz, W, H * 0.3); persp(c, waterTex(5, [236, 250, 255], [10, 54, 90]), hz, H * 0.7, W, 0.75);
          c.fillStyle = vlin(c, 0, H * 0.68, 0, H, [[0, '#e8d6ac'], [1, '#d4b884']]); c.beginPath(); c.moveTo(0, H * 0.7); for (let x = 0; x <= W; x += 10 * u) c.lineTo(x, H * 0.69 + Math.sin(x / W * 6) * 6 * u); c.lineTo(W, H); c.lineTo(0, H); c.fill();
          c.fillStyle = 'rgba(170,140,90,.25)'; c.fillRect(0, H * 0.7, W, 6 * u); tiled(c, speckle(2, [250, 236, 206], 500), 0, H * 0.69, W, H * 0.31, 60 * u, 0.7); persp(c, rippleTex(6), H * 0.7, H, W, 0.35, null, 1.5);
          for (let i = 0; i < 30; i++) vblob(c, r() * W, H * (0.75 + r() * 0.25), (10 + r() * 30) * u, '180,150,100', 0.25);
          for (let i = 0; i < 10; i++) { const x = r() * W, y = H * (0.86 + r() * 0.12); c.strokeStyle = 'rgba(110,130,70,.8)'; c.lineWidth = 2 * u; for (let k = 0; k < 6; k++) { c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + (k - 2.5) * 6 * u, y - 16 * u, x + (k - 2.5) * 12 * u, y - 26 * u); c.stroke(); } }
          for (const [x, h] of [[W * 0.06, H * 0.55], [W * 0.95, H * 0.62]]) { c.strokeStyle = '#7a5a3a'; c.lineWidth = 10 * u; c.beginPath(); c.moveTo(x, H); c.quadraticCurveTo(x + (x < W / 2 ? 30 : -30) * u, H - h * 0.5, x + (x < W / 2 ? 20 : -20) * u, H - h); c.stroke(); }
        }, null, {tex: 0.08, grain: 0.02});
        const R = Math.random; L.palm = [[W * 0.06 + 20 * u, H * 0.45], [W * 0.95 - 20 * u, H * 0.38]].map(([x, y]) => ({x, y, ph: R() * 9}));
        L.cl = []; for (let i = 0; i < 6; i++) L.cl.push({x: R(), y: 0.05 + R() * 0.25, s: 0.15 + R() * 0.2});
        L.wv = []; for (let i = 0; i < 6; i++) L.wv.push({t: i / 6});
        L.gl = []; for (let i = 0; i < 40; i++) L.gl.push({x: R(), y: R(), ph: R() * 9});
        L.gu = []; for (let i = 0; i < 3; i++) L.gu.push({x: R(), y: 0.12 + R() * 0.2, v: 0.01 + R() * 0.015, ph: R() * 9});
        return L;
      },
      draw(L, now, dt, amt, fade, u, W, H) { seaLive(L, now, dt, amt, fade, u, W, H, H * 0.69); g.globalAlpha = fade; softly(2.2 * u, () => palms(L, now, amt, 1, u)); }
    },
    // down on the sand at golden hour: waves wash up close and slide back
    shore: {
      build(W, H, u) {
        const L = {}, r = rng(101), hz = H * 0.42; L.hz = hz; L.ck = cloudLayers(H, H * 0.03, hz - 6 * u, 11, 0.52, [255, 222, 196], [150, 118, 150]);
        L.back = vsoft(W, H, 1.8 * u, c => {
          c.fillStyle = vlin(c, 0, 0, 0, hz, [[0, '#5a78b0'], [0.55, '#e8a888'], [1, '#f8d8a4']]); c.fillRect(0, 0, W, hz + 2);
          vblob(c, W * 0.7, hz - 10 * u, Math.max(W, H) * 0.4, '255,210,150', 0.55); c.fillStyle = '#fff0c8'; c.beginPath(); c.arc(W * 0.7, hz - 12 * u, 15 * u, 0, 7); c.fill();
          c.fillStyle = vlin(c, 0, hz, 0, H * 0.62, [[0, '#4a6a90'], [1, '#6a9aa8']]); c.fillRect(0, hz, W, H * 0.22); persp(c, waterTex(7, [255, 222, 180], [30, 40, 70]), hz, H * 0.62, W, 0.8);
          for (let i = 0; i < 30; i++) { c.fillStyle = 'rgba(255,214,160,.4)'; c.fillRect(W * 0.7 + (r() - 0.5) * 80 * u * (1 + i / 15), hz + i * 3 * u, (10 + r() * 30) * u, 1.5 * u); }
          c.fillStyle = vlin(c, 0, H * 0.6, 0, H, [[0, '#b89a78'], [0.3, '#d8b890'], [1, '#e6cca0']]); c.fillRect(0, H * 0.62, W, H * 0.38);
          for (let i = 0; i < 40; i++) vblob(c, r() * W, H * (0.7 + r() * 0.3), (6 + r() * 20) * u, '160,130,96', 0.25); tiled(c, speckle(3, [246, 226, 196], 500), 0, H * 0.62, W, H * 0.38, 60 * u, 0.7); c.fillStyle = vlin(c, 0, H * 0.62, 0, H * 0.72, [[0, 'rgba(255,214,170,.35)'], [1, 'rgba(255,214,170,0)']]); c.fillRect(0, H * 0.62, W, H * 0.1);
          for (let i = 0; i < 7; i++) { const x = r() * W, y = H * (0.82 + r() * 0.14); c.fillStyle = r() < 0.5 ? '#f4e6d6' : '#e8c8b0'; c.beginPath(); c.ellipse(x, y, 5 * u, 3.5 * u, r() * 3, 0, 7); c.fill(); }
        }, null, {tex: 0.08, grain: 0.02});
        const R = Math.random; L.cl = []; for (let i = 0; i < 5; i++) L.cl.push({x: R(), y: 0.05 + R() * 0.22, s: 0.15 + R() * 0.2, warm: 1});
        L.wv = []; for (let i = 0; i < 4; i++) L.wv.push({t: i / 4}); L.gl = []; for (let i = 0; i < 40; i++) L.gl.push({x: R(), y: R(), ph: R() * 9}); L.gu = []; for (let i = 0; i < 2; i++) L.gu.push({x: R(), y: 0.15 + R() * 0.15, v: 0.01 + R() * 0.01, ph: R() * 9});
        return L;
      },
      draw(L, now, dt, amt, fade, u, W, H) {
        seaLive(L, now, dt, amt, fade, u, W, H, H * 0.62);
        const per = 9 - 3 * amt, t = (now % per) / per, reach = Math.sin(Math.PI * Math.min(1, t * 1.6)), y0 = H * 0.62, y = y0 + reach * H * (0.1 + 0.08 * amt);   // the wash comes up the sand and slides back
        g.save(); g.globalAlpha = fade * 0.55; g.fillStyle = vlin(g, 0, y0, 0, y, [[0, 'rgba(110,150,160,.0)'], [1, 'rgba(150,180,180,.6)']]); g.beginPath(); g.moveTo(0, y0); for (let x = 0; x <= W; x += 12 * u) g.lineTo(x, y + Math.sin(x / W * 9 + now * 0.4) * 5 * u); g.lineTo(W, y0); g.fill();
        g.globalAlpha = fade * 0.85 * (t < 0.62 ? 1 : 1 - (t - 0.62) / 0.38); g.strokeStyle = 'rgba(255,252,244,.9)'; g.lineWidth = 3 * u; g.beginPath(); for (let x = 0; x <= W; x += 12 * u) { const yy = y + Math.sin(x / W * 9 + now * 0.4) * 5 * u; x ? g.lineTo(x, yy) : g.moveTo(x, yy); } g.stroke();
        g.globalAlpha = fade * 0.25 * (1 - t); g.fillStyle = 'rgba(120,96,70,1)'; g.fillRect(0, y + 6 * u, W, 10 * u * (1 - t)); g.restore();
      }
    },
    // above the forest: the crowns of the trees below, clouds drifting by, a soft breeze
    treetops: {
      build(W, H, u) {
        const L = {}, r = rng(111); L.ck = cloudLayers(H, H * 0.02, H * 0.5, 13, 0.48, [255, 255, 255], [164, 182, 208]);
        L.back = vsoft(W, H, 2 * u, c => {
          c.fillStyle = vlin(c, 0, 0, 0, H, [[0, '#3c86c8'], [0.5, '#9cc8e4'], [0.62, '#d4e8ec'], [1, '#a8c8a0']]); c.fillRect(0, 0, W, H);
          for (let i = 0; i < 3; i++) { const y = H * (0.52 + i * 0.05); c.fillStyle = ['rgba(120,150,160,.6)', 'rgba(90,124,110,.75)', 'rgba(70,104,80,.85)'][i]; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 8 * u) c.lineTo(x, y - Math.abs(Math.sin(x / W * (4 + i * 2) + i)) * 20 * u); c.lineTo(W, H); c.fill(); }
          for (let row = 0; row < 4; row++) for (let i = 0; i < 18; i++) { const x = r() * W, y = H * (0.66 + row * 0.09) + r() * 10 * u, s = (24 + row * 16 + r() * 20) * u, col = mixc([70, 120, 60], [30, 70, 34], row / 3); vblob(c, x, y, s * 0.8, col.map(Math.round).join(','), 0.7); leafCluster(c, x, y, s, col, r, 28); }
        }, null, {tex: 0.08, grain: 0.02});
        const R = Math.random; L.cl = []; for (let i = 0; i < 7; i++) L.cl.push({x: R(), y: 0.04 + R() * 0.36, s: 0.12 + R() * 0.25});
        L.cr = []; for (let i = 0; i < 10; i++) L.cr.push({x: (i + R() * 0.6) / 10, y: 0.86 + R() * 0.1, s: 0.8 + R() * 0.5, ph: R() * 9});
        L.lv = []; for (let i = 0; i < 10; i++) L.lv.push({x: R(), y: R(), ph: R() * 9, rot: R() * 7});
        return L;
      },
      draw(L, now, dt, amt, fade, u, W, H) {
        clouds(L, dt, fade, W, H, amt);
        const sw = 0.4 + amt;
        for (const t of L.cr) { const x = t.x * W + Math.sin(now * 0.8 + t.ph) * 6 * u * sw, y = t.y * H, s = 70 * u * t.s; g.globalAlpha = fade * 0.95; g.drawImage(vdot('40,84,40'), x - s, y - s * 0.8, 2 * s, 1.6 * s); g.globalAlpha = fade * 0.5; g.drawImage(vdot('130,180,90'), x - s * 0.6 + Math.sin(now * 0.8 + t.ph) * 3 * u, y - s * 0.75, s, s * 0.6); }
        const n = Math.round(2 + 8 * amt); for (let i = 0; i < n; i++) { const l = L.lv[i]; l.x += (0.02 + 0.04 * amt) * dt; l.y += Math.sin(now * 0.9 + l.ph) * 0.02 * dt - 0.005 * dt; l.rot += 3 * dt; if (l.x > 1.05) { l.x = -0.05; l.y = 0.3 + Math.random() * 0.5; }
          g.save(); g.translate(l.x * W, l.y * H); g.rotate(l.rot * 0.3); g.scale(Math.cos(l.rot), 1); g.globalAlpha = fade * 0.85; g.fillStyle = '#6a9a3c'; g.beginPath(); g.ellipse(0, 0, 2.6 * u, 5 * u, 0, 0, 7); g.fill(); g.restore(); }
      }
    },
    // a still lake in the morning: mountains and pines mirrored in it, mist on the water, rings where fish rise, a dragonfly now and then
    lake: {
      build(W, H, u) {
        const L = {}, r = rng(121), hz = H * 0.5; L.hz = hz;
        L.back = vsoft(W, H, 2 * u, c => {
          c.fillStyle = vlin(c, 0, 0, 0, hz, [[0, '#7ea8d0'], [0.7, '#d6e2e8'], [1, '#f0e8d8']]); c.fillRect(0, 0, W, hz); const ck = cloudLayers(H, H * 0.03, hz - 90 * u, 17, 0.52, [255, 252, 246], [160, 172, 192]); drawClouds(c, ck, W);
          const land = cc => { const rq = rng(7); cc.fillStyle = '#8496a4'; cc.beginPath(); cc.moveTo(0, hz); for (let x = 0; x <= W; x += 8 * u) cc.lineTo(x, hz - 40 * u - Math.abs(Math.sin(x / W * 3 + 1)) * 70 * u); cc.lineTo(W, hz); cc.fill();
            for (let x = 0; x < W; x += (5 + rq() * 7) * u) { const s = (16 + rq() * 26) * u; cc.fillStyle = '#2e4a3e'; cc.beginPath(); cc.moveTo(x, hz - s); cc.lineTo(x + s * 0.25, hz); cc.lineTo(x - s * 0.25, hz); cc.fill(); } };
          land(c); c.save(); c.translate(0, 2 * hz); c.scale(1, -1); c.globalAlpha = 0.55; c.fillStyle = vlin(c, 0, 0, 0, hz, [[0, '#7ea8d0'], [1, '#c8d6dc']]); c.fillRect(0, 0, W, hz); drawClouds(c, ck, W); land(c); c.restore();
          c.fillStyle = vlin(c, 0, hz, 0, H, [[0, 'rgba(150,176,190,.35)'], [1, 'rgba(60,90,100,.6)']]); c.fillRect(0, hz, W, H - hz); persp(c, waterTex(8, [240, 248, 252], [30, 50, 60]), hz, H * 0.9, W, 0.55);
          c.fillStyle = vlin(c, 0, H * 0.86, 0, H, [[0, '#4e6a3e'], [1, '#34482a']]); c.beginPath(); c.moveTo(0, H * 0.9); c.quadraticCurveTo(W * 0.5, H * 0.84, W, H * 0.92); c.lineTo(W, H); c.lineTo(0, H); c.fill();
          for (let i = 0; i < 16; i++) { const x = r() * W, y = H * (0.88 + r() * 0.1); c.strokeStyle = 'rgba(80,104,60,.9)'; c.lineWidth = 2 * u; for (let k = 0; k < 5; k++) { c.beginPath(); c.moveTo(x + k * 3 * u, y); c.lineTo(x + k * 3 * u + (k - 2) * 3 * u, y - (20 + r() * 20) * u); c.stroke(); } }
        }, null, {tex: 0.08, grain: 0.02});
        const R = Math.random; L.mist = []; for (let i = 0; i < 5; i++) L.mist.push({x: R(), y: 0.5 + R() * 0.12, s: 0.3 + R() * 0.3});
        L.rg = []; L.df = null; L.next = performance.now() / 1000 + 10; L.gl = []; for (let i = 0; i < 24; i++) L.gl.push({x: R(), y: R(), ph: R() * 9});
        return L;
      },
      draw(L, now, dt, amt, fade, u, W, H) {
        const hz = L.hz, w = vdot('236,240,242'), R = Math.random;
        for (const m of L.mist) { m.x += 0.006 * dt; if (m.x > 1.4) m.x = -0.4; g.globalAlpha = fade * 0.3; g.drawImage(w, (m.x - m.s) * W, m.y * H - m.s * W * 0.12, m.s * W * 2, m.s * W * 0.24); }
        g.save(); g.globalCompositeOperation = 'lighter'; const d = vdot('255,250,230'); for (const p of L.gl) { const a = Math.sin(now * 2.3 + p.ph); if (a < 0.6) continue; g.globalAlpha = fade * (a - 0.6) * (0.5 + amt); const x = p.x * W, y = hz + (0.02 + p.y * 0.3) * H, s = 2 * u; g.drawImage(d, x - s * 3, y - s, s * 6, s * 2); } g.restore();
        if (R() < dt * (0.3 + 0.8 * amt)) L.rg.push({x: R() * W, y: hz + (0.04 + R() * 0.3) * H, t: 0});
        g.strokeStyle = 'rgba(230,240,244,1)'; g.lineWidth = 1.2 * u; for (let i = L.rg.length - 1; i >= 0; i--) { const p = L.rg[i]; p.t += dt; if (p.t > 3) { L.rg.splice(i, 1); continue; } const k = (p.y - hz) / (H - hz) + 0.3; for (let j = 0; j < 2; j++) { const rr0 = (p.t - j * 0.5) * 16 * u * k; if (rr0 <= 0) continue; g.globalAlpha = fade * 0.5 * (1 - p.t / 3); g.beginPath(); g.ellipse(p.x, p.y, rr0, rr0 * 0.25, 0, 0, 7); g.stroke(); } }
        if (!L.df && now > L.next) L.df = {x: -0.05, y: 0.62 + R() * 0.15, t: 0, dir: 1};
        if (L.df) { const f = L.df; f.t += dt; f.x += (f.t % 2 < 1.2 ? 0.12 : 0.01) * dt; const x = f.x * W, y = (f.y + 0.02 * Math.sin(f.t * 2)) * H; g.save(); g.globalAlpha = fade; g.fillStyle = '#2a4a7a'; g.fillRect(x - 9 * u, y - 0.8 * u, 18 * u, 1.6 * u); g.fillStyle = 'rgba(220,235,245,.55)'; const fl = Math.sin(f.t * 60) * 0.5 + 0.5; for (const sd of [-1, 1]) { g.beginPath(); g.ellipse(x + 2 * u, y + sd * 3 * u * (0.5 + fl * 0.5), 6 * u, 1.8 * u, 0, 0, 7); g.fill(); } g.restore(); if (f.x > 1.1) { L.df = null; L.next = now + 15 + R() * 25; } }
      }
    },
    // a misty rainforest with a waterfall, rain coming down through the canopy
    rainforest: {
      build(W, H, u) {
        const L = {}, r = rng(71), wf = {x: W * 0.76, w: Math.max(30 * u, W * 0.1), y: H * 0.1, b: H * 0.66}; L.wf = wf;
        L.back = vsoft(W, H, 2.4 * u, c => {
          c.fillStyle = vlin(c, 0, 0, 0, H, [[0, '#c4d6c4'], [0.4, '#5f8a62'], [1, '#1e3a26']]); c.fillRect(0, 0, W, H);
          c.fillStyle = '#3e5a44'; c.beginPath(); c.moveTo(W * 0.5, H); c.lineTo(W * 0.52, H * 0.3); c.quadraticCurveTo(W * 0.6, H * 0.06, W * 0.8, H * 0.08); c.lineTo(W, H * 0.02); c.lineTo(W, H); c.fill();
          for (let i = 0; i < 34; i++) leafCluster(c, W * (0.52 + r() * 0.48), H * (0.08 + r() * 0.7), (14 + r() * 26) * u, r() < 0.6 ? [70, 124, 58] : [44, 70, 44], r);
          c.fillStyle = vlin(c, wf.x, 0, wf.x + wf.w, 0, [[0, '#c8d4d0'], [0.4, '#f0f4f2'], [1, '#b0c0bc']]); c.fillRect(wf.x, wf.y, wf.w, wf.b - wf.y);
          vblob(c, wf.x + wf.w / 2, wf.b, wf.w * 1.8, '240,246,244', 0.8);
          c.fillStyle = vlin(c, 0, wf.b, 0, H * 0.8, [[0, '#a8bcb6'], [1, '#4a6458']]); c.beginPath(); c.ellipse(wf.x + wf.w / 2, wf.b + 18 * u, W * 0.3, 22 * u, 0, 0, 7); c.fill();
          for (let i = 0; i < 7; i++) { const x = r() * W * 0.55, w = (6 + r() * 20) * u; trunk(c, x, w, 0, H, r() < 0.5 ? [62, 74, 60] : [86, 96, 76], r); for (let k = 0; k < 3; k++) leafCluster(c, x + (r() - 0.5) * w * 2, H * (0.2 + r() * 0.5), w * 1.6, [76, 118, 56], r, 12); }
          for (let i = 0; i < 40; i++) leafCluster(c, r() * W, r() * H * 0.25, (20 + r() * 34) * u, r() < 0.5 ? [50, 90, 54] : [86, 126, 76], r);
          for (let i = 0; i < 24; i++) { const x = r() * W, y = H * (0.82 + r() * 0.18), s = (30 + r() * 40) * u; c.strokeStyle = r() < 0.5 ? 'rgba(50,90,50,.9)' : 'rgba(30,64,36,.9)'; c.lineWidth = 3.5 * u;
            for (let k = 0; k < 7; k++) { const a = -Math.PI / 2 + (k - 3) * 0.34; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * s * 0.6, y + Math.sin(a) * s * 0.6 - 6 * u, x + Math.cos(a) * s, y + Math.sin(a) * s * 0.7 + 8 * u); c.stroke(); } }
          c.fillStyle = 'rgba(200,220,206,.14)'; c.fillRect(0, 0, W, H);
        });
        const R = Math.random; L.fl = []; for (let i = 0; i < 46; i++) L.fl.push({x: R(), y: R(), l: 0.05 + R() * 0.1});
        L.rn = []; for (let i = 0; i < 300; i++) L.rn.push({x: R() * 1.2 - 0.1, y: R(), z: R()});
        L.mist = []; for (let i = 0; i < 4; i++) L.mist.push({x: R(), y: 0.35 + R() * 0.5, s: 0.3 + R() * 0.3});
        L.dr = []; return L;
      },
      draw(L, now, dt, amt, fade, u, W, H) {
        const wf = L.wf, R = Math.random;
        g.save(); g.beginPath(); g.rect(wf.x, wf.y, wf.w, wf.b - wf.y); g.clip(); g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 2.2 * u; g.beginPath();
        for (const f of L.fl) { f.y += 0.9 * dt; if (f.y > 1) { f.y -= 1; f.x = R(); } const x = wf.x + f.x * wf.w, y = wf.y + f.y * (wf.b - wf.y); g.moveTo(x, y); g.lineTo(x, y + f.l * (wf.b - wf.y)); }
        g.globalAlpha = fade * 0.6; g.stroke(); g.restore();
        const w = vdot('236,244,240'); for (let i = 0; i < 3; i++) { const p = 0.5 + 0.5 * Math.sin(now * 1.7 + i * 2), s = wf.w * (1.2 + 0.4 * p + i * 0.3); g.globalAlpha = fade * (0.25 + 0.15 * p); g.drawImage(w, wf.x + wf.w / 2 - s, wf.b - s * 0.6, 2 * s, s); }
        for (const m of L.mist) { m.x += 0.006 * dt; if (m.x > 1.4) m.x = -0.4; g.globalAlpha = fade * 0.18; g.drawImage(w, (m.x - m.s) * W, m.y * H - m.s * W * 0.3, m.s * W * 2, m.s * W * 0.6); }
        const n = Math.round(40 + 260 * amt), wind = 0.06; g.strokeStyle = 'rgba(226,236,236,1)'; g.lineCap = 'round';
        for (let b = 0; b < 3; b++) { g.beginPath(); for (let i = b; i < n; i += 3) { const s = L.rn[i], z = (b + s.z) / 3, len = (10 + 26 * z) * u, v = (500 + 700 * z) * u / H; s.y += v * dt; s.x += wind * v * dt * H / W; if (s.y > 1.05) { s.y = -0.05; s.x = R() * 1.2 - 0.15; } const x = s.x * W, y = s.y * H; g.moveTo(x, y); g.lineTo(x - wind * len, y - len); }
          g.globalAlpha = fade * (0.1 + 0.08 * b); g.lineWidth = (0.5 + 0.45 * b) * u; g.stroke(); }
        L.acc = (L.acc || 0) + dt * (0.6 + 2 * amt); if (L.acc >= 1) { L.acc -= 1; L.dr.push({x: R() * W, y: H * R() * 0.15, v: 0}); }
        const dp = vdot('240,248,250'); for (let i = L.dr.length - 1; i >= 0; i--) { const p = L.dr[i]; p.v += 900 * u * dt; p.y += p.v * dt; if (p.y > H) { L.dr.splice(i, 1); continue; } g.globalAlpha = fade * 0.7; g.drawImage(dp, p.x - 2.2 * u, p.y - 4 * u, 4.4 * u, 8 * u); }
      }
    }
  };
  // draw something live out of focus: onto a half size sheet, then laid down blurred in one go (one blur a frame, not one per stroke)
  let SOFT = null;
  function softly(blur, fn) {
    const W = VW || cw, H = VH || ch_; if (!SOFT || SOFT.width !== Math.round(W / 2) || SOFT.height !== Math.round(H / 2)) SOFT = vmk(W / 2, H / 2);
    const sc2 = SOFT.getContext('2d'); sc2.setTransform(1, 0, 0, 1, 0, 0); sc2.clearRect(0, 0, SOFT.width, SOFT.height); sc2.setTransform(SOFT.width / W, 0, 0, SOFT.height / H, 0, 0);
    const g0 = g, a0 = g.globalAlpha; g = sc2; g.globalAlpha = 1; try { fn(); } finally { g = g0; }
    g.save(); g.globalAlpha = a0; if ('filter' in g) g.filter = 'blur(' + blur.toFixed(1) + 'px)'; g.drawImage(SOFT, 0, 0, W, H); g.restore();
  }
  // shared by the sea scenes: drifting clouds, glitter on the water, waves rolling in, gulls far off, and palms in the breeze
  function clouds(L, dt, fade, W, H, amt) { if (L.ck) { for (const k of L.ck) k.ofs = ((k.ofs || 0) + k.v * (0.4 + amt) * dt) % 1; const a0 = g.globalAlpha; g.save(); g.globalAlpha = fade; const sv = g.globalAlpha; for (const k of L.ck) { const w = Math.max(W, k.img.width / k.img.height * k.h * 0.9), x0 = -((k.x + k.ofs) % 1) * w; g.globalAlpha = sv * k.a; for (let x = x0; x < W; x += w) g.drawImage(k.img, x, k.y, w + 1, k.h); } g.restore(); g.globalAlpha = a0; return; } const w = vdot('255,255,255'); for (const c of L.cl) { c.x += (0.004 + 0.01 * amt) * dt; if (c.x > 1 + c.s) c.x = -c.s; const cw2 = c.s * W * 1.6, chh = c.s * W * 0.4; g.globalAlpha = fade * 0.55; for (let k = 0; k < 4; k++) g.drawImage(c.warm ? vdot('255,226,200') : w, (c.x + (k - 1.5) * c.s * 0.4) * W - cw2 / 2, c.y * H - chh / 2 - Math.sin(k * 1.7) * chh * 0.3, cw2, chh); } }
  function seaLive(L, now, dt, amt, fade, u, W, H, sh) {
    const hz = L.hz; clouds(L, dt, fade, W, H, amt);
    g.save(); g.globalCompositeOperation = 'lighter'; const d = vdot('255,252,236');
    for (const p of L.gl) { const a = Math.sin(now * 2.6 + p.ph * 3); if (a < 0.5) continue; g.globalAlpha = fade * (a - 0.5) * 1.2; const x = p.x * W, y = hz + p.y * (sh - hz) * 0.8, s = (1 + 2.5 * p.y) * u; g.drawImage(d, x - s * 3, y - s, s * 6, s * 2); } g.restore();
    const per = 7 - 2.5 * amt; g.globalAlpha = 1; softly(1.6 * u, () => { g.save(); g.strokeStyle = 'rgba(255,255,255,1)'; g.lineCap = 'round';
    for (const v of L.wv) { v.t += dt / per; if (v.t > 1) v.t -= 1; const k = v.t * v.t, y = hz + (sh - hz) * (0.15 + 0.85 * k); g.globalAlpha = fade * (0.12 + 0.4 * k) * (v.t > 0.92 ? (1 - v.t) / 0.08 : 1); g.lineWidth = (1.2 + 5 * k) * u; g.beginPath();
      for (let x = -10 * u; x <= W + 10 * u; x += 14 * u) { const yy = y + Math.sin(x / W * 7 + v.t * 5) * 2 * u * (1 + 2 * k); if (Math.sin(x / W * 13 + v.t * 9) > 0.2 - k) { g.lineTo(x, yy); } else g.moveTo(x, yy); } g.stroke(); }
    g.restore(); });
    g.save(); g.strokeStyle = 'rgba(50,56,64,.75)'; g.lineWidth = 1.4 * u; g.globalAlpha = fade;
    for (const b of L.gu) { b.x += b.v * dt; if (b.x > 1.1) { b.x = -0.1; b.y = 0.1 + Math.random() * 0.2; } const x = b.x * W, y = (b.y + 0.01 * Math.sin(now * 0.7 + b.ph)) * H, f = Math.sin(now * 3 + b.ph) * 2 * u, s = 7 * u; g.beginPath(); g.moveTo(x - s, y - 1 * u + f); g.quadraticCurveTo(x - s * 0.4, y - 3 * u, x, y); g.quadraticCurveTo(x + s * 0.4, y - 3 * u, x + s, y - 1 * u + f); g.stroke(); }
    g.restore();
  }
  function palms(L, now, amt, fade, u) {
    g.save(); g.globalAlpha = fade; g.strokeStyle = '#2e5a2a'; g.lineCap = 'round';
    for (const p of L.palm) for (let i = 0; i < 9; i++) { const a = -Math.PI * 0.95 + i * Math.PI * 0.95 / 8 + Math.sin(now * (0.9 + i * 0.1) + p.ph + i) * (0.04 + 0.1 * amt), len = (60 + 14 * Math.sin(i * 2.3)) * u, ex = p.x + Math.cos(a) * len, ey = p.y + Math.sin(a) * len * 0.6 + len * 0.45;
      g.lineWidth = 3 * u; g.beginPath(); g.moveTo(p.x, p.y); g.quadraticCurveTo(p.x + Math.cos(a) * len * 0.5, p.y + Math.sin(a) * len * 0.5 - 8 * u, ex, ey); g.stroke();
      g.lineWidth = 1.6 * u; for (let k = 1; k < 9; k++) { const t = k / 9, mx = p.x + (ex - p.x) * t, my = p.y + (ey - p.y) * t - Math.sin(Math.PI * t) * 10 * u; g.beginPath(); g.moveTo(mx, my); g.lineTo(mx + 5 * u, my + 11 * u); g.moveTo(mx, my); g.lineTo(mx - 5 * u, my + 11 * u); g.stroke(); } }
    g.restore();
  }
  function viewDraw() {
    const now = performance.now() / 1000, dt = clamp(now - VIEW.t0, 0, 0.05); VIEW.t0 = now;
    if (VIEW.id !== VIEW.want) { VIEW.a = clamp(VIEW.a - dt * 1.4, 0, 1); if (VIEW.a <= 0) { VIEW.id = VIEW.want; VIEW.L = null; VIEW.key = ''; } }   // one place fades out before the next comes in
    else VIEW.a = clamp(VIEW.a + (VIEW.id ? 1 : -1) * dt * 1.1, 0, 1);
    if (!VIEW.id || VIEW.a <= 0 || SCENE.a > 0.985) return;
    if (camL !== lensB && performance.now() - lensAt > 350) lensB = camL;   // repaint the wider scene once the slider has come to rest
    const S = SCN[VIEW.id], u = Math.min(cw, ch_) / 400, e = bgS(lensB), BW = Math.round(cw / e), BH = ch_, key = BW + 'x' + BH; if (VIEW.key !== key || !VIEW.L) { VIEW.key = key; try { VIEW.L = S.build(BW, BH, u); VIEW.L.W = BW; VIEW.L.H = BH; } catch (e) { VIEW.id = VIEW.want = ''; VIEW.L = null; return; } }
    const LW = VIEW.L.W || cw, LH = VIEW.L.H || ch_, k = (1 + 0.08 * zoomK) * Math.max(bgS(camL), cw / LW, ch_ / LH), fade = VIEW.a * VIEW.a * (3 - 2 * VIEW.a);   // never smaller than the screen, even before the wider scene is painted
    const ty = ch_ * 0.45 - k * LH * 0.45; g.save(); g.setTransform(k, 0, 0, k, cw / 2 - k * LW / 2, ty); g.globalAlpha = fade; g.drawImage(VIEW.L.back, 0, 0, LW, LH);
    if (ty > 0) { const bk = VIEW.L.back, sy = bk.height / LH; g.drawImage(bk, 0, 0, bk.width, Math.max(1, sy), 0, -ty / k - 1, LW, ty / k + 1.5); const b0 = ty + k * LH; g.drawImage(bk, 0, bk.height - Math.max(1, sy), bk.width, Math.max(1, sy), 0, LH - 0.5, LW, (ch_ - b0) / k + 1.5); }   // a wider scene (the scenes are drawn to fit the picture) is taller than it is drawn: its top and bottom edges carry on to the screen's
    VW = LW; VH = LH; try { S.draw(VIEW.L, now, dt, VIEW.amt, fade, u, LW, LH); } catch (e) { VIEW.id = VIEW.want = ''; } finally { VW = VH = 0; }   // a fault in a scene must never stop the bird
    g.restore();
  }
  function paintBg() {
    if (bgCol) {                                                // a chosen colour: the same soft out-of-focus look, in that colour
      const b = hex(bgCol), c0 = document.createElement('canvas'); c0.width = 120; c0.height = 120; const c = c0.getContext('2d'), r = rng(5), k = v => v.map(Math.round).join(',');
      let gr = c.createLinearGradient(0, 0, 80, 120); gr.addColorStop(0, 'rgb(' + k(mixc(b, [255, 255, 255], 0.3)) + ')'); gr.addColorStop(0.5, 'rgb(' + k(b) + ')'); gr.addColorStop(1, 'rgb(' + k(mixc(b, [20, 26, 40], 0.3)) + ')'); c.fillStyle = gr; c.fillRect(0, 0, 120, 120);
      const cols = [mixc(b, [255, 255, 255], 0.35), mixc(b, [20, 26, 40], 0.18), mixc(b, [20, 26, 40], 0.34), mixc(b, [255, 250, 220], 0.45), b, mixc(b, [255, 255, 255], 0.18)].map(k);
      for (let i = 0; i < 46; i++) { const x = r() * 120, y = r() * 120, a = 8 + r() * 26; gr = c.createRadialGradient(x, y, 0, x, y, a); const col = cols[Math.floor(r() * cols.length)]; gr.addColorStop(0, 'rgba(' + col + ',' + (0.2 + r() * 0.3) + ')'); gr.addColorStop(0.6, 'rgba(' + col + ',.12)'); gr.addColorStop(1, 'rgba(' + col + ',0)'); c.fillStyle = gr; c.fillRect(0, 0, 120, 120); }
      gr = c.createRadialGradient(34, 26, 0, 34, 26, 70); gr.addColorStop(0, 'rgba(255,250,224,.3)'); gr.addColorStop(1, 'rgba(255,250,224,0)'); c.fillStyle = gr; c.fillRect(0, 0, 120, 120);
      bgC = c0; return;
    }
    const c0 = document.createElement('canvas'); c0.width = 120; c0.height = 120; const c = c0.getContext('2d'), r = rng(5);
    let gr = c.createLinearGradient(0, 0, 80, 120); gr.addColorStop(0, '#c4dcb2'); gr.addColorStop(0.5, '#93bd95'); gr.addColorStop(1, '#5e8f7c'); c.fillStyle = gr; c.fillRect(0, 0, 120, 120);
    const cols = ['210,232,170', '120,172,120', '70,128,104', '238,236,180', '96,150,132', '160,204,150'];
    for (let i = 0; i < 46; i++) { const x = r() * 120, y = r() * 120, a = 8 + r() * 26; gr = c.createRadialGradient(x, y, 0, x, y, a); const col = cols[Math.floor(r() * cols.length)]; gr.addColorStop(0, 'rgba(' + col + ',' + (0.2 + r() * 0.3) + ')'); gr.addColorStop(0.6, 'rgba(' + col + ',.12)'); gr.addColorStop(1, 'rgba(' + col + ',0)'); c.fillStyle = gr; c.fillRect(0, 0, 120, 120); }
    gr = c.createRadialGradient(34, 26, 0, 34, 26, 70); gr.addColorStop(0, 'rgba(255,250,214,.42)'); gr.addColorStop(1, 'rgba(255,250,214,0)'); c.fillStyle = gr; c.fillRect(0, 0, 120, 120);
    bgC = c0;
  }
  const FOOT_B = ['#e6bcb0', '#f6ddd4', '#bb8c80', '#6a5650'], FOOT_J = ['#4a4a54', '#7a7a86', '#2c2c34', '#141418'], FOOT_T = ['#6c6c76', '#a0a0aa', '#46464e', '#1a1a1e'], FOOT_K = ['#5a5c64', '#8a8c96', '#383a42', '#16161a']; let FOOT = FOOT_B;      // pale flesh pink, with dark-tipped claws
  function footPt(i) { const an = ch.angle.x * RAD, f = feet[i], s = SZ, P = [f.u * Math.cos(an), f.u * Math.sin(an) + ((f.lift + 0.55 * f.tap) * 3.2 + 0.7 * Math.sin(PI * f.flex)) * s]; if (f.tk <= 0) return P;
    const m = M[0], a = [(i ? 1 : -1) * 4, 15, 4], k = ease(f.tk); return [lerp(P[0], m.t[0] + s * (m.m[0] * a[0] + m.m[1] * a[1] + m.m[2] * a[2]), k), lerp(P[1], m.t[1] + s * (m.m[3] * a[0] + m.m[4] * a[1] + m.m[5] * a[2]), k) + 2.5 * s * Math.sin(PI * k)]; }
  function drawShanks() {                                       // the lower leg stands clear in front of the belly feathers, fading up into them
    const s = SZ, m = M[0];
    for (let i = 0; i < 2; i++) {
      const sd = i ? 1 : -1, a = [sd * 5, 13, 3], F = footPt(i), al = 1 - sstep(0.1, 0.5, feet[i].tk); if (al < 0.02) continue;
      const az = m.t[2] + s * (m.m[6] * a[0] + m.m[7] * a[1] + m.m[8] * a[2]), ax = SX(m.t[0] + s * (m.m[0] * a[0] + m.m[1] * a[1] + m.m[2] * a[2]), az), ay = SY(m.t[1] + s * (m.m[3] * a[0] + m.m[4] * a[1] + m.m[5] * a[2]), az), fx = SX(F[0], F[2] || 0), fy = SY(F[1] + 1.2 * s, F[2] || 0);
      const ux = (ax - fx) * 0.45, uy = ay - fy, ul = Math.hypot(ux, uy) || 1, L = Math.min(ul * 0.75, 5.5 * s * sc), tx = fx + ux / ul * L, ty = fy + uy / ul * L;
      g.setTransform(1, 0, 0, 1, 0, 0); g.lineCap = 'round'; g.globalAlpha = al;
      for (const [w, col, dx] of [[4.3, FOOT[2], 0.25], [3.6, FOOT[0], 0], [1.3, FOOT[1], -0.6]]) { const c = hex(col), gr = g.createLinearGradient(fx, fy, tx, ty); gr.addColorStop(0, css(c, 1)); gr.addColorStop(0.55, css(c, 1)); gr.addColorStop(1, css(c, 0)); g.strokeStyle = gr; g.lineWidth = w * s * sc * (G ? G.footS || 1 : TOO ? 1.45 : 1); g.beginPath(); g.moveTo(fx + dx * s * sc, fy); g.lineTo(tx + dx * s * sc, ty); g.stroke(); }
      g.globalAlpha = 1;
    }
  }
  function drawLegs() {                                         // only a short length of leg shows below the belly feathers, angled out to the foot
    const s = SZ, m = M[0];
    for (let i = 0; i < 2; i++) {
      const sd = i ? 1 : -1, a = [sd * 5, 13, 3], F = footPt(i);
      const az = m.t[2] + s * (m.m[6] * a[0] + m.m[7] * a[1] + m.m[8] * a[2]), ax = SX(m.t[0] + s * (m.m[0] * a[0] + m.m[1] * a[1] + m.m[2] * a[2]), az), ay = SY(m.t[1] + s * (m.m[3] * a[0] + m.m[4] * a[1] + m.m[5] * a[2]), az), fx = SX(F[0], F[2] || 0), fy = SY(F[1] + 1.2 * s, F[2] || 0);
      g.setTransform(1, 0, 0, 1, 0, 0); g.lineCap = 'round';
      for (const [w, col, dx] of [[4.6, FOOT[2], 0.25], [3.9, FOOT[0], 0], [1.5, FOOT[1], -0.6]]) { g.strokeStyle = col; g.lineWidth = w * s * sc * (G ? G.footS || 1 : TOO ? 1.45 : 1); g.beginPath(); g.moveTo(ax + dx * s * sc, ay); g.quadraticCurveTo((ax + fx) / 2 + sd * 0.8 * s * sc + dx * s * sc, (ay + fy) / 2, fx + dx * s * sc, fy); g.stroke(); }
    }
  }
  // One front toe, seen from the front: a single jointed finger that comes over the top of the branch, runs down its face and hooks under.
  // It is drawn round the branch's curve (so it shortens at the top and again as it goes under), shaded darker toward the underside,
  // with a crease at each joint and a dark claw curling out of sight.
  function toe(x0, y0, ang, curl, w, len) {
    const tn = Math.tan(ang), top = y0, R = RB - top / 2, A1 = 138 * len * (0.5 + 0.5 * curl), N = 14, Y = a => top + R * (1 - Math.cos(a * RAD)), X = y => x0 + tn * (y - y0);
    const hw = t => w * 0.5 * (1 - 0.42 * t * t) * (1 - 0.15 * Math.cos(2 * PI * t * 3) * (t > 0.06 ? 1 : 0));   // padded between the joints, pinched at them
    const y1 = Y(A1), ye = Y(Math.min(176, A1 + 15));
    // its shadow on the bark
    g.fillStyle = 'rgba(30,18,14,.2)'; g.beginPath(); g.moveTo(X(top) + hw(0) + 0.9, top + 0.6); for (let i = 1; i <= N; i++) { const t = i / N, y = Y(A1 * t); g.lineTo(X(y) + hw(t) + 1.1, y + 0.5); } for (let i = N; i >= 0; i--) { const t = i / N, y = Y(A1 * t); g.lineTo(X(y) - hw(t) * 0.4, y + 0.5); } g.fill();
    // the claw first, so the toe overlaps its root
    g.fillStyle = FOOT[3]; g.beginPath(); g.moveTo(X(y1) - hw(1) * 0.85, y1 - 1.4); g.quadraticCurveTo(X(ye) - hw(1) * 0.5, (y1 + ye) / 2 + 0.4, X(ye), ye + 0.5); g.quadraticCurveTo(X(ye) + hw(1) * 0.5, (y1 + ye) / 2 + 0.4, X(y1) + hw(1) * 0.85, y1 - 1.4); g.fill(); g.strokeStyle = 'rgba(244,228,214,.4)'; g.lineWidth = 0.25; g.beginPath(); g.moveTo(X(y1) - hw(1) * 0.45, y1 + 0.3); g.quadraticCurveTo(X(ye) - hw(1) * 0.3, (y1 + ye) / 2 + 0.3, X(ye) - 0.1, ye); g.stroke();
    // the toe
    g.beginPath(); g.moveTo(X(top) - hw(0), top); for (let i = 1; i <= N; i++) { const t = i / N, y = Y(A1 * t); g.lineTo(X(y) - hw(t), y); }
    g.quadraticCurveTo(X(y1), y1 + hw(1) * 1.1, X(y1) + hw(1), y1); for (let i = N - 1; i >= 0; i--) { const t = i / N, y = Y(A1 * t); g.lineTo(X(y) + hw(t), y); } g.quadraticCurveTo(X(top), top - hw(0) * 0.9, X(top) - hw(0), top);
    const mixh = (c, t) => 'rgb(' + mixc(hex(c), [86, 52, 44], t).map(Math.round).join(',') + ')', gr = g.createLinearGradient(0, top - 1, 0, y1 + 1);
    gr.addColorStop(0, FOOT[1]); gr.addColorStop(0.16, FOOT[1]); gr.addColorStop(0.4, FOOT[0]); gr.addColorStop(0.72, mixh(FOOT[2], 0.25)); gr.addColorStop(1, mixh(FOOT[2], 0.78));
    g.fillStyle = gr; g.fill();
    g.save(); g.clip();
    const sg = g.createLinearGradient(X((top + y1) / 2) - w * 0.5, 0, X((top + y1) / 2) + w * 0.5, 0); sg.addColorStop(0, 'rgba(255,246,240,.28)'); sg.addColorStop(0.45, 'rgba(255,246,240,0)'); sg.addColorStop(1, 'rgba(96,60,60,.42)');
    g.fillStyle = sg; g.fillRect(x0 - w * 2 - 14, top - 2, w * 4 + 28, y1 - top + 6);          // round across its width
    g.strokeStyle = 'rgba(120,78,76,.6)'; g.lineWidth = 0.34; g.lineCap = 'round';
    for (let k = 1; k < 18; k++) { const t = k / 18, main = k % 6 === 0, y = Y(A1 * t), h = hw(t), bow = 0.75 * Math.cos(A1 * t * RAD) ; g.strokeStyle = TOO ? (main ? 'rgba(20,20,26,.5)' : 'rgba(24,24,30,.34)') : main ? 'rgba(128,84,72,.42)' : G && G.scales ? 'rgba(70,56,58,.14)' : 'rgba(140,100,90,.1)'; g.lineWidth = main ? 0.4 : TOO || G && G.scales ? 0.3 : 0.22; g.beginPath(); g.moveTo(X(y) - h, y); g.quadraticCurveTo(X(y), y - bow * 1.6, X(y) + h, y); g.stroke(); }   // joint creases, bowed the way the toe bends
    if (G && G.ag) {                                              // an African grey's toes are covered in small round pebbly scales, pale in the middle with dark seams between
      for (let k = 1; k < 22; k++) { const t = (k + 0.5 * (k % 2)) / 22, y = Y(A1 * t), h = hw(t), n = 3, ry = 0.55 * Math.max(0.35, Math.abs(Math.sin(A1 * t * RAD + 0.4)));
        for (let j = 0; j < n; j++) { const fx = (j + 0.5 + 0.25 * (k % 2) - 0.125) / n * 2 - 1, x = X(y) + fx * h * 0.9; g.fillStyle = 'rgba(30,30,36,.35)'; g.beginPath(); g.ellipse(x, y, h / n * 0.95, ry, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(205,208,214,' + (0.22 * (1 - Math.abs(fx) * 0.6)).toFixed(2) + ')'; g.beginPath(); g.ellipse(x - 0.05, y - 0.08, h / n * 0.62, ry * 0.6, 0, 0, 7); g.fill(); } }
    }
    g.restore();
  }
  function drawToes(over) {                                         // the front pair of toes on each foot lie side by side over the top of the branch (the back pair is hidden behind it)
    const s = SZ * sc * (G ? G.footS || 1 : TOO ? 1.45 : 1), an = ch.angle.x * RAD;
    for (let i = 0; i < 2; i++) {
      if (over) { const al = 1 - sstep(0.1, 0.5, feet[i].tk); if (al < 0.02) continue; g.globalAlpha = al; }   // a foot drawn up into the belly is skipped without leaving the see-through setting behind (it used to hide the branch on the next frame)
      const F = footPt(i), f = feet[i], sd = i ? 1 : -1, sq = 0.09 * Math.sin(PI * f.grip), fx = k => 0.34 * Math.sin(PI * clamp(f.flex * 1.5 - k * 0.5, 0, 1)), curl = 1 - 0.5 * f.lift - 0.9 * f.tap + sq - fx(0), curl2 = 1 - 0.5 * f.lift - 0.9 * f.tap + sq - fx(1), tks = 1 - 0.45 * ease(f.tk);
      { const fp = pz1(F[2] || 0); g.setTransform(Math.cos(an) * s * tks * fp, -Math.sin(an) * s * tks * fp, Math.sin(an) * s * tks * fp, Math.cos(an) * s * tks * fp, SX(F[0], F[2] || 0), SY(F[1], F[2] || 0)); }
      const open = 0.16 * (1 - Math.min(curl, curl2)) + 0.3 * f.lift;                       // the toes part a little as the foot opens
      toe(-1.5 - open + sd * 0.3, -1.5, -0.13 - open * 0.3 + sd * 0.05, curl, G && G.toeW || 2.6, sd < 0 ? 1 : 0.88); toe(1.5 + open + sd * 0.3, -1.5, 0.13 + open * 0.3 + sd * 0.05, curl2, G && G.toeW || 2.6, sd < 0 ? 0.88 : 1);   // two toes come over the front of the perch, side by side in a narrow V
      const gr = g.createRadialGradient(sd * 0.3 - 0.6, -2.2, 0, sd * 0.3, -1.4, 3.6); gr.addColorStop(0, FOOT[1]); gr.addColorStop(0.6, FOOT[0]); gr.addColorStop(1, FOOT[2]);
      g.fillStyle = gr; g.beginPath(); g.ellipse(sd * 0.3, -1.9, 3.1, 1.7, 0, 0, 7); g.fill(); g.globalAlpha = 1;     // the pad where the toes meet, on the crest of the branch
    }
  }
  function draw() {
    const drop = goneK > 0 ? goneK * goneK * (3 - 2 * goneK) * (ch_ * 0.3 + cw * 0.27 + 110 * sc) : 0; cy += drop;   // away: the branch (and anything on it) sinks below the picture (far enough that a sleeping bird riding it down is gone too)
    const an = ch.angle.x * RAD, dpx = SHARED.dip * sc, cyB = cy + dpx; cy += dpx * (1 - clamp(FLY.y / 10, 0, 1));   // a perched bird rides the branch as it gives
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    if (overlay) g.clearRect(0, 0, cw, ch_); else { const bs = Math.max(cw, ch_) * Math.max(1, (1.15 + 0.07 * zoomK) * bgS(camL)); g.drawImage(bgC, (cw - bs) / 2, (ch_ - bs) / 2 + 0.02 * zoomK * ch_, bs, bs);   // the far background hardly changes as the camera comes nearer
      if (RAIN.on || RAIN.a > 0) rainDraw();
      if (VIEW.id || VIEW.want) viewDraw();
      if (SCENE.a > 0.004) {                                   // cover the stage, keeping the skyline and lights in view when the stage is wider than the picture
        const e = SCENE.a * SCENE.a * (3 - 2 * SCENE.a), put = (im, al) => { if (!im || !im.complete || !im.naturalWidth || al <= 0.003) return; const k = Math.max(cw / im.naturalWidth, ch_ / im.naturalHeight), w = im.naturalWidth * k, h = im.naturalHeight * k; g.globalAlpha = al; g.drawImage(im, (cw - w) / 2, clamp(ch_ * 0.5 - h * 0.46, ch_ - h, 0), w, h); g.globalAlpha = 1; };
        if (SCENE.px > 0 && SCENE.pimg) { const x = 1 - SCENE.px, xs = x * x * (3 - 2 * x); put(SCENE.pimg, e); put(SCENE.img, e * xs); } else put(SCENE.img, e);   // one stage fades straight into the next
      }
      if (backHook) { g.save(); try { backHook(g, cw, ch_); } catch (e) {} g.restore(); } }   // anything that belongs on the backdrop, behind the branch and the bird (the clock)
    pose(); const n = project();
    let split = 0; while (split < n && depth[order[split]] < -1.5) split++;
    drawItems(0, split);
    { const e = sc * PF; g.setTransform(Math.cos(an) * e, -Math.sin(an) * e, Math.sin(an) * e, Math.cos(an) * e, cx + PCX * (1 - PF) * sc, cyB - PCY * (1 - PF) * sc); }   // the branch lies at the bird's own depth, so it takes the same camera
    if (!overlay) g.drawImage(branchC.c, -branchC.L / 2 - home, -branchC.H / 2 + RB, branchC.L, branchC.H);
    else if (SHARED.branch) { const B = SHARED.branch; g.globalCompositeOperation = 'source-atop'; g.drawImage(B.c, -B.L / 2 - home, -B.H / 2 + RB, B.L, B.H); g.globalCompositeOperation = 'source-over'; }   // a companion's tail hangs behind the branch: the branch is painted again over just those feathers
    const sh = g.createRadialGradient(ch.perch.x, 2, 0, ch.perch.x, 2, 34 * SZ); sh.addColorStop(0, 'rgba(24,16,22,' + (0.42 * (1 - clamp(FLY.y / 30, 0, 1))).toFixed(3) + ')'); sh.addColorStop(1, 'rgba(24,16,22,0)');
    g.save(); g.beginPath(); g.rect(-750, 0.4, 1500, RB * 2 - 0.6); g.clip(); g.fillStyle = sh; g.scale(1, 0.5); g.fillRect(ch.perch.x - 60, -20, 120, 80); g.restore();
    if (FLY.y < 3) { g.save(); g.beginPath(); g.rect(-750, 0.2, 1500, RB * 2 - 0.4); g.clip(); for (const f of feet) { const fs = SZ, gr = g.createRadialGradient(f.u, 0, 0, f.u, 0, 7.5 * fs); gr.addColorStop(0, 'rgba(20,12,14,' + (0.5 * (1 - f.lift)).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(20,12,14,0)'); g.fillStyle = gr; g.save(); g.translate(0, 0.9); g.scale(1, 0.62); g.fillRect(f.u - 9 * fs, -2, 18 * fs, 12); g.restore(); } g.restore(); }   // a soft shadow where each foot grips
    if (FLY.y < 3) { drawLegs(); drawToes(); } drawItems(split, n); if (FLY.y < 3) { drawShanks(); drawToes(true); }      // the feet and lower legs stand clear in front of the belly feathers
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (ch.dim.x > 0.01) { if (overlay) g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(8,12,34,' + (0.46 * ch.dim.x).toFixed(3) + ')'; g.fillRect(0, 0, cw, ch_); g.globalCompositeOperation = 'source-over'; }
  }
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1) * quality, w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr);
    if (w && h && (cv.width !== w || cv.height !== h)) { cv.width = w; cv.height = h; }
    cw = cv.width; ch_ = cv.height; sc = Math.min(cw / 118, ch_ / 192); cx = cw / 2; cy = ch_ * 0.775;
    roam = clamp(cw / sc / 2 - 44, 4, 60); home = 0;
    if (slotN > 1) {                                             // several birds share the branch: each keeps to its own stretch, and all shrink a little if the picture is narrow
      // a bigger kind of bird takes a longer stretch, and the camera steps back far enough for the biggest one (all birds there see the same sizes)
      const ok = peers && peers.length === slotN, sz = ok ? peers.map(b => b.drawnSize()) : Array(slotN).fill(SZ), sum = sz.reduce((a, b) => a + b, 0), big = ok ? Math.max(...peers.map(b => b.kindSize())) : baseSize(spec.type);
      sc = Math.min(cw / 118, ch_ / 192 / big, cw / (sum * 62 + 10)); const unit = Math.min(84, (cw / sc - 16) / sum), an = ch.angle.x * RAD;
      let at = -unit * sum / 2; for (let i = 0; i < slotI; i++) at += unit * sz[i]; const slot = unit * sz[slotI]; home = at + slot / 2; roam = clamp(slot / 2 - 25 * sz[slotI], 1.5, 30);
      cx += home * Math.cos(an) * sc; cy -= home * Math.sin(an) * sc;
    } else sc /= baseSize(spec.type);                            // alone, the camera steps back for a bigger kind so it fits the picture as a budgie does; the branch looks thinner beside it
    const k = slotN > 1 ? 0 : ease(clamp(ch.zoom.x, 0, 1));                      // close up, the view grows about the head and chest, and follows the bird along the branch
    if (k > 0.001) { const z = 1 + 1.35 * k; sc *= z; cx = cw / 2 - k * ch.perch.x * sc * SZ; cy = lerp(0.775, 0.5, k) * ch_ + (84 + ({party: 15, witch: 22, shades: 0, gangster: 0}[spec.wear] ?? (wearOf(spec.wear) ? 9 : 0))) * k * SZ * sc; }   // close up, leave room for whatever is worn on the head
    zoomK = k; PK = Math.min(1 / 65, k / 105 + camL / 92); PCX = (cw / 2 - cx) / sc; PCY = (cy - ch_ / 2) / sc;
    ZF += ((M[1].t[2] || 0) * 0.7 - ZF) * 0.08; PF = 1 - clamp(camL / 92 * ZF, -0.3, 0.3);   // the camera stays focused on the face: the face keeps its size while nearer parts grow and further ones shrink
    { const hx = M[1].t[0] || 0, hy = M[1].t[1] || 0; HXs += (hx - HXs) * 0.06; HYs += (hy - HYs) * 0.06; const w = Math.min(1, camL * 2.5); PCX = lerp(PCX, HXs, w); PCY = lerp(PCY, HYs - 6, w); }   // and level with the face, so the head is not seen from below
  }
  function frame(now) {
    raf = 0; if (!visible || manual) return;
    if (last && now - last < 30 && !busy()) { raf = requestAnimationFrame(frame); return; }   // calm: every other frame (about 30 a second)
    const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    // if this device cannot keep up, paint a little less finely rather than let the motion stutter
    if (dt > 0) { slowAvg += (dt - slowAvg) * 0.05; if (slowAvg > 0.027 && quality > 0.5 && now > slowAt + 2500) { quality -= 0.17; slowAt = now; slowAvg = 0.016; } }
    resize(); update(dt); draw();
    if (stillNow(now)) { resting = true; return; }             // nothing is moving: leave the last picture on the screen and stop drawing
    raf = requestAnimationFrame(frame);
  }
  // Battery: a sleeping bird, once it has settled (head tucked, one foot up), and the empty branch after the bird has flown away, are left as a
  // still picture. No frames are drawn at all until something changes: a setting, a touch, waking, coming back. (Kyle, 2026-12-14: "no rendering
  // mode, like the bird is asleep and no 3D rendering".) The clock on the backdrop is painted again once a minute.
  // Battery (Kyle, 2026-12-14, "30 is good enough"): while the bird is calm the picture is drawn about 30 times a second instead of 60.
  // Any quick movement goes back to full speed at once: a move or action, a quick head flick, singing or calling, a reaction, flying, or the head
  // or body turning fast. Birds see fast motion better than we do, so the fast parts keep every frame.
  const busy = () => !!(act || qk || singNow > 0.02 || getEnv() > 0.04 || T < stillUntil || FLY.y > 0.5 || kickFast > performance.now() ||
    Math.abs(ch.hyaw.v) + Math.abs(ch.hpitch.v) + Math.abs(ch.hroll.v) > MOVE_FAST || Math.abs(ch.byaw.v) + Math.abs(ch.perch.v) * 4 > MOVE_FAST);
  let MOVE_FAST = 250, kickFast = 0;
  let resting = false, kickUntil = 0, restMin = -1;
  const stillNow = now => !manual && now > kickUntil && ((asleep && T - sleptAt > 7 && !act && FLY.y < 3) || (gone && T > goneAt + 3 && goneK > 0.99));
  function kick(sec) { kickFast = performance.now() + 1500; kickUntil = Math.max(kickUntil, performance.now() + 1000 * (sec || 4)); if (resting) { resting = false; if (visible && !raf && !manual) { last = 0; raf = requestAnimationFrame(frame); } } }
  function repaint() { if (resting && visible && !manual) { resize(); draw(); } }
  setInterval(() => { const m = new Date().getMinutes(); if (m !== restMin) { restMin = m; repaint(); } }, 1000);
  addEventListener('resize', () => setTimeout(repaint, 60));   // a canvas that changes size is wiped, so paint the still picture again
  let beakStamp = 0;
  function setSpec(s) {
    beakStamp++; const old = spec; spec = Object.assign({}, DEFAULT, s); JAY = spec.type === 'jay'; TOO = spec.type === 'too'; TIEL = spec.type === 'tiel'; G = KINDS[spec.type] || null; BUD = !G && !JAY && !TOO && !TIEL; HS = TOO ? 1.04 : JAY ? 0.95 : TIEL ? 0.94 : 1; BK = TOO ? 1.05 : TIEL ? 0.9 : BUD && !BEAKV ? 0.9 : 1; BKX = TOO ? 1.02 : TIEL ? 0.95 : BUD && !BEAKV ? 0.94 : 1; NKW = TOO ? 1.13 : JAY || TIEL ? 0.92 : 1; PROF = TOO ? PROF_T : JAY ? PROF_J : TIEL ? PROF_C : PROF_B; FOOT = JAY ? FOOT_J : TOO ? FOOT_K : TIEL ? FOOT_T : FOOT_B; BKZ = BK; if (G) { HS = G.HS; BK = G.BK; BKX = G.BKX; BKZ = G.BKZ || G.BK; NKW = G.NKW; PROF = G.prof; FOOT = G.foot; if (G.wide) MESHP = potooMesh(); if (G.tou) MESHP = toucanMesh(); if (G.mesh) MESHP = G.mesh(); if (G.ag) MESHP = agMesh(); }
    for (const k of ['size', 'build', 'fluff', 'tailLen', 'markAmt', 'barStart', 'cap']) spec[k] = +spec[k];
    spec.size = clamp(spec.size, 0.8, 1.2); pace();
    spec.size = clamp(+s.size || spec.size, 0.8, TOO || (G && G.big) ? 1.3 : 1.2); SZ = spec.size * baseSize(spec.type); buildAtlas(); if (!NS || old.type !== spec.type || old.build !== spec.build || old.tailLen !== spec.tailLen || old.markAmt !== spec.markAmt || old.barStart !== spec.barStart || old.cap !== spec.cap || old.wear !== spec.wear) build();
  }
  const api = {
    PRESETS, DEFAULT, WEARS, CATALOG,
    get mood() { return mood; },
    init(canvas, opts) { cv = canvas; g = cv.getContext('2d'); getEnv = opts.getEnv; overlay = !!opts.overlay; if (!overlay) { paintBg(); paintBranch(); } setSpec(opts.spec || spec); branchAngle = opts.angle || 0; ch.angle.x = ch.angle.t = branchAngle; livelyU = clamp(+opts.lively || 1, 0.4, 2); pace(); near = zoomT = ch.zoom.x = clamp(+opts.near || 0, 0, 1); drift = !!opts.drift; ch.hyaw.x = 124; ch.hpitch.x = 16; ch.hy.x = -5; },
    setSpec, getSpec: () => Object.assign({}, spec),
    setPlace(i, n, all) { slotI = i; slotN = Math.max(1, n); peers = all || null; }, drawnSize: () => SZ, kindSize: () => baseSize(spec.type),   // all: every bird on the branch, in order, so each knows how much room the others take
    setScene(src, on) { if (src && (!SCENE.img || SCENE.src !== src)) { if (on && SCENE.a > 0.05 && SCENE.img) { SCENE.pimg = SCENE.img; SCENE.px = 1; } SCENE.src = src; SCENE.img = new Image(); SCENE.img.src = src; } SCENE.t = on ? 1 : 0; },
    get sceneOn() { return SCENE.t > 0; },
    setMusic(m) { musicMode = m === 'intense' || m === 'calm' ? m : null; },
    setView(id, amt) { VIEW.want = SCN[id] ? id : ''; if (amt != null) VIEW.amt = clamp(+amt || 0, 0, 1); },
    setRain(on, amt, view, wx) { RAIN.on = !!on; if (amt != null) RAIN.amt = clamp(+amt || 0, 0, 1); if (view) RAIN.view = view; if (wx) RAIN.wx = wx; },
    setBg(c) { bgCol = /^#[0-9a-f]{6}$/i.test(c || '') ? c : ''; paintBg(); }, setHome(wall, curt) { const ok = c => /^#[0-9a-f]{6}$/i.test(c || '') ? c : ''; homeWall = ok(wall); homeCurt = ok(curt); }, setAngle(a) { branchAngle = clamp(+a || 0, -30, 30); }, setLively(l) { livelyU = clamp(+l || 1, 0.4, 2); pace(); }, setQuickAmt(v) { quickU = v == null ? null : clamp(+v || 0, 0, 1); pace(); }, setNear(n) { near = clamp(+n || 0, 0, 1); zoomT = near; nextDrift = T + 10; }, setLens(v) { camL = clamp(+v || 0, 0, 1); lensAt = performance.now(); }, get lens() { return camL; }, setDrift(d) { drift = !!d; nextDrift = T + rr(6, 12); }, setQuick(q) { quick = !!q; qk = null; pace(); nextLook = Math.min(nextLook, T + 0.2); }, get quick() { return quick; },
    setVisible(on) { visible = on; if (on && !raf && !manual) { resting = false; last = 0; raf = requestAnimationFrame(frame); } },
    setAsleep(a) { if (a === asleep) return; asleep = a; act = null; queue = []; gq.length = 0; micro = null; freezeUntil = 0; if (a) { sleepSide = rnd() < 0.5 ? -1 : 1; sleptAt = T; tuckSide = rnd() < 0.5 ? 0 : 1; } else { setMood('relaxed', rr(8, 14)); look(true); gaze.yaw = rr(-10, 10); nextIdle = T + 1.2; queue.push(['shake']); nextBlink = T + 0.6; } },
    // the real bird called: stop, turn to face it, cock the head, pull the feathers in
    // No two reactions quite alike: usually a freeze with one eye or the face turned to the sound and the neck up, sometimes a lean
    // toward it, and when calls come thick and fast only a glance (it has got used to them). Then a sociable spell follows.
    notice() {
      if (asleep) return; heard = heard * Math.exp(-(T - heardAt) / 25) + 1; heardAt = T; gq.length = 0; freezeUntil = 0; micro = null;
      const sd = rnd() < 0.5 ? -1 : 1, used = heard > 3.5 && rnd() < 0.5, r = rnd();
      if (used) { gaze.yaw = clamp(gaze.yaw + sd * rr(20, 45), -80, 80); gaze.roll = sd * rr(4, 12); gaze.ext = 1.2; stillUntil = T + rr(0.4, 0.7); nextLook = T + rr(0.5, 1); nextIdle = Math.max(nextIdle, T + 1); if (mood === 'sleepy') setMood('relaxed'); return; }
      if (act && act.name !== 'bob') act = null;
      if (r < 0.5) { gaze.yaw = sd * rr(40, 64); gaze.roll = sd * rr(6, 20); } else if (r < 0.8) { gaze.yaw = rr(-9, 9); gaze.roll = sd * rr(9, 24); } else { gaze.yaw = sd * rr(16, 30); gaze.roll = -sd * rr(10, 18); }
      gaze.pitch = rr(-8, 3); gaze.ext = rr(2.4, 3.6); const hold = rr(0.8, 1.5); stillUntil = T + hold; sleekUntil = T + hold + rr(0.5, 1); nextLook = T + hold + 0.1; nextIdle = Math.max(nextIdle, T + hold + rr(0.4, 1.2)); ch.by.v += rr(9, 16);
      if (rnd() < 0.35) gq.push({t: T + hold * 0.5, d: [rr(-6, 6), rr(-3, 3), -sd * rr(14, 30)], force: 1});            // a second tilt while it listens
      if (rnd() < 0.3) queue.push(['peer']);
      setMood('social', rr(10, 20));
    },
    // turn the head toward a touched spot (x, y from -1 to 1 across the picture, measured from the bird's head) and perk up
    touch(x, y) { if (asleep || (act && act.name === 'fly')) return; if (act && act.name !== 'bob') act = null; queue = []; gq.length = 0; freezeUntil = 0; gaze.ext = 2; if (mood !== 'social') setMood('curious', rr(8, 14)); gaze.yaw = clamp(x * TOUCH_YAW, -78, 78); gaze.pitch = clamp(y * TOUCH_PITCH, -24, 30); gaze.roll = (x < 0 ? -1 : 1) * rr(6, 16); stillUntil = T + 1.3; sleekUntil = T + 1.6; nextLook = T + 1.5; nextIdle = Math.max(nextIdle, T + 2); ch.by.v += 18; },
    listenUp(sec) { if (asleep) return; gq.length = 0; gaze.ext = 2.5; gaze.yaw = (rnd() < 0.5 ? -1 : 1) * rr(30, 70); gaze.pitch = rr(-12, -2); gaze.roll = rr(-18, 18); stillUntil = Math.max(stillUntil, T + Math.min(sec, 2.5)); sleekUntil = T + sec; },
    dance(d) { if (asleep || !d) return false; queue = []; micro = null; freezeUntil = 0; start('dance', d); return true; }, stopDance() { if (act && act.name === 'dance') { act = null; nextIdle = T + 1.5; } },
    setBack(fn) { backHook = typeof fn === 'function' ? fn : null; },
    get pace() { return {lively, quick: quick ? qS : 0, quickDef: (PACE[spec.type] || PACE.budgie)[1], type: spec.type}; },
    setAway(on) { on = !!on; if (on === gone) return; gone = on; kick();
      if (on) { backDue = false; if (asleep || (act && act.name === 'fly' && FLY.y > 300)) goneAt = T; else { queue = []; micro = null; freezeUntil = 0; start('fly', {away: 1e8}); goneAt = T + 1.15; } }
      else backDue = true; },
    get away() { return gone; },
    flyOff(A) { if (asleep || gone) return false; queue = []; start('fly', A); if (A && A.enter) { act.t0 = T - 1.25; act.pushed = 1; FLY.x = (A.dir || 1) * 400; FLY.y = 400; } nextIdle = T + 6; return true; },   // enter: start out of sight and fly in
    glance(yaw) { if (asleep || act || held || T < stillUntil) return; gq.length = 0; gaze.yaw = clamp(yaw, -80, 80); gaze.roll = rr(-9, 9); gaze.pitch = rr(-4, 6); gaze.ext = 1.4; nextLook = T + rr(1.3, 2.8); },
    actNow(type, e) { if (asleep || !ACTS[type]) return false; queue = []; start(type, type === 'bob' ? (e || 1) : undefined); nextIdle = T + 6; return true; },
    setSing(fn) { singFn = fn || null; }, quiet(secs) { nextIdle = Math.max(nextIdle, T + secs); queue = []; },
    startAct(type, now, energy) { if (!asleep && ACTS[type]) { if (act) queue = [[type, energy]]; else start(type, energy); } },
    test: {
      manual(seed) { manual = true; drift = false; rnd = rng(seed || 1); resize(); },
      step(dt) { resize(); update(dt); draw(); },
      get ch() { return ch; }, get act() { return act; }, get T() { return T; }, get mood() { return mood; }, setMood, start, feet, marks() { const m = M[1]; return {head: [m.t[0], m.t[1]], body: [M[0].t[0], M[0].t[1]], beak: [m.t[0] + SZ * (m.m[2] * 20 - m.m[1] * 8), m.t[1] + SZ * (m.m[5] * 20 - m.m[4] * 8)], tail: [M[4].t[0] + SZ * (M[4].m[1] * -60 + M[4].m[2] * -45), M[4].t[1] + SZ * (M[4].m[4] * -60 + M[4].m[5] * -45)]}; },
      busy: () => busy(), vel: () => [ch.hyaw.v, ch.hpitch.v, ch.hroll.v, ch.byaw.v, ch.perch.v], setMoveFast(v) { MOVE_FAST = v; },
      setGaze(y, p, r) { gq.length = 0; gaze.ext = 0; gaze.yaw = y; gaze.pitch = p; gaze.roll = r; held = true; queue = []; }, setBase(y) { baseYaw = y; }, lensInfo: () => ({built: VIEW.L ? [VIEW.L.W, VIEW.L.H] : null, lensB, camL, cw, ch_, PF, ZF, PK, PCX, PCY, sc, cx, cy}), free() { held = false; nextLook = T; nextIdle = T + 1; }, count: () => NS
    }
  };
  // any call that changes the bird or the picture (a setting, a touch, waking) starts the drawing again for a few seconds, if it was resting
  for (const k of Object.keys(api)) { const d = Object.getOwnPropertyDescriptor(api, k); if (typeof d.value === 'function' && !/^(setVisible|getSpec|setAway|drawnSize|kindSize)$/.test(k)) { const f = d.value; api[k] = function () { kick(); return f.apply(this, arguments); }; } }
  api.kick = kick; api.repaint = repaint; Object.defineProperty(api, 'resting', {get: () => resting});
  return api;
};
const Bird = makeBird(); Bird.make = makeBird;                  // the bird on the page, and a way to make companions for it

// Get Fit Get Lit - rig correctness harness for live.js.
//
//   deno run --allow-read --allow-write=/private/tmp/claude-501/s/899519863657/scratchpad \
//        .claude/skills/run-get-fit-get-lit-app/rig_check.mjs [--out DIR] [--no-sheets] [--clean] [--stats] [move ...]
//   --clean  contact sheets with NO debug overlays (no red joint dots, green target dots, yellow floor tick)
//
// Renders every move (or just the keys listed) for both bodies and checks, per frame:
//   1 seglen  limb segment length constancy (shoulder-elbow, elbow-wrist, hip-knee, knee-ankle, far side too)
//   2 reach   IK target farther than the two segments can reach (limb silently clamped / stretched)
//   3 bend    knee/elbow bending backwards, or its bend direction flipping inside a move
//   4 bounds  figure pixels on the frame edge; lowest figure row off the floor row
//   5 jump    a joint moving far more in one frame than that move's typical per-frame motion
// Writes <out>/rig_baseline.json and <out>/sheets/<move>_<body>.png; exits 1 if any assertion fails.
// Offline: only node:zlib is imported. Reads live.js and img/live/ exactly like live_check.mjs.
import { inflateSync, deflateSync } from 'node:zlib';

const ROOT = new URL('../../../', import.meta.url).pathname.replace(/\/$/, '');
const join = (...p) => p.join('/').replace(/\/+/g, '/');
const W = 128, H = 96;

// ---- tolerances (chosen from the measured distributions; see the report that came with this script)
const TOL = {
  seglen: 0.05,      // px: max-min of a segment's (scale-normalised) length across a move
  overreach: 0.05,   // px: target farther than l1+l2 by more than this = stretched limb
  locked: 0.02,      // px: target within this of l1+l2 (clamp zone) = informational "locked straight"
  hyper: 6,          // deg: bend this far the wrong way past straight counts as hyperextension (the IK's own straight-clamp leaves 3.4-3.7 deg of residual bend, so it must sit above that)
  floor: 1,          // rows: off-floor is recorded (informational) beyond this
  sink: 4,           // rows: figure's lowest row this far BELOW the standing floor row fails (observed worst legit case is 4: plank/climber toes)
  jumpMult: 6,       // frame step > jumpMult x the move's median step ...
  jumpMin: 4,        // ... and at least this many px
};

// ---------------------------------------------------------------- tiny PNG in/out
const CRC = (() => { const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c }
  return b => { let c = -1; for (const x of b) c = t[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0 } })();
function pngGrey(bytes) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset);
  const w = dv.getUint32(16), h = dv.getUint32(20), depth = bytes[24], type = bytes[25];
  if (depth !== 8 || type !== 0) throw new Error(`expected 8-bit greyscale, got depth ${depth} type ${type}`);
  let p = 8, idat = [];
  while (p < bytes.length) {
    const len = dv.getUint32(p), tag = String.fromCharCode(...bytes.subarray(p + 4, p + 8));
    if (tag === 'IDAT') idat.push(bytes.subarray(p + 8, p + 8 + len));
    p += 12 + len;
  }
  const raw = inflateSync(new Uint8Array(idat.reduce((a, c) => a.concat([...c]), [])));
  const out = new Uint8Array(w * h);
  for (let y = 0, q = 0; y < h; y++) {
    const f = raw[q++];
    for (let x = 0; x < w; x++, q++) {
      const a = x ? out[y * w + x - 1] : 0, b = y ? out[(y - 1) * w + x] : 0, c = x && y ? out[(y - 1) * w + x - 1] : 0;
      let v = raw[q];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c);
        v += (pa <= pb && pa <= pc) ? a : (pb <= pc ? b : c) }
      out[y * w + x] = v & 255;
    }
  }
  return { w, h, px: out };
}
function pngWriteRGB(w, h, rgb) {
  const raw = new Uint8Array((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) raw.set(rgb.subarray(y * w * 3, (y + 1) * w * 3), y * (w * 3 + 1) + 1);
  const chunk = (tag, data) => { const b = new Uint8Array(12 + data.length), dv = new DataView(b.buffer);
    dv.setUint32(0, data.length); b.set([...tag].map(c => c.charCodeAt(0)), 4); b.set(data, 8);
    dv.setUint32(8 + data.length, CRC(b.subarray(4, 8 + data.length))); return b };
  const ihdr = new Uint8Array(13), dv = new DataView(ihdr.buffer);
  dv.setUint32(0, w); dv.setUint32(4, h); ihdr[8] = 8; ihdr[9] = 2;
  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr),
    chunk('IDAT', new Uint8Array(deflateSync(raw))), chunk('IEND', new Uint8Array(0))];
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0; for (const p of parts) { out.set(p, o); o += p.length }
  return out;
}

// ---------------------------------------------------------------- browser stubs (same as live_check.mjs)
const decoded = new Map();
globalThis.fetch = async url => {
  const text = await Deno.readTextFile(join(ROOT, String(url)));
  return { json: async () => JSON.parse(text), text: async () => text, ok: true };
};
// NOTE: unlike live_check.mjs this stub has a `src` getter. Without it drawImage() cannot tell the three PNGs apart,
// falls back to "the last one decoded" (bg.png), and owner_m/owner_f silently become copies of the background.
globalThis.Image = class {
  get src() { return this._src }
  set src(v) { this._src = v; try { const g = pngGrey(Deno.readFileSync(join(ROOT, v))); decoded.set(v, g);
      this.width = g.w; this.height = g.h; queueMicrotask(() => this.onload && this.onload()) }
    catch (e) { queueMicrotask(() => this.onerror && this.onerror(e)) } }
};
globalThis.document = { createElement: () => ({ getContext: () => ({
  drawImage(im) { this._g = decoded.get(im.src); if (!this._g) throw new Error('image not decoded: ' + im.src) },
  getImageData(_x, _y, w, h) { const g = this._g, d = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < w * h; i++) { d[i * 4] = g.px[i]; d[i * 4 + 3] = 255 } return { data: d } },
}) }) };
const LIVE = (0, eval)(await Deno.readTextFile(join(ROOT, 'live.js')) + '\n;LIVE');

// ---------------------------------------------------------------- args
let outDir = '/private/tmp/claude-501/s/899519863657/scratchpad', sheets = true, wantStats = false, clean = false;
const keysArg = [];
for (let i = 0; i < Deno.args.length; i++) {
  const a = Deno.args[i];
  if (a === '--out') outDir = Deno.args[++i]; else if (a === '--no-sheets') sheets = false;
  else if (a === '--stats') wantStats = true; else if (a === '--clean') clean = true; else keysArg.push(a);
}
await LIVE.load();
const D = LIVE.data();
const allMoves = Object.keys(D.moves).sort();
for (const k of keysArg) if (!D.moves[k]) { console.error(`no move "${k}". have: ${allMoves.join(' ')}`); Deno.exit(2) }
const moves = keysArg.length ? keysArg : allMoves;
if (sheets) Deno.mkdirSync(join(outDir, 'sheets'), { recursive: true });

// ---------------------------------------------------------------- helpers
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const r3 = v => Math.round(v * 1000) / 1000;
const median = a => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2 };
// signed bend at b between a->b and b->c, degrees (0 = straight)
const bendDeg = (a, b, c) => { const ux = b[0] - a[0], uy = b[1] - a[1], vx = c[0] - b[0], vy = c[1] - b[1];
  return Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy) * 180 / Math.PI };

// every limb of a pose: joints, segment lengths (normalised for the pose's k scale), IK reach
function limbs(B, pose, T) {
  const R = T.R, out = {};
  const leg = (name, tp, thighKey, footKey) => {
    const hip = [T[thighKey].px, T[thighKey].py], knee = tp.knee, ankle = [T[footKey].px, T[footKey].py];
    // c = where the foot is DRAWN; tgt = where the pose ASKED for the ankle (differ once an unreachable target is solved)
    const A = pose.ankle || R.ankle, tgt = footKey === 'foot' ? A : (pose.fankle || [A[0] - 0.9, A[1]]);   // -0.9 = FAR in live.js
    out[name] = { kind: 'knee', a: hip, b: knee, c: ankle, tgt, l1: R.thighL, l2: R.shinL, k1: 1, k2: 1 };
  };
  leg('leg', T.near, 'thigh', 'foot'); leg('fleg', T.far, 'fthigh', 'ffoot');
  const arm = (name, ar, up, fo) => { if (!ar) return;
    out[name] = { kind: 'elbow', a: ar.shoulder, b: ar.elbow, c: ar.wrist, l1: R.upperL, l2: R.foreL, k1: T[up].k, k2: T[fo].k, hand: ar.hand } };
  arm('arm', T.arm, 'upper', 'fore'); arm('farm', T.farm, 'fupper', 'ffore');
  return out;
}

// ---------------------------------------------------------------- palette for the contact sheets
const PAL = (() => {
  const base = { 1: [236, 172, 132], 6: [92, 56, 30], 11: [60, 130, 220], 16: [60, 70, 90], 21: [235, 235, 235], 26: [200, 60, 60], 31: [170, 175, 185], 36: [90, 90, 100], 41: [60, 60, 70] };
  const tone = [0.28, 0.62, 0.82, 1.0, 1.18];
  const p = Array.from({ length: 64 }, (_, i) => [i * 4, i * 4, i * 4]);
  for (const [b, c] of Object.entries(base)) for (let t = 0; t < 5; t++) p[+b + t] = c.map(v => Math.max(0, Math.min(255, Math.round(v * tone[t]))));
  p[0] = [30, 34, 44];
  return p;
})();

// ---------------------------------------------------------------- the checks
const report = { tol: TOL, generated: new Date().toISOString(), moves: {} };
const summary = [];     // {move, body, severity, issues[]}
const statPool = { seglen: [], jumpRatio: [], floorLow: [] };

// floor row per body: lowest figure row of the rest pose, and what the body data predicts (shoe bottom)
const floorOf = {};
for (const base of ['m', 'f']) {
  const B = LIVE.body(base, null);
  floorOf[base] = { fromData: Math.floor(B.shoe[3]) };   // sole line of the rest shoe capsule; equals the lowest rest-pose figure row
}

function figure(B, base, mv, T, opts) {
  const z = new Uint8Array(W * H);
  const img = LIVE.frame(B, T, D.owner[base], z, z, opts);
  return img;
}
function lowestRow(img) { for (let y = H - 1; y >= 0; y--) for (let x = 0; x < W; x++) if (img[y * W + x]) return y; return -1 }

for (const base of ['m', 'f']) {   // rest-pose floor row, measured
  const B = LIVE.body(base, null);
  const img = figure(B, base, null, LIVE.rig(B, {}), { noOwnerLegs: false, toe: B.toe });
  floorOf[base].rest = lowestRow(img);
}

for (const key of moves) {
  report.moves[key] = {};
  for (const base of ['m', 'f']) {
    const mv = D.moves[key][base], B = LIVE.body(base, null), n = mv.poses.length;
    const opts = { noOwnerLegs: !!mv.noOwnerLegs, toe: B.toe };
    const floor = floorOf[base].fromData;
    const L = [], imgs = [], Ts = [];
    for (let i = 0; i < n; i++) {
      const T = LIVE.rig(B, mv.poses[i]); Ts[i] = T;
      L.push(limbs(B, mv.poses[i], T));
      const img = figure(B, base, mv, T, opts); imgs.push(img);
    }
    const res = { frames: n, loop: mv.loop, checks: {} };
    // informational: legs whose REQUESTED ankle is out of reach, whatever gets drawn (Fix 1 changes the drawing, not the pose data)
    const reqOver = []; L.forEach((l, i) => { for (const nm of ['leg', 'fleg']) { const q = l[nm]; if (!q) continue; const o = dist(q.a, q.tgt) - (q.l1 + q.l2); if (o > TOL.overreach) reqOver.push({ frame: i, limb: nm, over: r3(o) }) } });
    const issues = [];
    const names = [...new Set(L.flatMap(l => Object.keys(l)))];
    const restL = limbs(B, {}, LIVE.rig(B, {})), restSign = {};   // bend direction of the rest pose; far limbs share their near limb's
    for (const k of Object.keys(restL)) restSign[k] = Math.sign(bendDeg(restL[k].a, restL[k].b, restL[k].c)) || (restL[k].kind === 'knee' ? 1 : -1);

    // 1 + 2 + 3 per limb
    const seglen = {}, reach = [], bend = []; let seglenSeen = false;
    for (const nm of names) {
      const t1 = [], t2 = [];
      let flip = null, sign0 = null;
      for (let i = 0; i < n; i++) {
        const q = L[i][nm]; if (!q) continue;
        const s1 = dist(q.a, q.b) / q.k1, s2 = dist(q.b, q.c) / q.k2;    // c is the IK TARGET, so s2 grows when the limb is clamped
        t1.push(s1); t2.push(s2);
        const d = dist(q.a, q.c), lim = q.l1 * q.k1 + q.l2 * q.k2, over = d - lim;
        if (over > TOL.overreach) { reach.push({ frame: i, limb: nm, over: r3(over), dist: r3(d), max: r3(lim) }) }
        else if (over > -TOL.locked) reach.push({ frame: i, limb: nm, over: r3(over), dist: r3(d), max: r3(lim), info: 'locked-straight' });
        const bd = bendDeg(q.a, q.b, q.c), sg = Math.sign(bd);
        if (Math.abs(bd) > TOL.hyper && sign0 == null) sign0 = sg;
        // 'backwards' = opposite to the rest pose's bend direction (taken from the rest rig), beyond the margin
        const rest = restSign[nm.replace(/^f/, '')] || restSign[nm];
        if (Math.abs(bd) > TOL.hyper && sg !== rest) bend.push({ frame: i, limb: nm, angle: r3(bd), why: 'bends-backwards' });
        if (sign0 != null && Math.abs(bd) > TOL.hyper && sg !== sign0) bend.push({ frame: i, limb: nm, angle: r3(bd), why: 'direction-flip' });
      }
      const sp = a => r3(Math.max(...a) - Math.min(...a));
      seglen[nm] = { seg1: { min: r3(Math.min(...t1)), max: r3(Math.max(...t1)), spread: sp(t1) }, seg2: { min: r3(Math.min(...t2)), max: r3(Math.max(...t2)), spread: sp(t2) } };
      statPool.seglen.push(sp(t1), sp(t2));
      if (sp(t1) > TOL.seglen) issues.push({ sev: sp(t1) * 5, text: `seglen ${nm} upper/thigh spread ${sp(t1)}` });
      if (sp(t2) > TOL.seglen && !seglenSeen) { seglenSeen = true; issues.push({ sev: 0.5, text: `seglen lower segment (elbow/knee->target) varies up to ${sp(t2)}px: same cause as reach` }) }
    }
    res.checks.seglen = { tol: TOL.seglen, limbs: seglen, fail: Object.values(seglen).some(s => s.seg1.spread > TOL.seglen || s.seg2.spread > TOL.seglen) };
    const overs = reach.filter(r => !r.info), locked = reach.filter(r => r.info);
    res.checks.reach = { fail: overs.length > 0, overreach: overs, lockedStraight: locked, requestedLegOver: reqOver, worst: overs.length ? Math.max(...overs.map(o => o.over)) : 0 };
    if (overs.length) issues.push({ sev: res.checks.reach.worst * 5 + overs.length * 0.05, text: `reach ${overs.length} frames over, worst target ${res.checks.reach.worst}px beyond reach (${[...new Set(overs.map(o => o.limb))].join(',')})` });
    res.checks.bend = { fail: bend.length > 0, violations: bend };
    if (bend.length) issues.push({ sev: 3 + bend.length * 0.1, text: `bend ${bend.length} frames (${[...new Set(bend.map(b => b.why + ':' + b.limb))].join(',')})` });

    // 4 bounds
    const edge = [], floorV = [], lows = [];
    for (let i = 0; i < n; i++) {
      const img = imgs[i]; let hit = new Set;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (img[y * W + x] && (x === 0 || y === 0 || x === W - 1 || y === H - 1)) hit.add(y === 0 ? 'top' : y === H - 1 ? 'bottom' : x === 0 ? 'left' : 'right');
      if (hit.size) edge.push({ frame: i, edges: [...hit] });
      const lo = lowestRow(img); lows.push(lo); statPool.floorLow.push(lo - floor);
      if (Math.abs(lo - floor) > TOL.floor) floorV.push({ frame: i, lowestRow: lo, floorRow: floor, off: lo - floor, kind: lo > floor ? 'below-floor' : 'above-floor' });
    }
    const sink = floorV.filter(f => f.off > TOL.sink);
    res.checks.bounds = { fail: edge.length > 0 || sink.length > 0, note: 'offFloor is informational: seated/lying/plank moves legitimately sit away from the standing floor row. Only edge contact and sinking more than tol.sink rows below it fail.', floorRow: floor, floorRowFromShoeData: floorOf[base].fromData, edgeTouch: edge, offFloor: floorV, lowestRows: lows };
    if (edge.length) issues.push({ sev: 4 + edge.length * 0.1, text: `bounds ${edge.length} frames touch edge (${[...new Set(edge.flatMap(e => e.edges))].join(',')})` });
    if (sink.length) issues.push({ sev: 1 + Math.max(...sink.map(f => f.off)) * 0.5, text: `floor ${sink.length} frames sink below floor row ${floor}, worst ${Math.max(...sink.map(f => f.off))} rows` });

    // 5 jump: per-joint displacement between consecutive frames (wrap included for loops)
    const jp = f => { const o = {}; for (const nm of names) { const q = L[f][nm]; if (!q) continue; o[nm + '.a'] = q.a; o[nm + '.b'] = q.b; if (q.hand) o[nm + '.hand'] = q.hand; else o[nm + '.c'] = q.c }   // arms: the DRAWN hand (the wrist target is not what gets drawn); legs: the foot, which is drawn at the target
      o.hip = Ts[f].hip; return o };
    const J = []; for (let i = 0; i < n; i++) J.push(jp(i));
    const cj = (f, j) => J[f][j];
    const steps = [];   // {from,to,joint,d,wrap}
    const pairs = []; for (let i = 0; i + 1 < n; i++) pairs.push([i, i + 1, false]);
    if (mv.loop === 'forward' || !mv.loop) pairs.push([n - 1, 0, true]);
    for (const [f, t, wrap] of pairs) for (const j of Object.keys(J[f])) if (J[t][j]) steps.push({ from: f, to: t, joint: j, d: dist(J[f][j], J[t][j]), wrap });
    const inner = steps.filter(s => !s.wrap).map(s => s.d);
    const nz = inner.filter(d => d > 0.01);
    const med = median(nz.length ? nz : [0.01]);
    const jumps = steps.filter(s => s.d > TOL.jumpMin && s.d > TOL.jumpMult * med).map(s => ({ ...s, d: r3(s.d), ratio: r3(s.d / med) }));
    steps.forEach(s => statPool.jumpRatio.push(s.d / med));
    // collapse to one entry per frame pair (largest joint)
    const byPair = new Map(); for (const j of jumps) { const k = j.from + '>' + j.to; if (!byPair.has(k) || byPair.get(k).d < j.d) byPair.set(k, j) }
    const jl = [...byPair.values()];
    res.checks.jump = { fail: jl.length > 0, medianStep: r3(med), maxStep: r3(Math.max(0, ...steps.filter(s => !s.wrap).map(s => s.d))), jumps: jl,
      note: 'wrap entries (last->first frame of a forward loop) are real seams only if the move is not meant to reset' };
    const inJ = jl.filter(j => !j.wrap), wrJ = jl.filter(j => j.wrap);
    if (inJ.length) issues.push({ sev: Math.max(...inJ.map(j => j.ratio)) * 0.4, text: `jump ${inJ.length} transitions, worst ${inJ.reduce((a, b) => a.d > b.d ? a : b).joint} ${inJ.reduce((a, b) => a.d > b.d ? a : b).d}px (x${Math.max(...inJ.map(j => j.ratio))} median)` });
    if (wrJ.length) issues.push({ sev: wrJ[0].ratio * 0.15, text: `loop-seam ${wrJ[0].joint} ${wrJ[0].d}px (x${wrJ[0].ratio} median)` });

    res.fail = res.checks.seglen.fail || res.checks.reach.fail || res.checks.bend.fail || res.checks.bounds.fail || res.checks.jump.fail;
    report.moves[key][base] = res;
    summary.push({ move: key, body: base, fail: res.fail, sev: issues.reduce((a, b) => a + b.sev, 0), issues: issues.sort((a, b) => b.sev - a.sev) });

    if (sheets) {   // contact sheet: frames side by side, wrapped at 8 per row, 2x, joints marked
      const per = Math.min(n, 8), rows = Math.ceil(n / per), S = 2, cw = W * S, ch = H * S, sw = cw * per, sh = ch * rows;
      const rgb = new Uint8Array(sw * sh * 3);
      for (let f = 0; f < n; f++) {
        const ox = (f % per) * cw, oy = Math.floor(f / per) * ch, img = imgs[f];
        const px = (x, y, c) => { if (x >= 0 && y >= 0 && x < sw && y < sh) rgb.set(c, (y * sw + x) * 3) };
        for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const code = img[(y >> 1) * W + (x >> 1)]; px(ox + x, oy + y, code ? PAL[code] || [255, 0, 255] : PAL[0]) }
        const dot = (p, c) => { const x = Math.round(p[0] * S), y = Math.round(p[1] * S); px(ox + x, oy + y, c); px(ox + x + 1, oy + y, c); px(ox + x, oy + y + 1, c); px(ox + x + 1, oy + y + 1, c) };
        if (!clean) for (const nm of names) { const q = L[f][nm]; if (!q) continue; dot(q.b, [255, 40, 40]); dot(q.c, [40, 255, 40]) }   // red = knee/elbow, green = ankle/wrist target
        for (let x = 0; x < cw; x++) { px(ox + x, oy + ch - 1, [70, 70, 80]) }
        for (let y = 0; y < ch; y++) px(ox + cw - 1, oy + y, [70, 70, 80]);
        // floor row marker
        if (!clean) { px(ox, oy + floor * S + S, [255, 200, 0]); px(ox + 1, oy + floor * S + S, [255, 200, 0]) }
      }
      Deno.writeFileSync(join(outDir, 'sheets', `${key}_${base}.png`), pngWriteRGB(sw, sh, rgb));
    }
  }
}

// ---------------------------------------------------------------- output
report.floorRows = floorOf;
const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return r3(s[Math.min(s.length - 1, Math.floor(p * s.length))]) };
report.distributions = {
  segLenSpread: { n: statPool.seglen.length, p50: pct(statPool.seglen, .5), p75: pct(statPool.seglen, .75), p90: pct(statPool.seglen, .9), p99: pct(statPool.seglen, .99), max: pct(statPool.seglen, 1) },
  jumpOverMedian: { n: statPool.jumpRatio.length, p50: pct(statPool.jumpRatio, .5), p90: pct(statPool.jumpRatio, .9), p99: pct(statPool.jumpRatio, .99), p999: pct(statPool.jumpRatio, .999), max: pct(statPool.jumpRatio, 1) },
  lowestRowMinusFloor: { p01: pct(statPool.floorLow, .01), p50: pct(statPool.floorLow, .5), p99: pct(statPool.floorLow, .99), max: pct(statPool.floorLow, 1) },
};
report.summary = { pairs: summary.length, clean: summary.filter(s => !s.fail).length, failing: summary.filter(s => s.fail).length };
Deno.mkdirSync(outDir, { recursive: true });
Deno.writeTextFileSync(join(outDir, 'rig_baseline.json'), JSON.stringify(report, null, 1));

const tally = c => summary.filter(s => report.moves[s.move][s.body].checks[c].fail).length;
console.log(`${moves.length} moves x 2 bodies = ${summary.length} pairs; clean ${report.summary.clean}, failing ${report.summary.failing}`);
console.log(`per check failing pairs: seglen ${tally('seglen')}, reach ${tally('reach')}, bend ${tally('bend')}, bounds ${tally('bounds')}, jump ${tally('jump')}`);
{ const legR = summary.filter(s => report.moves[s.move][s.body].checks.reach.overreach.some(o => /leg/.test(o.limb))).length,
        armR = summary.filter(s => report.moves[s.move][s.body].checks.reach.overreach.some(o => /arm/.test(o.limb))).length,
        reqR = summary.filter(s => report.moves[s.move][s.body].checks.reach.requestedLegOver.length).length;
  console.log(`reach failing pairs by limb: legs ${legR}, arms ${armR}  |  legs whose REQUESTED ankle is out of reach (pose data, not drawing): ${reqR}`) }
console.log(`floor row (lowest rest-pose figure row): m ${floorOf.m.rest}, f ${floorOf.f.rest}  (body data floor(shoe[3]) gives m ${floorOf.m.fromData}, f ${floorOf.f.fromData})`);
if (wantStats) console.log('distributions', JSON.stringify(report.distributions, null, 1));
console.log('\nworst offenders (severity = rough weighting, higher is worse):');
summary.filter(s => s.fail).sort((a, b) => b.sev - a.sev).slice(0, 25).forEach(s =>
  console.log(`  ${s.move}/${s.body}  sev ${s.sev.toFixed(1)}  ${s.issues.slice(0, 3).map(i => i.text).join(' | ')}`));
console.log(`\nJSON: ${join(outDir, 'rig_baseline.json')}` + (sheets ? `\nsheets: ${join(outDir, 'sheets')}/<move>_<body>.png` : ''));
Deno.exit(report.summary.failing ? 1 : 0);

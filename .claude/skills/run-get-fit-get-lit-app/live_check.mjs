// Get Fit Get Lit - headless check for live.js, the live body-build renderer.
//
// live.js draws every exercise from poses + a body rig instead of a sprite sheet, so a change to it
// (or to img/live/*.json) can silently break one move for one body. Opening 53 moves x 2 bodies in a
// browser is slow; this runs the same code in Deno in a couple of seconds.
//
//   deno run --allow-read .claude/skills/run-get-fit-get-lit-app/live_check.mjs
//   deno run --allow-read --allow-write=<dir> .claude/skills/run-get-fit-get-lit-app/live_check.mjs \
//        --dump goblet m <dir>/goblet.png
//
// live.js is DOM-free apart from load(), which uses fetch + Image + canvas to read the three
// greyscale PNGs in img/live/. We stub exactly those three and nothing else.

// node:zlib is built into Deno. Nothing else is imported on purpose: this script must not touch
// the network, so there is no jsr:/npm: dependency to fetch (an early version imported jsr:@std/path
// and set off the machine's firewall on first run).
import { inflateSync, deflateSync } from 'node:zlib';

// .../<repo>/.claude/skills/run-get-fit-get-lit-app/live_check.mjs -> <repo>
const ROOT = new URL('../../../', import.meta.url).pathname.replace(/\/$/, '');
const join = (...p) => p.join('/').replace(/\/+/g, '/');
const W = 128, H = 96;

// ---------------------------------------------------------------- tiny PNG in/out
const CRC = (() => { const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c }
  return b => { let c = -1; for (const x of b) c = t[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0 } })();

// Decode 8-bit greyscale (colour type 0) - what img/live/*.png are. Anything else is rejected
// loudly rather than quietly mis-read.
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

function pngWriteGrey(w, h, px) {
  const raw = new Uint8Array((w + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w + 1)] = 0; raw.set(px.subarray(y * w, y * w + w), y * (w + 1) + 1) }
  const chunk = (tag, data) => { const b = new Uint8Array(12 + data.length), dv = new DataView(b.buffer);
    dv.setUint32(0, data.length); b.set([...tag].map(c => c.charCodeAt(0)), 4); b.set(data, 8);
    dv.setUint32(8 + data.length, CRC(b.subarray(4, 8 + data.length))); return b };
  const ihdr = new Uint8Array(13), dv = new DataView(ihdr.buffer);
  dv.setUint32(0, w); dv.setUint32(4, h); ihdr[8] = 8; ihdr[9] = 0;
  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr),
    chunk('IDAT', new Uint8Array(deflateSync(raw))), chunk('IEND', new Uint8Array(0))];
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0; for (const p of parts) { out.set(p, o); o += p.length }
  return out;
}

// ---------------------------------------------------------------- the three browser bits live.js needs
const decoded = new Map();
globalThis.fetch = async url => {
  const path = join(ROOT, String(url));
  const text = await Deno.readTextFile(path);
  return { json: async () => JSON.parse(text), text: async () => text, ok: true };
};
globalThis.Image = class {
  get src() { return this._src }   // without this getter drawImage() sees im.src === undefined and falls back to bg.png
  set src(v) { this._src = v; try { const g = pngGrey(Deno.readFileSync(join(ROOT, v))); decoded.set(v, g);
      this.width = g.w; this.height = g.h; queueMicrotask(() => this.onload && this.onload()) }
    catch (e) { queueMicrotask(() => this.onerror && this.onerror(e)) } }
};
globalThis.document = { createElement: () => ({
  getContext: () => ({
    drawImage(im) { this._g = decoded.get(im.src); if (!this._g) throw new Error('image not decoded: ' + im.src) },
    // grey() only reads the red byte of each pixel, so RGBA with grey in R is enough
    getImageData(_x, _y, w, h) { const g = this._g, d = new Uint8ClampedArray(w * h * 4);
      for (let i = 0; i < w * h; i++) { d[i * 4] = g.px[i]; d[i * 4 + 3] = 255 } return { data: d } },
  }),
}) };
// live.js declares `const LIVE = ...`. A `const` inside eval() stays inside that eval's own scope -
// it never reaches the global one - so take eval's completion value instead by appending `;LIVE`.
// (In the browser this does not arise: there it is a real top-level declaration in a classic script.)
const LIVE = (0, eval)(await Deno.readTextFile(join(ROOT, 'live.js')) + '\n;LIVE');

// ---------------------------------------------------------------- checks
await LIVE.load();
const moves = Object.keys(LIVE.data().moves).sort();
const BUILDS = [
  { name: 'plain',  build: b => ({ base: b, parts: null, hair: null }) },
  { name: 'hair',   build: b => ({ base: b, parts: null, hair: LIVE.HAIR[LIVE.HAIR.length - 1] }) },
  { name: 'parts',  build: b => ({ base: b, parts: Object.fromEntries(Object.keys(LIVE.PARTS).map(k => [k, 1])), hair: null }) },
];

// how many frames the Aseprite sheet has, to cross-check the live port against the baked art
function sheetFrames(key, base) {
  try { const b = Deno.readFileSync(join(ROOT, 'img', `${key}_${base}_sheet.png`));
    return new DataView(b.buffer, b.byteOffset).getUint32(20) / H } catch { return null }
}

const args = Deno.args;
if (args[0] === '--dump') {
  const [, key, base = 'm', where] = args;
  if (!LIVE.has(key)) { console.error(`no move "${key}". have: ${moves.join(' ')}`); Deno.exit(1) }
  const { a, codes } = await LIVE.frames(key, { base, parts: null, hair: null });
  const strip = new Uint8Array(W * H * a.n);
  for (let i = 0; i < strip.length; i++) strip[i] = codes[i] * 4;   // codes are 0-58: scale to visible grey
  // defaults to the CURRENT directory, never the repo - pass a scratch path to keep git clean
  const out = where || join(Deno.cwd(), `live_${key}_${base}.png`);
  Deno.writeFileSync(out, pngWriteGrey(W, H * a.n, strip));
  console.log(`${key}/${base}: ${a.n} frames ${a.w}x${a.h}, durations ${a.dur.slice(0, 4).join(',')}...`);
  console.log(`wrote ${out} (frames stacked top to bottom, greyscale = colour-slot code x4)`);
  Deno.exit(0);
}

const bad = [];
let checked = 0;
for (const key of moves) {
  for (const base of ['m', 'f']) {
    const want = sheetFrames(key, base);
    for (const { name, build } of BUILDS) {
      let r;
      try { r = await LIVE.frames(key, build(base)) }
      catch (e) { bad.push(`${key}/${base}/${name}: threw ${e.message}`); continue }
      checked++;
      const lit = r.codes.reduce((n, v) => n + (v ? 1 : 0), 0);
      const distinct = new Set(r.codes).size;
      if (r.a.n === 0) bad.push(`${key}/${base}/${name}: no frames`);
      else if (lit === 0) bad.push(`${key}/${base}/${name}: every pixel blank`);
      else if (distinct < 4) bad.push(`${key}/${base}/${name}: only ${distinct} colours - figure likely missing`);
      else if (r.a.w !== W || r.a.h !== H) bad.push(`${key}/${base}/${name}: ${r.a.w}x${r.a.h}, expected ${W}x${H}`);
      // the live port is meant to reproduce the sheet: same frame count
      else if (name === 'plain' && want && r.a.n !== want) bad.push(`${key}/${base}: ${r.a.n} live frames vs ${want} in the sprite sheet`);
    }
  }
}

console.log(`${moves.length} moves x 2 bodies x ${BUILDS.length} builds = ${checked} renders`);
if (bad.length) { console.error(`\nFAIL (${bad.length}):`); bad.forEach(b => console.error('  ' + b)); Deno.exit(1) }
console.log('all renders produced a figure, at 128x96, with the sprite sheet\'s frame count. OK');

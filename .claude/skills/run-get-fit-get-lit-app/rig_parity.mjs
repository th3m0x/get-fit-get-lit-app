// Get Fit Get Lit - Lua/JS rig parity check. A pose that bakes one way (pose_lib.lua, Aseprite) and renders another
// (live.js) is worse than any rig bug, so this proves L.rig (Lua) and LIVE.rig (JS) agree on every joint.
//
//   deno run --allow-read --allow-write=/private/tmp/claude-501/s/899519863657/scratchpad --allow-run=/Applications/Aseprite.app/Contents/MacOS/aseprite \
//        .claude/skills/run-get-fit-get-lit-app/rig_parity.mjs [--out DIR] [--aseprite PATH] [--lib PATH/pose_lib.lua]
//
// Samples EVERY pose of all 53 moves x 2 bodies from img/live/moves.json (~2000 poses) plus synthetic poses with
// unreachable / over-folded ankle targets, builds one Lua data file (bodies from img/live/bodies.json, so only the
// rig MATH is compared, not the two copies of the body tables), and has Aseprite's Lua run pose_lib.lua on it.
// Compared per pose: torso/thigh/shin/foot (near+far), upper/fore (near+far), head segments (px,py,a,k), both knees,
// both arms' hand/wrist/elbow/shoulder, hip, chestY, leanDeg. Tolerance 1e-6. Exit 0 = identical.
// Offline: aseprite runs in batch mode, nothing is fetched.
const ROOT = new URL('../../../', import.meta.url).pathname.replace(/\/$/, '');
const join = (...p) => p.join('/').replace(/\/+/g, '/');
let out = '/private/tmp/claude-501/s/899519863657/scratchpad', ase = '/Applications/Aseprite.app/Contents/MacOS/aseprite',
    lib = '/Users/michaelfletcher/Code/get-fit-get-lit/aseprite/pose_lib.lua';
for (let i = 0; i < Deno.args.length; i++) { const a = Deno.args[i];
  if (a === '--out') out = Deno.args[++i]; else if (a === '--aseprite') ase = Deno.args[++i]; else if (a === '--lib') lib = Deno.args[++i] }

// load live.js with the same browser stubs as rig_check (rig() itself needs none of them)
globalThis.fetch = async url => { const t = await Deno.readTextFile(join(ROOT, String(url))); return { json: async () => JSON.parse(t), text: async () => t, ok: true } };
const LIVE = (0, eval)(await Deno.readTextFile(join(ROOT, 'live.js')) + '\n;LIVE');
const bodies = JSON.parse(await Deno.readTextFile(join(ROOT, 'img/live/bodies.json')));
const moves = JSON.parse(await Deno.readTextFile(join(ROOT, 'img/live/moves.json')));

const lua = v => v === null || v === undefined ? 'nil' : Array.isArray(v) ? '{' + v.map(lua).join(',') + '}'
  : typeof v === 'object' ? '{' + Object.entries(v).filter(([, x]) => x !== null).map(([k, x]) => `[${JSON.stringify(k)}]=${lua(x)}`).join(',') + '}'
  : typeof v === 'string' ? JSON.stringify(v) : String(v);

const cases = [];
for (const key of Object.keys(moves).sort()) for (const base of ['m', 'f'])
  moves[key][base].poses.forEach((p, i) => cases.push({ name: `${key}/${base}#${i}`, body: base, pose: p }));
for (const base of ['m', 'f']) {   // synthetic: far past reach, folded onto the hip, far side the same, with and without a wrist
  const R = LIVE.rig(bodies[base], {}).R;
  [[ [200, 150] ], [ [R.hip[0] + 0.5, R.hip[1] + 1] ], [ [R.hip[0] - 40, R.hip[1] + 5] ], [ [R.hip[0], R.hip[1] + R.thighL + R.shinL + 0.004] ]].forEach(([a], i) =>
    cases.push({ name: `synthetic/${base}#${i}`, body: base, pose: { hip: [R.hip[0], R.hip[1]], ankle: a, fankle: [a[0] - 3, a[1] - 2], foot: 20, footFollow: 10, wrist: [R.hip[0] + 90, R.hip[1]], fwrist: [R.hip[0] - 90, R.hip[1] + 20], lean: 30 } }));
}
const num = (path, v) => (typeof v === 'number' && isFinite(v)) ? [path, v] : null;
function expectOf(T) {
  const o = [];
  for (const s of ['torso', 'thigh', 'shin', 'foot', 'fthigh', 'fshin', 'ffoot', 'upper', 'fore', 'fupper', 'ffore', 'head'])
    if (T[s]) for (const f of ['px', 'py', 'a', 'k']) { const e = num(`${s}.${f}`, T[s][f]); if (e) o.push(e) }
  for (const [n, p] of [['near.knee', T.near.knee], ['far.knee', T.far.knee]]) o.push([`${n}.1`, p[0]], [`${n}.2`, p[1]]);
  for (const a of ['arm', 'farm']) if (T[a]) for (const j of ['hand', 'wrist', 'elbow', 'shoulder']) o.push([`${a}.${j}.1`, T[a][j][0]], [`${a}.${j}.2`, T[a][j][1]]);
  o.push(['hip.1', T.hip[0]], ['hip.2', T.hip[1]], ['chestY', T.chestY], ['leanDeg', T.leanDeg]);
  return o;
}
for (const c of cases) c.expect = expectOf(LIVE.rig(bodies[c.body], c.pose));
// Lua's `farm` is absent exactly when JS's is; a case where only one side has it shows up as "missing in Lua".
await Deno.mkdir(out, { recursive: true });
const dataFile = join(out, 'parity_data.lua');
await Deno.writeTextFile(dataFile, `return { bodies = ${lua(bodies)}, cases = {\n${cases.map(c => `{name=${JSON.stringify(c.name)},body=${JSON.stringify(c.body)},pose=${lua(c.pose)},expect=${lua(c.expect)}}`).join(',\n')}\n} }\n`);
// NB: aseprite needs --script-param BEFORE --script
const r = await new Deno.Command(ase, { args: ['--batch', '--script-param', `data=${dataFile}`, '--script-param', `lib=${lib}`, '--script', join(ROOT, '.claude/skills/run-get-fit-get-lit-app/rig_parity.lua')], stdout: 'piped', stderr: 'piped' }).output();
const txt = new TextDecoder().decode(r.stdout) + new TextDecoder().decode(r.stderr);
console.log(`JS cases: ${cases.length} (${cases.reduce((n, c) => n + c.expect.length, 0)} values)`);
console.log(txt.split('\n').filter(l => !/mach_o_image|process_memory/.test(l)).join('\n').trim());
if (!/PARITY /.test(txt)) { console.error('FAIL: the Lua side did not report (did aseprite run?)'); Deno.exit(2) }
Deno.exit(r.code === 0 && /failures=0/.test(txt) ? 0 : 1);

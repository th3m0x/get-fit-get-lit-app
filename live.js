// Live drawing of the player: the same pose system the Aseprite scripts use (aseprite/pose_lib.lua in the art
// folder), ported line for line, so any body build can do every move. Data comes from img/live/ (tools/live_data.py):
// each move's frame poses and props, each body frame's rig and its owner-drawn head and shoes. With no build
// options it matches the sprite sheets pixel for pixel (checked for all 53 moves, both bodies).
// Works in Aseprite palette indexes; frames() returns app colour-slot codes, like a sprite sheet.
const LIVE = (() => {
  const W = 128, H = 96, FAR = -0.9, LX = 0.55, LY = -0.83;
  const IDX = { skin: 1, hair: 6, top: 11, shorts: 16, shoes: 21, socks: 26, metal: 31, pad: 36, plate: 41 };
  const CODE = new Uint8Array(256); for (let i = 1; i <= 45; i++) CODE[i] = i;
  Object.entries({ 46: 51, 47: 52, 48: 53, 49: 55, 50: 56, 51: 57, 52: 58 }).forEach(([a, b]) => CODE[a] = b);
  const rot = (x, y, a) => { const c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, x * s + y * c] };
  const len = (x, y) => Math.sqrt(x * x + y * y), rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;

  // ------------------------------------------------------------ rig
  function rest(B) {
    const R = {};
    R.hip = [B.thigh[0], B.thigh[1]]; R.knee = [B.thigh[2], B.thigh[3]]; R.ankle = [B.shin[2], B.shin[3]];
    R.neck = [B.neck[0], B.neck[1]]; R.shoulder = [B.upper[0], B.upper[1]]; R.elbow = [B.upper[2], B.upper[3]];
    R.wrist = [B.fore[2], B.fore[3]]; R.toe = [B.shoe[2], B.shoe[3]];
    R.handC = [(B.hand[0] + B.hand[2]) / 2, (B.hand[1] + B.hand[3]) / 2];
    R.lean = deg(Math.atan2(R.neck[0] - R.hip[0], -(R.neck[1] - R.hip[1])));
    R.thighL = len(R.knee[0] - R.hip[0], R.knee[1] - R.hip[1]);
    R.shinL = len(R.ankle[0] - R.knee[0], R.ankle[1] - R.knee[1]);
    R.upperL = len(R.elbow[0] - R.shoulder[0], R.elbow[1] - R.shoulder[1]);
    R.foreL = len(R.wrist[0] - R.elbow[0], R.wrist[1] - R.elbow[1]);
    return R;
  }
  function ik(ax, ay, tx, ty, l1, l2, s) {
    const dx = tx - ax, dy = ty - ay;
    const d = Math.max(Math.abs(l1 - l2) + 0.01, Math.min(l1 + l2 - 0.01, len(dx, dy)));
    const base = Math.atan2(dy, dx);
    const c = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d);
    const al = Math.acos(Math.max(-1, Math.min(1, c)));
    // 3rd/4th results: the end of the chain as solved (the target pulled back inside reach). Legs draw the foot there.
    return [ax + l1 * Math.cos(base + s * al), ay + l1 * Math.sin(base + s * al), ax + d * Math.cos(base), ay + d * Math.sin(base)];
  }
  function rig(B, pose) {
    const R = rest(B), T = { R };
    const seg = (name, rx, ry, px, py, a, k, ax, ay) => { T[name] = { rx, ry, px, py, a, k, ax, ay } };
    const turnOf = (vx0, vy0, vx, vy) => Math.atan2(vy, vx) - Math.atan2(vy0, vx0);
    const hip = pose.hip || R.hip, hx = hip[0], hy = hip[1];
    const ab = rad((pose.lean ?? R.lean) - R.lean);
    const torsoPt = p => { const [u, v] = rot(p[0] - R.hip[0], p[1] - R.hip[1], ab); return [hx + u, hy + v] };
    seg('torso', R.hip[0], R.hip[1], hx, hy, ab);
    function leg(name, off, ankle, foot, follow) {
      const [hipx, hipy] = torsoPt([R.hip[0] + off, R.hip[1]]);
      // the foot is drawn at the SOLVED ankle, never at the requested target: an unreachable target must not detach the foot
      const [kx, ky, ax, ay] = ik(hipx, hipy, ankle[0], ankle[1], R.thighL, R.shinL, -1);
      seg(name + 'thigh', R.hip[0] + off, R.hip[1], hipx, hipy, turnOf(R.knee[0] - R.hip[0], R.knee[1] - R.hip[1], kx - hipx, ky - hipy));
      seg(name + 'shin', R.knee[0] + off, R.knee[1], kx, ky, turnOf(R.ankle[0] - R.knee[0], R.ankle[1] - R.knee[1], ax - kx, ay - ky));
      let fa = rad(foot ?? 0);
      if (follow != null) fa = T[name + 'shin'].a + rad(follow);
      seg(name + 'foot', R.ankle[0] + off, R.ankle[1], ax, ay, fa);
      return { knee: [kx, ky] };
    }
    const A = pose.ankle || R.ankle, FA = pose.fankle || [A[0] + FAR, A[1]];
    T.near = leg('', 0, A, pose.foot, pose.footFollow);
    T.far = leg('f', FAR, FA, pose.ffoot ?? pose.foot, pose.ffootFollow ?? (!pose.fankle ? pose.footFollow : null));
    function arm(name, off, spec, bend, k1, k2) {
      k1 = k1 ?? 1; k2 = k2 ?? 1;
      const [sx, sy] = torsoPt([R.shoulder[0] + off, R.shoulder[1]]);
      let wx, wy;
      if (spec.wrist) [wx, wy] = spec.wrist;
      else if (spec.reach) { wx = sx + spec.reach[0]; wy = sy + spec.reach[1] }
      else if (spec.reachA) { const a = rad(spec.reachA[0]), f = spec.reachA[1] * (R.upperL + R.foreL); wx = sx + f * Math.sin(a); wy = sy + f * Math.cos(a) }
      else if (spec.hold) { const [u, v] = rot(spec.hold[0], spec.hold[1], ab); wx = sx + u; wy = sy + v }
      else [wx, wy] = torsoPt(R.wrist);
      const [ex, ey] = ik(sx, sy, wx, wy, R.upperL * k1, R.foreL * k2, bend ?? 1);
      const ux = R.elbow[0] - R.shoulder[0], uy = R.elbow[1] - R.shoulder[1];
      seg(name + 'upper', R.shoulder[0] + off, R.shoulder[1], sx, sy, turnOf(ux, uy, ex - sx, ey - sy), k1, ux / R.upperL, uy / R.upperL);
      const fx = R.wrist[0] - R.elbow[0], fy = R.wrist[1] - R.elbow[1];
      seg(name + 'fore', R.elbow[0] + off, R.elbow[1], ex, ey, turnOf(fx, fy, wx - ex, wy - ey), k2, fx / R.foreL, fy / R.foreL);
      const s = T[name + 'fore'];
      let hx0 = R.handC[0] + off - s.rx, hy0 = R.handC[1] - s.ry;
      const al = hx0 * s.ax + hy0 * s.ay; hx0 += (s.k - 1) * al * s.ax; hy0 += (s.k - 1) * al * s.ay;
      const [u, v] = rot(hx0, hy0, s.a);
      return { hand: [s.px + u, s.py + v], wrist: [wx, wy], elbow: [ex, ey], shoulder: [sx, sy] };
    }
    T.arm = arm('', 0, { wrist: pose.wrist, reach: pose.reach, reachA: pose.reachA, hold: pose.hold }, pose.elbow, pose.upperK, pose.foreK);
    if (pose.fwrist || pose.freach || pose.freachA || pose.fhold)
      T.farm = arm('f', -1.6, { wrist: pose.fwrist, reach: pose.freach, reachA: pose.freachA, hold: pose.fhold }, pose.felbow, pose.fupperK ?? pose.upperK, pose.fforeK ?? pose.foreK);
    T.hip = [hx, hy];
    const [nx, ny] = torsoPt(R.neck);
    seg('head', R.neck[0], R.neck[1], nx, ny, rad(pose.head ?? 0));
    if (B.headShift) { const [u, v] = rot(B.headShift[0], B.headShift[1], ab); T.head.px += u; T.head.py += v }
    T.chestY = torsoPt([B.chest[2], B.chest[3]])[1];
    T.leanDeg = pose.lean ?? R.lean;
    const still = s => Math.abs(T[s].a) < 0.01 && Math.abs(T[s].px - T[s].rx) < 0.05 && Math.abs(T[s].py - T[s].ry) < 0.05;
    T.feetStill = still('foot') && still('ffoot');
    T.legsStill = T.feetStill && still('thigh') && still('shin') && still('fthigh') && still('fshin');
    return T;
  }

  // ------------------------------------------------------------ parts and drawing
  const cap = (slot, group, z, seg, ax, ay, bx, by, ra, rb, keep) => ({ slot, group, z, ax, ay, bx, by, ra, rb: rb ?? ra, seg, keep });
  const c6 = (t, slot, group, z, seg, grow, keep) => { grow = grow || 0; return cap(slot, group, z, seg, t[0], t[1], t[2], t[3], t[4] + grow, t[5] + grow, keep) };
  function build(B, withFarArm) {
    const P = [], add = p => (P.push(p), p);
    const neckline = (x, y) => y >= B.neckBack + Math.max(0, x - 63.0) * ((B.neckFront - B.neckBack) / 5);
    const teeKeep = (x, y) => neckline(x, y) && y <= B.teeHem;
    const shortsKeep = (x, y) => y >= B.shortsTop && y <= B.shortsHem;
    const far = (t, dx) => [t[0] + dx, t[1], t[2] + dx, t[3], t[4], t[5]];
    if (withFarArm) {
      const fa = t => far(t, -1.6);
      add(c6(fa(B.upper), 'skin', 'fararm', 0, 'fupper')).dim = true;
      add(c6(fa(B.fore), 'skin', 'fararm', 0, 'ffore')).dim = true;
      add(c6(fa(B.hand), 'skin', 'fararm', 0, 'ffore')).dim = true;
      add(c6(fa(B.upper), 'top', 'farsleeve', 0.5, 'fupper', 0.6, (x, y) => y <= B.sleeve)).dim = true;
    }
    // the calf in two pieces: growing from the back of the knee to its widest a few rows down, then tapering to the
    // ankle, so the back of the leg curves out instead of stepping out a whole pixel under the knee
    const cv = B.calf, cx0 = cv[0], ru = Math.max(1, cx0 - (B.thigh[2] - B.thigh[5]));
    const calfUp = [cx0, cv[1] - 1.7, cv[0], cv[1] + 1.6, ru, cv[4]], calfLo = [cv[0], cv[1] + 1.6, cv[2], cv[3] + 0.4, cv[4], cv[5]];
    add(c6(far(B.thigh, FAR), 'skin', 'farleg', 1, 'fthigh')); const fsh = add(c6(far(B.shin, FAR), 'skin', 'farleg', 1, 'fshin'));
    add(c6(far(calfUp, FAR), 'skin', 'farleg', 1, 'fshin')).axis = fsh; add(c6(far(calfLo, FAR), 'skin', 'farleg', 1, 'fshin')).axis = fsh;
    add(c6(far(B.thigh, FAR), 'shorts', 'farshorts', 2, 'fthigh', 0.7, shortsKeep));
    add(cap('socks', 'farsock', 2, 'fshin', B.shin[2] + FAR, B.sockTop, B.shin[2] + FAR - 0.1, B.sockBot, B.shin[5] + 0.4, B.shin[5] + 0.5));
    add(c6(far(B.shoe, -0.5), 'shoes', 'farshoe', 3, 'ffoot'));
    add(c6(B.pelvis, 'skin', 'body', 4, 'torso')); add(c6(B.glute, 'skin', 'body', 4, 'torso')); add(c6(B.waist, 'skin', 'body', 4, 'torso')); add(c6(B.chest, 'skin', 'body', 4, 'torso'));
    if (B.bust) add(c6(B.bust, 'skin', 'body', 4, 'torso'));
    if (B.belly) add(c6(B.belly, 'skin', 'body', 4, 'torso'));
    add(c6(B.neck, 'skin', 'neck', 4, 'torso'));
    add(c6(B.pelvis, 'shorts', 'shorts', 5, 'torso', 0.7, shortsKeep)); add(c6(B.glute, 'shorts', 'shorts', 5, 'torso', 0.7, shortsKeep));
    add(c6(B.chest, 'top', 'top', 6, 'torso', 0.6, teeKeep)); add(c6(B.waist, 'top', 'top', 6, 'torso', 0.7, teeKeep)); add(c6(B.pelvis, 'top', 'top', 6, 'torso', 0.8, teeKeep));
    if (B.bust) add(c6(B.bust, 'top', 'top', 6, 'torso', 0.6, teeKeep)).soft = true;   // soft: plain shirt colour
    if (B.belly) add(c6(B.belly, 'top', 'top', 6, 'torso', 0.6, (x, y) => neckline(x, y) && y <= B.teeHem + 2));
    add(c6(B.thigh, 'skin', 'leg', 7, 'thigh', 0, (x, y) => y >= B.shortsTop)); const sh = add(c6(B.shin, 'skin', 'leg', 7, 'shin')); add(c6(calfUp, 'skin', 'leg', 7, 'shin')).axis = sh; add(c6(calfLo, 'skin', 'leg', 7, 'shin')).axis = sh;
    add(c6(B.thigh, 'shorts', 'thighshorts', 8, 'thigh', 0.7, shortsKeep));
    add(cap('socks', 'sock', 8, 'shin', B.shin[2], B.sockTop, B.shin[2] - 0.1, B.sockBot, B.shin[5] + 0.4, B.shin[5] + 0.5));
    add(c6(B.shoe, 'shoes', 'shoe', 9, 'foot'));
    add(c6(B.upper, 'skin', 'arm', 12, 'upper')); add(c6(B.fore, 'skin', 'arm', 12, 'fore')); add(c6(B.hand, 'skin', 'hand', 14, 'fore'));
    add(c6(B.upper, 'top', 'sleeve', 13, 'upper', 0.6, (x, y) => y <= B.sleeve));
    return P;
  }
  function capsule(p, x, y) {
    const dx = p.bx - p.ax, dy = p.by - p.ay, l2 = dx * dx + dy * dy;
    const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - p.ax) * dx + (y - p.ay) * dy) / l2)) : 0;
    const cx = p.ax + t * dx, cy = p.ay + t * dy, r = p.ra + (p.rb - p.ra) * t, ex = x - cx, ey = y - cy;
    return [Math.sqrt(ex * ex + ey * ey), r, ex, ey];
  }
  function toRest(T, p, x, y) {
    const s = T[p.seg];
    let [u, v] = rot(x - s.px, y - s.py, -s.a);
    if (s.k && s.k !== 1) { const along = u * s.ax + v * s.ay, stretch = along / Math.max(s.k, 0.05) - along; u += stretch * s.ax; v += stretch * s.ay }
    return [s.rx + u, s.ry + v];
  }
  function bounds(T, p) {
    const s = T[p.seg], r = Math.max(p.ra, p.rb) + 1.5;
    let [ax, ay] = rot(p.ax - s.rx, p.ay - s.ry, s.a), [bx, by] = rot(p.bx - s.rx, p.by - s.ry, s.a);
    ax += s.px; ay += s.py; bx += s.px; by += s.py;
    return [Math.min(ax, bx) - r, Math.min(ay, by) - r, Math.max(ax, bx) + r, Math.max(ay, by) + r];
  }
  const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  // the offset of a point square to a capsule's line, carried on past its ends, so a joint is shaded like the limb;
  // calf pieces use their shin's line, so the lower leg is shaded as one
  const TUBE = new Set(['leg', 'farleg']);
  function tubeOff(p, x, y) {
    const dx = p.bx - p.ax, dy = p.by - p.ay, l2 = dx * dx + dy * dy;
    const t = l2 > 0 ? ((x - p.ax) * dx + (y - p.ay) * dy) / l2 : 0;
    return [x - (p.ax + t * dx), y - (p.ay + t * dy)];
  }
  function render(B, T) {
    const P = build(B, !!T.farm);
    P.forEach(p => p.box = bounds(T, p));
    const own = new Int16Array(W * H).fill(-1);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let best = -1, bz = -1;
      for (let i = 0; i < P.length; i++) {
        const p = P[i], b = p.box;
        if (p.z > bz && x >= b[0] - 1 && x <= b[2] && y >= b[1] - 1 && y <= b[3]) {
          let hits = 0;
          for (let sy = 0; sy < 4; sy++) for (let sx = 0; sx < 4; sx++) {
            const [rx, ry] = toRest(T, p, x + (sx + 0.5) / 4, y + (sy + 0.5) / 4);
            if (!p.keep || p.keep(rx, ry)) { const [d, r] = capsule(p, rx, ry); if (d <= r) hits++ }
          }
          if (hits >= 8) { best = i; bz = p.z }
        }
      }
      own[y * W + x] = best;
    }
    const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? -1 : own[y * W + x];
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (own[y * W + x] >= 0) {
      let c = 0; for (const d of N4) if (own[(y + d[1]) * W + x + d[0]] >= 0) c++;
      if (c <= 1) own[y * W + x] = -1;
    }
    const code = new Uint8Array(W * H), flag = new Uint8Array(W * H);   // flag: edge or inner outline
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = own[y * W + x]; if (i < 0) continue;
      const p = P[i]; let edge = false, inner = false;
      for (const d of N4) { const j = at(x + d[0], y + d[1]); if (j < 0) edge = true; else if (P[j].group !== p.group && P[j].z < p.z) inner = true }
      let tone;
      if (edge) tone = 0; else if (inner) tone = 1; else {
        const [rx, ry] = toRest(T, p, x + 0.5, y + 0.5);
        let [, r, ex, ey] = capsule(p, rx, ry);
        if (TUBE.has(p.group)) [ex, ey] = tubeOff(p.axis || p, rx, ry);   // legs: lit as a tube (a calf about its shin's line)
        [ex, ey] = rot(ex, ey, T[p.seg].a);
        const lit = (ex * LX + ey * LY) / Math.max(r, 0.8);
        tone = lit < -0.35 ? 1 : lit < 0.2 ? 2 : lit < 0.6 ? 3 : 4;
        if (p.dim) tone = Math.max(1, tone - 1);
      }
      code[y * W + x] = IDX[p.slot] + tone; flag[y * W + x] = edge || inner ? 1 : 0;
    }
    const grp = (x, y) => { const i = own[y * W + x]; return i < 0 ? null : P[i].group };
    const flat = Math.abs(Math.sin(rad(T.leanDeg))) > 0.7;
    // the chest (soft): shirt pixels inside its shape keep the plain shirt colour, no highlight
    const sb = P.find(p => p.soft), soft = (x, y) => { if (!sb) return false; const [rx, ry] = toRest(T, sb, x + 0.5, y + 0.5), [d, r] = capsule(sb, rx, ry); return d <= r };
    function across(group, toneAt) {
      if (!flat) {
        for (let y = 0; y < H; y++) {
          let l = -1, r = -1;
          for (let x = 0; x < W; x++) if (grp(x, y) === group) { if (l < 0) l = x; r = x }
          if (l >= 0 && r - l >= 2) for (let x = l; x <= r; x++) { const i = own[y * W + x];
            if (i >= 0 && P[i].group === group && !flag[y * W + x]) { const t = toneAt(1 - (x - l) / (r - l), x === r - 1 && y <= T.chestY); code[y * W + x] = IDX[P[i].slot] + (soft(x, y) ? Math.min(t, 2) : t) } }
        }
      } else {
        for (let x = 0; x < W; x++) {
          let t = -1, b = -1;
          for (let y = 0; y < H; y++) if (grp(x, y) === group) { if (t < 0) t = y; b = y }
          if (t >= 0 && b - t >= 2) for (let y = t; y <= b; y++) { const i = own[y * W + x];
            if (i >= 0 && P[i].group === group && !flag[y * W + x]) { const v = toneAt((y - t) / (b - t), false); code[y * W + x] = IDX[P[i].slot] + (soft(x, y) ? Math.min(v, 2) : v) } }
        }
      }
    }
    across('top', (u, hl) => hl ? 4 : u < 0.26 ? 3 : u < 0.76 ? 2 : 1);
    across('sleeve', u => u < 0.55 ? 3 : 2);
    for (let y = 0; y < H; y++) for (let x = 0; x < W - 1; x++) {
      const g = grp(x, y), h = grp(x + 1, y);
      if (g === 'top' && (h === 'arm' || h === 'sleeve' || h === 'hand') && !flag[y * W + x]) code[y * W + x] = IDX.top + 1;
    }
    return { own, P, code, grp };
  }
  const LEGG = new Set(['leg', 'farleg', 'shoe', 'farshoe', 'sock', 'farsock', 'thighshorts', 'farshorts']);
  // one frame: props behind, the body, the owner's shoes (and legs) where still, the owner's head, props in front
  function frame(B, T, owner, behind, front, opts) {
    const img = new Uint8Array(W * H), { code, grp } = render(B, T);
    for (let i = 0; i < W * H; i++) if (behind[i]) img[i] = behind[i];
    for (let i = 0; i < W * H; i++) if (code[i]) img[i] = code[i];
    const armAt = (x, y) => { const g = grp(x, y); return g === 'arm' || g === 'hand' || g === 'sleeve' };
    if (T.feetStill && !opts.noOwnerLegs) {
      const from = (T.legsStill && B.ownLegs !== false) ? B.legRow : B.shoeRow;
      // feet sizes: the owner's drawn shoe gains or loses whole columns of forefoot at toe.x, ahead of the ankle
      const tn = opts.toe ? opts.toe.n : 0, tx = opts.toe ? opts.toe.x : W;
      const sx = (x, y) => (!tn || y < B.shoeRow || x < tx) ? x : Math.max(tx, x - tn);
      for (let y = from; y < H; y++) for (let x = 0; x < W; x++) if (!armAt(x, y)) {
        const v = owner[y * W + sx(x, y)], g = grp(x, y);
        if (v !== 0 || (g && LEGG.has(g))) img[y * W + x] = v;
      }
    }
    const hm = new Int32Array(W * H), under = new Uint8Array(W * H);
    const s = T.head, p0x = Math.floor(s.rx) + 0.5, p0y = Math.floor(s.ry) + 0.5, px = Math.floor(s.px) + 0.5, py = Math.floor(s.py) + 0.5;
    const isHead = opts.isHead || ((x, y, v) => {
      if (v === 0) return false;
      if (y <= B.headRows) return (v >= 1 && v <= 10) || (v >= 46 && v <= 48);
      return !!B.ponytail && y <= B.headRows + 3 && x < 60 && v >= 6 && v <= 10;
    });
    const head = opts.head || owner;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (Math.abs(x + 0.5 - px) < 16 && Math.abs(y + 0.5 - py) < 18) {
        const [u, v] = rot(x + 0.5 - px, y + 0.5 - py, -s.a);
        const sx = Math.floor(p0x + u + 1e-6), sy = Math.floor(p0y + v + 1e-6);
        if (sx >= 0 && sy >= 0 && sx < W && sy < H) { const c = head[sy * W + sx]; if (isHead(sx, sy, c) && !armAt(x, y)) { hm[y * W + x] = sy * W + sx + 1; under[y * W + x] = img[y * W + x]; img[y * W + x] = c } }
      }
    }
    // turning the head can leave one pixel standing out on its own that had company in the drawing: put back what
    // was under it (a tip that is on its own in the drawing too, like the end of a ponytail, stays)
    const inHead = j => j >= 0 && j < W * H && isHead(j % W, (j / W) | 0, head[j]);
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x, j = hm[i] - 1;
      if (j >= 0 && !!hm[i - 1] + !!hm[i + 1] + !!hm[i - W] + !!hm[i + W] <= 1 && inHead(j - 1) + inHead(j + 1) + inHead(j - W) + inHead(j + W) >= 2) img[i] = under[i] }
    for (let i = 0; i < W * H; i++) if (front[i]) img[i] = front[i];
    return img;
  }

  // ------------------------------------------------------------ body builds: 5 options per part (drafts/builds.lua)
  const OPT = {
    chest: [0.76, 0.88, 1.0, 1.12, 1.24],
    bust: [0, 1, 1, 2, 3],                          // pixels out past a flat chest at its deepest (BUST has the shapes)
    belly: [[0.84, 0, 0], [1.0, 0, 0], [1.0, 1.0, 3.5], [1.0, 2.0, 4.5], [1.0, 3.0, 5.5]],
    hips: [[3.6, 1.2, 1.2], [4.0, 1.9, 0.3], [4.4, 2.1, 0], [4.7, 2.6, -0.4], [5.1, 3.1, -0.8]],
    thigh: [[2.9, 2.0], [3.3, 2.3], [3.7, 2.6], [4.2, 2.9], [4.7, 3.2]],
    calf: [[1.4, 2.0, 1.15], [1.9, 2.3, 1.3], [2.4, 2.55, 1.45], [2.75, 2.75, 1.6], [3.1, 3.0, 1.75]],
    arms: [[1.5, 1.2, 1.2, 0.95], [2.0, 1.6, 1.6, 1.25], [2.4, 1.9, 1.9, 1.4], [2.8, 2.25, 2.2, 1.65], [3.2, 2.6, 2.5, 1.9]],
    feet: [-2, -1, 0, 1, 2],                        // pixel columns of forefoot taken off or added
  };
  const PARTS = Object.keys(OPT);
  // chest sizes 2-5, fitted to a pixel ladder (pixels out, row by row): 2 = 1,1,1 a rounded hint, 3 = 1,1,1,1 (Body 2's
  // drawn chest), 4 = 1,2,2,2,1, 5 = 1,2,2,2,2,2,1 high on the chest, round rather than pointed.
  // Each: [top y, length, radius, out past the front of the shoulders capsule]
  const BUST = { m: [null, [34, 0, 4.5, 0.3], [36, 0, 3.75, 1], [36.5, 0, 3.75, 1.5], [34, 0, 4.5, 1.75]],
                 f: [null, [39, 0, 3.75, 1], [39, 1, 3.5, 1], [40.5, 0, 2.75, 2], [38, 0, 4.25, 2.25]] };
  const TOE_AT = { m: 66, f: 67 };                  // a plain forefoot column of each drawn shoe, ahead of the ankle
  const copy = o => JSON.parse(JSON.stringify(o));
  // parts: {chest:1..5, ...}; a part left out keeps the body frame's own shape
  function body(base, parts) {
    const B = copy(data.bodies[base]);
    if (!parts) return B;
    const o = parts;
    if (o.chest) { const k = OPT.chest[o.chest - 1]; B.chest[4] *= k; B.chest[5] *= k }
    // chest: placed from the front of the (scaled) shoulders capsule, so it follows the SHOULDERS size
    if (o.bust) { const q = BUST[base][o.bust - 1];
      if (!q) B.bust = null;
      else { const [ty, L, r, out] = q, cx = B.chest[0] + B.chest[4] + out - r; B.bust = [cx, ty + r, cx + 0.2, ty + r + L, r, r - 0.3] } }
    if (o.belly) { const w = OPT.belly[o.belly - 1]; B.waist[4] *= w[0]; B.waist[5] *= w[0];
      if (w[2] > 0) { const cx = B.waist[0] + B.waist[4] + w[1] - w[2]; B.belly = [cx, B.waist[1] + 1, cx, Math.min(B.waist[3], B.teeHem - w[2] + 1.5), w[2], w[2]] } }
    if (o.hips) { const h = OPT.hips[o.hips - 1];
      B.pelvis[4] = B.pelvis[5] = h[0]; B.glute[4] = h[1]; B.glute[5] = h[1] - 0.3; B.glute[0] += h[2]; B.glute[2] += h[2];
      const over = (B.shortsTop + 0.3) - (Math.min(B.glute[1], B.glute[3]) - B.glute[4]); if (over > 0) { B.glute[1] += over; B.glute[3] += over } }
    if (o.thigh) { const t = OPT.thigh[o.thigh - 1]; B.thigh[4] = t[0]; B.thigh[5] = t[1] }
    if (o.calf) { const c = OPT.calf[o.calf - 1]; B.calf[4] = c[0]; B.calf[5] = c[0] - 0.5; B.shin[4] = c[1]; B.shin[5] = c[2] }
    if (o.arms) { const a = OPT.arms[o.arms - 1]; B.upper[4] = a[0]; B.upper[5] = a[1]; B.fore[4] = a[2]; B.fore[5] = a[3] }
    if (o.feet) { const n = OPT.feet[o.feet - 1]; B.shoe[2] += n; B.toe = { x: TOE_AT[base], n } }   // moving feet: the shoe capsule, the same columns longer
    if (o.hips || o.thigh || o.calf) B.ownLegs = false;   // the owner's drawn legs only fit the frame's own legs
    return B;
  }

  // ------------------------------------------------------------ hairstyles (drafts/hair.py): any style on either body
  // Each body frame's own head is the owner's drawing; a style edits its hair pixels. Body 1 is drawn short, Body 2
  // with a ponytail. Returns {head, isHead} for frame(), or null for the frame's own hair.
  const HAIR = ['short', 'ponytail', 'long', 'bun', 'shaved'], HAIR_OWN = { m: 'short', f: 'ponytail' };
  const HA = { m: [62, 21], f: [61, 25] };        // left end of each head's top hair row
  const heads = {};
  // long hair and the bun, drawn per pixel. Row 0 is 3 rows above the head's top hair row, column 0 is 8 columns left
  // of its left end (HA); both heads share the same hair rows, so one drawing fits both bodies.
  const STENCIL = {
    long: ['', '', '', '',
      '',
      '.....12',
      '.....12',
      '.....122',
      '.....12',
      '.....12',
      '.....1222',
      '.....1232',
      '.....1231',
      '.....122',
      '....1221',
      '....122',
      '....121',
      '....11'],
    bun: ['', '', '', '',
      '....111',
      '...1321',
      '...1221',
      '....11'],
  };
  function hairHead(base, style) {
    if (!style || style === HAIR_OWN[base]) return null;
    const k = base + style; if (heads[k]) return heads[k];
    const om = data.owner.m, of = data.owner.f, img = data.owner[base].slice(), [ax, ay] = HA[base], B = data.bodies[base];
    const isHair = v => v >= 6 && v <= 10;
    const mb = {};                                 // the back of the short head, per row below its top
    for (let dy = -2; dy < 16; dy++) { const y = HA.m[1] + dy; let mn = null; for (let x = 40; x < 90; x++) if (om[y * W + x]) { mn = x; break } mb[dy] = mn == null ? 0 : mn - HA.m[0] }
    const tail = [];                               // Body 2's ponytail: hair behind where the short head ends
    for (let y = HA.f[1]; y < HA.f[1] + 14; y++) for (let x = 40; x < 90; x++) {
      const v = of[y * W + x], dx = x - HA.f[0], dy = y - HA.f[1];
      if (isHair(v) && dx < (mb[dy] ?? 0)) tail.push([dx, dy, v]);
    }
    const put = (dx, dy, v) => { img[(ay + dy) * W + ax + dx] = v };
    if (base === 'f') tail.forEach(([dx, dy]) => put(dx, dy, 0));
    if (style === 'ponytail') tail.forEach(([dx, dy, v]) => put(dx, dy, v));
    else if (STENCIL[style]) {                     // drawn over the head: '1'-'5' hair tones, '.' leaves the pixel
      STENCIL[style].forEach((row, r) => [...row].forEach((c, i) => { if (c !== '.') put(i - 8, r - 3, 5 + +c) }));
    } else if (style === 'shaved') {               // a buzz cut: the hair becomes a thin dark cap hugging the skull, the
      const src = img.slice();                     // hairline edge and one pixel inside it; the rest is skin
      const edgeNext = (x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const u = src[(y + dy) * W + x + dx]; return u === 0 || u === 6 });
      for (let y = ay - 2; y < ay + 12; y++) for (let x = ax - 6; x < ax + 12; x++) {
        const v = src[y * W + x]; if (isHair(v) && v > 6) img[y * W + x] = edgeNext(x, y) ? 7 : v >= 9 ? 3 : 2 }
    }
    const isHead = (x, y, v) => {
      if (v === 0) return false;
      if (y <= B.headRows) return (v >= 1 && v <= 10) || (v >= 46 && v <= 48);
      return isHair(v) && y <= B.headRows + 5 && x < ax + 2;   // hair below the head: ponytails, long hair
    };
    return (heads[k] = { head: img, isHead });
  }

  // ------------------------------------------------------------ data and frames
  let data = null, ready = null;
  const imgs = {};
  function grey(src) {
    return imgs[src] || (imgs[src] = new Promise((ok, no) => { const im = new Image();
      im.onload = () => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0);
        const d = x.getImageData(0, 0, c.width, c.height).data, o = new Uint8Array(c.width * c.height); for (let i = 0; i < o.length; i++) o[i] = Math.round(d[i * 4] / 4); ok({ w: c.width, h: c.height, px: o }) };
      im.onerror = no; im.src = src }));
  }
  const load = () => ready || (ready = Promise.all([fetch('img/live/moves.json').then(r => r.json()), fetch('img/live/bodies.json').then(r => r.json()),
    grey('img/live/owner_m.png'), grey('img/live/owner_f.png'), grey('img/live/bg.png')])
    .then(([moves, bodies, om, of, bg]) => (data = { moves, bodies, owner: { m: om.px, f: of.px }, bg: bg.px }))
    .catch(e => { ready = null; throw e }));          // failed (offline, not cached yet): try again next time
  const has = key => !data || !!data.moves[key];
  const tick = () => new Promise(r => setTimeout(r, 0));
  // every frame of a move as app colour codes, like a sprite sheet: {a: {w, h, n, dur}, codes}
  // build: {base: 'm'|'f', parts: {...}|null, hair: one of HAIR|null}
  async function frames(key, build) {
    await load();
    const mv = data.moves[key] && data.moves[key][build.base]; if (!mv) throw new Error('no move ' + key);
    const B = body(build.base, build.parts), owner = data.owner[build.base], n = mv.poses.length;
    const hh = hairHead(build.base, build.hair) || {};
    const opts = { noOwnerLegs: !!mv.noOwnerLegs, toe: B.toe, head: hh.head, isHead: hh.isHead };
    const one = [];
    for (let i = 0; i < n; i++) {
      const behind = new Uint8Array(W * H), front = new Uint8Array(W * H), ly = mv.layers[i];
      const put = (a, r) => { for (let j = 0; j < r.length; j += 3) a.fill(r[j + 2], r[j], r[j] + r[j + 1]) };
      put(behind, mv.pool[ly[0]]); put(front, mv.pool[ly[1]]);
      const img = frame(B, rig(B, mv.poses[i]), owner, behind, front, opts);
      for (let j = 0; j < W * H; j++) img[j] = CODE[img[j] || data.bg[j]];
      one.push(img);
      if (i % 4 === 3) await tick();               // let the page breathe while it draws
    }
    const order = [...one.keys()].concat(mv.loop === 'pingpong' ? [...one.keys()].slice(1, -1).reverse() : []);
    const codes = new Uint8Array(order.length * W * H);
    order.forEach((i, k) => codes.set(one[i], k * W * H));
    const dur = order.map(i => Math.floor(mv.ms[i] + 1e-6));       // Aseprite keeps whole milliseconds, cut down
    return { a: { w: W, h: H, n: order.length, dur }, codes };
  }
  return { load, has, frames, body, rig, frame, hairHead, OPT, PARTS, HAIR, HAIR_OWN, data: () => data };
})();

# Front-view character art: findings and export design

Read-only investigation. Sources: `get-fit-get-lit/aseprite/draw_front.lua` (front), `draw_people.lua` (side masters, same
numbers as `img/live/bodies.json`), the baked `player_{m,f}_front.png`, and `tools/live_data.py`. To get rendered rows
I ported both capsule renderers to Python (scratchpad only, nothing in either repo touched). The port reproduces
`player_m_front.png` pixel for pixel in the arm/torso region, so rendered figures below are trustworthy. Capsule numbers
are exact; rendered rows are from that port plus the hand-drawn stamps.

`pose_lib.lua` and `live.js` are being edited by another agent. Nothing here depends on their current contents, except
where section 3 says **RE-CHECK**.

---

## 1. Question 1: what `armGap` / `legGap` drive

**Short answer: nothing.** Both are declared in the `BODIES` tables (lines 67, 70, 81, 84) and never read. `build()`
places the mirrored limb with `flip(t) = { 2*MID - x1, y1, 2*MID - x2, y2, r1, r2 }`, so the real parameters are the x
offsets of each capsule from `MID = 64.5`. `armGap`/`legGap` do not reconcile with those offsets under any reading,
so they are stale or descriptive numbers, not live ones.

Working, male (MID 64.5, mirrored x = 129 - x):

| Part | x | offset from MID | centre-to-centre gap (2 x offset) | inner-edge gap (centre gap - 2r) |
|---|---|---|---|---|
| upperA (shoulder) | 70.2 | 5.7 | 11.4 | 11.4 - 2(2.6..2.4) = 6.2..6.6 |
| upperB, fore, hand | 71.2 | 6.7 | 13.4 | upperB 9.0..9.6, fore 9.7..10.5, hand 9.7..10.5 |
| thighA | 68.4 | 3.9 | 7.8 | 7.8 - 6.6 = 1.2 (hidden by the crotch notch) |
| thighB (knee end) | 68.2..68.1 | 3.7..3.6 | 7.4..7.2 | knee 7.2 - 3.5 = 3.7 |
| shin / calf / shoe | 68.1 | 3.6 | 7.2 | shin 7.2 - 2(1.75..1.3) = 3.7..4.6; calf 1.9..4.2; shoe 2.2..2.5 |

Female: same arithmetic. Arms 69.7 / 70.7 give 10.4 (shoulder) and 12.4 (hanging); legs use the identical x values as
the male (68.4, 68.2, 68.1), so 7.2 at the shin.

- **What they are measured between.** The file header says "the whole distance between them", which means
  centre-to-centre. By that reading the code gives arm 11.4 (shoulder) / 13.4 (hanging) and legs 7.2 to 7.8, against
  declared 11.2 and 5.4. By the inner-edge reading the code gives 6 to 10.5 for arms and 1.2 to 4.6 for legs, matching
  nothing. Closest hit: male `armGap` 11.2 is within 0.2 of the shoulder-joint centre gap 11.4. Female 9.8 against 10.4
  is off by 0.6, so even that is not a rule. `legGap` 5.4 / 5.8 matches no row above.
- **How it is used with MID.** It is not. Only `flip` uses MID, and it works from the capsule's own x.
- **The female's larger `legGap` (5.8 vs 5.4).** It cannot be right as geometry: the female leg x values are identical
  to the male's, so the legs sit the same 7.2 apart. Only her slightly thinner ankles open the inner gap, by about
  0.1 px (ankle 4.7 vs 4.6, knee 3.8 vs 3.7). So 0.4 is not backed by the drawing. It is harmless today because nothing
  reads it. It becomes a bug the moment an exporter or rig consumes it. Treat it as unreconciled, not deliberate.
- **Rendered check** (baked PNG): male legs have a 3 px background gap at thigh-to-shin rows 65 to 78 (x 63..65), and 1 px
  at the feet (rows 80 to 87). Neither number is 5.4.

**Recommendation:** do not export `armGap`/`legGap`. Export the offsets that are actually used (section 3). If a
single "separation" is wanted, derive it in the export script from the capsule x values and name it by what it is.
Add a comment in `draw_front.lua` that the two fields are unused (owner's art repo, not done here).

---

## 2. Question 2: do front and side agree?

### 2.1 Landmark reconciliation table

Capsule rows (the ground truth for the rig). "Rendered" is the pixel row from the port plus stamps. Tolerance used: 0.5 px,
the A14 value in `pixel-art-rules.md`. Difference is front minus side.

**Male**

| Landmark | Side | Front | Diff | Verdict |
|---|---|---|---|---|
| Skull top | 21.1 (row 21) | 21.2 (row 21) | +0.1 | matches |
| Eye / mouth rows | 26 / 29 | 26 / 29 | 0 | matches |
| Chin (jaw bottom) | 31.6; last head stamp row 31 | 31.3; last head stamp row 30 | -0.3 capsule, -1 row stamped | artefact on capsule data; the front head stamp is 10 rows, the side's is 11. Minor, optional 1-row fix |
| Shoulder, visible top | 32.3 (chest cap), arm cap top 33.0 | 33.0 (`shoulderTop` clip) | 0 to +0.7 | matches |
| Shoulder joint (`upper` a.y / `upperA` a.y) | 35.4 | 34.2 | -1.2 | needs fixing (hidden by the sleeve, but it is the rig pivot) |
| Elbow | 47.5 | 47.0 | -0.5 | matches (at tolerance) |
| Wrist | 56.8 | 58.0 | +1.2 | needs fixing |
| Hand tip | 61.8 (row 61) | 63.85 (row 63) | +2.05 | needs fixing |
| Hip joint / crotch | 56.0 | thighA 53.4; crotch cut 54.0 | -2.6 / -2.0 | needs fixing. Not in the earlier list |
| Knee | 71.0 | 71.4 | +0.4 | matches |
| Ankle | 83.3 | 83.0 | -0.3 | matches |
| Floor | row 87 | row 87 | 0 | matches |

**Female**

| Landmark | Side | Front | Diff | Verdict |
|---|---|---|---|---|
| Skull top | 25.1 (row 25) | 24.8 (hair row 24) | -0.3 | matches (rendered 1 row higher from the hair cap's grow) |
| Eye / mouth rows | 30 / 33 | 29 / 32 | -1 / -1 | needs fixing |
| Chin (jaw bottom) | 34.8; rendered chin row 35 | 34.2; rendered chin row 33 | -0.6 capsule, -2 rows rendered | needs fixing: front head is 9 rows, side face is 11 |
| Shoulder, visible top | 36.0 (chest cap top) | 36.0 (`shoulderTop`) | 0 | matches |
| Shoulder arm-cap top | 36.9 | 36.0 | -0.9 | artefact (see 2.2) |
| Shoulder joint | 38.9 | 37.2 | -1.7 | needs fixing (hidden, rig pivot) |
| Elbow | 48.3 | 48.6 | +0.3 | matches |
| Wrist | 57.4 | 59.0 | +1.6 | needs fixing |
| Hand tip | 62.1 (row 61) | 64.7 (row 64) | +2.6 (+3 rows rendered) | needs fixing |
| Hip joint / crotch | 58.0 | thighA 55.0; crotch cut 55.6 | -3.0 / -2.4 | needs fixing |
| Knee | 71.4 | 71.8 | +0.4 | matches |
| Ankle | 83.6 | 83.2 | -0.4 | matches |
| Floor | row 87 | row 87 | 0 | matches |

Garment lines drift the same way, for completeness: male `shortsTop` 53.0 side vs 51.0 front (-2.0), `teeHem` 55.0 vs 53.0
(-2.0); female `shortsTop` 55.0 vs 52.5 (-2.5), `shortsHem` 63.4 vs 65.5 (+2.1). Front waistlines sit about 2 rows higher
than the side's.

### 2.2 Real mismatches vs artefacts

The four mismatches reported in the earlier measurement all reproduce:

| Reported | Reproduced | Real? |
|---|---|---|
| Male hand tip +2.0 | +2.05 (rows 61 vs 63) | Real |
| Female hand tip +2.6 | +2.6 (rows 61 vs 64) | Real |
| Female wrist +1.6 | +1.6 | Real |
| Female shoulder -0.9 | -0.9, but only as arm-cap top 36.9 vs `shoulderTop` clip 36.0 | Artefact. The side silhouette's top at the shoulder is the chest/back capsule (40.5 - 4.5 = 36.0), which equals the front 36.0. Rendered both start at row 36. The arm-cap top is under the tee in front view |

Why the hand and wrist are really wrong, not a construction quirk: the side arm is slightly flexed at rest (forearm
slopes forward 3 px), so its vertical extent is less than its length. The front arm is hung straight. Shoulder to wrist
length: male side 21.5 vs front 23.8 (+11%), female side 18.7 vs front 21.8 (+17%). So the front figure stands
longer-armed, which is not a view difference. The male wrist (+1.2) was missing from the reported list but is the same
defect.

Two things the earlier measurement missed:

1. **Shoulder joint pivot** is 1.2 / 1.7 higher in front than side. The visible silhouette hides it, but any rig that
   poses the front arm from the side's pivot will place the arm 1.2 to 1.7 px off the art.
2. **Hip joint / crotch** is 2.0 to 3.0 higher in front than side (thigh length: male front 18.0, side 15.0). Hidden in
   a still, because the shorts cover rows to 64.5 / 65.5 and the crotch notch starts at 54.0, so this has no visible
   effect on the standing figure. It matters if legs are ever posed or the two views are compared by leg length.
   The header's "half the height" for the front crotch (54.5) disagrees with the side header's ".53" (56.5).

Suggested fixes (the owner's art repo, side masters stay put; all front-only):

- Male: `upperA` y 34.2 to 35.4; `fore` end y 58.0 to 56.8; `hand` y 58.4..62.4 to 57.2..61.2 (tip to 61.8 at r 1.45 after the move).
- Female: `upperA` y 37.2 to 38.9; `fore` end y 59.0 to 57.4; `hand` y 59.4..63.2 to 57.8..61.6. Check that her hand tip lands on 62.1.
- Re-pick `upperB`/elbow so the arm segments sum to the side length. The elbow lands within 0.5 already.
- Hip: either move `crotch` and `thighA` a.y to the side hip row (56.0 / 58.0) or document that the front thigh is longer by
  design. Re-run the shorts check, since shorts hem 64.5 sits only 8 rows below a crotch at 56.
- Female head: lengthen the front stamp by 2 rows or move the chin and eyes so eye-to-chin is the side's 5 rows. Male: 1 row.
  The side head is the owner's sprite, so the front is what moves. Check `touch_faces_USER.lua` first: the owner may have hand-edited faces.
- Do not edit `*_USER*` files or the side bodies.

### 2.3 Front arms too close to the torso

Confirmed, and it is worse than stated. On paper: male arm inner edge is 71.2 - 2.2 = 69.0, so dx = 4.5 at the top of the
upper arm, 4.8 at the elbow (r 1.9), 4.85 to 5.25 along the forearm. The waist capsule is 4.9 to 5.2 and the tee grows it
0.3, so 5.2 to 5.5.

Rendered, the torso is wider than that. Below the sleeve the pelvis tee (r 6.8 + 0.2 grow) is clipped by `teeHalf = 6.3`,
so rows 46 to 52 are 12.6 px wide, and the arm hides the outer pixels of it. Shift only the arms outward (same render
code) and the torso shows through: 11 px wide at 41 to 45, 13 px wide at 46 to 52. The arm overlaps the torso by about
0.7 to 1.8 px, with only the darker overlap line separating them. This is the "no visible gap".

Offset needed (x added to `upperB`, `fore`, `hand`, both ends; `upperA` unchanged), measured by rendering:

| Case | Male | Female |
|---|---|---|
| Unchanged torso, 1 px gap on at least a few rows | +1.5 gives a gap on rows 43 to 45 only; +2.5 gives rows 42 to 50 | +2.0 gives rows 44 to 50 |
| `teeHalf` narrowed (5.2 male, 4.2 female) | **+1.5: 1 px gap on rows 42 to 49** | **+1.0: 1 px gap on rows 44 to 51** |

Take the "narrowed" row. The earlier "centre offset 8.1" (= 6.7 + 1.4) agrees with male +1.5 only once the tee is
narrowed. Without that, the hidden 6.3 half-width needs about 9 px of offset, where the arm sticks out past the shoulder
line. The hand and shorts (rows 54 to 63) still touch at every offset up to +3 (shorts are 11 px wide there). Accept it:
a hand against the hip is natural. Shift `upperA` by about half the offset (+0.7) so the arm does not kink at the sleeve.

---

## 3. Export design

Goal: the workout-done scene draws the player's own character from the front, in their chosen build/hair/palette,
instead of the procedural `drawn()` figure in `index.html`.

### 3.1 What has to reach the app

Two levels. Do level A first, it is small and visible.

**A. Static standing figure (enough for "a couple meeting at a car" if the scene only needs standing, bob, blink).**
Per body: one 128x96 indexed figure with Aseprite palette indexes, identical to `owner_<m|f>.png` conventions
(grey = index x 4, recoloured through the app's `CODE` table). Front blocks use the same fixed indexes as the side
(skin 1, hair 6, top 11, shorts 16, shoes 21, socks 26; singles eye/brow/mouth after 45), so the existing colour mapping works unchanged.
A static sprite cannot change builds (the app's part-size sliders) or hair style. For that, see B.

**B. Posed, build-aware figure** (arms up for the flexing/waving the scene's `drawn()` currently does, and the part-size
builds). Needs, per body:

1. The front rig: every capsule's numbers, not just a bitmap. These are scalars in `BODIES` already (`skull`, `jaw`,
   `neck`, `chest`, `bust`, `waist`, `pelvis`, `thighA/B`, `shin`, `calf`, `shoe`, `upperA/B`, `fore`, `hand`, plus
   `mid`, `shoulderTop`, `shoulderY`, `neckHalf`, `collar`, `crotch`, `clothSpan`, `teeHalf`, `teeHem`, `sleeve`,
   `shortsTop`, `shortsHem`, `sockTop`, `sockBot`, `hair`).
2. The keep predicates, which are Lua closures (`teeKeep`, `shoulder`, `shortsKeep`, `legKeep`, `trunkKeep`). They cannot be
   serialised. Document each as a rule over the scalars above in `front.json` (plain text) and re-implement in JS. This is the parity risk.
3. The hand-drawn stamps (`touch`): head with face, neck, socks and shoes. Export as strings and the stamp's
   (x, y); the scene's head sprite is a stamp, not capsules.
4. The shading rules (`across()` per garment/limb, tone from the light at (0.55, -0.83), the shorts seam), or bake
   them (see below).

Do not export `armGap`/`legGap` (section 1).

**Recommended hybrid for B:** bake everything that does not move into the sprite and re-draw only what does. Export the
body **without the arms and sleeves** (head, torso, legs, shorts, shoes, hair) as one indexed PNG, and the arms as capsule
data. Draw the arms (and sleeves) at runtime with the same capsule rasteriser `live.js` already has, at any angle.
This avoids porting the torso predicates for the common case and also makes the arm gap a runtime knob. Cost: the
torso without arms is 13 px wide at rows 46 to 52, so the sleeve/arm overlap must draw over it correctly; check in a render.

### 3.2 Shape in `img/live/`

New files; leave `bodies.json` and `moves.json` alone so nothing existing changes:

```
img/live/front_m.png        128x96, 8-bit P, grey = palette index x 4, figure with arms removed
img/live/front_f.png
img/live/front_arms_m.png   optional: same 128x96, ONLY arms+sleeves, for the static case (level A = composite of the two)
img/live/front.json         {
                              "m": { "rig": {...scalars above...}, "stamps": [{"x":60,"y":21,"rows":["..OOOOO.."...]}, ...],
                                     "arms": { "upperA":[..6], "upperB":[..6], "fore":[..6], "hand":[..6], "sleeve":39.6, "mid":64.5 },
                                     "rules": "plain-text description of each keep rule",
                                     "landmarks": { "skullTop":21.1, "chin":31.3, "shoulder":..., "elbow":..., "wrist":..., "hip":..., "knee":..., "ankle":..., "floor":87 } },
                              "f": { ... }
                            }
```

For level A only, two PNGs (`front_m.png`, `front_f.png`, the full flat figure) are enough.
Add them to the `LIVE` list in `sw.js` and bump `CACHE` (it must list them or the offline install misses them; stale cache is a known trap, see below).

### 3.3 How to produce it

Follow `tools/live_data.py`: no dependencies beyond PIL, offline, paths relative to the repo, `python3 tools/live_data.py <app img dir>`.

1. **Aseprite side** (owner's repo, new script, do not run here): `aseprite/draw_front.lua` already writes the layered
   `player_<k>_front.aseprite`/`.png`. A small companion `aseprite/export_front.lua` (run with `aseprite -b`) writes into
   `aseprite/live/`:
   - `front_<k>.png`: render with arm groups excluded (the group names are `armL`, `armR`, `handL`, `handR`; the sleeve is the
     `top` capsule with z 13, which shares the group name `top` with the tee, so give it its own group `sleeve` in `build()`).
   - `front_arms_<k>.png`: only those groups.
   - `front_<k>.json`: the rig scalars and stamp strings, dumped from `BODIES` (it is already a Lua table; write a tiny serialiser).
   Reasons to put this in Lua: it is the only place the numbers and the renderer live together, which avoids a second
   copy that can drift (the existing Lua/JS parity assertion in `rig-fix-spec.md` is the model).
2. **Packager** (`tools/live_data.py`, extend): add a `front` step that, for `m` and `f`, converts the two PNGs with the
   existing `grey()` and merges the two `front_<k>.json` into `img/live/front.json`. Same CLI, same output dir.
3. Fix landmarks in `draw_front.lua` first (2.2), then export, so the exported numbers carry the fixed values.

### 3.4 What `live.js` needs (RE-CHECK all of it against the current file)

I did not read the current `live.js`. From the headers I saw earlier, `live.js` has `load()` (fetches `moves.json`,
`bodies.json`, `owner_*.png`, `bg.png` and greys the PNGs), `body()`, `rig()`, `frame()`, a capsule `render()` with 4x4 coverage,
and exports `{ load, has, frames, body, rig, frame, hairHead, OPT, PARTS, HAIR, HAIR_OWN, data }`. All of this is
likely to have moved. Confirm before relying on any of it.

Needs, in order of size:

1. **Load**: fetch `front.json` and grey `front_m/f.png` inside the existing `load()` promise. Keep it tolerant: if the
   files are missing (older cache), resolve with `data.front = null` and the scene falls back to `drawn()`. The same
   defensive pattern already exists for older `live.js` (`LIVE.HAIR` check).
2. **Level A**: a function `LIVE.front(base)` returning the grey indexes for the figure, which the scene's existing
   `CODE`-to-colour mapper (index.html ~932) draws. Hair style: if `hairHead()` swaps hair for the side view it will not
   apply to the front figure, so for A show the baked hair, and say so in the UI or hide the style choice there.
3. **Level B**: a `LIVE.frontFrame(base, parts, pose)` that composites `front_<k>.png`, then rasterises arm capsules from
   `front.json.arms` using the existing `capsule()`/`render()` path with a front-mode flag, mirrors them about `mid`
   (`x' = 2*mid - x`, the same `flip`), rotates the arm about the shoulder joint (upperA a), and applies the tone/outline rules.
   Part-size builds (`OPT`/`BUST`) are defined for side radii (depth); front radii are half-widths. A build slider
   needs a side-to-front mapping per part, which does not exist yet. Until it does, only Level A is build-independent.
4. **Pose input**: arm angles only (`l`, `r` hand offsets, matching the scene's `p` object) so `drawn()` and the new path
   can share callers. `person(who, x, p)` (index.html ~872) is the single seam to swap.

### 3.5 Verification (when built)

Use the project's headless Deno render (`/run-get-fit-get-lit-app`), not a browser, and clear the service-worker cache
first (see memory note on stale cache). Check: (a) level A figure identical to `player_<k>_front.png`; (b) arms-only plus
base composite equals the full figure at rest; (c) a pose with both arms raised does not leave holes in the shoulder or double sleeves;
(d) the female with ponytail and the male with short hair both read as facing the viewer at the scene's scale.

---

## 4. Risks and what I could not determine

- **Biggest risk: Lua-to-JS parity of the keep rules.** Five closures decide the shape of the tee, shoulder line, shorts
  and crotch notch. They have to be re-implemented by hand in JS from a prose description. One misread threshold (e.g.
  `dx > B.teeHalf` below the sleeve, or the three `+1` shoulder steps at 5.2, 6.6, 7.7) shifts silhouette pixels with no error
  raised. The hybrid in 3.1 shrinks this to the arms and sleeve only, which is why I recommend it.
- **Front art is still moving.** Section 2 lists 6 to 8 real landmark fixes. Exporting before they land bakes in a figure
  with arms 11 to 17% too long. Fix, then export.
- **`armGap`/`legGap` could be consumed by mistake.** They are wrong against the geometry. If the export or `live.js`
  reads them, the female legs are placed 0.4 apart-too-wide and arms off by 0.2 to 2.2. Drop them from the export.
- **Build sliders do not map to the front.** Part sizes (1 to 5) are side-view radii (depth). Front half-widths are
  separate numbers. Without a mapping the player's own build will not show from the front. Not determined: whether the
  owner wants the front to follow builds at all.
- **Palette and hair.** I assumed the front's colour indexes equal the side's (the file says so, and
  `BLOCKS` are identical in both files). Not verified against the app's `CODE` table or `live.js` `IDX`. The app's hair styles
  (`HAIR`, stencils) are drawn for the side head and have no front equivalent; `hairHead()` will not work on the front head.
- **Head stamps and `_USER` files.** The side head is the owner's sprite. I did not check whether the front head
  stamps derive from it or whether `touch_faces_USER.lua` edits the front faces. Do not overwrite any `_USER` file.
- **Not determined:** the scene's actual size needs (scale, which poses the ending uses beyond standing); how `live.js`
  currently composites head and legs; whether the scene's `FW`/`FH` crop will clip a 128x96 figure drawn at one
  sprite pixel per half scene pixel; and the current service-worker cache version. My Python port covers only the capsule
  ownership pass and stamps, not the final tone shading, so tone counts (not shapes or rows) are unverified.
- **My renderer port** was checked against the baked male front PNG only, in the arm/torso region. The side figure was
  checked by reading stamps and rows, not against a baked side PNG (none exists in either repo).

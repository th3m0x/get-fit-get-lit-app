# Pixel-art rules for the Get Fit Get Lit characters

Reference for whoever edits `pose_lib.lua`, `live.js`, `bodies.json`, `draw_front.lua` or the poses in `moves.json`.
Everything is in the rig's own units: pixels on the 128x96 frame, y down, x right. "m" = body 1, "f" = body 2.
Rules marked [S] are backed by a cited source. Rules marked [E] are engineering judgment derived from the measured
numbers: no source gave a figure at this scale, so treat the number as a starting value to calibrate by eye.
Research limits: the searches found no source with joint-pivot ratios, frame-to-frame length tolerance, or
side-profile face recipes at 10-12px head size. Those areas are [E] and flagged in "Open questions".

## 1. Measured baseline

Sources: `pose_lib.lua` (L.BODIES, L.rest, ik, L.rig, build, L.render, L.frame), `live.js` (same rig), `img/live/bodies.json`
(identical numbers to L.BODIES), `draw_front.lua`, `img/live/owner_{m,f}.png`, `img/live/moves.json` (53 moves).

**Frame and floor.** 128x96 indexed. Lowest foot row L.FLOOR = 87 (floor line is row 88). Side figure centre x about 64.
Front figure mirrors about MID = 64.5 (centre of pixel column 64).

**Heights.** m: rows 21..87 = 67 rows. f: rows 25..87 = 63 rows. Owner head (hair + face, side view): m rows 21..31
(about 11 rows), columns about 61..70 (8-10 wide); f rows 25..35 (11 rows), columns 61..67 (about 7-8 wide, plus ponytail).
So the figures are 6.1 (m) and 5.7 (f) heads tall, not 7. `draw_front.lua` states 10 rows / 6.7 heads for the front head.
Head rows used as the head cut-off: m 31, f 35 (`headRows`). Neck: m {63.8,30.5 -> 63.4,35.0, r 2.5/2.6}; f {63.9,34.6 -> 62.7,38.8, r 1.9/2.4}.

**Side-view capsules** (x1,y1 -> x2,y2, radius at start/end; diameter = 2r):

| part | m | f |
|---|---|---|
| upper arm | 62.8,35.4 -> 62.0,47.5, r 2.4/1.9 | 62.8,38.9 -> 62.2,48.3, r 2.0/1.6 |
| forearm | 62.0,47.5 -> 64.8,56.8, r 1.9/1.4 | 62.2,48.3 -> 65.2,57.4, r 1.6/1.25 |
| hand | 65.2,57.9 -> 65.5,60.6, r 1.55/1.2 | 65.6,58.5 -> 65.9,61.0, r 1.4/1.1 |
| thigh | 64.4,56.0 -> 64.8,71.0, r 4.0/2.8 | 64.4,58.0 -> 64.6,71.4, r 3.3/2.3 |
| shin | 64.8,71.0 -> 63.8,83.3, r 2.6/1.5 | 64.6,71.4 -> 63.6,83.6, r 2.3/1.3 |
| calf (2 pieces) | 63.2,73.2 -> 63.3,79.0, r 2.5/1.8 | 63.2,73.8 -> 63.3,79.0, r 2.0/1.5 |
| shoe | 60.9,86.4 -> 71.0,87.0, r 1.8/1.5 | 61.2,86.6 -> 70.0,87.1, r 1.6/1.3 |
| chest | 64.6,37.5 -> 64.6,43.5, r 5.2/5.0 | 64.8,40.5 -> 64.8,45.0, r 4.5/4.2 (+ bust r 2.4/2.1) |
| waist | 64.7,44.5 -> 64.4,51.0, r 4.7/4.6 | 64.9,46.0 -> 64.6,53.0, r 3.7/4.1 |
| pelvis | 64.2,51.5 -> 64.0,56.0, r 4.4 | 64.1,54.0 -> 63.9,58.5, r 4.4 |

**Derived lengths** (these are fixed by `R.upperL`, `R.foreL`, `R.thighL`, `R.shinL`; the IK never changes them unless upperK/foreK is set):

| | m | f |
|---|---|---|
| upper arm length (shoulder to elbow) | 12.13 | 9.42 |
| forearm length (elbow to wrist) | 9.71 | 9.58 |
| elbow pivot along shoulder-wrist | 0.555 | 0.496 |
| forearm / upper arm | 0.80 | 1.02 |
| thigh length (hip to knee) | 15.0 | 13.4 |
| shin length (knee to ankle) | 12.34 | 12.24 |
| knee pivot along hip-ankle | 0.549 | 0.523 |
| shin / thigh | 0.82 | 0.91 |
| max reach, arm / leg | 21.83 / 27.3 | 19.0 / 25.6 |
| shoulder to hip (rest) | 20.6 | 19.1 |
| limb diameters at joint: upper arm / forearm start | 3.8 / 3.8 | 3.2 / 3.2 |
| thigh end / shin start | 5.6 / 5.2 | 4.6 / 4.6 |

**IK** (`ik`): two-bone, law of cosines. Target distance is clamped to [|l1-l2|+0.01, l1+l2-0.01], so a limb is never longer
than rest length and a "straight" limb is 0.01 short. Elbow bend side is `pose.elbow` (+1 default); knee bend side is fixed at -1.
Optional `upperK` / `foreK` (and far-arm `fupperK` / `fforeK`) scale the drawn bone length for foreshortening: used in 110
pose entries of moves.json, value 0.35 seen. The far arm is drawn offset -1.6 px in x, the far leg offset FAR = -0.9 px.
Hand centre = midpoint of the hand capsule, carried by the forearm.

**Render** (`L.render`): each capsule is sampled 4x4 per pixel and the pixel is owned if at least 8 of 16 samples hit (50%
coverage), highest z wins. Pixels with 1 or fewer 4-neighbours of an owned pixel are deleted. Tone 0 = ink outline where
the neighbour is empty (edge) or a lower-z part of another group (inner edge), tones 1-4 from a light at (0.55,-0.83).
Colour groups: skin, hair, top, shorts, shoes, socks, metal, pad, plate, five tones each. Head is the owner's sprite,
rotated about the neck top by nearest-neighbour sampling at pixel centres (quarter turns exact). Owner's own shoes and legs
are copied unchanged whenever the feet and legs are at rest.

**Front-view rig** (`draw_front.lua`, MID 64.5), values m / f: shoulderTop 33.0 / 36.0, neck y 30.6-34.6 / 33.6-37.4 (half-width
2.0-2.2 / 1.8-2.0), chest half-width 6.3-5.3 / 5.1-4.4, waist half-width 4.9-5.2 / 4.1-4.6, pelvis half-width 6.8-5.9 / 6.9-5.8,
upper arm centre x offset from MID 5.7 then 6.7 / 5.2 then 6.2, upper r 2.6-1.9 / 2.4-1.85, fore r 1.85-1.45 / 1.8-1.35, hand to y
62.4 / 63.2, thigh centre x offset 3.9 (r 3.3 to 1.75 / 3.2 to 1.7), shin end y 83.0 / 83.2, `legGap` 5.4 / 5.8, `armGap` 11.2 / 9.8,
crotch cut y 54.0 / 55.6 (a 3px-wide notch, |x - MID| < 1.5), shoulder line drops 1px at |dx| > 5.2, 6.6 and 7.7.
The file says shoulders are 16px wide (0.24 of height), waist 11 (0.17), hips 13 (0.19).

**Timing in moves.json** (53 moves, 2-24 poses, median 14): typical shape is [450, 150, 150, 150, 450, then 8-10 frames at
a uniform 164-180 ms]. 194 frames have durations of 400 ms or more (400, 450, 500, 700, 900, 1200, 2000). Wrist travel
between consecutive frames is 0 for most frames; the largest single-frame step is 16.2 px (ankle in `cclimb`) and 15.7 px
(wrist in `cbird`). Most travel frames in the strength moves are a uniform step: that is, linear motion with no ease.

## 2. Joint construction at low resolution

Sources: Slynyrd Pixelblog 50 (key-pose economy, 8-frame loop) https://slynyrd.com/blog/2024/5/24/pixelblog-50-human-walk-cycle;
Pixnote (arms 1px wide at 16x16, keep feet on one row) https://pixnote.net/en/learn/character; PixelJoint critique
("rubber hose" arm, jagged lines hurt) https://pixeljoint.com/forum/printer_friendly_posts.asp?TID=16787; game-dev forum on
elbow "bloat" across poses and cutting the limb at the joint with a small overlap https://nene.gamedev.net/forums/topic/670490-composite-sprite-elbow-tips.
None of these gives a pivot ratio or a pixel width rule; the numbers below are [E].

1. Pivot position. Elbow pivot must sit at 0.52-0.58 of the shoulder-to-wrist length; knee pivot 0.50-0.57 of hip-to-ankle.
   Standard anthropometry (Drillis and Contini, quoted from memory, not fetched) puts the elbow at about 0.56 and the knee at 0.50.
   m passes both (0.555, 0.549). f's elbow is 0.496 (forearm longer than upper arm): see Open questions.
2. Continuity of width at the joint. Radius of the distal capsule at its start must be within 0.3 px of the proximal capsule
   at its end. Current: m elbow 1.9 vs 1.9, f 1.6 vs 1.6, m knee 2.8 vs 2.6 (0.2), f knee 2.3 vs 2.3. All pass; keep it so
   when edited. A step of 0.3 px or more in radius = 0.6 px diameter, which at 3-5 px limbs shows as a collar.
3. The joint is a round cap, not a corner. Each capsule ends in a semicircle of its own radius, so the outer contour of a bent
   limb is an arc of radius about 1.9 (arm) or 2.6-2.8 (knee). Do not add a hard corner on the outside of the bend. On the
   inside of the bend let the two capsules meet in a V and give it exactly one ink/tone-1 crease pixel (the "inner edge" rule
   already produces this when the groups differ; when upper arm and forearm are the same group the crease relies on z, so keep
   forearm z = upper z = 12 and verify a crease pixel exists at interior angles under 120 degrees).
4. No pinch, no bulge. Measured perpendicular to the limb axis, the skin width at the joint must be 0.85-1.25 of the narrower
   of the two widths 2 px either side of the joint (limb 4 px wide: width 3.4-5). A pinch of 1 px at a 4 px limb (25%) is the
   "two sticks" look; a bulge of 1 px reads as a knuckle.
5. Interior angle floor. Do not bend a limb below an interior angle of 30 degrees unless the pose is meant to read as a fully
   folded limb. Reason: forearm tip separation from the upper-arm axis is foreL x sin(angle); to keep a 1 px gap between the
   two skin masses the separation must be at least r_upper (about 2) + r_fore (about 1.4) + 1 = 4.4, so sin(angle) >= 0.45
   for m (foreL 9.7), i.e. 27 degrees; 30 is the round number. Under that the arm is a single blob and the forearm vanishes.
6. Avoid the straight 180-degree trap. IK stops at length-0.01, so a "straight" limb is exactly straight. A limb drawn at
   interior angle between 165 and 180 degrees reads as straight at this scale (a 12 px segment deviating under 1 px). For a
   pose meant to show a bent knee/elbow ("soft", not locked), keep the interior angle under 160 degrees, which shifts the joint at least 1 px off the hip-ankle line on a 27 px leg.
7. Bend direction must stay anatomically one-way: knee interior angle opens toward the front in side view (knee side is fixed
   at -1 in the code, correct), elbow bends toward the front of the body in curls (`pose.elbow = +1`). A frame where `elbow`
   flips sign between consecutive frames must not exist unless the two wrist targets are on opposite sides of the shoulder.
8. Hands do not bend. The hand capsule rides the forearm rigidly. Keep it so: the hand-to-forearm angle is constant at the
   rest value; for a wrist curl type move change the forearm, not the hand.

Disagreement to note: forum advice is to cut the limb into two pieces with a small overlap (gamedev.net link above). This rig
already does that (two capsules with round caps overlap by one radius, 1.4-2.8 px), so no extra overlap pixel is needed.

## 3. Limb length constancy

Sources: nothing in the search results states a numeric tolerance; the closest are Pixelblog 50 (keep the same skeleton in all 8 frames
of a cycle) and the Reddit pixel-art reply that a front-facing swinging arm must visibly shorten to read as moving toward the viewer
https://redlib.hackliberty.org/r/PixelArtTutorials/comments/1l9pifu/help_with_the_armshands. Reason for the rule is perceptual
(the eye tracks a limb as a rigid object, so a length change is read as a different limb or as a rubber limb); the tolerance is [E].

1. In pose data: for every frame and every segment, distance(shoulder, elbow) = upperL x upperK, distance(elbow, wrist) = foreL x foreK,
   distance(hip, knee) = thighL, distance(knee, ankle) = shinL, tolerance 0.05 px. The IK satisfies this by construction unless the
   target is out of reach (then the limb is shorter than rest by the clamp only when the target is closer than |l1-l2|+0.01, which is
   not possible for arms and legs because the minimum |l1-l2| is 2.4 px for m arm, 0.16 for f arm).
2. Between consecutive frames, upperK and foreK must not change by more than 0.15 per frame, and not at all in a side-view move where the
   limb stays in the picture plane. They exist only for limbs pointing toward or away from the viewer (front-view moves, planks, push-up
   forearms). 0.15 of a 12 px segment = 1.8 px, the largest change that still reads as foreshortening and not as stretching.
3. In rendered pixels: the measured length of a segment (skin pixel extent along its axis, or the distance between the centroids
   of the two joint caps) must change by no more than 1 px between consecutive frames when K is unchanged. 1 px is 8% of the m upper arm (12.1),
   10% of the m forearm (9.7), 4% of the leg (27.3). Larger on a 9.4 px f upper arm: 10.6%.
4. Over a whole loop, the same segment's rendered length must have a range (max - min) of at most 1.5 px when K is constant. A
   cumulative drift (rounding that always rounds the same way) is visible even when each step passes.
5. Total arm reach (shoulder to wrist) may vary freely, since that is the bend. Only segments are constant.
6. Planted contact points do not move: a hand on the floor (plank, push-up, bridge) or a shoe on the floor must be at the same
   pixel in every frame it is planted (tolerance 0 px). Pixnote rule: the lowest foot pixel sits on the same row (87) in every frame
   https://pixnote.net/en/learn/character. Wobbling contact is the single most visible length-constancy failure.
7. The far limbs obey the same lengths. `fupper` / `ffore` use the same upperL/foreL; far-leg offsets FAR = -0.9 and far-arm -1.6
   must be constant per frame (tolerance 0).

## 4. Faces and profiles at tiny scale

Sources: Pixnote head/eye table (16x16 canvas: head 2-3 heads high, eye 1x1 minimal or 1x2 / 2x1; at 16x16 only eyes, hair and body type; no
accessories until 24x24) https://pixnote.net/en/learn/character; Tuts+ Kandi tutorial (darker tone on the side of the face, single
pixels in the lower corners for depth) https://design.tutsplus.com/tutorials/kandi-runner-create-a-pixel-art-sprite-from-scratch--cms-21705.
Neither covers a 11-row head in side view. The owner's heads are 11 rows x 8-10 columns (m) and 11 x 7-8 (f); that sits between
the 16x16 and 24x24 rows of the Pixnote table. Everything below is [E] unless stated.

CLAUDE.md says no close-up faces; faces stay tiny at body scale. The owner's head sprite is hand-edited (`_USER`) and is never changed
by these rules; these rules apply to head rotation, head tilt, and any front-face drawing.

1. Eye size: 1x1 pixel per eye, in a dark single colour, at head sizes under 12 rows [S: Pixnote, 1x1 minimal for sizes up to 16x16].
   Never 2x2 (a 2x2 eye on a 9-column face is 22% of the width and reads as a startled look).
2. Eye row: 40-50% of the head height from the top of the hair. For an 11-row head with the top at row 21 (m) that is row 25 or 26; f row 29 or 30.
   Eyes in the upper third look like a child; in the lower half, like a mask.
3. Side view eye column: one pixel behind the front-most face pixel (so one skin pixel in front of the eye, i.e. the brow/face edge).
   Zero pixels in front reads as a bulging eye; two reads as looking backward.
4. Side view nose: a 1 px protrusion past the face edge, at about 55-60% of the head height (row 26-27 of 21..31 for m), no more. A 2 px
   nose reads as a beak or a caricature. Omit the nose entirely on the f head if the face edge is not at least 1 px off the forehead column.
5. Side view chin: no separate protrusion. Chin is the bottom row, 1 pixel back from the nose column. A chin that is further forward than
   the nose by 1 px reads as strong-jawed (m); equal or behind (f).
6. Mouth: omitted in side view. In front view, 1 px or a 2x1 darker skin tone only if it sits at 70-75% of the head height; otherwise omit.
   Omit brows in both views unless the head is 12 rows or taller; brows are what turns 1x1 eyes into a frown from jitter.
7. Omit rule: any feature that would be 1 px away from another dark feature (eye next to hairline, nose next to eye) is removed, not shrunk.
   Two dark pixels with a 1 px skin gap look like one dark blotch at game scale.
8. Front view face: eyes symmetrical about the centre column (MID 64.5 means centre pixel 64): the two eyes at x = 64 -/+ 2 (gap of 3 px
   between them, which is 1/3 of a 9 px head). Never an even number of columns between the eyes if the head is odd-width.
9. Head turns. Rotation is nearest-neighbour sampling. A point at radius r from the neck pivot moves 2r sin(a/2) at tilt a; for the face edge
   (r about 8-10 px from the neck top) 10 degrees moves it 1.4-1.7 px, enough to smear the eye. So: head tilt steps between adjacent frames
   at most 10 degrees, and a head angle that is not within 5 degrees of a multiple of 90 must be checked for a one-pixel eye that doubled or vanished.
10. Eye colour pixel survival. In every rendered frame the eye pixel(s) must still exist (the dark single pixel in the face region). If the tilt
    rounds the eye onto the hair edge, shift the head by whole pixels (`headShift`) instead of rotating.

## 5. Front views

Sources: PixelJoint/OpenGameArt threads (head and ears must be at the same height in every view; draw guide lines across views)
https://opengameart.org/comment/36233 and https://pixeljoint.com/forum/printer_friendly_posts.asp?TID=11924; Pixelblog 49 (same chart used for
front and side, elbows level with the navel, wrists meet the groin; 6-head stocky vs 8-head realistic) https://www.slynyrd.com/blog/2024/3/25/pixelblog-49-realistic-human-anatomy.
The same sources give no shoulder:hip ratios. The following are measured from draw_front.lua; ratios are [E] but
match the `draw_front.lua` header which says it was fitted to adult anthropometry.

1. Shared landmark table. Side and front figures must agree on the same y for: top of skull, chin, shoulder top, elbow, wrist, hip/crotch, knee,
   ankle, floor. Tolerance 0.5 px (0.25 px preferred), measured on the capsule data not rendered pixels. Current mismatches (front minus side):
   m wrist 58.0 vs 56.8 (+1.2), m hand tip 63.85 vs 61.8 (+2.0); f wrist 59.0 vs 57.4 (+1.6), f hand tip 64.7 vs 62.1 (+2.6),
   f shoulderTop 36.0 vs 36.9 (-0.9). Elbow, knee, ankle, floor and skull top agree within 0.6. Fix the hand/wrist first.
2. Front hands hang too low (rule 1 numbers). A hand tip 2-2.6 px lower is 3-4% of figure height; the front figure stands as longer-armed than the side
   figure. Raise the front wrist by 1.2 (m) / 1.6 (f) or lengthen the side forearm; do not change both.
3. Shoulder width. Shoulder width at the top of the arm caps (outer edge to outer edge) 0.22-0.26 of figure height (m: 14.7-17.4 px for 67 rows, f: 13.9-16.4 for
   63 rows); hip width (outer pelvis edge) 0.17-0.20 of height. So shoulder:hip is 1.2-1.3 for m, 1.0-1.15 for f. Current front file: m shoulders 16 px
   (0.24), hips 13 (0.19) = 1.23, in range; f pelvis half-width 6.9-5.8 vs chest 5.1-4.4 gives hips 13.8 vs shoulders about 10-12, a pear shape at
   or beyond 1.0 (see Open questions, the owner may want this).
4. Depth vs width. Side-view torso depth (diameter) at the chest: m 10.4 vs front width 12.6 (ratio 0.83); at the waist m 9.4 vs front 9.8-10.4 (0.9-0.96);
   f chest 9.0 vs 10.2 (0.88). Human chests are about 0.65-0.75 deep:wide, waists about 0.7-0.8. Rule: side depth <= 0.8 x front width at chest and waist.
   Today the torso is nearly round, which is why the front figure and the side figure read as different weights. Fix by narrowing the side chest radius
   by 0.8 px (m 5.2/5.0 to 4.4/4.2) or widening the front chest by 1.5 px of half-width.
5. Arm gap (front). Choose it so that at rest the gap between arm and torso is 1 px of background at waist height (the torso half-width at waist
   plus 1 px, plus the arm radius there). With current values: m waist half-width 4.9-5.2, arm centre offset 6.7, arm r 1.9 at the elbow: the inner edge of the
   arm is at 4.8, i.e. touching or overlapping the waist edge 4.9-5.2. So the arm fuses to the torso at the elbow in the m front view. Add at least 1 px:
   either arm offset >= waist half + arm r + 1 = 5.2 + 1.9 + 1 = 8.1 (now 6.7), or waist half-width -1. f: 4.6 + 1.8 + 1 = 7.4 needed vs 6.2.
6. Leg gap (front). Between the two legs at mid-shin level at least 3 px of background (a 1 px gap vanishes at game scale: `draw_front.lua` comment says the
   same, see its crotch notch), at the knee at least 1 px, none above the crotch notch. Current: shin centre offset 3.6 (68.1 - 64.5), r 1.75-1.3, so the inner
   edges are 2 x (3.6 - 1.5) = 4.2 px apart at mid-shin; passes. Knees: offset 3.7, r 1.75-2.9 -> gap at knee = 7.4 - 2 x 2.9 = 1.6; passes.
7. No T-pose. In front view the arms at rest hang at an angle of 5-12 degrees outward from vertical (wrist offset from MID 1-2 px more than the shoulder end), and
   the weight-bearing pose has the shoulder line tilted 1 px (one shoulder lower) and one hip 1 px opposite, with the head and feet on the centre line. Shoulder line
   already drops 1 px at the outer end; keep. A figure with both arms at exactly horizontal or both at exactly vertical symmetric = T-pose / soldier.
8. Foreshortened limbs in front view. An arm or leg pointing toward the viewer shortens to cos(angle) of its length; use upperK/foreK for this and also
   shift the hand/foot cap down by the same amount. Do not just shorten one segment: both shorten by the same factor when the limb is straight toward the camera.
9. Shared palette and tone order: same light (0.55,-0.83) in both views, so a skin tone-4 highlight sits on the upper-left in both.

## 6. Pose and animation timing

Sources: sprite-ai frame counts (walk 4-6 frames at 80-120 ms, idle 2-4 frames at 400-800 ms, attack: anticipation 120-200 ms, strike 30-60 ms,
follow-through 80-150 ms; duplicate a frame to hold) https://www.sprite-ai.art/blog/sprite-animation-frames; Pixelblog 50 (8-frame walk; 6 and 4
are reductions; only key poses) https://slynyrd.com/blog/2024/5/24/pixelblog-50-human-walk-cycle; easing by timing vs spacing
https://www.sprite-ai.art/guides/animation-principles and https://docs.rs/crate/pixelsrc/0.2.0/source/docs/timing-functions.md (pixel art uses stepped timing).
Disagreement: those two say ease with frame duration, not with spacing, because pixel art cannot vary distances finely. This rig can: the pose is a
float target each frame, so recommend easing by spacing and using duration only for holds. Reason: the current moves.json already uses uniform 164-180 ms
frames, so the only free variable that does not change playback tempo is the spacing. Frame counts: these sources are for walk/run (fast cycles); exercises
are slow, so 12-16 frames is proposed [E].

1. Loop length: 12-16 frames for a repeated strength move (current median 14), 8-10 for fast cyclic moves (jacks, mountain climbers; `cclimb` and
   `cflow` use 8). Under 8 frames a travel of 15+ px has steps larger than 4 px (the diameter of the limb), which reads as teleporting.
2. Maximum per-frame step: the end point of a limb (wrist or ankle) moves at most 4 px per frame in a slow move, 8 px in a fast move. Currently the maximum is
   16.2 px (`cclimb` ankle, m), 15.7 (`cbird` wrist): check these are deliberate snaps and not unspaced frames.
3. Holds go at the two extremes, never mid-travel. Hold durations: 300-500 ms at the contracted extreme (current 450 ms), 150-450 ms at the stretched
   extreme; 900 ms or longer only for isometric holds (planks, wall sit: current 900, 2000). A hold in the middle of a travel reads as a stall.
4. Easing by spacing. For a travel D between extremes in N steps use these fractions of D per step (sum 1):
   N=4: 0.15, 0.35, 0.35, 0.15. N=5: 0.10, 0.25, 0.30, 0.25, 0.10. N=6: 0.08, 0.17, 0.25, 0.25, 0.17, 0.08. N=8: 0.04, 0.09, 0.14, 0.23, 0.23, 0.14, 0.09, 0.04.
   Expressed as a rule: first and last step each between 4% and 15% of D (and at least 1 px if D >= 8 px), middle step at least 2x the first. This is the
   slow-in/slow-out the sources describe, as spacing instead of duration. The exception: no ease at the bottom of a rebound moving against gravity (jump push-off).
5. Anticipation (only for ballistic/dynamic moves: jump, burpee, kick, squat jump): 1 frame of 1-2 px (about 10% of D) movement opposite the main direction,
   duration 150-200 ms [S: sprite-ai, anticipation 120-200 ms, strike 30-60 ms]. Strength moves (curl, press) take none: a visible
   counter-movement before a curl looks like a swing / cheat.
6. Overshoot (ballistic moves only): the end pose goes 1 px (at most 8% of D) past the target for one frame and returns on the next. Never in a slow
   controlled eccentric.
7. Tempo. The timer-based session means one loop = one repetition of the cue, so total loop time (sum of ms) should be 2.5-4.5 s for strength moves (current
   450 + 450 + 3 x 150 + 450 + about 10 x 170 is about 3.5 s: in range), 1-1.5 s for cardio. Asymmetric: lowering (eccentric) 1.2-1.5x as long as lifting.
8. Loop closure. The last frame must differ from the first by exactly one step's worth of travel, so it loops without repeating a frame (check frame N vs frame 0 spacing,
   not zero). With `loop: "pingpong"`, the end frames must not be duplicated (two identical neighbours at the turning point double the hold).
9. Planted parts constant: feet at row 87 (rule 3.6), and the pelvis moves in a smooth curve (head height follows a triangle wave, Pixelblog 50) with at most 1 px
   vertical step between frames when the hip travel is under 8 px.

## 7. Readability to a user following along

Sources: silhouette-in-black test and readability over detail (sprite-ai https://www.sprite-ai.art/guides/animation-principles; freegamesprites
https://freegamesprites.com/es/news/sprite-silhouette-test-character-readability); the pixel-jitter articles (consistent anchor, no sub-pixel wobble)
https://dev.to/grace_lungu_bae72c2681d25/a-quick-trick-to-remove-sprite-jitter-in-pixel-art-animations-5g3i. No source ties these to exercise form;
the numeric thresholds are [E] and need calibration with a real user.

1. Extreme poses must differ clearly. Between the two extremes of a move, the primary moving joint's angle changes by at least 45 degrees, and the end point
   (wrist or ankle) travels at least 8 px (2x a 4 px limb width). Smaller motion reads as fidgeting.
2. Silhouette test: render both extremes filled solid black; the two silhouettes must differ in at least 25 pixels (XOR), and the shape of the body part that
   defines the exercise (arms for curls/presses, legs for squats/lunges) must be distinguishable from the standing shape by eye.
3. Unambiguous joint angles per move, at the extremes: squat knee interior angle at the bottom 80-100 degrees (parallel), top 165-180; lunge front knee 85-100,
   rear knee 90-110; push-up elbow 80-100 at the bottom, 165-175 at the top; curl elbow 35-50 at the top (see rule 2.5: 30 minimum), 165-175 at the bottom;
   overhead press elbow 85-95 at the bottom, 170-180 at the top; hinge/deadlift: trunk lean 40-70 from upright at the bottom with a straight back (the line chest-to-pelvis keeps one slope,
   no kink above 10 degrees). These are standard exercise-form targets (from general knowledge, not fetched); use them as the check for "reads as correct form".
4. Spine and neck stay one line. Between head centre, neck, chest, pelvis: no kink bigger than 10 degrees unless the exercise bends the spine (crunch, cat-cow).
   A head that drops forward 2+ px relative to the neck line reads as bad posture.
5. Knees track over feet and hips go back in the hinge: at the bottom of a squat, the knee x is within 1.5 px (side view) of the toe x of the same side
   and not ahead by more than the shoe length; this is what reads as safe form to a viewer.
6. Single-pixel noise. In every frame every part's pixels must have at least 2 same-part 4-neighbours (the renderer already removes pixels with 1 or fewer neighbours of
   any part); no isolated single pixel of a limb colour (skin, shirt) in the background; no 1 px gap inside a limb. Flicker of one pixel on the edge of a limb between
   frames is read as shaking; it comes from the 8-of-16 coverage test flipping on a half-pixel edge. Where a limb edge lands on exactly 0.5 coverage, nudge the target by
   0.1-0.2 px so the choice is stable across neighbouring frames.
7. Parts that should be still are identical frame to frame: shoes, supporting leg, and head when the pose does not tilt it (pixel XOR 0). Inconsistent pixels in a standing
   leg are the first thing a user sees.
8. Weights and bands: a held object (dumbbell, band handle) stays in the hand pixel (centre within 1 px) in every frame; a band is drawn as one continuous 1 px line
   between two fixed anchors, and its pixel count changes smoothly (at most 3 px per frame) so it does not flicker.

## 8. Automatable checks

Inputs: `moves.json` (poses, ms, loop), `bodies.json`, and the rendered frames with their part groups (`L.render` returns `pix[y][x].group`; `live.js` frame the same).
Each is a pass/fail assertion per move and per body.

A1. Segment lengths (pose data): |dist(shoulder, elbow) - upperL x (upperK or 1)| <= 0.05, same for forearm, thigh, shin, near and far.
A2. K stability: |upperK[i+1] - upperK[i]| <= 0.15 and |foreK[i+1] - foreK[i]| <= 0.15, for every frame i (treating the loop as circular).
A3. Rendered segment length (using group tags): per frame, extent of "arm" group pixels along the shoulder-wrist axis; change between frames i and i+1 <= 1 px when K is equal;
    range over the loop <= 1.5 px when K is constant.
A4. Joint width: perpendicular skin width at the joint within 0.85-1.25 of the narrower neighbouring width (measured 2 px either side), for every frame where interior angle < 150.
A5. Interior angles: elbow and knee interior angle >= 30 degrees in every frame, except moves in an allow-list; and "soft" poses < 160 degrees where flagged.
A6. Floor and planted parts: min shoe/hand-on-floor row = 87 in all planted frames; planted contact point displacement between consecutive planted frames = 0.
A7. Still parts: where `T.feetStill` is true in both frames, shoe-group pixels XOR = 0.
A8. Step size: dist(wrist_i, wrist_i+1) <= 4 px (slow moves) / 8 px (fast), for each hand and foot, with a per-move allow-list for deliberate snaps (cclimb, cbird).
A9. Easing: with extremes identified as frames where the end point reaches min/max along the travel axis, first and last step of each travel each <= 0.15 D, and the middle step >= 2x the first.
A10. Holds: any frame with ms >= 400 must be an extreme frame (end point within 0.1 D of its min or max); no frame with ms >= 300 in mid travel.
A11. Loop closure: dist between frame N and frame 0 end points = one step (within 1.5x the median step), not 0 unless the loop is "pingpong"; no two consecutive identical frames except a declared hold.
A12. Noise: count pixels of limb groups with fewer than 2 same-group 4-neighbours; must be 0 in every frame (hand tip pixel allowed 1).
A13. Eye survival: eye pixel(s) of the owner head exist in the rendered face region in every frame; head tilt step <= 10 degrees between frames.
A14. Side/front landmarks (static data): |front_y - side_y| <= 0.5 for skull top, shoulder top, elbow, wrist, hand tip, crotch/hip, knee, ankle, floor.
A15. Front gaps: at each arm/leg landmark row, background gap between arm and torso >= 1 px at waist, between legs >= 3 px at mid-shin, 1 px at knee.
A16. Torso depth: side chest and waist diameter <= 0.8 x the front width at the same row.
A17. Silhouette difference between the two extreme frames of a move >= 25 px XOR.
A18. Squash: pelvis y step <= 1 px per frame when the hip travel is under 8 px (for smooth head-height).

## 9. Open questions

1. f arm proportions: upper arm 9.42, forearm 9.58 (forearm longer than upper arm, elbow pivot at 0.496). Anatomy says 0.8-0.9 forearm/upper. The body is owner-edited
   (the female numbers include the owner's 2026-12-27 notes); decide whether to lengthen the upper arm by about 1 px (to 10.4) or leave it as a style choice. I did not change it.
2. Heads are 5.7-6.1 heads tall by measurement, CLAUDE.md says about 7. Either the head sprite is large or the figure short. Human decision.
3. f front hips wider than shoulders (rule 5.3): a deliberate stylised pear shape or a figure error? Not settled.
4. Front arm positions: `armGap` in draw_front.lua is not defined in the same units as the capsule offsets (armGap 11.2 vs centre separation 13.4 for m). I could not verify
   what the parameter drives; rule 5.5 is expressed in capsule offsets instead.
5. No source gave pixel recipes for a 11-row side-profile face; rules 4.2-4.6 are craft convention. Calibrate by eye on the actual `_USER` heads before applying to code.
6. The numeric thresholds in sections 3 and 7 (1 px / 8% length tolerance, 25 px silhouette XOR, 4 px step, 0.15 K step) are untested against a real user. Treat as starting values.
7. Exercise joint-angle targets (7.3) are from general exercise knowledge, not from a fetched source; confirm with a trainer for any move where safety messaging matters.
8. The owner's `_USER` head sprite may already contain eye/nose decisions that conflict with 4.x; those win. Do not alter.
9. Easing by spacing (6.4) vs by duration (sources): untested here. If the app's frame player has a minimum frame duration that makes spacing not worthwhile, fall back to duration.

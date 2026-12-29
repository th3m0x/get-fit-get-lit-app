# Resistance band art: specification

Written 2026-12-29. Covers the eight band exercises that currently borrow another exercise's animation and show
no band at all.

## What is actually being fixed

All eight band exercises exist as data with correct coaching text, and are already placed in the Home and Body
venues (12 slots: Home 8, Body 4, Gym 0). Each carries `art:"<other key>"`, so it renders the dumbbell or
bodyweight animation of its counterpart. **The exercise is right; the picture is wrong — there is no band in it.**

| Key | Name | Group | Currently borrows |
|---|---|---|---|
| `bband` | Resistance band curl, one arm | Biceps | `bicep` |
| `bkick` | Band tricep kickback, one arm | Triceps | `kick` |
| `bgob` | Resistance band squat | Legs | `goblet` |
| `birow` | Resistance band row | Back | `irow` |
| `bfloor` | Resistance band chest press | Chest & shoulders | `floor` |
| `braise` | Resistance band lateral raise | Side shoulders | `raise` |
| `bcbridge` | Resistance band glute bridge | Glutes & hamstrings | `cbridge` |
| `bcpush` | Resistance band push-up | Chest & shoulders | `cpush` |

## Key architectural fact: bands are baked, not live

`live_data.py` packs each frame's `behind` and `front` prop layers into pixel runs in `moves.json`, and `live.js`
blits them. Props are **never drawn at runtime**.

Therefore the band primitive belongs in `pose_lib.lua` **only**. There is no JavaScript twin, and `live.js` needs
no change for this work. Do not add one.

## The `L.band` primitive

Add to `pose_lib.lua`, alongside `L.line` / `L.bar` / `L.disc`, following their conventions exactly (same
argument order, same clipping, same `IDX` slot lookup).

```
L.band(img, x0, y0, x1, y1, restLen, slot)
```

Behaviour:

- **Tension** is derived, not passed: `t = clamp(dist / restLen, 0, 1)` where `dist` is the distance between the
  two ends. `t = 1` means fully stretched.
- **Sag.** At `t = 1` the band is a straight line. Below that it bows away from the straight path,
  perpendicular, in the direction of gravity (screen-down) where the band hangs free. Maximum sag at `t = 0` is
  `0.18 * restLen`, falling to zero as `t` approaches 1. Draw it as a quadratic curve through the midpoint
  offset by the sag, sampled densely enough to leave no gaps.
- **Thickness.** 2 px while `t < 0.75`, 1 px at or above it. A stretched band thins — at this scale that single
  pixel is the whole tension cue, and it is what makes the viewer read effort.
- **Slot: `plate` (gold).** DECIDED 2026-12-29 by the owner, after comparing candidates on both palettes.
  `gear`/socks was the original choice and was wrong: it is near-white, reads as a shoelace, and literally shares
  the socks ramp. `pad` (red) is the more iconic band colour and is clear by day, but the night grading turns it
  magenta-purple against a purple sky and its dark underside tone vanishes. `plate` holds contrast on both.
  Do **not** add a new palette slot — that would mean touching the Aseprite palette,
  `aseprite_sheets.py` RAMPS and the app's colour mapping, which is a cross-cutting change this work does not
  need.
- **Handles:** where the band ends in a hand, finish it with the existing `grip()` idiom used by the cable moves,
  not a new shape.

## Per-exercise anchors

The anchor is what makes a band read as a band rather than a rope. Each is given by the exercise's own coaching
text, which is already written and correct — follow it.

| Key | Anchor | Band runs to | Layer |
|---|---|---|---|
| `bband` | under the near foot | near hand | `front` |
| `bkick` | under the supporting hand/knee on the bench | working hand | `front` |
| `bgob` | under both feet (mid-band) | both shoulders | `front`, passing behind the forearms |
| `birow` | low anchor behind the figure | both hands | `behind` at the anchor, `front` at the hands |
| `bfloor` | looped behind the upper back | both hands | `behind` (the loop is behind the torso) |
| `braise` | under both feet (mid-band) | both hands | `front` |
| `bcbridge` | **loop band around both thighs, just above the knees** | n/a — a short closed loop | `front` |
| `bcpush` | across the upper back, ends under each hand on the floor | hands | `behind` across the back |

`bcbridge` is the odd one: a closed loop around the thighs, not a line between two points. Draw it as a short
band segment spanning the gap between the thighs, stretching as the knees push apart. It does not use the full
`L.band` sag model — at that length there is nothing to sag.

## Move keys

Name each new move **identically to its app key** (`bband`, `bkick`, …). The existing `bicep`/`curl` entries need
a rename map in `live_data.py` (`KEYS`) precisely because their names diverged; matching the keys avoids that
entirely.

## Pipeline for each new move

Verified working. Aseprite 1.3.18.7 at `/Applications/Aseprite.app/Contents/MacOS/aseprite`.

1. Add `MOVES.<key>` to `aseprite/draw_moves.lua`.
2. Bake one move at a time (not all 53):
   `aseprite -b --script-param move=<key> --script-param data=1 --script aseprite/draw_moves.lua`
3. `python3 tools/aseprite_sheets.py ~/Code/get-fit-get-lit-app/img <key>=<key>`
4. `python3 tools/live_data.py ~/Code/get-fit-get-lit-app/img`
5. Remove that key's `art:"..."` property in the app's `index.html`, so it uses its own animation.
6. **Add the key to `sw.js`'s `ANIMS` array and bump `CACHE`.** CORRECTED 2026-12-29: the original five-step
   pipeline here was wrong and would have shipped a broken offline app. `sw.js` precaches every sprite sheet
   from a hardcoded list whose own comment says "List each new sheet here"; a sheet that is not listed is never
   cached. Bumping `CACHE` is equally required, or installed copies keep serving the old cache and never fetch
   the new sheets at all.

Step 5 is the switch-over: until it happens the new art is built but unused, which makes it a safe place to stop
and look.

## Poses

Start each band move from its borrowed counterpart's pose data — the movement itself is the same, which is why
the alias worked. The band is what changes. Where the band's anchor requires a different stance (standing on the
band for `bband` and `braise`, versus a free-hanging dumbbell), adjust the stance to match the coaching text.

## Out of scope

- **Calves, Core and Warm-up have no band exercise at all** in any venue. That is a gap in the exercise list, not
  in the art. Adding new exercises is not part of this work.
- Colour-coding the drawn band to the saved band colour (the app already stores strings like "Orange band") would
  need a dedicated palette ramp and runtime recolour. Noted as a possible future feature; not built here.

## Acceptance

1. All eight band moves bake, sheet and pack without error.
2. `rig_check.mjs` shows no new failures for the eight new move keys.
3. In the running app, each of the 12 band slots shows a band, anchored as the table above says, visibly
   stretching and slackening through the movement.
4. No `art:` property remains on any of the eight keys.
5. No `_USER` file modified. Nothing committed.

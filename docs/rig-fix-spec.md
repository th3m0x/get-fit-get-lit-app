# D1: rig fix specification

Written 2026-12-29 from the measured baseline in `pixel-art-rules.md` and the harness results in
`$SCRATCH/rig_baseline.json`. Implementing agents: follow this, not your own judgement, and where this spec is
silent, change nothing.

## The single most important finding

**Checks 1 and 2 are the same defect.** The IK solver clamps the target distance to `l1 + l2 - 0.01`, so limb
segment lengths are already constant. Every "segment length" violation is the *lower* segment measured against a
target the limb cannot reach. There are not 41 length bugs and 59 reach bugs; there is one class of bug with 59
instances, counted twice.

That matters because it changes the fix from "stabilise limb lengths" (nothing to do) to "handle unreachable
targets" (one rendering rule plus some pose data).

## How the two limb types fail differently

Established by measurement, and the reason a single blanket fix would be wrong:

- **Legs:** the foot is drawn *at the IK target*. When the target is out of reach, the shin stops short and the
  foot is drawn where it was asked to go — so the foot visibly detaches from the leg. **This is a real, visible
  defect.**
- **Arms:** the hand is drawn at *the solved elbow plus the forearm length*. An unreachable wrist target gives a
  straight arm with the hand short of the target. Nothing detaches. **This only reads as wrong where the hand is
  supposed to meet a prop**, and it is invisible otherwise (in `chinge` the hands simply hang, and a 17 px miss
  cannot be seen).

## Fix 1 — render safety net (both twins)

**Rule: no body part may ever be drawn detached from its parent segment.** Draw the foot at the solved ankle,
not at the requested target.

This fixes every instance of the detachment class at once, without editing 53 moves' pose data, and it makes the
defect structurally impossible in any future pose.

Apply to **both** `pose_lib.lua` (Lua, bake time) and `live.js` (JS, runtime). They must stay in step: a pose
that bakes one way and renders another is worse than the bug. Add a parity assertion that the two produce
identical joint positions for a sample of poses.

**Known trade-off, accepted:** where a target was unreachable, the foot will now land short of where the pose
asked — which can mean a foot that does not quite meet the floor. A foot slightly off the floor is a smaller
error than a foot severed from the leg, and Fix 2 removes most cases anyway. Do not "solve" this by stretching
the limb; limb length constancy is not negotiable.

## Fix 2 — pose data, worst offenders only

With the safety net in place, bring the genuinely bad targets back into reach. Ranked by measured overreach:

| Move | Overreach | Notes |
|---|---|---|
| ~~`cwalk` m/f~~ | ~~13.4 / 13.8 px~~ | **Corrected post-F1: this is an ARM case.** The far leg is only 0.5 px over. Deprioritised — arms do not detach. |
| `cpike` m/f | 2.8 / 4.4 px | all four limbs, 22–41 frames |
| `legpress` f, `thrust` f, `curl` f, `ext` f | 3.0–3.4 px | female only |
| `cclimb`, `cbird`, `kick`, `drow`, `single` | 1–2.5 px | leg cases, visible |

Do **not** spend effort on `chinge` (17 px) despite it topping the raw ranking — it is an arm case with no prop
at the hand, so it is invisible. Rank by *visibility*, not by magnitude.

**The female body fails where the male does not** (`curl f`, `ext f`, `legpress f`). The likely cause is
male-authored pose targets applied to shorter female limbs. Fix the targets per body rather than shortening any
pose globally.

## Fix 3 — backwards bends: triage, do not bulk-fix

Nine move/body pairs bend a joint against its rest-pose direction: `bridge m`, `cbridge m/f`, `single m/f`,
`face m/f`, `out m`, `thrust m`. Some are legitimate — `face` folds the forearm toward the face on purpose.

Render each one cleanly, look at it, and fix only those that read as broken. Report which you changed and why.
Guessing from the sign alone will break the correct ones.

## Fix 4 — motion snaps

- `cwpull m`: elbow jumps 8.9 px between frames 1 and 2 (7.6x the move's median step); the arm visibly folds.
- `cwpull f`: far elbow, 6.7 px.
- `cable f`: hand jumps up to 5.9 px across four transitions (16x median).

These are pose data, not rig bugs. Fix the intermediate frames.

## Fix 5 — easing (do this after Fixes 1–4 land)

Travel frames currently run at a uniform 164–180 ms with no easing; holds at the extremes already exist and are
correct. Apply spacing-based easing: first and last step 4–15% of total travel, middle step at least twice the
first. Anticipation and overshoot belong only in ballistic moves, not in slow controlled ones.

Cap any single step at 4 px for slow moves — `cclimb` (16.2 px) and `cbird` (15.7 px) are far over.

## Fix 6 — harness bug (do this first, it is one line)

`live_check.mjs:80` defines `set src(v)` with no getter, so `im.src` at line 86 is `undefined`,
`decoded.get(undefined)` misses, and it falls back to the last-decoded image — `bg.png`. The owner's head and
shoes have therefore been silently replaced by the background in every run of that harness. Its passes do not
prove what they appear to prove.

Add the getter. `rig_check.mjs` already has the fix; copy it.

## Also required: a clean-render mode

`rig_check.mjs` draws debug overlays (red joint dots, green IK targets, yellow floor tick) onto its contact
sheets. That makes visual verification unreliable — an overlay dot can look like a detached part. Add a
`--clean` flag that renders with no overlays. Every before/after comparison in this work must use it.

## Out of scope — leave these alone

- **The female forearm is longer than her upper arm** (9.58 vs 9.42 px; elbow pivot at 0.496 rather than the
  male's 0.555). This comes from the owner's hand-edited `_USER` body. It may well be deliberate. **Do not
  change it, and do not write to any `_USER` file.** Flagged for the owner.
- **Proportions are 6.1 (m) and 5.7 (f) heads tall**, not the 7 stated in the art repo's CLAUDE.md. Changing
  overall proportions is a redraw of every asset, not a rig fix. Noted, not actioned.
- `armGap` semantics in `draw_front.lua` could not be reconciled with the capsule offsets. The front-view work
  must establish this before relying on it.

## Acceptance

1. **Corrected post-F1.** The drawn-foot reach check now passes by construction once Fix 1 lands, so it is no
   longer a valid gate. Use `checks.reach.requestedLegOver` in `rig_baseline.json` instead — the count of legs
   whose *requested* ankle is out of reach. It stands at 35 move/body pairs and is what Fix 2 must drive down.
2. The Lua/JS parity assertion passes.
3. Clean before/after renders for `cwalk f`, `cpike m`, `cwpull m` and `cable f` show the defect gone and
   nothing new broken.
4. No file containing `_USER` is modified. Nothing is committed.

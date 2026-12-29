# Resistance band coverage

Read-only audit of `index.html` (`D.P`, `D.W`, `D.S`). Generated from the parsed data: the `const D` block and the `Object.assign`/`push` extensions (lines 65-110) were evaluated and read back, not inferred from names.

Venue mapping: `D.W[x][0]` = Gym, `D.W[x][1]` = Home, `D.W[x][2]` = Body. Muscle group is the effective `g` after the line-108 fill-in (exercises with no `g` take the `D.S` tag at their list position).

## 1. The eight band exercises

| Key | Display name | Muscle group | Borrows animation (`art`) |
|---|---|---|---|
| `bband` | Resistance band curl, one arm | Biceps | `bicep` |
| `bkick` | Resistance band tricep kickback, one arm | Triceps | `kick` |
| `bgob` | Resistance band squat | Legs | `goblet` |
| `birow` | Resistance band row | Back | `irow` |
| `bfloor` | Resistance band chest press | Chest & shoulders | `floor` |
| `braise` | Resistance band lateral raise | Side shoulders | `raise` |
| `bcbridge` | Resistance band glute bridge | Glutes & hamstrings | `cbridge` |
| `bcpush` | Resistance band push-up | Chest & shoulders | `cpush` |

All eight have `w: "band"` and an explicit `g`. Band keys with `w: "band"` in `D.P`: 8.

## 2. Where each appears

| Key | Slots (workout, venue) | Count |
|---|---|---|
| `bband` | B / Home (slot 6); B / Body (slot 7); D / Home (slot 6); D / Body (slot 7) | 4 |
| `bkick` | B / Home (slot 1); D / Home (slot 1) | 2 |
| `bgob` | B / Home (slot 2) | 1 |
| `birow` | B / Home (slot 4) | 1 |
| `bfloor` | C / Home (slot 5) | 1 |
| `braise` | D / Home (slot 7) | 1 |
| `bcbridge` | D / Body (slot 4) | 1 |
| `bcpush` | C / Body (slot 6) | 1 |

## 3. Home venue coverage

### Workout A

| # | Key | Exercise | Muscle group | Band? |
|---|---|---|---|---|
| 1 | `kick` | Dumbbell kickback, one arm | Triceps | no |
| 2 | `goblet` | Goblet squat | Legs | no |
| 3 | `single` | Single-leg bridge | Glutes & hamstrings | no |
| 4 | `irow` | Chest-supported row | Back | no |
| 5 | `floor` | Dumbbell floor press | Chest & shoulders | no |
| 6 | `bicep` | Dumbbell curl, one arm | Biceps | no |
| 7 | `bug` | Dead bug | Core | no |

Band exercises in Home for workout A: 0.

### Workout B

| # | Key | Exercise | Muscle group | Band? |
|---|---|---|---|---|
| 1 | `bkick` | Resistance band tricep kickback, one arm | Triceps | **yes** |
| 2 | `bgob` | Resistance band squat | Legs | **yes** |
| 3 | `thrust` | Dumbbell glute bridge | Glutes & hamstrings | no |
| 4 | `birow` | Resistance band row | Back | **yes** |
| 5 | `dpress` | One-arm dumbbell shoulder press | Chest & shoulders | no |
| 6 | `bband` | Resistance band curl, one arm | Biceps | **yes** |
| 7 | `raise` | Dumbbell side raise | Side shoulders | no |
| 8 | `calf` | Standing calf raise | Calves | no |
| 9 | `side` | Side plank | Core | no |

Band exercises in Home for workout B: 4.

### Workout C

| # | Key | Exercise | Muscle group | Band? |
|---|---|---|---|---|
| 1 | `kick` | Dumbbell kickback, one arm | Triceps | no |
| 2 | `split` | Split squat | Legs | no |
| 3 | `single` | Single-leg bridge | Glutes & hamstrings | no |
| 4 | `irow` | Chest-supported row | Back | no |
| 5 | `bfloor` | Resistance band chest press | Chest & shoulders | **yes** |
| 6 | `bicep` | Dumbbell curl, one arm | Biceps | no |
| 7 | `plank` | Plank | Core | no |

Band exercises in Home for workout C: 1.

### Workout D

| # | Key | Exercise | Muscle group | Band? |
|---|---|---|---|---|
| 1 | `bkick` | Resistance band tricep kickback, one arm | Triceps | **yes** |
| 2 | `split` | Split squat | Legs | no |
| 3 | `rdl` | Dumbbell Romanian deadlift | Glutes & hamstrings | no |
| 4 | `rfly` | Reverse fly | Back | no |
| 5 | `floor` | Dumbbell floor press | Chest & shoulders | no |
| 6 | `bband` | Resistance band curl, one arm | Biceps | **yes** |
| 7 | `braise` | Resistance band lateral raise | Side shoulders | **yes** |
| 8 | `calf` | Standing calf raise | Calves | no |
| 9 | `bug` | Dead bug | Core | no |

Band exercises in Home for workout D: 3.

## 4. Body venue coverage

### Workout A

| # | Key | Exercise | Muscle group | Band? |
|---|---|---|---|---|
| 1 | `cflow` | Wake-up flow | Warm-up | no |
| 2 | `cdip` | Bench dip | Triceps | no |
| 3 | `csquat` | Squat | Legs | no |
| 4 | `cbridge` | Glute bridge | Glutes & hamstrings | no |
| 5 | `cyraise` | Floor Y raise | Back | no |
| 6 | `cpush` | Push-up | Chest & shoulders | no |
| 7 | `bicep` | Dumbbell curl, one arm | Biceps | no |
| 8 | `cplank` | Plank | Core | no |

Band exercises in Body for workout A: 0.

### Workout B

| # | Key | Exercise | Muscle group | Band? |
|---|---|---|---|---|
| 1 | `cflow` | Wake-up flow | Warm-up | no |
| 2 | `ccgpush` | Close-hand incline push-up | Triceps | no |
| 3 | `clunge` | Reverse lunge | Legs | no |
| 4 | `csldl` | Single-leg hip hinge | Glutes & hamstrings | no |
| 5 | `cwpull` | Floor W pull | Back | no |
| 6 | `cpike` | Pike push-up | Chest & shoulders | no |
| 7 | `bband` | Resistance band curl, one arm | Biceps | **yes** |
| 8 | `cbird` | Bird dog | Core | no |
| 9 | `ccalf` | Single-leg calf raise | Calves | no |

Band exercises in Body for workout B: 1.

### Workout C

| # | Key | Exercise | Muscle group | Band? |
|---|---|---|---|---|
| 1 | `cflow` | Wake-up flow | Warm-up | no |
| 2 | `cdip` | Bench dip | Triceps | no |
| 3 | `cwallsit` | Wall sit | Legs | no |
| 4 | `chinge` | Kettlebell deadlift | Glutes & hamstrings | no |
| 5 | `cswim` | Floor swimmers | Back | no |
| 6 | `bcpush` | Resistance band push-up | Chest & shoulders | **yes** |
| 7 | `bicep` | Dumbbell curl, one arm | Biceps | no |
| 8 | `cclimb` | Slow mountain climber | Core | no |

Band exercises in Body for workout C: 1.

### Workout D

| # | Key | Exercise | Muscle group | Band? |
|---|---|---|---|---|
| 1 | `cflow` | Wake-up flow | Warm-up | no |
| 2 | `ccgpush` | Close-hand incline push-up | Triceps | no |
| 3 | `clunge` | Reverse lunge | Legs | no |
| 4 | `bcbridge` | Resistance band glute bridge | Glutes & hamstrings | **yes** |
| 5 | `cwpull` | Floor W pull | Back | no |
| 6 | `cwalk` | Walk-out | Chest & shoulders | no |
| 7 | `bband` | Resistance band curl, one arm | Biceps | **yes** |
| 8 | `cside` | Side plank | Core | no |
| 9 | `ccalf` | Single-leg calf raise | Calves | no |

Band exercises in Body for workout D: 2.

## Gaps

Muscle groups that appear in the Home or Body venues but have no band exercise anywhere in `D.P`:

- **Calves**: no band exercise in `D.P`. Venue slots using this group: Body: `ccalf`, Home: `calf`.
- **Core**: no band exercise in `D.P`. Venue slots using this group: Body: `cbird`, Body: `cclimb`, Body: `cplank`, Body: `cside`, Home: `bug`, Home: `plank`, Home: `side`.
- **Warm-up**: no band exercise in `D.P`. Venue slots using this group: Body: `cflow`.

Band groups currently covered in `D.P`: Back, Biceps, Chest & shoulders, Glutes & hamstrings, Legs, Side shoulders, Triceps.

Groups in Home/Body without any band counterpart are listed above. This section is a finding only; no exercises were proposed or added.


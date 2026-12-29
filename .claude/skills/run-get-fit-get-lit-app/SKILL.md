---
name: run-get-fit-get-lit-app
description: Run, launch, serve, drive, test or screenshot the Get Fit Get Lit workout app. Use when checking that a change to index.html, live.js, the sprite sheets or img/live data actually works in the running app - start the local server, inject driver.js, jump to any workout, open an exercise, skip the 5s/60s/90s timers, sweep every exercise animation, or render live.js headlessly with Deno.
---

# Run Get Fit Get Lit

A single-page offline workout app. No build step, no package manager, no dependencies: `index.html`
(all the UI and workout data), `live.js` (draws the player's body for every move), `img/` (Aseprite
sprite sheets plus the `img/live/` pose data), `sw.js` (offline cache).

Two ways in, and you will usually want both:

| | What it drives | When |
|---|---|---|
| **`driver.js`** | the real app in a browser | anything in `index.html`: workouts, timers, cards, the setup wizard, animations on screen |
| **`live_check.mjs`** | `live.js` alone, headless in Deno | anything in `live.js` or `img/live/*.json` - 318 renders in 20s, no browser |

All paths below are relative to the repo root.

## Prerequisites

Nothing to install for the browser path - `python3` ships with macOS. The headless check needs Deno:

```bash
deno --version   # built on deno 2.9.10; /opt/homebrew/bin/deno
```

## Run (agent path)

**1. Start the server.** The repo has a launch config named `gfgl` (python3's http.server on 8765):

```bash
python3 -m http.server 8765
```

In Claude Code, prefer the preview tool so you get a browser tab back:
`preview_start {name: "gfgl"}` → opens `http://localhost:8765` and returns a `tabId`.

**2. It is a phone app** - set a phone viewport, or the layout you screenshot is not the real one:
`resize_window {preset: "mobile", tabId}`.

**3. Inject the driver** with `javascript_tool`. It must be **indirect** eval, and it must be
re-injected after every reload:

```js
(0, eval)(await (await fetch('/.claude/skills/run-get-fit-get-lit-app/driver.js?v=' + Date.now())).text());
GFGL.missing   // [] means it found every app global; anything listed means the app moved
```

**4. Drive it.** Everything returns plain JSON, and nothing waits on a real timer:

```js
GFGL.go({ w: 'A', place: 'home', sets: 3 });  // workout A-D, place gym|home|body
GFGL.open('Goblet squat');                    // by name or index; returns steps, buttons, anim
await GFGL.ready();                           // wait for the sprite sheet to paint
GFGL.weight('22.5');                          // type into the saved-weight box
GFGL.set();                                   // ready -> work -> rest, instantly; the set counts as done
GFGL.state();                                 // workout, place, timer, and every card's progress
```

### Driver commands

| Command | Does |
|---|---|
| `state()` / `card()` / `buttons()` | read the main screen / the open card / every button label |
| `go({w, place, sets, recce})` | switch workout (`A`-`D`), venue (`gym`/`home`/`body`), set count, recce mode |
| `open(n \| 'name')` / `close()` | open an exercise card by index, or by a name in the *current* day (it lists them if no match) |
| `startSet()` | press "▶ Start 60-second set" |
| `skip(n)` | end the running timer phase now; `skip(3)` walks ready → work → rest |
| `set()` | `startSet()` + `skip(3)` - one complete set in no time, with no timer left running |
| `tickSet(n)` | the plain "Set n" tick button (not on sided exercises) |
| `weight(v)` / `swap(key)` | fill the saved-weight box / choose a replacement exercise |
| `warmup()` / `warp(sec)` | 5-minute warm-up / move the workout clock back |
| `finishDay()` | mark every set done - the quick route to the win screen and finale |
| `ready(ms)` | wait for the open card's animation to actually paint |
| `sweep()` | open every exercise of the current day and check its animation paints |
| `anims()` | the open card's animation: size, opaque pixels, distinct colours |
| `setup()` / `creator()` / `wizard()` / `press(label)` | the first-run wizard and character creator |
| `errors()` | window errors and unhandled rejections since injection |
| `wipe({storage, sw, reload})` | clear localStorage + caches + unregister the SW, then reload |
| `seed({tag, place, w})` | write a finished player to localStorage so the wizard does not fire |

### The checks worth running after a change

Every exercise animation, across all four workouts and all three venues (98 cards, ~90s):

```js
const res = [];
for (const place of ['gym', 'home', 'body']) for (const w of ['A', 'B', 'C', 'D']) {
  GFGL.go({ w, place });
  const r = await GFGL.sweep({ ms: 5000 });
  res.push({ place, w, n: r.all.length, bad: r.bad.map(x => x.name) });
}
({ totalBad: res.reduce((a, r) => a + r.bad.length, 0), res, errors: GFGL.errors() })
```

The whole first-run wizard, stage by stage:

```js
await GFGL.wipe({ reload: false }); location.reload();
// then, after re-injecting the driver:
GFGL.press('NEXT ▶'); GFGL.press('NEXT ▶'); GFGL.press('🎲 Random');
GFGL.press('NEXT ▶'); GFGL.press('HOME'); GFGL.press('NEXT ▶'); GFGL.press('PRESS START ▶');
```

## Run: the headless live.js check

`live.js` redraws every move from pose data instead of the baked sprite sheets, so a change there can
break one move for one body silently. This runs the real `live.js` in Deno - 53 moves × 2 bodies ×
3 builds - and cross-checks each one's frame count against the Aseprite sheet:

```bash
deno run --allow-read --deny-net .claude/skills/run-get-fit-get-lit-app/live_check.mjs
```

```
53 moves x 2 bodies x 3 builds = 318 renders
all renders produced a figure, at 128x96, with the sprite sheet's frame count. OK
```

It exits non-zero and lists what broke. To look at one move's frames (stacked top to bottom,
greyscale = colour-slot code × 4) write it **outside the repo**, so `git status` stays clean:

```bash
mkdir -p "$TMPDIR/gfgl" && deno run --allow-read --allow-write="$TMPDIR/gfgl" --deny-net .claude/skills/run-get-fit-get-lit-app/live_check.mjs --dump goblet m "$TMPDIR/gfgl/goblet_m.png"
```

`--deny-net` is deliberate: this script must never reach the network. Keep it dependency-free.

## Run (human path)

`python3 -m http.server 8765`, then open `http://localhost:8765` on a phone-sized window. Useless for
checking a change without tapping through a 155-second set yourself - that is what `driver.js` is for.

## Gotchas

- **The service worker serves `live.js` and `img/` cache-first, so your edit will not load.** Proven,
  not guessed: put a doctored `live.js` into `caches.open('getfitgetlit-v10')` and `fetch('live.js')`
  returns the doctored copy. `index.html` is the exception - pages are network-first, so UI edits do
  show on reload. After touching `live.js`, `sw.js` or anything in `img/`, run
  `await GFGL.wipe()`, or you will debug a stale file.
- **Inject with `(0, eval)(...)`, never a module or a plain `eval` inside a function.** The app keeps
  its state in top-level `let s` / `const D` in classic scripts. Those live in the global *lexical*
  environment, not on `window`, and only global-scope code can see them. `GFGL.missing` tells you if
  this broke.
- **In Deno the same trick fails the other way.** `const LIVE` *inside* an `eval` stays inside that
  eval, so `live_check.mjs` appends `;LIVE` and takes eval's completion value.
- **Animations exist only in the open card.** `decorate()` prepends the sprite canvas to `.body`, and
  a shut card has no `.body`. `anims()` reports one animation at most; `sweep()` opens each card in
  turn. After any `draw()` the canvas is rebuilt and blank for a moment - `await GFGL.ready()`.
- **A first run hijacks the screen.** With `localStorage` empty the setup wizard opens 300ms after
  load. Call `GFGL.seed()` then reload if you want the main screen instead.
- **The wizard's `step` is closure-scoped** - there is no handle on it. Drive it by clicking:
  `GFGL.press(label)`.
- **Match button labels exactly.** `press()` prefers exact over contains for a reason: on stage 1,
  `press('Random')` would otherwise hit "Skip: give me a random player". The venue buttons read
  `🏠HOMEDumbbells and a kettlebell` - the label, sub-label and emoji are one string.
- **Sided exercises take two sets, not one.** Pushdowns, curls, split squats and the like run
  left then right (`phase.side` 0 then 1) and only count as done when both are in, so one "set"
  is `startSet(); skip(2); startSet(); skip(2)`.
- **A full day is 2 sets × 7-9 exercises** ≈ 25 minutes of real timers. Use `set()`, or `finishDay()`.
- `AudioContext` beeps are wrapped in try/catch, so a headless run is silent, not broken.

## Troubleshooting

| Symptom | Fix |
|---|---|
| `GFGL is not defined` | the page reloaded - re-inject; injection does not survive a reload |
| `GFGL.missing` is not `[]` | a global was renamed in `index.html`; update the list at the top of `driver.js` |
| `ReferenceError: s is not defined` on inject | you used a module or a nested `eval` - use `(0, eval)(...)` |
| Edit to `live.js` has no effect | service worker cache - `await GFGL.wipe()` |
| `sweep()` reports `painted: false` | the sprite sheet 404'd, or `ms` was too short; check network for `img/<key>_<m\|f>_sheet.png` |
| `no button matching "X"` | the error lists every label in scope - copy one |
| `Deno ... is connecting to jsr.io` | a dependency crept into `live_check.mjs`; it must import only `node:zlib` |
| `expected 8-bit greyscale` | an `img/live/*.png` was re-exported in colour; they must stay greyscale |

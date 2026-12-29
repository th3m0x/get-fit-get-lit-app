// Get Fit Get Lit - page-side driver.
//
// Injected into the running app (see SKILL.md) and reaches into its real state, so an agent can
// drive a whole workout without waiting out the 5s + 60s + 90s timers or tapping a phone screen.
//
// Load it with INDIRECT eval so it runs in global scope: the app declares its state with top-level
// `let s` / `const D` in classic scripts, which live in the global LEXICAL environment, not on
// window. A plain `eval()` inside a function, or a <script type=module>, cannot reach them.
//
//   (0,eval)(await (await fetch('/.claude/skills/run-get-fit-get-lit-app/driver.js')).text())
//
// Everything returns plain JSON. No command waits on a real timer.

globalThis.GFGL = (() => {
  // --- app internals, grabbed by name from global scope -----------------------------------------
  const G = n => { try { return (0, eval)(n) } catch (e) { return undefined } };
  const app = {};
  for (const n of ['s', 'D', 'SIDE', 'CHAR', 'SPRITE', 'LIVE', 'draw', 'tick', 'timer', 'save',
                   'dayKeys', 'setup', 'creator', 'after', 'resume']) app[n] = G(n);
  const missing = Object.keys(app).filter(k => app[k] === undefined);

  const $ = i => document.getElementById(i);
  const S = () => G('s');                     // re-read: `s` is reassigned by Object.assign, not replaced
  const text = e => (e && e.textContent || '').replace(/\s+/g, ' ').trim();
  // the card title without the muscle-group <small> glued onto the end
  const cardName = c => { const e = c.querySelector('.head span + span');
    return e ? (e.childNodes[0] ? e.childNodes[0].textContent : text(e)).trim() : '' };
  const redraw = () => { G('draw')(); G('tick')() };

  // --- errors ------------------------------------------------------------------------------------
  const errs = [];
  if (!globalThis.__gfglErr) {
    globalThis.__gfglErr = errs;
    addEventListener('error', e => errs.push({ kind: 'error', msg: String(e.message), at: e.filename + ':' + e.lineno }));
    addEventListener('unhandledrejection', e => errs.push({ kind: 'reject', msg: String(e.reason && e.reason.message || e.reason) }));
  }

  // --- helpers -----------------------------------------------------------------------------------
  const cards = () => [...document.querySelectorAll('.card')];
  const openCard = () => cards()[S().open];
  const PLACES = { gym: 0, home: 1, body: 2, 0: 0, 1: 1, 2: 2 };

  // A canvas is "painted" when it has pixels that are not all one colour. SPRITE draws the
  // animations frame by frame off a sprite sheet, so a blank one means the sheet never loaded.
  function painted(c) {
    try {
      const g = c.getContext('2d', { willReadFrequently: true });
      const d = g.getImageData(0, 0, c.width, c.height).data;
      let first = -1, diff = 0, lit = 0;
      for (let i = 0; i < d.length; i += 4) {
        const v = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2];
        if (d[i + 3] > 8) lit++;
        if (first < 0) first = v; else if (v !== first) diff++;
      }
      return { painted: diff > 20 && lit > 20, opaque: lit, varied: diff };
    } catch (e) { return { painted: false, err: String(e.message) } }
  }

  const sleep = ms => new Promise(r => setTimeout(r, ms));

  const api = {
    missing,                               // app globals the driver could not find (should be [])

    // ---- read ------------------------------------------------------------------------------------
    state() {
      const s = S(), D = G('D'), keys = G('dayKeys')(s.w, s.p);
      const left = s.end ? Math.max(0, Math.ceil((s.end - (s.pauseAt || Date.now())) / 1000)) : 0;
      return {
        workout: s.w, place: ['gym', 'home', 'body'][s.p], sets: s.sets, recce: !!s.rec,
        open: s.open, paused: !!s.pauseAt,
        timer: { label: s.end ? s.label : null, left, phase: s.cur || null },
        clock: $('tAll') ? text($('tAll')) : null,
        footer: { set: text($('tSet')), setLabel: text($('lSet')), rest: text($('tRest')), all: text($('tAll')) },
        dialog: ['fr', 'p1', 'win', 'fin'].filter(i => $(i)),
        cards: keys.map((k, i) => {
          const id = s.w + s.p + i, d = s.done[id] || [], sd = s.sd[id] || [];
          return {
            n: i, key: k, name: D.P[k] ? D.P[k].n : '???', group: D.P[k] && D.P[k].g,
            sided: !!G('SIDE')[k],
            done: G('SIDE')[k] ? sd.filter(a => a && a[0] && a[1]).length : d.filter(Boolean).length,
            of: s.sets, weight: s.kg[k] || null,
            swapped: k !== D.W[s.w][s.p][i] || undefined,
          };
        }),
      };
    },

    // the open card, in detail
    card() {
      const c = openCard(); if (!c) return null;
      const b = c.querySelector('.body');
      return {
        n: S().open, title: text(c.querySelector('.head')),
        steps: [...(b ? b.querySelectorAll('ol li') : [])].map(text),
        tip: b && b.querySelector('.tip') ? text(b.querySelector('.tip')) : null,
        progress: b && b.querySelector('.prog') ? text(b.querySelector('.prog')) : null,
        buttons: [...(b ? b.querySelectorAll('button') : [])].map(text),
        inputs: [...(b ? b.querySelectorAll('input') : [])].map(i => ({ label: text(i.closest('label')), value: i.value })),
        swapOptions: b && b.querySelector('select') ? b.querySelectorAll('select option').length : 0,
        anim: (() => { const a = b && b.querySelector('canvas.anim, svg.sk'); if (!a) return null;
          return a.tagName === 'svg' ? { kind: 'sketch' } : { kind: 'canvas', w: a.width, h: a.height, ...painted(a) } })(),
      };
    },

    // Animations live in the OPEN card only - decorate() prepends the sprite to .body, and a shut
    // card has no .body. So this reports one animation at most. Use sweep() to check them all.
    anims() {
      return cards().map((c, n) => {
        const a = c.querySelector('canvas.anim, svg.sk'), name = cardName(c);
        if (!a) return { n, name, anim: null, note: n === S().open ? 'open, not drawn yet' : 'card shut' };
        if (a.tagName === 'svg') return { n, name, anim: 'sketch' };
        return { n, name, anim: 'canvas', w: a.width, h: a.height, ...painted(a) };
      });
    },

    // Open every exercise of the current day in turn and check its animation actually paints.
    // This is the regression sweep for anything that touches the art or live.js.
    async sweep({ ms = 6000 } = {}) {
      const was = S().open, out = [];
      for (let n = 0; n < cards().length; n++) {
        api.open(n);
        const t = Date.now(); let got = null;
        while (Date.now() - t < ms) {
          const a = api.anims()[n];
          if (a && (a.anim === 'sketch' || a.painted)) { got = a; break }
          got = a; await sleep(120);
        }
        out.push({ ...got, ok: !!(got && (got.anim === 'sketch' || got.painted)), ms: Date.now() - t });
      }
      S().open = was; G('save')(); redraw();
      return { place: ['gym', 'home', 'body'][S().p], workout: S().w, bad: out.filter(x => !x.ok), all: out };
    },

    errors: () => errs.slice(),
    buttons: () => [...document.querySelectorAll('button')].map(text).filter(Boolean),

    // ---- drive the main screen --------------------------------------------------------------------
    go({ w, place, sets, recce } = {}) {
      const s = S();
      if (w) s.w = String(w).toUpperCase();
      if (place !== undefined) s.p = PLACES[place];
      if (sets) s.sets = sets;
      if (recce !== undefined) s.rec = recce ? 1 : 0;
      s.open = -1; G('save')(); redraw(); return api.state();
    },

    open(which) {
      const s = S();
      let n = which;
      if (typeof which === 'string') {
        const keys = G('dayKeys')(s.w, s.p), D = G('D');
        const names = keys.map(k => D.P[k] && D.P[k].n || k);
        n = names.findIndex(x => x.toLowerCase().includes(which.toLowerCase()));
        if (n < 0) throw new Error('no exercise matching "' + which + '" in workout ' + s.w + ' '
          + ['gym', 'home', 'body'][s.p] + ' - have: ' + names.join(' | '));
      }
      s.open = n; G('save')(); redraw(); return api.card();
    },
    close() { S().open = -1; G('save')(); redraw(); return api.state() },

    // ---- a set, without the 155 seconds of waiting --------------------------------------------------
    startSet() {
      const b = [...(openCard() || document).querySelectorAll('button')].find(x => /Start 60-second set/.test(text(x)));
      if (!b) throw new Error('no "Start 60-second set" button - card closed, recce mode on, or all sets done');
      b.click(); return api.state().timer;
    },

    // Finish the phase that is running NOW. The app's own tick() fires after() when the deadline
    // passes, so shove the deadline into the past and tick by hand - no setInterval wait.
    skip(n = 1) {
      for (let i = 0; i < n; i++) { const s = S(); if (!s.end) break; s.end = Date.now() - 1; G('tick')() }
      redraw(); return api.state().timer;
    },
    // ready -> work -> rest: one whole set, instantly
    set() { api.startSet(); api.skip(3); return api.state() },

    // tap the plain "Set n" tick button (the no-timer path)
    tickSet(n = 1) {
      const b = [...(openCard() || document).querySelectorAll('button.set')][n - 1];
      if (!b) throw new Error('no Set ' + n + ' button (sided exercises have none)');
      b.click(); return api.state();
    },

    weight(v) {
      const i = openCard() && openCard().querySelector('.body input');
      if (!i) throw new Error('open card has no weight input');
      i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); return api.card();
    },

    swap(key) {
      const sel = openCard() && openCard().querySelector('select');
      if (!sel) throw new Error('open card has no swap picker');
      sel.value = key; sel.dispatchEvent(new Event('change', { bubbles: true })); return api.state();
    },

    warmup() { $('warm').click(); return api.state().timer },

    // complete the whole day - the quickest route to the win screen and the finale
    finishDay() {
      const s = S(), keys = G('dayKeys')(s.w, s.p);
      keys.forEach((k, i) => {
        const id = s.w + s.p + i;
        if (G('SIDE')[k]) s.sd[id] = Array.from({ length: s.sets }, () => [true, true]);
        s.done[id] = Array.from({ length: s.sets }, () => true);
      });
      if (!s.start) s.start = Date.now();
      G('save')(); redraw(); return api.state();
    },

    // move the workout clock back, to see times without living through them
    warp(sec) { const s = S(); if (s.start) s.start -= sec * 1000; G('save')(); G('tick')(); return api.state().clock },

    // ---- dialogs: the setup wizard and the character creator ------------------------------------------
    // Their step counter and show() are closure-scoped, so they can only be driven by clicking.
    setup() { G('setup')(); return api.wizard() },
    creator() { G('creator')(); return api.wizard() },
    wizard() {
      const w = $('fr') || $('p1') || $('win') || $('fin');
      if (!w) return { open: false };
      return {
        open: true, id: w.id,
        stage: text(w.querySelector('.frst')) || null,
        heading: text(w.querySelector('h2')) || null,
        sub: text(w.querySelector('.frsub')) || null,
        summary: [...w.querySelectorAll('.frsum div')].map(text),
        buttons: [...w.querySelectorAll('button')].map((b, i) => ({ i, label: text(b) || b.getAttribute('aria-label') || '?' })),
      };
    },
    // Click a button by its visible text (or aria-label); dialogs win over the page behind them.
    // Exact match beats "starts with" beats "contains", because the labels overlap: a bare
    // press('Random') on stage 1 would otherwise hit "Skip: give me a random player".
    press(label) {
      const scope = $('fr') || $('p1') || $('win') || $('fin') || document;
      const want = String(label).toLowerCase().trim();
      const all = [...scope.querySelectorAll('button')]
        .map(b => [b, (text(b) + ' ' + (b.getAttribute('aria-label') || '')).toLowerCase().trim()]);
      const hit = (all.find(([, t]) => t === want)
        || all.find(([, t]) => t.replace(/[^a-z0-9 ]/g, '').trim() === want)
        || all.find(([, t]) => t.startsWith(want))
        || all.find(([, t]) => t.includes(want)) || [])[0];
      if (!hit) throw new Error('no button matching "' + label + '" in #' + (scope.id || 'page')
        + ' - have: ' + all.map(([, t]) => t).join(' | '));
      hit.click(); return api.wizard().open ? api.wizard() : api.state();
    },

    // ---- loading ---------------------------------------------------------------------------------
    // Sprite sheets load async and the cards redraw when they land. Wait for that, not a fixed sleep.
    async ready(ms = 8000) {
      const t = Date.now();
      try { await G('SPRITE').load() } catch (e) { /* older build, or offline */ }
      if (S().open < 0) return { waited: Date.now() - t, sheets: 'loaded', note: 'no card open, so no animation to wait for' };
      while (Date.now() - t < ms) {
        const a = api.anims()[S().open];
        if (a && (a.anim === 'sketch' || a.painted)) return { waited: Date.now() - t, anim: a };
        await sleep(150);
      }
      return { waited: Date.now() - t, timedOut: true, anim: api.anims()[S().open] };
    },

    // ---- a clean slate ----------------------------------------------------------------------------
    // The service worker serves live.js and img/live/*.json cache-first, so edits to them do NOT
    // show up on a plain reload. This clears the lot. Pass {reload:false} to inspect first.
    async wipe({ storage = true, sw = true, reload = true } = {}) {
      const out = { caches: [], sw: 0 };
      if (storage) localStorage.clear();
      if (sw) {
        if (globalThis.caches) { out.caches = await caches.keys(); await Promise.all(out.caches.map(k => caches.delete(k))) }
        if (navigator.serviceWorker) {
          const rs = await navigator.serviceWorker.getRegistrations();
          out.sw = rs.length; await Promise.all(rs.map(r => r.unregister()));
        }
      }
      if (reload) setTimeout(() => location.reload(), 50);
      return out;
    },

    // seed a finished player so the first-run wizard does not fire on load
    seed({ tag = 'CLD', place = 'gym', w = 'A' } = {}) {
      localStorage.setItem('setup', '1');
      localStorage.setItem('wk', JSON.stringify({ w, p: PLACES[place], sets: 2, open: -1, done: {}, kg: {}, sd: {}, swap: {} }));
      localStorage.setItem('char', JSON.stringify({ tag, body: 0, skin: 1, hair: 2, eye: 0, tank: 3, shorts: 1, shoes: 0 }));
      return { seeded: true, reload: 'call location.reload()' };
    },
  };
  return api;
})();

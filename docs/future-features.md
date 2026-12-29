# Future features: what to build, and in what order

Written 2026-12-29. This is the recommendation; the evidence is in
[future-features-findings.md](future-features-findings.md), which cites a source for every claim and marks
anything unverified. Where the two disagree, the findings doc is the record of fact and this one is a judgement
call on top of it.

The app's constraints do most of the deciding: a static PWA on GitHub Pages, no build step, no package manager,
no backend, fully offline, and a privacy note that promises nothing logged is sent anywhere. Every option below
is judged on whether it survives those four.

| Area | Verdict | Needs a server? | Privacy note changes? |
|---|---|---|---|
| Workout history | **Build it** — it is nearly free and the data is currently at risk | No | No |
| Friends | **Snapshot share link only** — live sync has no honest serverless answer | No | No |
| Spotify | **Deep link only** — the API is permanently capped at owner + 5 people | No | No |
| Screen wake lock | **Build it** — most direct win for a timer app | No | No |

---

## 1. Workout history — build it

Half of this already exists: `add()` appends `{w,p,t,d,i}` records to localStorage and keeps the last 300. What
is missing is durability and a way out.

**Simplest path, in order:**

1. **Fix the silent failure first.** `save()` swallows `QuotaExceededError`. Today, a full store fails with no
   sign at all — mid-workout, with the day's sets lost. This is a bug, not a feature, and it is the single most
   valuable thing in this entire document.
2. **Call `navigator.storage.persist()` once at startup.** One line. It asks WebKit to exempt the origin from
   storage-pressure eviction, and being an installed Home Screen app is one of the heuristics that earns a grant.
   No prompt is shown.
3. **Export / Import JSON**, via a download link and the share sheet. This is the only option in the whole
   storage section that survives a phone reinstall or a new phone — so it is the real backup, and everything else
   is just making eviction less likely.

**What not to do:** moving to IndexedDB or OPFS buys nothing. WebKit evicts an origin's storage as one unit, so
async-rewriting the synchronous `save()` pattern would add risk to the daily-use path and gain no protection.

**Worth knowing:** an installed Home Screen app is exempt from Safari's 7-day script-storage cap, and its storage
is a separate bucket from Safari's. Anything saved while trying the app in a Safari tab is invisible to the
installed copy.

---

## 2. Friends — ship the snapshot, not live sync

**Simplest path:** encode the workout and progress in the URL fragment and send it with `navigator.share()`. A
one-way "here is my workout and where I got to" snapshot. No server, no dependency, no privacy change, and the
fragment is never sent to GitHub Pages.

**Why not live shared progress.** Every route fails one of the four constraints:

- **WebRTC** needs a signalling channel it does not define, plus STUN to learn a public address, plus TURN when a
  direct path fails — and free public TURN essentially does not exist. Contacting any of it is outbound traffic.
- **Free hosted backends** each need an account kept alive and put user data on a third party. Supabase pauses a
  free project after a week of inactivity, which means the feature dies silently between holidays.
- **CRDT libraries** (Yjs, Automerge) solve merging, not delivery. They still need one of the above, and they
  would have to be vendored by hand with no bundler.

All of them make the privacy note untrue as written. That sentence is worth more than live progress bars.

**Revisit only if** the owner decides a server and a rewritten privacy note are acceptable. That is a product
decision, not a technical one.

---

## 3. Spotify — deep link now; the API can never ship to players

The verified facts settle this before any code gets written:

- Implicit Grant was removed on 2025-11-27. Authorization Code with PKCE is the only no-backend option.
- Development Mode requires the **owner** to hold Premium and allows **five** other authorized users, each added
  by hand in the dashboard. (Those five do not themselves need Premium to be authorized — but they would need it
  to play audio through the Web Playback SDK.)
- The way out of that cap — extended quota — reportedly requires a registered business, a launched service and on
  the order of 250,000 monthly active users. For this app that path is closed.

**So a Spotify integration can serve the owner and at most five friends, permanently.** That rules it out as a
feature for players, though not as a personal one.

**Simplest path:** store an `https://open.spotify.com/playlist/<id>` per workout in settings; the user taps it.
No developer account, no token, no Premium needed just to open a link, nothing sent by the app. It hands the user
to the right playlist in one tap — and that is all. It cannot autoplay reliably on iOS, cannot read what is
playing, and cannot tie music to the set timer.

**If the owner wants timer-linked music for themselves only:** PKCE plus the player endpoints would work, at the
cost of an external script, a token in storage and owner Premium. Reasonable as a personal tool; not shippable.

---

## 4. Screen wake lock — build it

The screen sleeping through a 90-second timed set is a real daily annoyance, and the fix is one API. It needs
HTTPS, and the lock must be re-requested on `visibilitychange` because it drops when the page hides. It was
broken in iOS Home Screen apps and appears to have been fixed in 18.4, though no Apple release note confirms
that — so test it on the phone before building around it.

---

## Test on the real phone before committing

These five are unresolved from documentation alone, and each one changes a decision:

1. Does `persist()` return true in the installed app, and does the grant survive relaunches?
2. Does a Spotify OAuth redirect return into the standalone app, or into Safari's separate storage?
3. Does an `open.spotify.com/playlist/...` link open the Spotify app from the installed PWA, and does it autoplay?
4. Does wake lock hold through a screen of timed sets on the current iOS version?
5. What happens to app data when the Home Screen icon is deleted and re-added? No primary source answers this.

## Recommended order

1. **Quota failure fix** — a bug losing real workout data today.
2. **`persist()` + Export/Import** — small, and makes the history trustworthy.
3. **Wake lock** — small, immediate daily benefit, pending the phone test.
4. **Share-link snapshot** — medium effort, no constraints broken.
5. **Spotify deep link** — small, honest about what it does.

Nothing beyond this until the phone tests above come back.

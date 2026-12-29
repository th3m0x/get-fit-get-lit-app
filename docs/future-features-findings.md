# Future features: research findings

Written 2026-12-29. Research only; nothing in the app was changed. Every claim carries an inline source. "Unconfirmed" means I could not verify it from a primary source, so do not treat it as fact. Several sources were summarised by a fetch tool rather than read in full; the quoted figures are as that tool reported them, so spot-check any number you build a decision on.

## What the app does today (from the code)

- All state lives in one localStorage key, `wk` (`let s={...}` then `JSON.parse(localStorage.getItem('wk'))`, written by a synchronous `save()` in `index.html`). Other small keys exist: `char`, `setup`, `fin`, `wkout` (an outbox set), and a log key (`LK`).
- A history already exists in embryo: `add()` (around line 451) appends `{w,p,t,d,i}` records to a localStorage array and keeps only the last 300.
- `sw.js` precaches the whole shell and every sprite sheet at install. Pages are network-first; images and fonts are cache-first. Cross-origin requests are ignored (`url.origin !== location.origin` returns early), so any third-party call must go around the service worker.
- The Options privacy note promises that nothing logged is sent anywhere. Any feature that talks to a server changes that sentence.

---

## 1. Saving workouts and history

### How the platform behaves (iOS Safari first)

- localStorage is capped at about 5 MiB per origin, and exceeding it throws `QuotaExceededError` ([MDN storage quotas](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)). The app's `save()` swallows that error silently, so a full store would fail without any visible sign.
- Since iOS 17 / Safari 17, an origin may use up to about 60% of disk in a browser app, and a Home Screen web app gets the same quota ([WebKit storage policy](https://webkit.org/blog/14403/updates-to-storage-policy/)). Size is not a practical problem for text history.
- Eviction: WebKit can evict data after storage pressure, or after a period without user interaction. The 7-day rule only applies to Safari tabs. WebKit's tracking-prevention page says the first-party domain of Home Screen web applications is exempt from the 7-day cap on script-writeable storage ([WebKit tracking prevention](https://webkit.org/tracking-prevention/)). So an installed PWA used daily is not on the 7-day clock; the same site opened as a plain Safari tab is.
- Home Screen apps keep storage separate from Safari by design; data written in a Safari tab does not appear in the installed app ([WebKit bug 181849](https://bugs.webkit.org/show_bug.cgi?id=181849)). Anyone who tried the app in Safari before installing starts empty after installing.
- `navigator.storage.persist()` asks for "persistent" mode, which exempts the origin from storage-pressure eviction. WebKit grants it based on heuristics, one of which is being opened as a Home Screen web app, and does not show a prompt ([WebKit storage policy](https://webkit.org/blog/14403/updates-to-storage-policy/), [MDN](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)). Whether a grant sticks across launches is unconfirmed; a community thread says to request it every launch but cites no official source ([Apple forums, 2022-23](https://developer.apple.com/forums/thread/710157)).
- Eviction is all-or-nothing per origin: localStorage, IndexedDB, Cache API and OPFS are deleted together ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)). Moving from localStorage to IndexedDB or OPFS therefore buys no extra protection against eviction.
- Deleting the Home Screen app or clearing site data: the app's own privacy note says this erases everything (the app's `privnote`). I found no Apple document that states what an iOS app deletion does to web-app storage, so treat "deleted app means deleted data" as expected but unconfirmed from a primary source. Nothing I found suggests any in-browser storage survives it.

### Options

| Option | Requires | Cost | What breaks it | Needs a server? | Survives iOS reinstall? |
|---|---|---|---|---|---|
| Keep localStorage, raise the 300-record cap | Nothing | Free | 5 MiB cap with silent failure; user clearing site data; app deletion | No | No |
| IndexedDB | Async rewrite of the sync `save()` pattern; more code | Free | Same eviction as localStorage; async failures mid-workout | No | No (unconfirmed, but same origin storage) |
| OPFS (Origin Private File System) | Sandboxed files, not visible to the user; MDN's compat table did not load so exact Safari version and main-thread `createWritable()` support are unconfirmed ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/FileSystemDirectoryHandle/getDirectoryHandle)) | Free | Same eviction bucket as everything else; no benefit over IndexedDB for a small JSON history | No | No |
| `navigator.storage.persist()` on top of any of the above | One call at startup | Free | Heuristic grant; not guaranteed ([WebKit](https://webkit.org/blog/14403/updates-to-storage-policy/)) | No | No |
| Export / import a JSON file (download, or Web Share with a file) | A button; `navigator.canShare({files})` check on iOS ([MDN Web Share](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share)) | Free | User must remember to do it; Web Share needs a tap (transient activation) and HTTPS | No | **Yes**, if the file is saved to Files, iCloud Drive or mail |
| Copy-to-clipboard / email-to-self of the JSON | Nothing | Free | Manual | No | Yes, if the user keeps it |

Cheapest option that works: keep localStorage, call `persist()` once, and add Export/Import JSON via a download link and the share sheet. It is the only choice that survives a reinstall or a new phone, and it adds no server and no dependency.

---

## 2. Pairing workouts with friends

### Facts that shape every option

- GitHub Pages is static hosting only, with a soft 100 GB/month bandwidth limit and a 1 GB site cap ([GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)). It cannot relay messages between phones.
- WebRTC cannot establish a connection without some channel to exchange connection details ("signalling"); the standard does not define one, so anything that carries the data will do ([MDN WebRTC basics](https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API/Signaling_and_video_calling), [web.dev](https://web.dev/articles/webrtc-infrastructure)). A STUN server helps a peer learn its public address; TURN relays traffic when a direct path fails, and free public TURN is generally not available ([web.dev](https://web.dev/articles/webrtc-infrastructure)). webrtc.org's own examples use Google's public STUN host, which is a demo and not a promised service ([webrtc.org](https://webrtc.org/getting-started/peer-connections)). Contacting any STUN server is itself outbound traffic, which matters to the owner's firewall.
- The largest QR code (version 40, low error correction) holds 2,953 bytes of binary data ([Wikipedia](https://en.wikipedia.org/wiki/QR_code)). A WebRTC offer plus candidates is likely close to or over that, but I did not find a source that measures it; that is my inference.

### Options (cheapest first)

| Option | How it works | Requires | Cost | What breaks it | Needs a server the owner runs or pays for? |
|---|---|---|---|---|---|
| Shared link carrying state in the URL fragment | Plan/progress is encoded after `#`; friend opens the link in the app or browser | A parser for the fragment; `navigator.share()` to send it ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share)) | Free | One-way snapshot, not live. Link opened in Safari lands in Safari's storage, not the installed app's ([WebKit bug 181849](https://bugs.webkit.org/show_bug.cgi?id=181849)). Fragment is not sent to the server, but GitHub Pages still logs the visit | No |
| QR hand-off | Same payload shown as a QR | A QR encoder written by hand (no dependencies allowed) or vendored | Free | Size ceiling of about 2.9 KB ([Wikipedia](https://en.wikipedia.org/wiki/QR_code)); same snapshot-only limit; needs a camera on the other phone | No |
| WebRTC with manual signalling (copy/paste or QR of offer and answer) | Two phones exchange offer/answer by hand, then talk directly | WebRTC code; STUN usually; non-trickle ICE for manual exchange ([DEV](https://dev.to/leoluo/connect-two-webrtc-peers-with-manual-signaling-1o2h)) | Free (STUN public) | Having an offer and answer does not guarantee connectivity; strict NATs need TURN ([DEV](https://dev.to/hexshift/building-a-minimal-webrtc-peer-without-a-signaling-server-using-only-manual-sdp-exchange-mck)). Connection dies when either phone is backgrounded or locked (my expectation; unconfirmed). Re-pairing every session | No, but depends on third-party STUN |
| WebRTC with a public signalling relay (Trystero over BitTorrent trackers / MQTT / Nostr, or y-webrtc) | Library finds peers through public relays | A third-party library; no package manager or bundler here, so it would have to be vendored by hand | Free | Relies on public infrastructure the owner does not control; y-webrtc's default signalling hosts could not be confirmed as still running ([y-webrtc](https://github.com/yjs/y-webrtc/)); Trystero strategies and tracker lists vary by version ([Trystero README](https://raw.githubusercontent.com/dmotz/trystero/main/README.md)). Peer IPs and room names go to those relays: a privacy cost | Not a server the owner runs; yes a third party they depend on |
| Free-tier hosted backend: Supabase | Realtime channels or rows | Account, project, API key in the client (anon key is public by design; row rules needed) | Free plan: 2 active projects, 500 MB database, 200 concurrent realtime connections, 2M messages a month, 5 GB egress; projects pause after 1 week of inactivity ([Supabase pricing](https://supabase.com/pricing.md), [pausing](https://supabase.com/docs/guides/platform/free-project-pausing)) | Auto-pause if unused for a week means the feature silently dies; every call is outbound traffic and a privacy-note change | Yes, an account the owner must keep alive |
| Free-tier hosted backend: Firebase Realtime Database | Shared database paths | Google account and project | Spark plan allows 100 simultaneous connections ([Firebase limits](https://firebase.google.com/docs/database/usage/limits)); Spark storage and download quotas unconfirmed | Google SDK is a build-step-style dependency (or REST/SSE by hand); data goes to Google | Yes |
| Free-tier hosted backend: Cloudflare Workers + Durable Objects | A small relay the owner writes and deploys | Cloudflare account; Wrangler (needs Node) or dashboard editing | Free plan, SQLite-backed DOs only; 100,000 requests/day, 5 GB total storage; incoming WebSocket messages count 20:1 against requests ([Cloudflare pricing and limits](https://developers.cloudflare.com/durable-objects/platform/pricing), [limits](https://developers.cloudflare.com/durable-objects/platform/limits)). Figures came from search snippets; confirm before relying | Daily cap exhaustion fails requests; owner now runs code | Yes |
| CRDT / local-first libraries (Yjs, Automerge, etc.) | Merge-safe shared state | A library, plus a transport from one of the rows above | Free | They solve merging, not delivery: they still need WebRTC signalling or a relay. Large for a no-build app | Depends on transport |

Cheapest option that works: URL-fragment share link via the share sheet, as a one-way "here is my workout and where I got to" snapshot. Live shared progress has no serverless answer that is both reliable and private; the nearest is manual WebRTC, which is fiddly.

---

## 3. Spotify playlist sync

Fast-moving area. Dates are given per claim. Today is 2026-12-29.

### Authorisation for a client with no backend

- Implicit Grant is gone. Spotify announced removal of the implicit grant flow, HTTP redirect URIs and localhost aliases on 27 November 2025, and told developers to move to Authorization Code with PKCE ([Spotify blog, 2025-02-12](https://developer.spotify.com/blog/2025-02-12-increasing-the-security-requirements-for-integrating-with-spotify), [reminder, 2025-10-14](https://developer.spotify.com/blog/2025-10-14-reminder-oauth-migration-27-nov-2025), [migration guide](https://developer.spotify.com/documentation/web-api/tutorials/migration-implicit-auth-code)). I confirmed the announcement and that the date has passed; I did not independently test that implicit requests now fail, though developers report `INVALID_CLIENT` errors ([spotipy issue](https://github.com/spotipy-dev/spotipy/issues/1186)).
- Authorization Code with PKCE needs no client secret and works from a pure browser app ([PKCE docs](https://developer.spotify.com/documentation/web-api/tutorials/code-pkce-flow)). It uses the Web Crypto API and one token exchange call to Spotify's token endpoint.
- Redirect URIs must be HTTPS, except loopback (`http://127.0.0.1:PORT`, never `localhost`) ([Redirect URIs](https://developer.spotify.com/documentation/web-api/concepts/redirect_uri)). A `https://<user>.github.io/<repo>/` URI satisfies the HTTPS rule, but the page does not mention GitHub Pages, so acceptance by the dashboard is unconfirmed until tried. The URI must match exactly, including path.
- Installed-PWA caveat, unconfirmed: whether the redirect round trip from a Home Screen app returns to the standalone app or opens in Safari (with separate storage, per [WebKit bug 181849](https://bugs.webkit.org/show_bug.cgi?id=181849)) is not documented anywhere I found. It needs a real-device test; it could make the token land in the wrong storage.

### Who is allowed to use it (changed in 2026)

- 2026-02-06: Development Mode now requires the owner to hold Spotify Premium, limits each Client ID to five authorized users, and (at that date) one Client ID per developer. New Client IDs were affected from 11 February; existing integrations from 9 March ([Spotify blog, 2026-02-06](https://developer.spotify.com/blog/2026-02-06-update-on-developer-access-and-platform-security)). Endpoint restrictions for existing integrations were postponed with no date given.
- 2026-07-23: Client ID limit raised from 1 to 25 per developer, and quota is now counted per developer account across those IDs; 429 responses now carry a `reason` field of `QUOTA_EXCEEDED` for quota errors ([Spotify blog, 2026-07-23](https://developer.spotify.com/blog/2026-07-23-web-api-quota-updates)). That post says nothing about the five-user cap, so the cap is presumed unchanged, but this is not stated.
- The current docs use "Personal" and "Business" tiers: a Personal app allows the owner plus up to five other users added in User Management, requires owner Premium, and is for personal, non-commercial projects. Business needs a registered business, verification and approval, and has no user cap ([Access tiers](https://developer.spotify.com/documentation/web-api/concepts/access-tiers)). No numeric criteria (such as a monthly-active-user minimum) are published there. Community posts mention a figure of about 250,000 monthly users; unconfirmed, not from an official page.
- Consequence: "sync with friends" through a Spotify integration means each friend must be manually added by the owner in the dashboard, up to five, and each must be a Spotify user. Any wider release requires a business entity.
- Endpoints (2026-02 changelog): create playlist (`POST /me/playlists`), get playlist, and get/add/remove playlist items remain; fetching items returns them only for the user's own playlists, and other people's playlists return metadata only. Search results are capped at 10 per request. Player endpoints (play, pause, devices, transfer) remain ([changelog](https://developer.spotify.com/documentation/web-api/tutorials/february-2026-migration-guide)). That page does not say how Premium status is exposed, as the `product` user field was removed.

### Rate limits

- Two systems: rate limits (bursts, short window, 429 with `Retry-After`) and account-level quotas (429 with `"reason": "QUOTA_EXCEEDED"`; do not retry automatically). Numeric limits and bucket groupings are not published ([Rate limits](https://developer.spotify.com/documentation/web-api/concepts/rate-limits)). A single-user app doing a few calls per workout is unlikely to approach them; the figure itself is unconfirmed.

### Web Playback SDK (playing audio inside the app)

- Requires Premium; some mobile-only Premium plans do not qualify. Documentation lists Safari on iOS among supported browsers ([Web Playback SDK](https://developer.spotify.com/documentation/web-playback-sdk)). The same page notes that on iOS playback does not start automatically after a transfer and the user must interact first.
- Community threads report iOS Safari playback problems (autoplay, resume, volume), but the posts are undated or old, so I cannot say whether they still apply ([example thread](https://community.spotify.com/t5/Spotify-for-Developers/Web-Playback-SDK-not-playing-on-iOS-15/m-p/5427466)). Behaviour in an installed Home Screen PWA specifically is unconfirmed. Audio in a Home Screen app on iOS has had lock-screen problems ([Apple forums](https://developer.apple.com/forums/thread/762582)); I did not confirm the status.
- It is an external script loaded from Spotify, so offline use is impossible and it breaks the service worker's same-origin-only caching model.

### Terms (Spotify Developer Terms, shown as last updated 2026-12-08)

- No training or fine-tuning ML/AI models on Spotify content; no selling Spotify content; Spotify content may not be stored indefinitely and local caching is limited to what is strictly necessary; users' Spotify personal data must be deleted within five days after they disconnect; explicit consent is needed for uses beyond showing the user their own data; Spotify marks must not be part of the app name and the app must not imply affiliation ([Developer Terms](https://developer.spotify.com/terms)). The fetch tool reported no explicit rule on syncing with audio, and I did not read the separate Developer Policy's streaming section, so that remains unconfirmed.
- A personal single-user app that fetches a playlist and shows its name is plainly within these terms; storing playlist contents in history indefinitely probably is not.

### Fallback: deep-linking, no API

| Option | Requires | Cost | What breaks it | Server? |
|---|---|---|---|---|
| `https://open.spotify.com/playlist/<id>` link (a plain anchor the user taps) | Playlist ID typed or pasted once | Free; no developer account, no token, no Premium needed to open a link | Spotify prefers web links over `spotify:` URIs on iOS because the URI triggers a confirmation prompt ([iOS content linking](https://developer.spotify.com/documentation/ios/tutorials/content-linking)). Autoplay is not reliable: forum reports say tracks may autoplay, playlists often only open ([community thread](https://community.spotify.com/t5/iOS-iPhone-iPad/Autoplaying-a-playlist-from-Spotify-URI/m-p/1112763)); anecdotal. Whether the link opens in the Spotify app from a standalone PWA, or in Safari, is unconfirmed | No |
| `spotify:playlist:<id>` URI | Same | Free | Confirmation prompt on iOS; reported not to autoplay playlists | No |

What the link can and cannot do: it can hand the user to a chosen playlist in one tap. It cannot read what is playing, start playback reliably, create a playlist, tie music to the workout timer, or come back to the app on its own. It also does not touch the privacy note, because nothing is sent by the app.

Embed iframe (`open.spotify.com/embed`): I could not confirm from the fetched docs whether it needs login, whether it plays full tracks, or how it behaves on iOS. Unconfirmed; not recommended without testing.

Cheapest option that works: the plain `open.spotify.com` link per workout type, stored as a string in settings.

---

## 4. Adjacent items worth knowing

- **Screen Wake Lock** (keeps the screen on during a timed set). HTTPS only; the lock is released when the page is hidden and has to be re-requested on `visibilitychange` ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Screen_Wake_Lock_API)). On iOS it did not work in Home Screen web apps after introduction in 16.4 (WebKit bug 254545); search results indicate this was resolved in iOS 18.4, but I found no Apple release note, so treat the fix as probable, not confirmed ([bug 254545](https://bugs.webkit.org/show_bug.cgi?id=254545)). A related bug about the permission failing after returning from the home screen has unknown status ([bug 255363](https://bugs.webkit.org/show_bug.cgi?id=255363)). Likely the most useful item for a timer-driven workout app.
- **Web Share** for sending an export file or a link: needs a user tap and HTTPS; use `canShare()` for files ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share)). iOS Safari support specifics were not in the fetched page.
- **Notifications:** iOS Web Push works only for Home Screen web apps, from iOS 16.4, with permission asked from a user tap, and delivery goes through Apple's push service, which needs a server to send pushes ([WebKit](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)). The article describes no way to schedule local notifications in the background, so "remind me to work out" is not achievable without a server. This is outbound traffic and a privacy change.
- **Media Session API** (lock-screen controls for timer): not researched to a confirmed answer; unconfirmed on iOS.

---

## What the constraints rule out

Technically fine, but incompatible with no-build, no-backend, offline-first, or privacy:

- **Spotify Web Playback SDK**: needs Premium, an external script, a token, a Spotify account link; breaks offline and the privacy note. Also bound by Development Mode's five-user cap.
- **Any Spotify API integration beyond the owner**: capped at five added users and owner-Premium in Development Mode ([Spotify, 2026-02-06](https://developer.spotify.com/blog/2026-02-06-update-on-developer-access-and-platform-security)); wider use needs a verified business ([Access tiers](https://developer.spotify.com/documentation/web-api/concepts/access-tiers)).
- **Implicit Grant**: removed 2025-11-27.
- **Supabase / Firebase / Cloudflare relay for live pairing**: each needs an account the owner must keep alive (Supabase pauses a free project after one week of inactivity), puts user data on a third party, and makes the privacy note untrue as written. Cloudflare also expects Wrangler/Node tooling for normal deployment (assumption; the dashboard editor is an alternative, unverified).
- **Yjs / Automerge / Trystero / y-webrtc as dependencies**: need vendoring because there is no bundler or package manager; they also still need signalling infrastructure, whether public relays or owned.
- **WebRTC with a public STUN/signalling relay**: works without owned servers but sends peer addresses to third parties, against the firewall and privacy stance.
- **IndexedDB or OPFS as "safer" storage**: no extra eviction protection, and the async rewrite risks the daily-use experience ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)).
- **Background notifications / reminders**: need a push server.
- **QR for full WebRTC handshakes**: probably over the 2,953-byte ceiling, and it needs a hand-written QR encoder ([Wikipedia](https://en.wikipedia.org/wiki/QR_code)).

## Open items worth testing on the real phone

1. Does `persist()` return true in the installed app, and on every launch?
2. Does a Spotify redirect from the Home Screen app return into the standalone app or into Safari?
3. Does an `open.spotify.com/playlist/...` link open the Spotify app from the installed app, and does it autoplay?
4. Does wake lock hold through a screen of timed sets on the owner's iOS version?
5. What exactly happens to the app's data when the Home Screen icon is deleted and re-added (no primary source found).

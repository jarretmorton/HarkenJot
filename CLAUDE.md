# CLAUDE.md — HarkenJot

## Project Overview

HarkenJot is a **single-file web application** for taking notes while consuming audio, video, and text content. The entire application lives in `HarkenJot.html` (~15,400 lines). There is no build system, no package manager, and no backend server. This app is currently only for personal use.

## Style

This app follows the app style guide (`2026-12-25-app-style-guide.md` in the private `notes` repo), shared by
HarkenJot, DinnerCart, RockID, Addonaut, AtomiTron and AlphaBrick. Before changing anything people can see, read
the part it touches. Before asking for a look or a merge, do its section "Before Jarret looks": run the style
check, compare with the sibling apps, look for the same fault in all six, and say what only a real device can show.

## Architecture

### Single-File Design

Everything — HTML, CSS, and JavaScript (React/JSX) — is in one file: `HarkenJot.html`. Dependencies are loaded from CDNs at runtime. Babel Standalone transpiles JSX in the browser.

### File Structure

```
HarkenJot.html          # The entire application
index.html              # Only forwards the short link (…/HarkenJot/) to HarkenJot.html, keeping ? and #
README.md               # Project documentation
LICENSE                 # MIT
CLAUDE.md               # This file
NotebookLM.png          # NotebookLM logo asset (not referenced by the app or README)
.nojekyll               # Tells GitHub Pages to serve the repo root as-is (no Jekyll)
site.webmanifest        # PWA manifest (name, theme colour, icon set)
docs/screenshots/       # README screenshots (sample library, phone size)
tests/copy-format.test.mjs  # Node checks for the copy format (sliced out of HarkenJot.html)
tests/sync-repo-name.test.mjs  # Node checks for sync's repo-name matching (sliced out of HJSyncCore)
tests/markdown-text.test.mjs  # Node checks for markdownToReadableText's line joining (between the HJMD markers)
tests/library-order.test.mjs  # Node checks that a pull and the load-time sort keep sources newest first (sliced out of HJSyncCore)
tests/widget-list.test.mjs  # Node checks for the Home screen widget's list (buildWidgetList, between the HJWIDGET markers)
tests/resumable-pull.test.mjs  # Node checks that a pull stopped partway resumes from the blob cache (HJSyncCore.readBlobs)
icon.svg                # The app icon, square: the master
icon-rounded.svg        # The same with rounded corners: README and index.html's tab icon
apple-touch-icon.png    # 180×180 iOS home-screen icon (full bleed)
icon-android-192.png    # Android / PWA icon (padded + badge-aware)
icon-android-512.png    # Android / PWA icon (padded + badge-aware)
```

### App Icon

The mark is an Erica One "H" in cream over an ink "J" on the accent red. Glyph
outlines are **traced to raw SVG paths**, so the icon never depends on a webfont
being available at runtime.

**Square master, rounded where it's shown** (v1.89.1). `icon.svg` is square, and so are the PNGs, because a phone
rounds them itself. The banner, the browser tab and the README are rounded, 22% of the width, as in every Friendly
app: `icon-rounded.svg` and the inline favicon are `icon.svg` with an `rx` on the background `<rect>`.

Two rules for regenerating it:

- **One geometry.** Layout is computed in font units and scaled once, so the
  favicon and every PNG derive from the same numbers and cannot drift.
- **Rasterise the PNGs *from* the SVG.** Do not redraw the mark with Pillow —
  its text renderer only takes integer point sizes, so the cap height lands a
  fraction off and the raster silently diverges from the vector.

The mark is centred on its **ink bounding box** (not the cap line, which leaves
the J's descender hanging and clipping), then scaled so the furthest ink sits at
90% of the half-width. That is what lets it survive the iOS squircle.

**Android needs its own render — do not point the manifest at the iOS one.**
Android masks the icon, so the full-bleed mark had its letters cut at the
squircle edge on a real device. `icon-android-*.png` is the same mark, still
centred, scaled down until the ink radius about the tile centre is **0.355** of
tile width — a margin of 0.145 to the edge, against 0.097 before. Android's
documented maskable safe circle is radius 0.40, so this clears it.

Both manifest entries are declared `"purpose": "any maskable"` deliberately.
Edge on Android picked the plain `any` icon over the maskable one, so shipping a
safe `any` icon is the only reliable fix — a correct maskable icon alongside a
full-bleed `any` icon does not help.

Known and accepted: a launcher-added web app gets the **browser's badge**
stamped over the bottom-right, roughly centred at `(0.80, 0.81)` with radius
`0.175` in tile fractions, which clips the J's tail. Avoiding it entirely means
shifting the mark up and off-centre; that was built, reviewed, and rejected in
favour of keeping the mark centred. Do not "fix" it by re-introducing the
shift.

The tab favicon is an inline `data:` URI in `<head>` so it travels with the
single-file app. When editing it by hand, note that the SVG's own `"` and `>`
must stay percent-encoded or they terminate the HTML attribute early and the
icon silently fails to load.

Known and accepted: at 16px the mark reads as a coloured shape rather than two
letters. That trade was made deliberately in favour of the heavier silhouette.

The in-app header mark is `Icons.Logo`, which carries the **same traced paths
and the same group transform** as the generated assets — regenerate it from the
same script rather than editing it by hand, or the header and the home-screen
icon will drift. It deliberately omits the background `<rect>`: the red ground
comes from the `.logo-icon` CSS background so it keeps following `--accent`.

The PNGs are the one exception to strict single-file deployment, and should be
deployed alongside `HarkenJot.html`. Nothing breaks without them — iOS falls
back to a screenshot thumbnail, and the inline favicon means the HTML file still
has an icon on its own. Keep them **full bleed with square corners**: iOS
applies its own superellipse mask, so pre-rounded corners get double-rounded and
transparent corners render black.

### Safe-area insets (installed PWA)

The manifest declares `"display": "standalone"`, and Chrome runs an installed PWA
**edge-to-edge** — the layout viewport extends behind the Android status and
navigation bars. `100dvh` therefore measures the *whole screen*, not the visible
area, so without compensation the bottom of the app (the playback controls) sits
underneath the nav bar. This reproduces **only** in the installed app; a browser
tab insets the viewport itself.

Two pieces, and they are a matched pair — **never ship one without the other**:

- `viewport-fit=cover` on the viewport meta. Without it `env(safe-area-inset-*)`
  resolves to `0` and the padding below is inert; with it, the page also extends
  under the *status* bar, which is why all four edges are padded, not just the bottom.
- `padding: env(safe-area-inset-*)` on `.app-container`. Safe alongside
  `height: 100dvh` because `box-sizing: border-box` is global.

`position: fixed` overlays sit outside `.app-container` and each carries its own
inset: `.toast` (`bottom`), `.sidebar` (`top` + `height`), and `.modal-overlay`
(`padding`).

`.sidebar` (the notes panel) hangs from `var(--header-bottom)`, which App measures off
`.header` with a ResizeObserver — never a fixed height. The header is ~80px on desktop
but wraps to two rows on a phone (~117px, more with font scaling); the old hardcoded
60px hid the panel's title and close button behind it. Under 500px the panel is full
width, and it slides with `transform` so a full-width panel hides completely; its title
row is sticky so the close button stays in reach while scrolling. `.modal` uses `80dvh` with an `80vh` fallback — plain `vh` is the
*large* viewport and overflows behind the bars.

Known and accepted: at ≥140% Android font scale the media player still clips, in
the browser too. That is a separate, older bug — this view has no scroll container
(`overflow: hidden` from `html` down through `.reader-container`) while
`.reader-header` and `.playback-bar` are both `flex-shrink: 0`, so content past the
bottom edge is unreachable. Fixing it means giving the banner + artwork region
`overflow-y: auto` so `.playback-bar` stays pinned.

Measured at 388×744 with the relink banner showing: 42px clipped at 140%, 87px at
145%. The artwork wrapper is the only elastic child, and it has already collapsed to
zero height by that point — so anything that makes `.source-meta` wrap adds its full
height on top. The "Gemini Notebook" text link costs 27px there. Do not "fix" that by
taking the link back out; it is the same source-attribution slot every other media
type uses, and the real fix is the scroll container above.

### Orientation lock (installed PWA)

`site.webmanifest` declares `"orientation": "portrait"`, so the installed app stays upright
however the phone is held. Two things to know before changing it:

- **The lock belongs in the manifest, not in JS.** `screen.orientation.lock()` needs a
  fullscreen browsing context on Chrome for Android and throws `NotSupportedError` in a
  plain `standalone` PWA; MDN also flags `lock()` as not Baseline. There is deliberately no
  orientation code in `HarkenJot.html` — no `screen.orientation`, no `orientationchange`, no
  `@media (orientation: …)`.
- **It overrides the user's auto-rotate, for this app only.** That is the point, but it does
  mean the app cannot be deliberately rotated either.

`"portrait"` rather than `"portrait-primary"` so `portrait-secondary` is still allowed.

The lock also matches what car mode already assumes: `.playback-bar.car-mode` is a
full-height column ending in a 2×2 grid of `min-height: 80px` buttons (70px under 500px),
which does not fit in a phone's landscape height, and no car-mode rule is height-keyed.

The grid's tracks are `minmax(0, 1fr)`, not `1fr`: a bare `1fr` can't shrink below its content,
and `.note-btn` is `nowrap`, so with Android's larger text sizes "Volume Down" widened the left
column (194px against 119px at 130%). The car-mode buttons wrap their label instead.

**Expect a delay after deploying.** Chrome does not re-read the manifest on next launch —
`ORIENTATION_DIFFERS` triggers a WebAPK update, but the check runs on roughly a 1-day timer
(Chrome 76+) and applies on a later launch. Removing and re-adding the home-screen app
applies it immediately, which is the quick way to confirm the change took rather than
concluding it did not work.

### Key Sections in HarkenJot.html

Line numbers are approximate — they drift as the file grows. Search for the named symbol if a range is stale.

| Line Range | Section |
|------------|---------|
| 3–115 | Head — dependency **bootstrap loader** (pinned versions, multi-CDN fallback, explicit JSX transpile, blank-screen watchdog/error UI) |
| 140–191 | `webSpeechAPI` — Browser-native speech recognition module |
| 193–351 | `whisperASR` — Offline Whisper AI fallback (Transformers.js, loaded via dynamic `import()`) |
| 357 | Google Fonts `<link>` (Crimson Pro, DM Sans, JetBrains Mono) |
| 358–2713 | `<style>` — All CSS, including CSS variables for theming |
| 2720 | `#app-source` script block opens (all JSX below lives here) |
| 2721 | React hooks imports |
| 2724–2780 | `Icons` — SVG icon components |
| 2781–3569 | Utility functions (`APP_VERSION`, `generateId`, `safeHostname`, `stripUrlFragment`, `looksLikeUrl`/`extractUrlFromInput`, `normalizeUrlKey`, `formatFailedLinkReport`, `formatTime`, the "explain" lookup helpers `detectAskTrigger`/`lookupTerm`/`speakText`, `fetchWithTimeout`/`raceStaggered`/`netHints`, `linkTrace`, the `NOTEBOOK_*` constants + `isNotebookSource`, `scoreSourceMatch` filename↔title matching, etc.) |
| 3017–3073 | `linkTrace` — bounded diagnostics buffer for the `[HJ:]` log stream (see **Saving a link that failed to load**) |
| 3570–3793 | `HJStore` — IndexedDB-backed persistence with an in-memory cache (localStorage fallback) |
| 3661–3670 | Legacy localStorage rename migration (`marginalia_` → `harkenjot_`) |
| 3796–4101 | `HJSyncCore` — GitHub sync's repo file formats and merge rules, and library order (`patchSources`, `sortSourcesByDate`), pure (between the `HJSYNC-CORE-START`/`END` markers; see **GitHub sync**) |
| 4111–4462 | `HJSync` — per-device sync settings, the token, the local change recorder (`sync_clock`), and the GitHub client (`checkConnection`, `initialiseRepo`) |
| 4463–4886 | `HJSync` pull — `pull` / `_pullOnce` / `_applyPulled`, the status and log, `patchSources` (delegates to `HJSyncCore`) / `patchNotes` |
| 4887–4945 | `LIBRARY_REPO_README` — the library repo's README: the contract for agents |
| 4946–4981 | `downloadLibraryBackup` — the library JSON export behind Settings → Back up |
| 5089–5468 | `parseGitHubUrl` + `markdownToReadableText` — GitHub link recognition and the GFM-markdown-to-reading-text converter |
| 5469–5608 | `Toast` — Notification component with undo support |
| 5609–5817 | `MediaSessionManager` — Browser Media Session API integration |
| 5818–6601 | `App` — Root component, state management, tab routing, failed-link recording, sync triggers (`applyPulled`, `runSync`) |
| 6602–6700 | `EditableTitle` — Inline title editing component |
| 6701–7209 | `NotebookLMModal` — Modal for tagging local audio as a Gemini Notebook podcast and linking its notebook URL/source |
| 7210–10668 | `ReaderView` — Article/PDF reader (incl. X.com posts/Articles) with TTS and voice notes |
| 10669–14367 | `MediaView` — YouTube / podcast / X.com video / local audio player with timestamped notes |
| 14368–14695 | `SettingsView` — Appearance (theme), Home screen widget, sync settings and mode, the Repository card (Sync or Pull / Initialize / Disconnect on one row, sync log), and Library backup last (Back up, Restore from backup) |
| 14696–15165 | `LibraryView` — Source and note management, the toolbar (Search · Filter · Copy · Sync), copy selection, the **Unloaded links** panel |
| 15166–15370 | `NoteSidebar` — Notes display, editing, and navigation |
| 15372 | `ReactDOM.createRoot` render call |

### Component Hierarchy

```
App
├── Toast
├── ReaderView (forwardRef)
│   └── EditableTitle
├── MediaView (forwardRef)
│   ├── EditableTitle
│   └── NotebookLMModal
├── LibraryView
├── SettingsView
└── NoteSidebar
```

### State Management

All state lives in the `App` component via `useState` hooks. There is no external state library. Key state:

- `sources` — Array of source objects (articles, PDFs, YouTube videos, podcasts, X.com/Twitter videos, pasted text, voice notes)
- `notes` — Array of note objects linked to sources
- `activeTab` — Current view (`reader`, `media`, `library`, `settings`). Settings is opened from the
  gear button rather than a nav tab, and is never restored as the session
- `currentSource` — The active source being consumed
- `sidebarOpen` — Notes sidebar visibility
- `carMode` — Simplified large-button UI mode. In car mode the 2x2 button grid is
  **Volume Up / Voice / Volume Down / Car**; Type and Search are deliberately hidden
  there (they need the keyboard and a steady eye) and return the moment you leave it
- `restoredSession` — Last tab/source restored from the persisted `session` key on startup, or the source a link named (see **Links to a source**)
- `pendingLink` — A linked source this library doesn't hold yet, while one sync looks for it
- `selectedVoiceURI` — Global TTS voice preference (`null` = auto-select best voice)
- `volume` — Global playback volume, 0-1 (see **In-app volume** below)
- `toast` / `undoData` — Toast notification state and pending undo payload
- `isMobileDevice` — Mobile detection used to adapt UI affordances
- `pendingNotebookLMModal` — Set when a local audio file is loaded so MediaView can show the NotebookLM modal
- `failedLinks` — URLs that failed to load, with the diagnostic trace of the attempt (see **Saving a link that failed to load**)
- `retryLink` — Set when a saved failure is retried from the library; the target view consumes it, refills its input and re-runs the load
- `themePref` — `light` / `dark` / `system` (see **Theme**)

State is persisted via the `HJStore` module, which is backed by **IndexedDB**
(object store `kv` in database `harkenjot`) to avoid the ~5 MB localStorage cap.
`HJStore` hydrates the entire keyspace into an in-memory cache on `init()` so
callers get a synchronous `get()`, then writes through to IndexedDB
asynchronously on each `set()`. If IndexedDB is unavailable, it seeds the cache
from `localStorage` (using the `harkenjot_*` keys below); note this fallback is
read-only — `set()` does not write back to `localStorage`. On first run it
migrates any existing `localStorage` values into IndexedDB, after first honoring
the legacy `marginalia_` → `harkenjot_` rename. The `session` key is written via
`HJStore.setIfNewer()`, which compares `.ts` timestamps inside one IDB
transaction so a stale background tab can't clobber the session saved by the tab
the user actually used last.

| Key | localStorage fallback key | Content |
|-----|---------------------------|---------|
| `sources` | `harkenjot_sources` | All source objects (JSON) |
| `notes` | `harkenjot_notes` | All note objects (JSON) |
| `positions` | `harkenjot_positions` | Reading positions in articles/PDFs |
| `media_positions` | `harkenjot_media_positions` | Playback positions in media |
| `session` | `harkenjot_session` | Last active tab/source (timestamped) for restore-on-reload |
| `voice_uri` | `harkenjot_voice_uri` | Global TTS voice preference (voiceURI string) |
| `volume` | `harkenjot_volume` | Global playback volume (number, 0-1) |
| `net_hints` | `harkenjot_net_hints` | Network routing memory: last-working CORS proxy per host, hosts whose proxy chain returned no article (7-day TTL), learned custom-domain Substack hosts, show-name → RSS feed map (7-day TTL) |
| `feed_cache` | `harkenjot_feed_cache` | Parsed podcast episode lists keyed by feed URL (12 h TTL, 15 feeds LRU, ≤100 items each) so repeat loads skip refetch/reparse |
| `failed_links` | `harkenjot_failed_links` | Links that failed to load, newest first, capped at 50 — each with where it failed and the trace of the attempt |
| `sync_clock` | `harkenjot_sync_clock` | GitHub sync's record of local changes — per-field and per-note timestamps, and tombstones for deletes. Absent until a sync repo is configured (see **GitHub sync**) |
| `sync_meta` | `harkenjot_sync_meta` | GitHub sync's view of the repo as of the last pull or Initialize: repo, branch and commit; the repo's blob SHA per file (`shas`); this device's SHA per file then (`localShas`); the paths this device has that the repo doesn't (`pending`); the positions as last synced (`positions`) |

Seven keys live in `localStorage` only, never in `HJStore`, and are never exported:

- `harkenjot_theme` — this device's theme preference (absent means `system`);

- `harkenjot_sync_config` — this device's sync settings, including the mode;
- `harkenjot_gh_token` — the GitHub token;
- `harkenjot_widget_send` — whether this device hands its list to DroidWidgets, and the list last sent;
- `harkenjot_last_played` — when each source was last played here (newest 200), for the widget's order;
- `harkenjot_last_backup` — when this device last downloaded a library backup;
- `harkenjot_sync_log` — the last 20 sync events, shown in Settings.

### Theme

Settings opens with an **Appearance** card: Light / Dark / System. The preference is per device,
in `localStorage` (`harkenjot_theme`) rather than `HJStore`, because a small script in `<head>`
applies it **before first paint** — `HJStore` hydrates asynchronously, which would flash light on
every dark reload.

`<html data-theme>` always holds the **resolved** theme, `light` or `dark`; `system` is resolved by
that head script and by App's theme effect, which also follows a live OS switch through
`matchMedia('(prefers-color-scheme: dark)')`. So the CSS has exactly one dark block,
`:root[data-theme="dark"]`, redefining the `:root` variables (it also sets `color-scheme`, so native
scrollbars and form controls follow).

**The system bars take the page background** (v1.81.0). `<meta name="theme-color">` colours Android's
status and navigation bars in the installed app; it was the accent red, which framed the light page in
orange top and bottom. It is now `--bg-primary` of the resolved theme (`#faf8f5` / `#1a1816`), set by the
head script and by `applyTheme`, and the manifest's `theme_color` matches the light one. The splash
(`background_color`) stays red behind the full-bleed icon.

**Every colour must come from a variable.** A literal `white` or pastel stays bright in dark mode.
Raised surfaces that used to be `background: white` are `var(--surface)`; highlights, danger, success
and the sync-dot colours have their own variables. White text on `--accent` is fine as is. The
per-type library badges are the one place with dark-specific selectors rather than variables. The
toast is inverse in both themes (`--text-primary` background, `--bg-primary` text).

### Sizes

One set of sizes (v1.83.0), as variables at the top of `:root`. **Never write a new number**; before this
there were 10 button heights, 22 text sizes and 5 icon sizes.

- **Text:** `--fs-xs` 11 (badges, version), `--fs-sm` 12 (details, small buttons), `--fs-md` 14 (buttons,
  fields, notes, help), `--fs-lg` 16 (card titles), `--fs-xl` 20 (headings), `--fs-2xl` 24 (app name, page
  title). In rem, so they follow the browser's font size.
- **Buttons:** `--btn-sm` 28 (on cards and notes), `--btn-md` 36 (every other button), `--btn-lg` 44 (fields,
  a button beside a field, the note buttons). Set as `min-height`, so larger text can grow them.
- **Icons:** 16 in buttons (the `Icons` default), 20 in tabs, the gear and skip, 24 in Play and on empty pages.
  Tabs and empty pages draw them at stroke 1.75, the other apps' weight. No emoji.
- **Exceptions:** article text, car mode, the round Play button (52), the phone tabs (52, icon above the
  name), and marks such as the read checkbox.

Buttons shorter than 44px take taps in an invisible `::after` around them, up to 44px high where nothing
clips it. It stops 3px out at the sides, so keep buttons at least 6px apart, as in every app. `.log-btn`'s extends down only:
centred, it covered the bottom of the delete button above it.

**Matched with DinnerCart** (v1.84.0). The two apps share the banner, Settings and message sizes and spacing,
each in its own typeface and colors; change them together. The Appearance switch is the one kept different.

- **The same letters, not only the same px.** Crimson Pro is drawn smaller than DinnerCart's Fraunces, so
  headings carry `font-size-adjust: cap-height 0.7`, which scales the capitals to Fraunces' height. Article
  text and library titles don't: longer titles would wrap on a phone. Give a new Crimson Pro heading the rule too.
- **The banner's words fit the icon:** the name's capitals start level with its top edge and the tagline ends at
  its bottom edge, both in Crimson Pro. The small `top` offsets on `.logo-text` and `.logo-tagline` do that, and
  the tagline can't go higher without touching the J. The tagline shows at every window
  height (v1.89.3): the words are as tall as the icon either way, so hiding it saved no room.
- **Settings:** help, status lines and field names are all 14px in `--text-secondary`; fields have 1px borders.

`button, input, select, textarea` are given DM Sans globally, because form controls don't inherit the page's
font and the note buttons were falling back to Arial. The phone layout starts at 720px, as in the style guide.

### In-app volume

`volume` (0-1, App state, persisted under the `volume` key) is applied to **all four**
playback paths, each by its own mechanism — add any new path to all of them:

| Path | Mechanism |
|------|-----------|
| Podcast / local audio | `audioPlayerRef.current.volume`, plus `onDurationChange` for initial load |
| X.com video | `videoPlayerRef.current.volume`, plus `onLoadedMetadata` |
| YouTube | `playerRef.current.setVolume(0-100)` — **not** 0-1; re-asserted in `onReady` and on
  `PLAYING`, because YouTube resets it on some loads (same reason speed is re-asserted) |
| Reader TTS | `utterance.volume`, plus a `prevVolumeRef` effect that restarts the current
  sentence — `utterance.volume` is fixed at construction, so without it a change isn't
  heard until the next sentence |

**Never route a media element through Web Audio to do this.** A `GainNode` via
`createMediaElementSource` would be the app's only element-to-Web-Audio routing and would
change the output path that the audio-focus behaviour (and every comment around the
media-session anchor) is tuned around. Plain `element.volume` is the non-disruptive option.

`element.volume` is a **multiplier on top of the device media volume** — it can attenuate
below the phone's current media volume but never exceed it. Set the phone's media volume
high once, then trim in-app.

**Why this exists.** These buttons were built when the car's own volume knob could not
reach the app at all. **That has since changed — the knob now works** — but the in-app
control still earns its place: it works in the browser and away from Android Auto, and it
trims below the device media volume.

The history is worth keeping, because it rules out the things a future investigation would
otherwise re-test. Audio focus and stream type were never the problem: the phone's own
volume buttons have always controlled HarkenJot correctly on the "Media" stream, for every
source type. Bluetooth A2DP was ruled out too — media audio is disabled on both ends, so
the audio travels over the Android Auto link. What was actually happening is that Android
Auto bound its knob to the media app *it* had selected — one registering a
`MediaBrowserService` and appearing in AA's app list, which a browser tab cannot be — so the
AA screen showed the last selected media app rather than HarkenJot and the knob adjusted
that instead. Android Auto's multi-card dashboard rollout (17.2) changed this: AA now
surfaces Chrome's media session as its own card, and the knob reaches the app.

The lesson to carry forward is not "the knob can never work" — that framing was wrong — but
that this surface is owned by Android Auto and Chrome, and can change under the app without
any code change on our side. Re-test before assuming either way.

### Reader voice (TTS)

The Voice button opens `VoiceModal`; the pick is the global `selectedVoiceURI`. Every utterance
gets its voice through **`applyVoice(utterance, resolveVoice(uri))`** — the reader, `speakText`
("explain" answers in both views) and the modal's Preview. Never set `utterance.voice` alone:

- **Chrome for Android ignores `utterance.voice`.** Blink sends only the voice's name, and
  Android's `TtsPlatformImpl.speak` drives the engine with `TextToSpeech.setLanguage(utterance.lang)`
  — the name is dropped. The app never set `lang`, so until v1.72.2 every pick on Android played
  the system default. `applyVoice` sets `lang` from the voice; on desktop that is harmless, because
  Chrome treats the voice name as a hard filter and only ranks matches by `lang`.
- **Android lists languages, not voices** — one entry per locale (`"English United Kingdom"`,
  lang `en_GB` with an underscore). A pick there chooses the accent; the voice for each language is
  set in Android's text-to-speech settings, which the modal says on Android. `shortVoiceLabel` shows
  the language tag for these, since they would all shorten to "English".
- **Auto must prefer the device's locale** among local English voices (`getBestVoice` tier 6).
  Android's list order is arbitrary, so now that the language is honoured, "first English voice"
  could read a US user's articles in an Indian accent.

**Some browsers list no voices at all** — Edge on Android is the known case (`getVoices()` stays
`[]` although it speaks), and the picker then offered only Auto. After a 2.5 s wait the modal says
which browser it is (`browserName()`), and on Android offers **accents** instead: `ACCENT_FALLBACKS`,
stored as `lang:<tag>` URIs and turned back into pseudo-voices by `findVoice`. They set only
`utterance.lang` — `applyVoice` must never assign a pseudo-voice to `utterance.voice`, whose setter
throws on anything but a real `SpeechSynthesisVoice`. Whether a browser that hides its voices still
honours `lang` is not knowable from the page, which is why the hint says to use Preview. Always look
a saved URI up through `findVoice`, never `voices.find`, or an accent pick reads as "missing".

Three behaviours around it:

- **Anything that shows voices uses `useVoices()`,** which re-renders on `voiceschanged`;
  `getVoices()` is empty until the engine loads (lazily on Chrome, asynchronously on Android).
- **A voice change while reading restarts the current sentence** (same pattern as speed and
  volume). The modal itself cancels only its own Preview; Preview pauses the reader first through
  `onBeforePreview`. A bare `speechSynthesis.cancel()` from outside the reader leaves it on Pause
  with nothing playing.
- **An engine error stops playback with a toast** (`utterance.onerror`; our own cancels are flagged
  through `wasCancelledRef` and ignored) — e.g. an Android language with no voice data installed.

### Speech Recognition

Two recognition systems with automatic fallback:

1. **Web Speech API** (`webSpeechAPI`) — Primary. Uses browser-native recognition (Google's service on Chrome/Edge). Requires network.
2. **Whisper AI** (`whisperASR`) — Fallback. Runs `Xenova/whisper-tiny.en` model locally via Transformers.js. Works offline after initial model download.

### Voice-Triggered Lookup ("explain" command)

A voice note that starts with **"explain \<term\>"** is not saved as a raw
transcript. Instead, `detectAskTrigger` strips the trigger word and
`lookupTerm` runs a two-tier lookup — Wiktionary definitions first, then a
Wikipedia summary (retried in Title Case, since Wikipedia titles are
case-sensitive), each request capped at 3 s. The result is saved as a
first-class `Q: … / A: …` voice note anchored at the current sentence
(ReaderView) or playback timestamp (MediaView), then spoken aloud via
`speakText` using the global TTS voice; reading/playback resumes only after
the answer finishes. Both views implement this in their `handleAskQuery`.
A bare "explain" with no term is saved as a normal note.

### External Dependencies (CDN)

| Library | Version | Purpose |
|---------|---------|---------|
| React | 18.3.1 (production build) | UI framework |
| ReactDOM | 18.3.1 (production build) | React rendering |
| Babel Standalone | 7.26.4 (pinned) | In-browser JSX transpilation |
| PDF.js | 3.11.174 | PDF rendering and text extraction |
| Transformers.js | 2.17.1 | Whisper AI speech recognition (loaded async via `import()` from jsDelivr only when the Whisper fallback is needed) |

**All versions are pinned** — an unpinned `@babel/standalone` once auto-upgraded to a
build that defaulted JSX to the *automatic* runtime (emitting `import "react/jsx-runtime"`),
which broke transpilation and blanked the app. The `<head>` bootstrap loader loads each
render-critical library (React → ReactDOM → Babel) with **multi-CDN fallback**
(`unpkg` → `cdn.jsdelivr.net` → `cdnjs`), then transpiles the inert `#app-source` JSX
block exactly once using the **classic** JSX runtime (`React.createElement`, no imports)
and injects the result. PDF.js is loaded opportunistically (not boot-critical). If all
CDNs for a core library fail — or nothing mounts within a watchdog timeout — the loader
renders a visible error + Reload button instead of a blank screen. Transformers.js still
loads on demand from `cdn.jsdelivr.net`.

### External APIs Consumed

- **CORS proxies** — `api.allorigins.win` (both the `/raw` and the JSON-enveloped `/get` shapes) and `api.codetabs.com` for fetching articles, RSS feeds, and oEmbed/scraped metadata; `thingproxy.freeboard.io` as a feed-only tail. **Three are retired and must not be re-proposed**: `corsproxy.io` (both shapes — its free tier is localhost-only and answers everyone else 403/401), `proxy.killcors.com` and `test.cors.workers.dev`. The last two were added on their documentation and then failed *every* request in the field with a bare "Failed to fetch" — the hosts themselves were unreachable from a browser, not blocked by any particular target. A proxy that never answers is not free: it holds a slot in the staggered race and pushes the working proxies back. Do not re-add any of them without a live request proving otherwise
- **Jina Reader** — `r.jina.ai` as a fallback for article text extraction
- **Wayback Machine** — `archive.org/wayback/available` *and* `web.archive.org/cdx/search/cdx` (two hosts, two indexes, two CORS policies — asked concurrently because either may be the one that answers) to locate the closest snapshot, then `web.archive.org/web/<ts>id_/<url>` for the bytes as originally crawled (the `id_` modifier skips the injected toolbar). CORS-enabled, so normally no proxy needed
- **archive.today** — `archive.ph` / `archive.is` `/newest/<url>` snapshots via the proxy chain; archived with a real browser, so these hold the rendered article for publishers that wall every proxy
- **YouTube** — IFrame API for playback; `youtube.com/oembed` for video metadata
- **Spotify oEmbed** — `open.spotify.com/oembed` for podcast/episode metadata
- **X.com / Twitter oEmbed** — `publish.twitter.com/oembed` for embedding X.com videos and tweets
- **FxTwitter / vxTwitter / Twitter syndication** — `api.fxtwitter.com`, `api.vxtwitter.com`, and `cdn.syndication.twimg.com` for extracting X.com post and Article text in the reader tab (x.com serves an empty JS shell to CORS proxies, so the page itself is never scraped); Jina Reader and `archive.ph` snapshots are rendered-page fallbacks for X Article bodies the mirror APIs don't carry
- **ForumMagnum GraphQL** — `www.lesswrong.com/graphql`, `www.alignmentforum.org/graphql`, `forum.effectivealtruism.org/graphql`. `{post(input:{selector:{documentId:"<id>"}}){result{title,htmlBody}}}` returns the post body as clean HTML — no nav, no footer, no comments. Called from a **sandboxed iframe** (see below); also as a `?query=` GET through the proxy chain, which works because these servers run Apollo with `csrfPrevention: false`
- **GreaterWrong** — `www.greaterwrong.com` / `ea.greaterwrong.com`, a server-rendered mirror of the same forums, fetched through the CORS proxy chain as the fallback when `/graphql` can't be reached. `?comments=false&hide-nav-bars=true` strips the page down to the post itself
- **GitHub** — `raw.githubusercontent.com/<owner>/<repo>/<ref>/<path>` for README and in-repo markdown source (a CDN, no rate limit, `Access-Control-Allow-Origin: *`), with `api.github.com/repos/<owner>/<repo>/readme` as the authority on whatever the README is actually called. Both CORS-enabled, so neither needs a proxy
- **WordPress REST API** — `<root>/wp-json/wp/v2/posts?slug=<slug>` for the canonical post body on any WordPress publisher, with `wp/v2/search` as the way to find a post that is not the `post` type. Asked **as JSONP first** (`&_jsonp=<callback>`, loaded as a `<script>` inside the sandboxed frame — see below), then as a direct fetch, then through the proxy chain. `<root>` is not always the origin — see **An empty array is not a missing API**
- **Wiktionary / Wikipedia** — `en.wiktionary.org/api/rest_v1/page/definition/` and `en.wikipedia.org/api/rest_v1/page/summary/` (both CORS-enabled, fetched directly with 3 s timeouts) for the voice-triggered "explain \<term\>" lookup
- **rss2json** — `api.rss2json.com` server-side RSS-to-JSON conversion (CORS-enabled) for feeds whose bot protection blocks raw CORS proxies; tried *first* for directly pasted Substack feeds (`api.substack.com/feed/podcast/*.rss`) and as a *last resort* for all other feeds (free tier only returns the ~10 newest items, so it's deprioritized when matching a specific episode title)
- **iTunes** — `itunes.apple.com/search` for podcast discovery and cover art; `itunes.apple.com/lookup` for episode lists, and for Apple Podcasts links (`?i=` is the episode's `trackId`)
- **RSS feeds** — Custom parser for podcast episodes
- **Gemini Notebook** (formerly NotebookLM) — `notebook.google.com` opened in a new tab ("Open in Gemini Notebook" buttons); notebook URLs can be linked to local-audio sources. Google rebranded the product in July 2026 and moved it off `notebooklm.google.com`, which still redirects. `NOTEBOOK_URL_RE` accepts the new host plus both legacy hosts so links saved before the rebrand keep validating; `NOTEBOOK_HOME_URL` is the single home-page constant. Stored URLs are never rewritten — the redirect covers them. Internal field names (`isNotebookLM`, `notebookLMUrl`) and `Icons.NotebookLM` deliberately keep the old name so existing saved data is untouched.

  **There is no create-notebook deep link — do not go looking for one again.** The "Open in
  Gemini Notebook" buttons copy the source URL and open `NOTEBOOK_HOME_URL`, which lands on the
  notebook *list*; the screen you paste a link into is a modal on an already-created notebook
  (`/notebook/<uuid>`, a fresh id each time), so there is nothing stable to link to.
  `/notebook/new` bounces back to the list. Google documents no URL entry point either, and the
  popular NotebookLM Web Importer extension resorts to intercepting and replaying the private
  add-source API rather than using one. The toast therefore names the extra tap ("Create new")
  instead of pretending the button can skip it.

### Browser APIs Used

- Web Speech API, Web Audio API, MediaRecorder (speech recognition / voice capture)
- `speechSynthesis` (text-to-speech in ReaderView)
- IndexedDB (primary persistence), localStorage (fallback); `navigator.storage.persist()` to request non-evictable storage
- Media Session API (hardware media controls)
- Screen Wake Lock API (prevent sleep during playback)

  Both views get it from the shared `useScreenWakeLock()` hook — never call
  `navigator.wakeLock` directly. The browser silently drops the lock whenever the page
  is hidden (screen off, app switch, lock screen) and does not restore it, so the hook
  tracks *wanting* the lock separately from holding one and re-requests on
  `visibilitychange`. It also releases on unmount (both views remount on every source
  switch) and drops a lock granted after playback already stopped. The old per-view
  helpers lacked all three, which is why the screen sometimes timed out mid-playback
  and sometimes stayed on after it.
- Clipboard API (copy notes)
- FileReader (PDF, local audio, and library JSON import)
- Fetch API with CORS proxy fallbacks

## Development Workflow

### Running Locally

```bash
# Option 1: Open directly in browser
open HarkenJot.html

# Option 2: Serve locally (recommended for full CORS support)
python3 -m http.server 8000
# Visit http://localhost:8000/HarkenJot.html
```

### No Build Step

There is no build, compile, or transpile step. Edit `HarkenJot.html` directly and reload the browser. Babel transpiles JSX at runtime.

### Tests

Every check in `tests/` runs on GitHub on each push and pull request (`.github/workflows/tests.yml`), with
`node --test tests/*.test.mjs`; a new file there is picked up by itself.

There is no test suite for the app as a whole; verify changes manually in the browser. The one
exception is the copy format: `node tests/copy-format.test.mjs` (no dependencies) slices the code
between the `/* HJCOPY-START */` and `/* HJCOPY-END */` markers out of `HarkenJot.html` and checks
it against expected Markdown. Run it after touching anything in that block, and keep the block free of
DOM, storage and network calls so it keeps working. `node tests/sync-repo-name.test.mjs` slices
`HJSyncCore` the same way and checks `sameRepo`; `node tests/library-order.test.mjs` slices it too and
checks library order (`patchSources`, `sortSourcesByDate`); `node tests/resumable-pull.test.mjs` slices it
and checks `readBlobs` (a stopped read resumes from the cache, and a flaky 2,525-file read fits one
hour's GitHub limit). `node tests/widget-list.test.mjs` slices
`buildWidgetList` between the `HJWIDGET` markers and checks its order, names and cap. `node tests/markdown-text.test.mjs` slices
`markdownToReadableText` between the `HJMD` markers (with `decodeEntities` stubbed, since the app's
uses a DOM textarea) and checks how wrapped lines join.

### No Linter or Formatter

There are no linting or formatting tools configured.

## Conventions and Patterns

### Code Style

- **JavaScript**: ES6+ with JSX, transpiled by Babel Standalone in the browser
- **React**: Functional components with hooks (`useState`, `useEffect`, `useRef`, `useCallback`, `useImperativeHandle`)
- **CSS**: All styles in a single `<style>` block using CSS variables (`:root`) for theming
- **IDs**: Generated via `Math.random().toString(36).substr(2, 9)`
- **Naming**: camelCase for functions/variables, PascalCase for React components

### Component Patterns

- `ReaderView` and `MediaView` use `React.forwardRef` with `useImperativeHandle` so `App` can call methods on them (e.g., resuming playback)
- `LibraryView` and `NoteSidebar` are plain function components receiving props
- All inter-component communication is via props (no context or event bus)

### Data Model

**Source object**:
```js
{ id, type, title, url, content, date, ... }
```

`type` is one of `article`, `text` (pasted), `pdf` (uploaded file), `youtube`,
`podcast`, `xvideo` (X.com/Twitter — itself either a `broadcast` or a `tweet`
video), or `voice` (standalone voice-note recordings). X.com posts and X
Articles loaded in the reader tab are saved as regular `article` sources. So are
GitHub READMEs and in-repo markdown docs. Local
audio files (e.g. Gemini Notebook podcast exports) are `podcast` sources with
`localFile: true`, and may carry a linked Gemini Notebook URL in `notebookLMUrl`.
Use the `isNotebookSource(source)` helper rather than re-testing the title —
it covers the `isNotebookLM` flag plus both the old and new brand names.

**Note object**:
```js
{ id, sourceId, text, position, timestamp, date, ... }
```

Notes reference their parent source via `sourceId`. Position anchoring differs by source type: sentence index for text, timestamp for media.

**Failed-link object** (the `failed_links` key — not a source, and never in `sources`):
```js
{ id, url, view, stage, reason, detail, trace, attempts, appVersion, firstFailedAt, lastFailedAt }
```

`view` is `reader` or `media` and decides which tab Retry opens. See **Saving a
link that failed to load** for what `stage` and `trace` carry.

### Error Handling

- CORS fetch uses a chain of proxy fallbacks
- Speech recognition falls back from Web Speech API to Whisper
- User-facing errors shown via the `Toast` component
- Anything that asks "are you sure?" goes through `ask()` (v1.85.0), never the browser's `confirm()` or `alert()`.
  The title is the question and the button names the action. Its look is `.modal`'s, and DinnerCart has the same one
- Every copy goes through `copyText`, which resolves to whether it worked; show the success toast only then (v1.82.3)

### Links to a source

`HarkenJot.html#source=<id>` opens that library source, in the Player or the Reader as a tap in the
Library would (v1.77.0). The id is the source's own, the same as its folder in the sync repo. It was
added for a home-screen widget that lists unfinished sources, but any link works.

- **It is a fragment, not a query,** so the id never reaches the server, and following a link while the
  app is open is a `hashchange` rather than a reload.
- **The id is cleared from the address once read** (`clearLinkedSource`). A reload then restores the
  session as usual, and following the same link again fires `hashchange` again.
- **On start a link beats the saved session.** While open, a link to the source already open only
  switches tabs: setting `currentSource` again would reset its view.
- **A source that isn't here gets one sync** (`pendingLink`), since an agent may have just added it. The
  Library shows meanwhile. If the user moves to another tab first, the link is dropped rather than
  pulling them back. If the sync doesn't bring it, a toast says so.

The library belongs to one browser, so a link opened in a different browser finds nothing.

`HarkenJot.html#settings` opens Settings (v1.88.0), with the Library as the entry underneath. DroidWidgets uses it
while it has no list, because Settings is where the Home screen widget is turned on. It is cleared the same way.

### The Home screen widget's list

Settings → **Home screen widget** (Android only) hands the unfinished sources to the **DroidWidgets** app
(`jarretmorton/DroidWidgets`), whose widget shows them. No token and no network: Android lets no app read a
web app's own storage, so HarkenJot opens an `intent://harkenjot?d=<base64url JSON>` link, and DroidWidgets'
receiver saves the list and closes at once.

- **`buildWidgetList(sources, played)`** (pure, between the `HJWIDGET` markers) is the whole content: unfinished
  sources, in progress first with the last played at the very top (`HJPlayed`, v1.89.0), 100 at most, each with `id`, `title`, `type`, `status` and `from` (show, channel
  or site). Never add notes or text. DroidWidgets checks `app` and `schema`; change them together. A widget
  row opens `HarkenJot.html#source=<id>`.
- **Chrome opens another app only on a tap,** so a changed list goes 400 ms after **Play, Pause or the Library button**
  (`HJWidgetSend.nudge`, v1.89.0), never while a field has focus, a dialog is open, a note is being spoken or an article
  is read aloud: the phone switches apps for a moment. `useWidgetUpdates` watches `isPlaying` in both views, so every
  Play button counts. Until v1.89.0 it was any tap that left you in the Library, which a podcast session never made.
- **What it can't catch:** Play from the car or headphones, and an episode ending by itself, have no tap. They go with
  the next Play, Pause or Library press. An article read aloud goes on Pause.
- **It must be a main-frame link.** Chrome ignores an app link set as an iframe's `src`. That fires
  `beforeunload` although the page stays, so `HJWidgetSend.leaving` stops the reader's handler from cancelling TTS.
- **Chrome drops the link silently if its window isn't quite back in front,** as just after the last handover (seen on
  an Android 15 emulator; v1.79.0 lost quick changes that way, because it counted every try as sent). The page loses
  focus only when the other app really opens, so `send` counts a list as sent on `blur` within 3 s. App waits half a second
  after `focus` comes back, and tries a missed list again: up to 3 times, while the tap still counts, then on the next press.
- **The page can't tell more than that.** `Turn on` and `Send now` add `say=1`, and DroidWidgets shows a message.
- **A file in phone storage was tried first (v1.78.0) and does not work:** Chrome on Android drops a file's
  write permission whenever the app is closed, installed or not. Don't propose it again without checking that.

### Library toolbar and copying

The Library's toolbar is **Search · Filter · Copy · Sync** (Sync only while a sync mode is on; it reads
**Pull** in Pull-only). On a phone the buttons share the row equally; on desktop they are capped at
140px and right-aligned. Opening search shrinks every button to a 36px icon and gives the box the rest
of the row, at the buttons' height, so nothing moves and Filter, Copy and Sync stay usable mid-search.
Two CSS details hold that together: the buttons have **no padding** (with a zero flex-basis, padding
would count on top of each share and the Filter wrapper, which has none, would come out narrower), and
they transition **colour only** — `.btn`'s `transition: all` would slide the widths when search opens.

**Copy picks sources rather than taking the library.** The old Copy All copied every source and
nobody used it. Copy now starts a selection: a round mark per card (the square box is read status),
a tap selects instead of opening, delete is hidden, and a bottom bar carries the count, **Select all N**
(N = what search and the filter currently show, so a search, a filter or both can be taken whole) or
**Clear**, and **Copy N**. The copy is in library order, as one nested Markdown list (see **There is one copy format**).
The view stays mounted across tabs, so a selection lasts until it is copied or cancelled.

**Logged means copied to the weekly tracker** (v1.73.0). It is the source's `copiedAt` — the name the
sync repo and its agents use, so the UI word changed and the field did not. A logged card shows only a
green clipboard-check icon at the end of its meta line; tapping it opens an **Un-log?** dialog, the same
kind as Delete's, and **Un-log** there clears it (`unlogSource`). It asks first rather than offering an
Undo toast, by request (v1.73.1). After **Copy N** the bottom bar stays put and asks "Log them as
done?" with **Log N** and **Close** — a static bar, not a timed toast, by request. It offers only the
copied sources not yet logged, so a re-copy never moves an earlier log date; when every one is logged
already, Copy just copies, with a toast. Any change to the selection takes the offer away.

**Filter has two groups that combine:** read status (any picked) and **Not logged / Logged**. Every
option shows a count, and each group's counts are taken under the other group's choice, so the number
beside an option is what picking it would show. **Read + Not logged** is the tracker queue — the same
set the agent README's "complete, no `copiedAt`" query finds.

**Backup and restore are in Settings, not the Library.** Export All was the same file as Settings →
Back up (which also records the last-backup time the weekly reminder reads), so it went. Import All
became **Restore from backup** beside it: rare and deliberate, and refused for a full replace while a
repo is set, which Settings can explain in place.

**The logo reloads the app** (v1.80.0). The icon, name and version are one `button.logo`, and a tap
calls `location.reload()`, so a new version arrives without closing the app. It is the same banner rule
as the other apps on this origin. Its children are spans, because a button holds phrasing content only.

**The gear only opens Settings** (v1.86.0). Pressed again there it does nothing, so a double click stays in
Settings; before, a second press went back. Its icon is the one every other app uses.

**Date headings read "Sun, Dec 27, 2026"** with a 2px line under them, the same as the days in DinnerCart's Plan;
change the two together.

**The notes panel's Copy takes the open source with all its notes** (v1.73.0; the old panel-wide Copy
and Export went in v1.71.1). It has no log step — logging is the Library's job — and each note keeps
its own Copy. There is still no Export: backups are Settings' job.

**There is one copy format, and it is Markdown** (v1.74.0; `formatSourceForCopy` /
`formatNoteForCopy` / `formatSourceHeader`, top level between the `HJCOPY` markers). A single note, the
notes panel and a library selection all produce the same thing: a list item per source whose title links
to it, with its notes as a nested list (two-space indent), joined by plain `\n`, so several sources paste
as one list. Before v1.73.0 the note-line logic was written out twice; never copy it into a third place.

```
- [Title](url)
  - [22:02] a media note
  - [Sentence 173 "first three words..."] a reader note
  - [Sentence 171 "The whole highlighted sentence."]
- Show Name — [Episode title](url)
- [Audio title](notebookLMUrl) — NotebookLM audio of *Linked source title*
- [Title](url) · [NotebookLM](notebookLMUrl)
```

**Why Markdown.** Copies go into a weekly tracker that is a Markdown file in a git repo, read in VS
Code, Obsidian and on GitHub. Until v1.74.0 the target was OneNote: lines were joined with U+2028 soft
breaks so a source stayed inside the one OneNote bullet it was pasted into (a `\n` started a new
paragraph and replaced the bullet), with a `Notes:` line and URLs in parentheses. OneNote is retired,
and `SOFT_BREAK` went with it — a U+2028 in a Markdown file is an invisible character, not a line break.

The rules that keep the Markdown valid: link text escapes `[` and `]`; a link target encodes space, `(`
and `)` (each would end the target); a multi-line note indents its continuation lines four spaces so
they stay in its bullet; a podcast with `showName` puts the show before the linked episode; a NotebookLM
audio (`isNotebookLM` + `linkedSourceId`) links to its notebook and names the source it was made from,
which is why the formatter takes the library as a third argument (`NoteSidebar` gets `sources` for
this) — if that source is gone the suffix is dropped. A reader note's quote is the first three words of
its context with any trailing `.` or `…` stripped before the `...`; a highlighted sentence
(`fullSentenceCaptured`) quotes the whole sentence and adds the note text only when there is any.

**A toast is as wide as its text** (up to the screen less 2rem). It is positioned from the centre with
`left: 50%`, so a shrink-to-fit box could only use the right half of the screen and short messages
wrapped onto several lines; `width: max-content` fixes that.

**A toast gets its full three seconds.** `showToast` cancels the previous toast's hide timer (and the
undo toasts cancel it too); before, a toast shown shortly after another was hidden by the older
toast's timer, sometimes within milliseconds.

### Local audio files

Local audio (Gemini Notebook exports, mostly) is played from an object URL made by
`processLocalAudioFile`. Two things to know before changing it:

- **Only a fragmented MP4 goes through MediaSource Extensions** (v1.76.2). MSE was added for the
  old Gemini Notebook export, a fragmented MP4 with the `dash` brand that a phone would not play
  from a plain blob URL, and every MP4 on a phone was sent through it. Since late 2026 the export is
  a plain M4A instead (brand `M4A `, `moov` + `mdat`, a C2PA `uuid` box ahead of `moov`), and MSE
  refuses any MP4 without fragments ("Detected unfragmented MP4"), so on a phone nothing played.
  `isFragmentedMp4` walks the box headers with small slices (a top-level `moof`, or `mvex` inside
  `moov`); anything else plays from `URL.createObjectURL(file)`, which streams from disk.
- **The picked `File` is kept for the session** in `localAudioSessionFiles` (top level, by source
  id). Picking a file adds a source and makes it current, and MediaView is keyed on `currentSource`,
  so the view remounts and loses the URL it just made. Desktop got the file back through its saved
  handle, but Android has no File System Access API, so it showed **Re-link file** straight after
  the pick. The File is kept rather than its URL because a MediaSource URL serves one `<audio>`
  element. The audio element's `onError` ignores an empty `src`: that is the placeholder shown while
  a URL is being made, not a missing file.

### Saving a link that failed to load

A URL typed into the reader or player used to live only in that view's input box.
A failed fetch left it sitting there — but a tab change, a remount (both views are
keyed on `currentSource`), or a reload threw it away, so the cost of a failure was
retyping the link from wherever it came from. Every failure path now calls
`recordFailedLink` instead, and the saved entries render as the **Unloaded links**
panel at the top of the library, each with Retry / Link / Report / delete. The
panel is **collapsed by default** — the count badge is what makes the backlog
impossible to miss, so the entries don't sit between you and the library on every
visit.

Entries are keyed by `normalizeUrlKey`, so a retry updates one entry (bumping
`attempts`) rather than piling up near-duplicates. `addSource` calls
`dropFailedLink` for the source's URL, so a link that eventually loads — including
one pasted in manually after the fetch failed — clears itself off the list. The
list is capped at 50 and its panel is height-capped in CSS, so it can neither grow
without bound nor bury the library.

**Retrying re-runs the ordinary path, on purpose.** Most of these failures are not
deterministic: the CORS proxies are free services that rate-limit and go down,
Jina's keyless tier is rate-limited, `archive.org` may have no snapshot *today*,
and every tier is on a timeout. The same link often loads on a later day with no
code change — which is most of why keeping it is worth anything.

**`stage` is the part worth reading.** The pipelines fail in genuinely different
places, and the fix differs by place: `blocked` (a WAF beat every route — paste the
text), `extraction` (routes answered but nothing was article-sized — a parser
problem), `x-extract`, `pdf-fetch`, `feed-lookup` (iTunes found no feed for the
show), `feed-parse`, `spotify-metadata`, `parse` (the URL itself carried no id),
`unrecognised`, `wrong-tab` (an X post that is really a video — recorded against
the *player*, so Retry opens it where it will work), and `exception`.

**The trace comes from the logging that already existed.** Every tier narrates
itself through `console.log('[HJ:…]')`, so rather than threading a collector
through forty call sites, `linkTrace` wraps `console.log`/`warn`/`error` once and
keeps the `[HJ:]` lines in a bounded ring buffer. A loader takes `linkTrace.mark()`
before starting and `linkTrace.since(mark)` on failure, which yields exactly the
lines its own attempt emitted. The original console method is always called first,
and the capture is wrapped in its own `try`, so diagnostics can never break logging.

Two rules the buffer imposes on new logging:

- **Prefix an outcome, not an attempt.** `[HJ:]` lines are captured; unprefixed
  ones are not. The proxy chain's "Trying …" lines are deliberately left
  unprefixed — they double the volume and say nothing the outcome line doesn't.
- **An outcome line must stand on its own**, because it is read far from its
  context. `[HJ:net] <proxy> → <targetUrl> failed: …` names both ends; the bare
  `<proxy> failed:` it replaced did not say *what* it was fetching, which was
  useless once four tiers were sharing the chain.

`MediaView` takes its mark in `loadMedia`, the single entry point through which the
Spotify and RSS loaders are always reached, so one mark spans however many hops the
resolution takes and every failure reports against the URL that was actually typed.

### GitHub sync

Optional sync of the library through a **private** GitHub repo, so phone and desktop share one
library and agents can read and extend it. It is Off by default and does nothing until a repo is
set up in Settings.

It was built in phases on a beta deployment: Netlify, deploying the feature branch, a different
origin from GitHub Pages and so with IndexedDB separate from the real library. It shipped to
production in Phase 5 (v1.68.2). Keep using a separate-origin beta for future sync changes. A
second GitHub Pages site under the same `*.github.io` host would share the real library's storage.

- **Phase 1 (v1.64.0)** shipped the Settings page, the file formats and merge rules, and the local
  change recorder.
- **Phase 2 (v1.65.0)** added the GitHub client and the one-time **Initialize**.
- **Phase 3 (v1.66.0)** added **Pull-only** mode: the repo's changes come into this device, and
  nothing goes back. Two-way Sync is still shown but disabled. With the mode Off, GitHub is contacted
  only when a Settings button is pressed.
- **v1.67.0** fixed what the Phase 3 field test found:
  - hand edits on github.com lost to the device's copy;
  - a pull that failed while Android still reported being online never retried;
  - the log hid successful pulls;
  - skipped files weren't named.

  It also added `INDEX.md`.
- **Phase 4 (v1.68.0)** added two-way **Sync**: a pull, then a push of what is still waiting.
  `INDEX.md` now rides along with every push, and the manual Write index button is gone.
- **v1.68.1** fixed two things the Phase 4 field test found:
  - a local edit lost to a repo version stamped in the future (`_stampAfter`);
  - the mass-delete guard offered no way back (**Undo the deletions**).
- **v1.69.0** let an agent add a source as a link alone (see **A source can arrive without its text**).
- **v1.70.0** did the same for YouTube, X videos and podcasts, and added Apple Podcasts episode links
  (see **A media source can arrive without anything to play**).
- **v1.70.1** looked up the channel name of a video that arrived without one.
- **v1.73.0** made `copiedAt` (the app's **Logged**) an ordinary register, so an un-log syncs.
- **v1.74.1** let an agent write `state.json` with a non-force git push as well as the contents API
  (README rule 4). The Claude GitHub App allows git but blocks REST writes.
- **v1.74.2** made the repo name case-insensitive wherever this device's sync record is matched to
  Settings (see **A repo name differing only in case is the same repo**).
- **v1.75.2** keeps library order by date when a sync moves several sources at once, and an
  out-of-order library re-sorts itself on open.
- **v1.75.3** opens `text` sources (an agent's pasted text, per the README) in the reader. The
  reader only loaded `article` and `pdf`, so a `text` source synced in but showed only its title.
- **v1.76.0** made a pull resumable (see **A pull that stops partway resumes**).

**IndexedDB stays the primary store; sync is a layer on top.** With no repo configured, nothing
sync-related runs. The `HJSync.record*` calls in App's persist effects return immediately, and
`sync_clock` is never written. Keep it that way: never make the app depend on the repo to start, read
or save.

**Repo layout** (one folder per source, keyed by source id):

```
harkenjot.json               {"app":"HarkenJot","schemaVersion":1}
INDEX.md                     generated table of every source (title → folder, status, notes, type, added); never read back
failed-links.json            {"schema":1,"links":{<normalizeUrlKey>: entry | {"removed":true,"removedAt"}}}
sources/<id>/meta.json       the source at creation, minus content/sentences/status/isRead; written once
sources/<id>/text.txt        the source's content (article/pdf/text only); written once
sources/<id>/notes.json      {"schema":1,"notes":{<noteId>: note+updatedAt+by | {"id","sourceId","deleted":true,"updatedAt","by"}}}
sources/<id>/state.json      {"schema":1,"status":{"value","updatedAt","by"}, "title", "createdAt", "deleted", "speed", "position", "copiedAt", …}
sources/<id>/ai-notes.jsonl  agents only, append-only; the app never reads or merges it
```

JSON is written by `HJSyncCore.canonical`: sorted keys, 2-space indentation, trailing newline. The output
must be byte-identical for equal data, because a git blob SHA decides whether a file changed.
`gitBlobSha` computes the SHA git itself would give, so local files compare against the repo's tree
without downloading anything.

**Merges are commutative, associative and idempotent.** That is what lets sync run with no conflict
prompt and no operation log: whichever order two devices merge in, they end up with the same files.
Every merge rule must keep those three properties:

- **Notes** merge by note id, and the later `updatedAt` wins. Ties go to device name, then canonical
  text, so every tie has exactly one winner.
- **A delete is a record in the same map** (`deleted: true`) that competes on `updatedAt` like an edit.
  A stale copy can never resurrect it; a genuinely later edit beats it, which is the accepted rule.
- **`state.json` merges field by field;** each field is its own last-writer-wins register.
- **`copiedAt` (shown as Logged) is an ordinary register** since v1.73.0. It used to be sticky — a null
  never cleared it — which made un-logging impossible to sync. Now an un-log is a later null and a re-log
  is later still; the agent README says so.
- **A source delete is the `deleted` register.** Undo writes a newer `deleted: false`.
- **The app never deletes repo files.**
- **A register with no stamp is written bare (`{"value": …}`)** and loses to any stamped change. That is
  why "never changed since migration" reads as no timestamp rather than as a guessed one.
- **`mergeFile` returns null for paths that aren't HarkenJot's** (README, `ai-notes.jsonl`, anything an
  agent adds) and throws on unparseable JSON. The caller decides what to do with that.

**The recorder diffs; it does not hook.** `HJSync.recordSources` / `recordNotes` /
`recordFailedLinks` compare each persisted array with the previous one (`syncPrevRef` in App).
Every path that edits the library — `updateSource`, delete, undo, move-to-today, additive import —
therefore gets stamped without touching that path. A new way of editing sources or notes needs nothing
extra, as long as it goes through `setSources` / `setNotes`.

**A local change is stamped after the version it replaced (`_stampAfter`):** at
`max(now, that version's updatedAt + 1 ms)`. It never just gets "now". A hand edit or an agent can
leave a register stamped in the future. The field test did exactly that: an example in the
instructions used tomorrow's date. Every real edit made here then lost the merge until that hour
passed, and the status simply never synced. An edit is made after its device saw the current value,
so it must outrank it. The same rule stamps deletes, undos, note edits, sync-time position stamps and
the open source's kept position.

Three rules the recorder follows:

- **A note that disappears with its source gets no tombstone of its own.** The source's tombstone
  covers it, so undeleting the source brings its notes back with it.
- **A changed object with equal field values is not a change.** Comparison is by value, not
  identity, because `updateSource` rebuilds the object even when it writes back the value it read.
- **Recording starts the moment a repo is configured, paused included,** so a delete made while sync is
  off still syncs when it is switched back on.

**Two guards are in place while a repo is configured:**

- **Settings → Restore from backup is greyed out** (since v1.71.3), in every mode, because the recorder
  runs from the moment a repo is set and a full replace would sync as deleting the whole library. The
  note under it says to disconnect first. `restoreFromBackup` still refuses a full replace itself if it is
  ever reached with a repo set; with none, it replaces the library or adds an older single-source file.
- **Settings refuses the public app repo (`HarkenJot`) and any token that isn't fine-grained**
  (`github_pat_`). A classic token reaches every repo the account owns.

**Initialize is the one-time migration**, and it only ever fills a repo that has never held a
library. Its button is greyed out (since v1.71.3) once this device holds a `sync_meta` for the configured
repo and branch — it initialized that repo or has pulled from it — because from then on it could only
refuse; pointing Settings at another repo makes it available again. Greyed rather than hidden, so the
help text that names it still matches what is on screen. `HJSync.initialiseRepo` works through these steps:

1. **Refuse unsafe targets.** It stops before reading further if the repo isn't private, holds
   `HarkenJot.html` (the app's own repo), or already has `harkenjot.json` or a `sources/` folder.
2. **Seed an empty repo.** A repo with no commits gets one README through the contents API, because
   the Git Data API can't build on an empty repo.
3. **Build and upload the files.** It writes every file `libraryToFiles` produces, plus the README.
   Uploads go as inline `content` in `POST /git/trees`, chained through `base_tree` in ~1 MB parts; a
   single file over 1 MB goes up first as its own blob. A 12 MB library is therefore about a dozen
   requests, not one per file.
4. **Commit once, without forcing.** The result is one commit, and the branch moves with
   `PATCH …/refs` at `force: false`. If anything else moved the branch meanwhile, GitHub answers 422
   and the library is not added.
5. **Check and record.** It reads the tree back, compares every path's blob SHA with the one computed
   locally, and saves the result as `sync_meta`.

**A pull reads only what changed, then merges in one synchronous block.** `HJSync.pull` is
single-flight and runs at four points:

- shortly after the app opens, or when a page opened in the background is first shown;
- on the `online` event;
- when the app comes back to the foreground after five minutes away;
- from Sync (or Pull) in Settings or the Library toolbar.

Each pull goes through these steps:

1. **Check the repo.** It re-reads the repo every time, so a repo made public later stops the pull.
2. **Stop early if nothing moved.** If the branch head equals `sync_meta.commit`, the pull costs two
   requests and ends.
3. **Pick the files to read.** It lists the tree and reads only synced paths whose blob SHA changed
   since the last pull. A file this device already holds byte for byte is skipped (`gitBlobSha` of the
   local serialization). `meta.json` and `text.txt` are never read for a source this device has live:
   they are written once and this device's copy stands.
4. **Read deleted sources lazily.** For a folder this device doesn't have live, it reads `state.json`
   first, and the text and notes only if the merge leaves the source live. A deleted source's text is
   never downloaded.
5. **Merge and patch in one synchronous block** (`_applyPulled`, no `await`), so no local edit can land
   between reading the library and patching it. The patch is a set of ops — field patches from
   `state.json`, inserts, removals, note upserts and removals — that App applies with functional
   updaters through the same pure `patchSources` / `patchNotes`. Each updater also moves
   `syncPrevRef` past the change, so the recorder doesn't stamp the repo's edits as this device's own.

Five rules a pull keeps:

- **An existing source keeps its own meta;** only what `state.json` carries is patched in, compared
  the way the app reads it (`getReadStatus`, null equal to missing). A source new to this device is
  inserted whole, where its `createdAt` puts it. A pulled `createdAt` change (Move to Today on another
  device) moves an existing source there too (v1.72.5): the library groups by array order, so a date
  patched in place opened today's group at the bottom, below the older ones.

  Every source whose `createdAt` changed comes out of the list before any goes back in (v1.75.2).
  Placed one at a time, a moved source could stop at another one still waiting at its old spot with
  its new, older date. Three dates restored in one pull left a Sept 10 source above the Nov 13 group,
  and every later placement compared against it. Order is never synced, so each device has to keep
  it itself. App therefore also sorts the library newest first (stable) as it loads from storage
  (`HJSyncCore.sortSourcesByDate`), which repairs a device that is already out of order. It sorts in
  `useState`'s initializer, not an effect: `syncPrevRef` starts from that same array, so the
  recorder never sees the reorder and no sync is scheduled. That also means a single-source restore,
  which puts an older source at the top, drops to its own date group on the next open.
- **Text this device lacks is the one exception to write-once.** For a source held with no `content`,
  `text.txt` is read whenever the repo has it, changed since the last pull or not, and patched in.
  Text this device already has always stands.
- **The open source is never replaced.** Its object is left alone because ReaderView resets on a new
  `currentSource`. Its patched copy in `sources` shows the next time it is opened. Its position is not
  overwritten either: if the repo's position won the merge, this device's position is kept and
  re-stamped, so the device in use keeps its place. A remote delete of the open source shows a toast
  and leaves it open until it is left.
- **An unreadable file in the repo is never applied.** This device's copy stands and the file counts
  as pending, so the next push replaces it.
- **A newer `schemaVersion` stops the pull** before anything is read.

**A source can arrive without its text.** An agent may add an `article` or `pdf` as `meta.json` +
`state.json` with a `url` and no `text.txt`: reproducing a whole article inside a tool call is where
an LLM truncates or quietly summarises, and the reader's own pipeline is the better fetcher. Opening
such a source (`isTextless` in ReaderView) runs the ordinary `fetchArticleFromUrl` on its link, and
every loader there saves through `saveLoadedSource`, which, while `fillTargetRef` names a source with
the same URL, hands the text to App's `fillSourceText` instead of `addSource`. Only `content` is taken;
the agent's title and type stand. The next sync sends `text.txt` (a write-once file the repo lacks is
pending), and the other device picks it up through the pull rule above without fetching anything.

The same fill applies when the link is typed into the reader (it opens the textless source rather than
prompting about a duplicate) and when a failed fetch is followed by a paste against that link. A fill
that fails is recorded in Unloaded links like any other load; reopening the source is the retry.

**A media source can arrive without anything to play.** The player needs `videoId` (YouTube),
`xVideoId` / `xVideoType` / `embedUrl` (X) or `audioUrl` (podcast), and an agent sends only type, title
and link. `lacksPlayable` names such a source, and opening it resolves it in MediaView:

- **YouTube and X ids come out of the link** (`extractVideoId`, `extractXVideoInfo`, `xEmbedUrl`) and
  are written with `updateSource` — no network, no loader.
- **A podcast runs the ordinary `loadMedia` on its link** with `fillTargetRef` set. Every loader saves
  through `saveLoadedSource`, which hands the result to App's `fillSourceMedia`: all the resolved fields
  except `title` and `url`, because the podcast loaders save the *feed* they went through as `url`.
  For the same reason the match is by fill target, not by URL as in the reader. The fill lasts one
  load, so `loadMedia` awaits the Spotify and RSS loaders it used to fire and forget, and a load that
  re-enters through the latch (`RELATCH`) keeps it.
- **Only a link to one episode is resolved on open** (`resolvesOnOpen` / `linkNamesEpisode`: Apple
  `?i=`, Spotify `/episode/`, an audio file). A show or feed link would resolve to whatever is newest
  that day, and older sources saved without `audioUrl` usually carry exactly such a feed link — they
  get a toast asking for the episode link instead.

**A video with no channel name gets one on open.** An agent's YouTube or X video arrives with a title
and link only, so opening one asks the same oEmbed endpoint the paste path does (`youtube.com/oembed`,
`publish.twitter.com/oembed`) for `author_name`, in the background, and writes it as `channelName`.
The title is never taken from oEmbed: the source's own title stands, as everywhere else in this fill.
A failed lookup leaves the video playable without a name and is retried on the next open.

The resolved fields are ordinary source fields, so the recorder stamps them as `state.json` registers
and the other device gets them from its pull without resolving anything. Typing an unresolved
source's link into the player opens and resolves it rather than prompting about a duplicate.

**Apple Podcasts links go through the iTunes lookup, never the page** (`parseApplePodcastUrl`,
`loadApplePodcast`). The page is a JS app; before v1.70.0 `detectUrlType` sent it down the RSS path,
which could only fail. `lookup?id=<collectionId>&entity=podcastEpisode&limit=200` lists the show's newest
200 episodes, and the episode is matched on `trackId` — the `?i=` in the link — never by title. An
older episode is recorded as `feed-lookup` in Unloaded links. A show link plays the newest episode, as
a Spotify show link does.

**The merge is three-way without storing a base (`_rebase`).** Before `mergeFile`, every register
and note this device hasn't changed itself is replaced with the repo's version. "Changed itself"
means stamped with this device's name and either after `sync_meta.lastPullAt`, or in a file still
pending. Anything else is just the repo's earlier version, so a difference in the repo now is a newer
edit.

This is what makes hand edits on github.com work. A person changes the value and leaves `updatedAt`
alone, or sets it by hand in the wrong timezone. Under plain last-writer-wins, the tie went to
canonical order: "complete" could never beat "in-progress" at an equal timestamp, so a status could
be changed once and never back. Only this device's own changes still compete on `updatedAt`.
`copiedAt` follows the same rule since it stopped being sticky (v1.73.0).

**A pull that couldn't reach GitHub retries itself** after 30 s, 1 min, 2 min, then every 5 min, and
shows grey (offline) rather than red. Android can keep `navigator.onLine` true through airplane mode,
so the `online` event never fires to wake it. Returning to the app also retries at once after a
failed or offline pull, instead of waiting out the five minutes.

**A pull that stops partway resumes** (v1.76.0). A first pull on an empty device reads every file,
one request each: about 2,500 for a 722-source library. Before v1.76.0 a pull held what it read in
memory until the end, so one failed request out of thousands threw all of it away, and every retry
started from file one. On a phone on cellular that happened every attempt, and four attempts used up
GitHub's 5,000 requests an hour for the whole account (desktop included). Three changes:

- **Every read goes through `HJSyncCore.readBlobs`, which checks `HJBlobCache` first.** A git blob is
  named by its content, so a file cached by SHA is never fetched again, even if the repo moved in
  between. A body is cached only once it hashes back to its SHA. `HJBlobCache` is its own IndexedDB
  database (`harkenjot-sync-cache`, store `blobs`), never `HJStore`: `HJStore` loads every key into
  memory at start, and the cache can hold the whole repo. It survives the app being closed, and is
  cleared once a pull is applied. Without IndexedDB its in-memory copy still covers retries in the
  session.
- **The first failure stops new reads.** `readBlobs` and `_mapLimit` stop taking items once one fails.
  Before, the other three workers kept fetching in the background after the pull had reported failing,
  and the retry 30 s later ran beside them.
- **The counts are shown and logged.** The status reads "Reading files from the repo: N of M…"
  (throttled to 400 ms). A failure logs "Stopped at N of M files; those are kept, so the next try
  reads only the rest." A pull that resumed logs how many files came from the earlier try, and any
  read of 50 files or more logs its size. M is an upper bound until the deleted sources are known.

Tested end to end in Chromium against a mock of GitHub serving the real 2,529-file library, with
requests failing partway and the app reloaded between attempts. With two failures, v1.75.4 used
4,709 requests (a full restart, plus the background workers); v1.76.0 used 2,229, about one read of
the library's 2,278 distinct blobs.

**What a pull skips, it names:** the path and the reason (`empty`, `not valid JSON`, or `needs a
"type" and a "title"` for a new source whose `meta.json` doesn't say what it is). Every outcome is
logged; a repeat of the latest line updates that entry's time and count instead of adding a new one.

**`INDEX.md` lets a person find a source without its id.** It is a table of every live source, newest
first: each title links to its folder, followed by status, note count, type and date added.

- **Writing it:** Initialize writes it, and every push includes it whenever its blob SHA differs from
  the repo's, so a pull that brought in an agent's new source is enough to refresh it.
- **It carries no timestamp or device name,** so two devices with the same library write the same
  bytes and never take turns rewriting it.
- **Reading it:** Settings always links to it (`HJSync.indexUrl()`).
- **Scope:** it is built from the writing device's library and never read back.

**Sync = pull, then push (`_push`).** The push works through these steps:

1. **Merge each file onto the repo's copy.** Each pending file is read from the repo again and merged
   onto it (through `_rebase` and `mergeFile`), never sent as this device's serialization alone. A
   device's copy can be missing things only the repo holds: an agent's own `state.json` fields that
   no clock stamp reproduces, or the rest of a deleted source's state (a local tombstone serializes as
   `deleted` alone). Sending it as is would erase them.
2. **Skip what isn't new.** A file whose merge equals the repo's canonical copy is not sent. A source
   created and deleted here before it ever reached the repo sends nothing.
3. **Write one commit** through `_commitFiles`, the same chunked writer Initialize uses, with
   `force: false`.
4. **Retry if the branch moved.** GitHub answers 422; the whole round (pull, merge, push) runs again
   on top of the newer commit, up to three times. The log records "the repo moved during the sync".
5. **Record what was sent.** `sync_meta` gets the pushed blob SHAs, `pending: []`, and `lastPullAt`
   set to now, so this device's earlier stamps count as the repo's from then on (see `_rebase`).

**A push that deletes a lot waits for a yes:** more than 10 sources, or more than 20 notes and 20% of
them, newly deleted relative to the repo. Nothing is sent. The status becomes `confirm` (red dot), and
Settings offers **Send the deletions**, which re-runs the sync with `confirmDeletes`. The pull half
still runs meanwhile.

Settings also offers **Undo the deletions** (`undoHeldDeletions`). The held deletions never reached
the repo, so the guard records exactly which sources and notes they were. Undo works in three steps:

1. it drops those tombstones;
2. it forgets the repo SHAs of their files, and sets `sync_meta.commit` to null so the next sync lists
   the tree rather than stopping at "nothing moved";
3. that sync reads the sources and notes back from the repo, where they were never deleted.

A local delete can't be undone any other way once its 5-second toast is gone, because a full restore is
refused while a repo is set.

**When Sync runs.** It runs on every pull trigger, plus:

- **A minute after the last edit.** `HJSync.record*` return true for any real change, App debounces a
  sync 60 s out, and a burst of notes becomes one commit.
- **When the app goes to the background with unsent changes** (`hasUnsent()`), because a phone may kill
  the tab without another event.

**A token close to expiry** shows a strip under the banner (`.expiry-banner`, v1.87.0), from a week out until
the date in Settings changes, as in AlphaBrick. Car mode hides it. The date is typed into Settings
(`tokenExpires` in the sync config, `YYYY-MM-DD`; v1.82.0), because GitHub hides the expiry header from
web pages: the automatic warning before that never worked. `tokenExpiry` has AlphaBrick's rules and
words. A revoked or expired token turns the dot red; the app keeps working
locally and loses nothing, and the next sync after a new token is pasted sends what waited.

**A button's result in Settings is replaced by the live status once a later pull reports.** Without
this, a failed Pull left its red box up after an automatic retry had already succeeded.

**Positions are stamped by sync, not as they change,** because they are written every second. Any
position that differs from `sync_meta.positions` (the value last synced) is stamped "now" when a sync
notices it. A device's first pull takes today's positions as the baseline instead of stamping them all.

**Pending is what this device has that the repo doesn't,** counted per source folder for the gear's
amber dot. A file the pull merged is pending if the merge kept anything of this device's. That is
judged against the repo's copy in canonical form, ignoring bare registers the repo simply doesn't
spell out (an agent names only the fields it sets). Any other file is pending if it differs from the
repo and either changed here since the last pull (`localShas`) or was already pending then. An empty
`notes.json` the repo lacks is not pending. Phase 4 pushes exactly this set.

**First pull on a device (the join)** is a plain merge by id. It reports the sources only this device
has, and lists any that share a link with a repo source as possible duplicates. Nothing is merged by
URL automatically.

The gear shows the state as a dot while sync is on:

- green — up to date;
- amber — changes waiting here;
- red — error;
- grey — offline;
- pulsing — pulling.

The last 20 events are kept in `harkenjot_sync_log`. On desktop, sync being on also brings a toast
when the last backup is more than a week old.

**Every GitHub call goes through `HJSync._gh`.** It uses `fetchWithTimeout`, turns status codes into
what they mean for the token holder (a fine-grained token answers 404 for a repo outside its scope).
Thrown errors carry a `userMessage` and never a header or the token.

**The repo's README is the agent contract** (`LIBRARY_REPO_README`). It covers the layout, the register
format, how to add a source and set `copiedAt`, and the rules: never write `notes.json`, never delete
files, and never overwrite an unseen change (a non-force git push, or a contents-API write with the
file's `sha`). Initialize writes it once; the app never merges it afterwards.

**The GitHub sync fields match AlphaBrick's** (v1.82.0): Repository, Branch, Access token, Token expires
on, This device's name, then Save · Test connection · Forget token, one message line, and a folded "How
to make a token". Same words, same order; change both apps together. The saved token sits in its field as
dots with a Show button, so saving an emptied field removes it. Test connection tries what is typed,
saved or not (`checkConnection(typed)`). Mode, the Repository card and Disconnect are HarkenJot's own,
because only HarkenJot syncs a local library.

**Forget token and Disconnect differ.** Forget token removes the token and its expiry date; the repo stays
set, so changes are still recorded and go up once a new token is pasted. Disconnect also removes the
repo, branch, device name and mode, so recording stops and Restore from backup works again.

**The token** lives in `localStorage` under `harkenjot_gh_token` only. It is never in `HJStore`, an
export, a URL or a log line. Pointing Settings at a new repo downloads a `-before-sync` backup first.

**A repo name differing only in case is the same repo** (`HJSyncCore.sameRepo`, v1.74.2). GitHub
resolves `owner/Library` and `owner/library` to one repo, so renaming the library repo's case on
github.com needs no change here. Before v1.74.2, `sync_meta.repo` was compared exactly, so retyping the
name in a new case counted as a new repo: a `-before-sync` backup, a forgotten sync record (a full tree
read on the next pull) and Initialize offered again. All three checks go through `sameRepo`: the pull's
reuse of `sync_meta`, `repoChanged` in Settings, and the Initialize gate. Branch names stay exact,
because git treats them as case-sensitive.

**Testing.** `HJSyncCore` uses only `getReadStatus`, `normalizeUrlKey`, `crypto.subtle` and
`TextEncoder`. A Node harness can therefore slice it out between the `/* HJSYNC-CORE-START */` and
`/* HJSYNC-CORE-END */` markers and check the following:

- a round trip from library to files to library to files is byte-identical;
- `gitBlobSha` agrees with `git hash-object`;
- the merge laws hold on randomised documents.

Keep the core free of DOM, storage and network calls so this keeps working.

The GitHub client is tested the same way in Chromium, with Playwright routing `api.github.com` to an
in-memory mock. The mock uses real git blob SHAs, flat trees, `base_tree` chaining and fast-forward-only
ref updates. That covers the paths a real repo would otherwise be needed for: an empty repo, a public
repo, the app's own repo, a second Initialize, a branch moving mid-upload, a revoked token and a
missing repo.

The Phase 4 suite drives the real UI on two devices, both in Sync with read-and-write tokens. It
covers the plan's acceptance tests T1–T12 and T14:

- **Notes:** offline edits on both devices, the same note edited twice, a delete reaching a device that
  was offline, three notes made offline surviving a restart.
- **Sources:** delete with and without Undo, speed and status changed on different devices, `copiedAt`
  kept, `ai-notes.jsonl` untouched.
- **Concurrency and failure:** both devices syncing at once, a revoked token, a 12-source delete
  waiting for confirmation.
- **Triggers:** the one-minute debounce, the sync on going to the background.
- **v1.68.1 fixes:** an edit beating a repo version stamped two days ahead (T15), and Undo the
  deletions restoring all 12 sources with nothing sent (T14a).

**Pass** means both devices end identical, `INDEX.md` is up to date in the same commits, and the
token never reaches IndexedDB or the console.

The two-device suite also covers this round's fixes:

- repeated hand edits that keep the same `updatedAt`;
- an unsent local change against an older and then a newer repo edit;
- empty and typeless files;
- GitHub unreachable while the browser reports being online, then the automatic retry;
- log collapsing;
- `INDEX.md` written by a read-and-write token and refused for a read-only one.

Pull is tested with two browser contexts (separate storage, like two devices) against the same mock,
with a read-only token that the mock refuses on every write. It covers the join, remote edits
(status, delete, note edit and delete, an agent-added source, `ai-notes.jsonl`), the open-source
guard, a no-change pull (two requests), an unreadable file, a newer schema, offline then back online,
pull on open, and no calls at all with the mode Off.

### A paste is not always a link

**`new URL()` does not reject a non-URL, so never use it as one.** A page title
pasted in place of its link — "Harness design for long-running application
development \ Anthropic", the shape Anthropic's own `<title>` takes — went
straight into `new URL('https://' + it)`, and **Chromium percent-encoded the
spaces into the host** rather than failing: hostname
`harness%20design%20for%20long-running%20application%20development%20`, with the
backslash read as `/` and the rest as the path. (Node's parser *does* reject it,
so a quick check off-browser will mislead you here.) Every tier then fetched that
in earnest. One paste cost ~40 s of proxies, archives and Jina all answering
nothing, a junk host recorded by `netHints.recordProxyDead` so the *next* article
from any host paid a head start it hadn't earned, and a permanent entry in
Unloaded links whose Retry could only ever fail the same way.

`looksLikeUrl` and `extractUrlFromInput` (top level, beside `stripUrlFragment`)
resolve the input once, before any network work. `fetchArticleFromUrl` and
`loadMedia` are the two gates; each stands down with a toast naming what to do
instead, and `recordFailedLink` states the same invariant where the list is
written, so the panel only ever holds links a later retry could load.

Three rules the helpers follow:

- **A scheme-less host needs a lettered TLD.** The pipeline prefixes `https://`
  itself and people type bare hosts, so `anthropic.com/x` has to pass — but that
  is also the only thing separating it from `Anthropic`. Loopback and IP literals
  are spelled out as their own case, since their last label is numeric.
- **Inside prose, require `http(s)://` or `www.`.** Guessing bare hosts out of a
  sentence reads "etc.Then" as a hostname. This is what rescues the common paste —
  a title with the link on the next line, a share-sheet blurb — instead of
  rejecting it.
- **A trailing `)` may belong to the URL.** Wikipedia's `_(disambiguation)` ends
  in one, so only a closer with no opener to match is trimmed off the end.

Canonicalisation moved *inside* `fetchArticleFromUrl` for the same reason: run
`stripUrlFragment` on the whole paste first and a `#` earlier in the text takes
the link away with it. Extract, then canonicalise, then write the resolved link
back into the box so the failure record, the saved source and a later retry all
work from one string.

**A label and a body want different things, so the reader splits on length.**
Standing down from a non-link first opened the manual-paste textarea, which is
wrong for the case that actually happens: a pasted *title* means the fix is to
paste the right link, and a textarea unfolding underneath is one more thing to
dismiss on the way to doing that. Under 400 characters the toast therefore says
only "paste the page's URL" and nothing opens. Past 400 it is the article itself
pasted into the wrong field — no headline runs that long — and the box opens with
the text already moved into it, with the URL field cleared so
`handleManualSubmit` cannot take the whole body as the source's title.

That field is still where a source gets *named*: with the box open, a title typed
there beats "Pasted Content", and `handleManualSubmit` keeps it as the title while
refusing to store it as the `url`, where it would give the source an identity no
other copy of the article can match.

### Network Fetch Conventions

**There is one proxy roster: `CORS_PROXIES`.** It used to be copy-pasted into six
separate lists, which is how `corsproxy.io` stayed wired into every fetch path
long after its free tier went localhost-only — two of the article chain's four
racers were dead weight, and the chain had been running at half strength against
every publisher. Retire or add a proxy in that one array and every caller
follows; never re-inline a list. An entry owns how its own target URL is encoded
(`test.cors.workers.dev` reads everything after `?` raw, so encoding it breaks
it), and `corsProxyExtract` — not the caller's position in the array — is what
unwraps an enveloping proxy. The Spotify scraper used to unwrap allorigins's JSON
by testing "am I the last proxy?", which quietly broke the moment the roster grew
a new tail.

Every outbound fetch in the article/podcast pipelines must be bounded: use the
shared top-level `fetchWithTimeout(url, ms, options)` (default 8 s; supports an
external `options.signal` for race cancellation) — never a bare `fetch()`.
Multi-proxy attempts go through `raceStaggered(taskFns, {staggerMs})`, which
starts task N after N×stagger (2–2.5 s), lets the first non-null result win, and
aborts the losers — polite to free CORS proxies while bounding worst-case
latency. `netHints` (persisted under the `net_hints` key) remembers the
last-working proxy per host so it is tried first next time.

**8 s is the right timeout for a publisher's own origin, not for every route.**
`fetchHtmlViaProxies(url, { timeoutMs })` takes a per-call bound, and the slow
routes pass a longer one. archive.today renders its captures with a real browser
and habitually takes 10–20 s through a proxy; at the default every archive
attempt was aborted mid-flight, so the tier with the *best* odds on a walled
publisher reported nothing while the snapshot sat there the whole time. The
WordPress REST API is the same story in reverse — a WAF'd origin serving a full
article's JSON (100–200 KB). Both now get 15 s. The article chain's stagger is
2 s rather than 2.5 s so five racers cost about what four did. In `fetchContent`'s
article fallbacks, Wayback/AMP/WordPress/Jina run concurrently but are awaited
in preference order; Jina is only started after tier-1 extraction fails (its
keyless tier is rate-limited), except on the head-start hosts below.

**archive.org being unreachable is not the same as there being no snapshot.**
Both the availability API and the snapshot fetch can die as a bare
`Failed to fetch` — no CORS headers, or the browser cannot reach archive.org at
all — and from inside the pipeline that is indistinguishable from "never
captured". So snapshot discovery asks two independent hosts, and if the direct
snapshot fetch still fails the tier spends **one** proxied attempt (at the known
timestamp, or at the `/web/2/` redirect form when discovery itself was
unreachable). Direct-first is still the point of the tier: archive.org survives
the WAF that blocks the proxies, so the proxy is the recovery path, never the
default.

**A bot wall is not an article.** WAF challenge pages (PerimeterX, Cloudflare,
"access denied" shells) come back as HTTP 200 with enough boilerplate to clear
a length gate, so accepting one saves the wall as the article body *and* skips
every fallback. `looksLikeBlockedPage()` gates every extraction result:
`BLOCKED_PAGE_HARD` phrases never appear in real prose and reject outright,
while `BLOCKED_PAGE_SOFT` ones (a security column may genuinely discuss
CAPTCHAs) only count against documents under 1500 chars. Extraction results
thinner than `THIN_ARTICLE_CHARS` (900) do not end the search either — the
fallback tiers still run and the longest result wins, which is what catches
paywall stubs and consent shells.

Hosts in `BOT_WALLED_HOSTS` (currently `forbes.com`) start Wayback,
archive.today and Jina *before* the proxy chain rather than after it. The chain
still runs — a proxy that slips past the wall yields the best copy of the
article — but its latency no longer stacks on top of the routes that work.
That list is the hardcoded half; the other half is **learned**. When the chain
returns no article for a host, `netHints.recordProxyDead()` remembers it, and
the next article from that publisher gets the same head start instead of paying
the chain's ~15 s to lose again. A later tier-1 success clears the hint, and it
expires after a week regardless, so a temporary block doesn't stick.

**A head start is only worth having if the winner is allowed to finish first**
(v1.75.0). Until then the head-started routes ran beside the chain, but the load
still awaited the chain's full ~12 s before looking at them — on exactly the hosts
where it was expected to lose. Now whichever route brings back article-sized text
first ends the wait (`firstArticleSized`). A fallback that wins still gives the
page `CHAIN_GRACE_MS` (2 s) to land, because the page's DOM extraction is the
cleaner copy (Jina's markdown keeps the site footer); after that the chain is
aborted through `pageCtrl`, and an aborted chain leaves the proxy-dead hint alone.

`READER_RACE_HOSTS` (`anthropic.com`, `claude.com`) start **only Jina** beside the
chain. Those hosts are not walled, and the page normally wins, but their 150–300 KB
App Router pages sit behind Cloudflare, and a chain that came back empty cost
~12 s before the walk began and ~30 s in all. One Jina request per load is well
inside its keyless limit.

Measured in Chromium with every route mocked at fixed delays (not against the live
services, which this repo's sessions cannot reach): proxies dead on Anthropic went
from 32.5 s to 7 s, Forbes from 24 s to 7 s; with working proxies nothing changed
(3.1 s both ways).

**A short post is not a truncated one.** `THIN_ARTICLE_CHARS` exists to catch
paywall stubs, but company newsrooms routinely publish complete 400–900 char
announcements. Those used to pay for every fallback tier — and because no tier
can return more text than the article contains, nothing ever cleared the
threshold, so the walk awaited *all five* (Jina's 25 s included) before settling
for the tier-1 text it already had. `looksCompleteArticle()` judges shape rather
than length: at least 400 chars, four finished sentences, ending on terminal
punctuation, and no truncation/paywall marker (`TRUNCATION_MARKERS`). A post
that passes is banked immediately and skips the fallbacks entirely.

Once *any* result is in hand the rest of the walk is a hunt for a better one, so
it runs under an 8 s grace window rather than the sum of the remaining tiers'
timeouts. Results also count **out of order** (v1.75.0): preference order says
which result to keep, not that a later tier's article should sit unread while an
earlier tier runs out its timeout. Once any tier has article-sized text, the tiers
ahead of it get `PREFERENCE_GRACE_MS` (3 s), and then the walk takes what has
landed, in preference order. With nothing in hand there is no grace — the alternative to waiting is
a manual paste, so the walk runs to the end. `tryArchiveToday` races `archive.ph`
and `archive.is` through `raceStaggered` (both are front doors onto the same
archive) instead of trying them serially, where a dead first mirror cost a whole
proxy chain before the second one started.

**The article is not always in the DOM.** `extractArticleContent` reads two
Next.js shapes, and they are not interchangeable. Pages Router sites (Forbes)
carry a single `script#__NEXT_DATA__` JSON blob. **App Router** sites (Next 13+,
including `anthropic.com` and `claude.com`) have no such blob — the server
streams the React tree as an RSC flight payload chunked across
`self.__next_f.push([1,"…"])` calls, so the article text sits in `<script>`
elements that the cleanup pass deletes before any DOM strategy sees them. The
chunk sources are therefore stashed *before* removal and decoded in Strategy D2:
concatenate the chunks, `JSON.parse` each to unescape, split the payload into
`<hex id>:<json>` rows, and walk each row for React elements (`["$", tag, key,
props]`) whose tag is block-level prose. Layout wrappers and client-component
references (tags like `"$L5"`) never match, which keeps nav and footer markup out
without a furniture heuristic; identical blocks are deduped because the shell and
the streamed segment often carry the same tree.

Decoding is **deliberately gated on a thin (<900 char) DOM result**. Where the
DOM strategies worked they have already isolated the article, whereas the flight
payload is the *whole page* — letting it compete on length would trade a clean
extraction for one with the footer welded on. Do not remove that gate to "catch
more"; it is what keeps the decoder from regressing every App Router site.

**In the flight format, only `props.children` is text.** A React element is
`["$", tag, key, props]`, so walking that array as if it were a list of children
splices the tag name *and every prop value* into the middle of the sentence — a
paragraph with one inline link came out as "…the a/engineeringengineering
team…", which is what these pages are full of. Three more rules the format
imposes, each of which silently dropped or corrupted prose before:

- **A string starting with `$` is a marker, never text.** `"$L8"`/`"$8"` point at
  another row, `"$undefined"` and `"$Sreact.suspense"` are sentinels, and a
  literal leading `$` is escaped by **doubling** it — so `"$$4.2M"` is the text
  `"$4.2M"`, and blanket-dropping every `"$…"` string lost whole paragraphs that
  opened on a dollar amount.
- **Streamed prose is a reference, not inline.** A `<p>` whose `children` is
  `"$L7"` has its text in row 7, so the rows are kept by id and references are
  followed (guarded against cycles). Without that the paragraph decodes empty.
- **A `T` row is raw text, not JSON**, prefixed with its length in UTF-8
  **bytes** — and that text may contain newlines. It has to be measured by
  encoded width rather than split on `\n`, or the row swallows every row after
  it. This is why the payload is walked with a cursor instead of
  `payload.split('\n')`.

The article's own `<h1>` is short and has no terminal punctuation, so the
leading-furniture trim treated it exactly like a nav label and opened the
article mid-story. The trim now backs up to the last `<h1>` ahead of the first
prose block — a menu label is never an `h1`, so this costs nothing.

**A fragment is not part of the URL for anything downstream.** Shared links
routinely point at a section (METR's study link ends in `#motivation`). No server
ever receives the fragment, but it travels into every route that treats the URL
as *data*: `archive.org/wayback/available` and archive.today both index
fragment-free URLs and report **no snapshot** for one carrying `#motivation`, so
two fallback tiers were lost before they started, and the saved source never
matched the same article linked without it. `fetchArticleFromUrl` resolves the
input to a link and then `stripUrlFragment`s it once up front — in that order, or
a `#` earlier in a paste takes the link with it (see **A paste is not always a
link**) — so every tier, and the saved source, works from one string. The reader
renders extracted plain text with no anchors to jump to, so nothing wants the
fragment back.

**A list item is a paragraph** (v1.76.1). `extractArticleContent`'s first and best strategy collects
prose blocks, and it used to collect only `<p>`. Nested bullets are usually written as bare
`<li>text</li>` even when the top level is wrapped in `<p>`, so every sub-bullet was dropped — on
LessWrong, whose `htmlBody` is exactly that shape, and on any other site. `extractParagraphs` now takes
`p, li` in document order; an item's own text excludes its nested lists and paragraphs (they are
collected in their own right), and each item ends on a full stop the way `markdownToReadableText`'s
blocks do, or `splitIntoSentences` welds it onto the next. A short item that is nothing but a link is
skipped as a share button or related rail.

Rendered-markdown wrappers (`.prose` from Tailwind Typography, `.post-body`,
`.markdown-body`, `[itemprop="articleBody"]`) sit in the content-selector list
ahead of `article`/`main`. A framework or static-site blog (METR's among them)
has no CMS class to match on; the typography wrapper is the one element that is
the article and none of the chrome around it.

**Page furniture is not the article.** Jina returns the whole rendered page as
markdown, and an archive capture carries the publisher's masthead (plus, without
`id_`, Wayback's own toolbar). Unwrapping links and collapsing whitespace in one
pass welds all of it onto the front of the story as a preamble of stray link
text. `tryJinaReader` therefore classifies markdown **line by line** before
collapsing — link-dense lines, and short lines without sentence punctuation, are
furniture — and starts the article at the first line that isn't; it keeps the
untrimmed text if the trim would leave under 300 chars. `extractArticleContent`
does the DOM-side equivalent, removing elements with 5+ links where 70%+ of the
text sits inside them and no real paragraph does.

**A custom domain hides which stack it is.** Substack serves `<origin>/api/v1/posts/<slug>`
with clean `body_html`, and the early path spends the full proxy chain on it for
hosts already known to be Substack — `SUBSTACK_SEED_HOSTS` plus whatever
`netHints.recordSubstackHost` has learned. Seeds are checked *alongside* the
stored list, never used as its default: seeding only on first load meant a host
added to the code later never reached anyone who already had a `net_hints`
record. An unrecognised `/p/<slug>` host gets a two-proxy probe instead of the
chain, and if that misses, `looksLikeSubstack()` reads the fetched page markup —
`substackcdn.com`, `window._preloads`, `available-content` — and retries the API
as a fallback tier, so a new custom domain works without a code change. An API
body under `THIN_ARTICLE_CHARS` is a subscriber preview: it is kept as a floor
for the pipeline, never banked and returned.

**The API is preferred, not waited for** (v1.75.0, `fetchSubstackApi`). Three
changes keep a slow route from adding its time to a fast one:

- **A direct fetch races the proxies.** If the browser may read the reply, it
  skips the proxies entirely; if CORS refuses it, it costs one quick request.
  Whether Substack sends `Access-Control-Allow-Origin` was not verifiable from
  this repo's sessions, so the trace line `Substack API direct → … succeeded` /
  `refused` is how to find out.
- **The page fetch runs alongside the API**, after a `SUBSTACK_PAGE_HEAD_START_MS`
  (2.5 s) head start on a known Substack and at once on an unknown `/p/` host.
  It used to queue behind the API, so a non-Substack blog with a `/p/` path paid
  for the probe first.
- **Once the page has an article, the API gets `SUBSTACK_API_GRACE_MS` (2 s)**
  and is then aborted. A dead API used to run out the whole chain (~12 s) while
  the finished page waited.

`startPageFetch` is the one place the page is fetched, so whichever path starts it
first, the main path reuses that request rather than issuing a second.

The fallback order is Substack API → Wayback → archive.today → AMP → WordPress → Jina. The two
archive routes lead because a WAF blocks the *publisher's* origin, not the
archive's, so a snapshot is the likeliest thing to survive. When every route
fails on a bot-walled host the toast names the host rather than claiming the
content could not be extracted — nothing was ever fetched to extract.

**A sandboxed iframe is the app's escape hatch from both CORS and the WAF**, and it
now carries two routes. `runInNullOriginFrame(body, ms)` is the shared plumbing —
it builds an `<iframe sandbox="allow-scripts">`, runs `body` inside it, resolves
with the one string that frame posts back under a random token, and always removes
the frame. `fetchViaNullOriginFrame` and `fetchJsonpViaNullOriginFrame` are the two
snippets it runs.

**JSONP is the route that beats a publisher which walls datacenter IPs.** HPCwire
answered every CORS proxy with a challenge page or a timeout, and answered a direct
fetch with a bare `Failed to fetch` (no `Access-Control-Allow-Origin` at all). A
`<script src>` is subject to neither: not to CORS, and not to the WAF, because the
request leaves the *reader's own browser* — their IP, their real user-agent.
WordPress core has served `?_jsonp=<callback>` since the REST API shipped and
`rest_jsonp_enabled` defaults to true, so this is a general route on any WP
publisher, not a per-site hack.

Two rules it imposes:

- **It runs the publisher's JavaScript, so it runs in the same opaque-origin
  sandbox.** No `allow-same-origin` means that script cannot reach this page's DOM,
  `localStorage`, or IndexedDB. Verified in Chromium against a deliberately hostile
  JSONP body: parent DOM read *and* write blocked, storage blocked, `origin` is
  `null`, notes untouched. **Never "simplify" this by appending the script tag to
  the main document** — that hands a publisher script this app's origin.
- **A reply is not a post.** A 404, a disabled route or any REST error comes back
  through the same callback, so the caller accepts only a non-empty array and
  otherwise falls through to the remaining tiers. A site with JSONP *disabled*
  returns plain JSON, which parses as a harmless expression and simply never calls
  back — that resolves null on the timeout.

**An empty array is not a missing API — it is usually the wrong root.**
`<origin>/wp-json/wp/v2/posts?slug=…` is only correct for a single-site install.
HPCwire is a subdirectory **multisite**: the article at
`hpcwire.com/aiwire/2026/07/10/<slug>/` belongs to the *aiwire* site, whose REST
API lives at `hpcwire.com/aiwire/wp-json/…`. The origin's own API is alive,
reachable, and answers `[]` for that slug — which is why the tier looked like it
worked while returning nothing, and why `[]` must never be read as "no WordPress
here".

`wpRestRoots(u)` derives the candidates: in a WP date permalink everything before
the `/YYYY/MM/DD/` block is the site root, so each path prefix is a candidate,
longest first (the subsite is the more specific answer), origin last. The walk is
capped at three prefixes — every candidate costs a request. All candidates are
asked **at once**, not in sequence, because a serial walk pays a timeout per miss.

A root that replies at all — `[]` included — is recorded as `liveRoot`, and that
is where the next two things look:

- **A live API with no matching post usually means a custom post type.** News
  sites routinely file syndicated or sponsored sections under one, and
  `wp/v2/posts` never returns those. `wp/v2/search?subtype=any` spans every public
  type; match its results on **path**, not the whole URL (the permalink it returns
  can differ in scheme, `www`, or trailing slash), then fetch
  `wp/v2/<subtype>/<id>`.
- **A single-post endpoint returns an object, a collection returns an array.**
  Both reach the same parsing, so unwrap by shape (`postIn`) rather than assuming
  an array.

Verified in Chromium against a server reproducing the HPCwire shape — no CORS
headers anywhere, origin API alive but empty, the post only under the subsite —
and against a custom-post-type variant reachable only through `wp/v2/search`.

**ForumMagnum is the other user of the same frame.** ForumMagnum (LessWrong / Alignment Forum / EA Forum) sends
`Access-Control-Allow-Origin` on `/graphql` only to its crosspost partner and to
the opaque origin `"null"` — a deliberate, documented allowance for its
customizable home page, which runs user code in a `srcdoc` frame. So a plain
cross-origin fetch from this app is refused, while the identical fetch from an
`<iframe sandbox="allow-scripts">` (no `allow-same-origin`, or the origin stops
being opaque) is allowed. `fetchViaNullOriginFrame` builds that frame, fetches
inside it, `postMessage`s the body back under a random token, and always removes
the frame. Verified end-to-end in Chromium against a server replicating those
CORS rules.

The second half of the win is the network path: the request leaves the reader's
own browser, so the WAF that hands every CORS proxy a challenge page never sees a
datacenter IP.

`parseForumMagnumUrl` pulls the post id out of `/posts/<id>/<slug>` or
`/s/<seq>/p/<id>`, and the tiers are: null-origin-frame GraphQL, then a race
between the same query as a proxied `?query=` GET and the **GreaterWrong** mirror
(GraphQL starts 3 s ahead — its result is cleaner). Alignment Forum posts are
mirrored from LessWrong under the same id and AF's own endpoint doesn't reliably
return `htmlBody`, so AF URLs ask lesswrong.com first. GreaterWrong HTML is
*sliced* at `.body-text.post-body` (falling back to `main.post`) before extraction
— its comment tree lives outside `<main>` in `#comments`, and the title has to be
read off `h1.post-title` because the sliced fragment carries no title metadata.

**Say what came back, not just that it was wrong.** `fetchHtmlViaProxies` reports
"succeeded" for any body over 100 chars, so a WAF challenge page served at HTTP 200
reaches the caller looking exactly like a real payload. The WordPress tier used to
log a bare `returned non-JSON` and discard it — which is indistinguishable, in a
saved trace, from a transport failure, and cost a whole debugging round. It now logs
the length and the first 140 characters, and runs `tryExtractArticle` over the body
in case the origin handed back the article as a page (a bot wall is rejected there
anyway). Any new tier that rejects a body it did fetch should name what it saw.

Two more places used to drop a response without a line, and both hid HPCwire's
failures (v1.71.2):

- **`tryExtractArticle(html, label)`** logs a fetched body that yields under 100
  chars of text: the route, the HTML size, and the page's title. HPCwire's page and
  AMP fetches "succeeded" at 6 KB and then vanished; the title is what says whether
  that was a JS shell or a challenge page. Pass a label from any call site that
  fetched the HTML itself; the call sites that wrap API HTML pass none, since their
  callers already log the miss.
- **`fetchJsonpViaNullOriginFrame(buildUrl, ms, label)`** logs a miss as one of three
  outcomes: the script was **refused** (a 4xx/5xx, *or* an HTML bot check, which
  Chrome will not run as a script, so it fires `onerror`), it **loaded but never
  called back** (JSONP disabled, so plain JSON came back), or **no reply** before the
  timeout (a WAF holding the request). `onload` fires after the script has run, so a
  real callback always posts first and wins.

**Route the proxied GraphQL call through `fetchHtmlViaProxies`, never a bare
`fetch` loop.** A proxy will forward a compressed body without the matching
`Content-Encoding` header, so `response.text()` hands back binary and `JSON.parse`
then fails on every proxy in turn — indistinguishable from the site being down.
That is what the shared fetcher's `decodeBody` exists for, and skipping it is what
made this path look like it worked while returning nothing.

**A GitHub repo link is a README, and GitHub gives away the markdown source.**
`raw.githubusercontent.com` answers `Access-Control-Allow-Origin: *`, so the
reader fetches the README's own markdown with no proxy in the path and no page
chrome to unweld afterwards — the rendered repo page is a file tree, a commit bar
and a sidebar wrapped around the same text. The one thing raw can't do is *find*
the README: the ref and filename have to be supplied. **`HEAD` resolves to the
default branch**, which is what removes the main-vs-master guess, and `README.md`
covers all but a handful of repos, so the common case is one request. The other
spellings (`readme.md`, `README.rst`, extensionless, …) go out together on a miss
rather than in series, because they are cheap CDN 404s.

`api.github.com/repos/<owner>/<repo>/readme` is the authority on the rest — any
casing, a README in a subdirectory — and is **second, not first**, because
unauthenticated calls are capped at 60/hour per IP, which a reader tab can burn
through in an afternoon. `Accept: application/vnd.github.raw` asks for the file
rather than the base64 envelope, but both shapes are handled, and `atob` yields
bytes so the UTF-8 decode is not optional (a README is full of emoji).

There is deliberately **no proxied tier**: a proxy adds nothing to a route that is
already CORS-open. When both fail the route stands down and the standard pipeline
fetches the repo page, where `.markdown-body` — already in the content-selector
list, because it is GitHub's own class — is the rendered README.

`parseGitHubUrl` only claims links that have a doc behind them: the bare repo
(including `?tab=readme-ov-file`), `/tree/<ref>/<dir>`, `/blob/<ref>/<doc>` and
`raw.githubusercontent.com`. Issues, pull requests, releases, Actions and `/blob/`
pointing at source code return null and never touch GitHub — reading a `.js` file
aloud serves nobody. A ref carrying a slash (a `feature/*` branch) can't be told
from ref + path without asking the API, so the first segment is taken as the ref.

**`markdownToReadableText` is not a renderer.** It leaves text a TTS voice can
speak and `splitIntoSentences` can index, and two rules shape all of it:

- **Every block ends on terminal punctuation.** `splitIntoSentences` matches
  `[^.!?]+[.!?]+`, so a trailing run with no full stop is *dropped outright* —
  which silently lost the last list item of every README — and an unterminated
  heading welds onto the paragraph below it. Adding the stop also makes each
  heading and list item its own unit, which is what the reader lands on and what
  TTS pauses at.
- **Anything whose value is visual rather than spoken goes.** Badge images (their
  alt text is "build passing"), fenced code blocks, emoji shortcodes and nav rows
  of pipe-separated links. A bare URL keeps **only its host**: the reader renders
  no anchors to follow, but deleting the URL outright breaks the sentence it sat
  in ("See for a list of forums").

**A line break is not a block break** (v1.75.1). Docs in a repo are often
hard-wrapped at 80 columns, so a sentence routinely continues on the next line.
Lines are joined with a space until something markdown counts as a block
boundary: a blank line, a heading, a fence, a rule, a table, a quote under a list
item, or the next list item. List items used to end on their first line, so every
wrap inside one got a full stop ("cites PubChem. (pubchem…"). An open item is held
by `inItem`, which also stops a `---` after an item being read as a setext
underline (it is a rule there). Checked by `tests/markdown-text.test.mjs`.

Four things the format imposes, each of which corrupted prose before:

- **A task-list checkbox needs the space after it checked.** `- [X](https://…)`
  is a link, not a ticked box; matching `\[[ xX]\]` without the lookahead ate the
  link text and left a stray `(`.
- **Escapes come off first.** Leave them and the emphasis rules strip the
  asterisks out of `\*literal\*` and leave the backslashes behind.
- **Outer pipes are optional in GFM**, so the `|---|:-:|` alignment row is the only
  reliable mark of a table — which makes it the thing that also rescues the header
  line still sitting unflushed above it.
- **Reference links count as links.** Nav-row detection counts closing brackets,
  not `](`, because Rust's README heads with a row built entirely out of
  `[Learn] | [Docs]` shortcut refs.

Indented (4-space) code blocks are deliberately **left as text**: telling one from
a list item's own nested content needs a real parser, and guessing wrong drops
real prose. Entities are decoded with the browser's own table via a `textarea`
(its content is RCDATA, so nothing inside is ever parsed into an element) rather
than a hand-maintained map — `&middot;` between badges and `&amp;` in a title are
routine.


## Making Changes

### Adding a New Feature

1. Identify which component section in `HarkenJot.html` to modify
2. Follow existing patterns — functional components, hooks, inline styles via CSS variables
3. Keep everything in the single file (no external modules)
4. Test in Chrome/Edge (primary targets) and verify in Firefox/Safari

### Common Modification Areas

- **UI/Theme**: CSS variables in `:root` (around line 360)
- **Icons**: `Icons` object (line 2724)
- **"explain" lookup**: `detectAskTrigger`/`lookupTerm` utilities (line 2781) plus `handleAskQuery` in both `ReaderView` and `MediaView`
- **Persistence**: `HJStore` IndexedDB module (line 3570)
- **Reader functionality (incl. X.com posts/Articles)**: `ReaderView` (line 7210)
- **GitHub READMEs**: `parseGitHubUrl` / `markdownToReadableText` (line 5089) plus the Strategy 0 block in `fetchArticleFromUrl`
- **Media/podcast/X.com/local-audio functionality**: `MediaView` (line 10669)
- **Gemini Notebook linking**: `NotebookLMModal` (line 6701); URL validation via `NOTEBOOK_URL_RE` (line 3475)
- **Local audio playback**: `isFragmentedMp4` / `processLocalAudioFile` / `localAudioSessionFiles` in and above `MediaView` (see **Local audio files**)
- **Logged (copiedAt)**: `logSources` / `unlogSource` in `App`, the log offer and filter groups in `LibraryView`, the `copiedAt` lines in `LIBRARY_REPO_README`
- **Copy format**: `formatSourceForCopy` / `formatNoteForCopy` / `formatSourceHeader` (top level, between the `HJCOPY` markers); checked by `tests/copy-format.test.mjs`
- **Library toolbar, copy selection, Unloaded links panel**: `LibraryView` (line 14696); backup and restore live in `SettingsView` (`backupNow`, `restoreFromBackup`), and the export itself is `downloadLibraryBackup` (line 4946)
- **Settings page**: `SettingsView` (line 14368)
- **Home screen widget**: `buildWidgetList` / `HJWidgetSend` (above `HJBlobCache`), `WidgetSendCard` (above `SettingsView`), `HJPlayed` and `useWidgetUpdates` beside them, and the effect that sets `HJWidgetSend.nudge` in `App`
- **Theme / dark mode**: the `<head>` theme script, the `:root[data-theme="dark"]` CSS block, and `readThemePref`/`applyTheme` above `App`
- **GitHub sync**: `HJSyncCore` formats and merges (line 3796), `HJSync` settings, change recorder and GitHub client (line 4111), pull (line 4463), the agent README `LIBRARY_REPO_README` (line 4887), and in App the `HJSync.record*` calls in the persist effects plus `applyPulled` / `runSync`
- **Failed-link capture**: `recordFailedLink`/`dropFailedLink` in `App`, `linkTrace` + `formatFailedLinkReport` at top level, and the `failed(…)`/`failedLoad(…)` helpers inside `fetchArticleFromUrl` and `MediaView`
- **What counts as a link**: `looksLikeUrl`/`extractUrlFromInput` (line 2838) plus the gates at the top of `fetchArticleFromUrl` and `loadMedia`
- **Notes panel**: `NoteSidebar` (line 15166)
- **Reader voice / TTS voice choice**: `applyVoice`/`resolveVoice`/`useVoices`/`getBestVoice` and `VoiceModal` (above `ReaderView`)
- **App-level state/routing**: `App` (line 5818)

### Version

The current version is shown in the app header. Update it in the `App` component's JSX. **Always increment the version number with every change** using semantic versioning (`MAJOR.MINOR.PATCH`):

- **Patch** (`1.8.x` → `1.8.x+1`) — Small changes and bug fixes
- **Minor** (`1.x.1` → `1.x+1.0`) — New features or functional enhancements
- **Major** (`x.1.1` → `x+1.0.0`) — Only when explicitly requested by the user, or Claude may suggest a major bump for approval when a large portion of the codebase is affected

## Git Conventions

- Branches follow the pattern `claude/<description>-<id>`
- Commit messages are concise and describe the "why" (e.g., "Fix podcast audio missing wake lock on play/pause/end")
- **PR titles MUST ALWAYS include the new version number** as a prefix (e.g., "v1.8.7 — Fix podcast loading"). Never omit the version — every PR title starts with `vX.Y.Z — `
- PRs are merged via GitHub merge commits
- **CRITICAL: After EVERY `git push`, you MUST provide the GitHub PR URL.** This is non-negotiable. Always include the link in your response immediately after pushing:
  - PR creation link: `https://github.com/jarretmorton/HarkenJot/pull/new/<branch-name>`
  - If a PR already exists: `https://github.com/jarretmorton/HarkenJot/pull/<pr-number>`
- **MANDATORY post-push sequence — do these in order, every time, no exceptions:**
  1. **Check the state of any existing PR for the branch FIRST**, before doing anything else with PRs. Use `pull_request_read` (or `gh pr view`) to read the `state` and `merged` fields. Do NOT skip this step even if you opened the PR earlier in the same session — it may have been merged between your last action and now.
  2. **If the most recent PR for the branch is `closed` or `merged`:** open a NEW PR for the unmerged commits with `create_pull_request` (or `gh pr create`). Do NOT update or link the closed PR — its link is not executable.
  3. **If the most recent PR is `open`:** update its title/body with `update_pull_request` (or `gh pr edit`) so the in-app "Update PR" button reflects the latest pushed changes.
  4. **Only link a PR whose state you just verified as `open`.** A merged or closed PR link is "not executable" — the user cannot act on it from mobile, and forcing them to ask for a fresh link is a hard failure of this workflow.
- After every push, the PR link in your response MUST be to a currently-open PR. If you cannot produce one (e.g. the create call failed), say so explicitly rather than linking a stale PR.

## Deployment

Upload `HarkenJot.html` to any static file host (GitHub Pages, Netlify, Vercel, S3, or any web server). HTTPS is recommended for full browser API support (microphone, Media Session).

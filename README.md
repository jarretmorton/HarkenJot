# HarkenJot

<img width="120" height="120" alt="HarkenJot icon" src="apple-touch-icon.png"/>

**Take notes while you listen**

**[Open HarkenJot →](https://jarretmorton.github.io/HarkenJot/HarkenJot.html)** It runs in your browser, with nothing to install or sign up for.

HarkenJot is a web app for taking notes on audio, video and text as you go. Record or type a note and it stays linked to the moment you made it. It works entirely in the browser, with no server behind it.

## Features

- **Voice Notes** — Record voice notes with automatic speech-to-text via Web Speech API (primary) or Whisper AI (offline fallback)
- **Voice-Triggered Lookup** — Start a voice note with "explain \<term\>" to look it up on Wiktionary/Wikipedia; the answer is saved as a Q&A note at your current position and read aloud before playback resumes
- **Multiple Content Types** — Load articles, PDFs, Word documents, GitHub READMEs, YouTube videos, podcasts, X.com/Twitter videos, X.com posts/articles, and local audio files in a single interface
- **Gemini Notebook Integration** (formerly NotebookLM) — Play Gemini Notebook podcast exports as local audio, link them back to their notebook URL, and jump to Gemini Notebook from any article
- **Text-to-Speech Reader** — Have articles and PDFs read aloud with sentence highlighting, speed control, a choice of voice (or accent, on Android), and auto-scroll
- **Timestamped Notes** — Notes are linked to playback position (media) or sentence position (text), so you can jump back to context
- **Library Management** — Browse, search and filter your sources, and copy the ones you pick — with their notes — as a Markdown list with clickable links, ready to paste into a notes file. Mark what you've copied to your tracker as **Logged**, and filter for what isn't logged yet. The notes panel copies the open source with all its notes in the same format
- **Links to a Source** — `HarkenJot.html#source=<id>` opens that source from your library, for home-screen widgets and shortcuts. The id is the source's folder name in the sync repo. `HarkenJot.html#settings` opens Settings
- **Unloaded Links** — A link that fails to load is kept instead of lost. The library lists it with where the load gave up and a copyable report of the attempt, plus one-tap retry — worth trying, since most of these failures are free proxies and archives being temporarily unavailable rather than anything permanent
- **Car Mode** — Simplified, large-button interface for hands-free use while driving, with Volume Up / Down buttons that trim the app's volume below the phone's media volume
- **Home Screen Widget** — On Android, Settings can hand your unfinished sources to the DroidWidgets app on the same phone, with nothing sent online
- **Light and Dark Themes** — Light, Dark, or follow the system, chosen per device in Settings
- **Local-First** — All data stored locally in the browser (IndexedDB, with a localStorage fallback); no account or server needed
- **Optional GitHub Sync** — Keep the library in a private GitHub repo shared by your phone and desktop. Notes merge by note, deletes stick, edits made offline go up when you're back online, and agents can read the repo and add sources to it. Off unless you turn it on
- **Single-File Deployment** — The entire application is one HTML file (plus an optional manifest and home-screen icons)
- **Add to Home Screen** — Installs to your phone's home screen as an app: its own icon, full screen without browser bars, held in portrait

| Library | Reader | Notes |
|:---:|:---:|:---:|
| <img src="docs/screenshots/library.png" width="240" alt="Library tab: sources grouped by date, each with read status, note count and type, and a Logged mark on one copied to the tracker"> | <img src="docs/screenshots/reader.png" width="240" alt="Reader tab: an article with the current sentence highlighted, the sentences that carry notes underlined, and voice, type and text-to-speech controls"> | <img src="docs/screenshots/notes.png" width="240" alt="Notes panel: four notes on the open article, each tagged with its sentence number and quote, including an explain lookup and a captured sentence"> |
| **Player** | **Car mode** | **Dark theme** |
| <img src="docs/screenshots/player.png" width="240" alt="Player tab: a podcast episode with its cover art, skip and play controls, and voice and type note buttons"> | <img src="docs/screenshots/car.png" width="240" alt="Car mode: large Volume Up, Voice, Volume Down and exit buttons under oversized playback controls"> | <img src="docs/screenshots/library-dark.png" width="240" alt="Library tab in the dark theme"> |

<sub>Screenshots use sample content.</sub>

## How it works

HarkenJot has three main views, plus a **Notes** tab that opens the notes panel for whatever is loaded:

| Tab | Purpose |
|-----|---------|
| **Reader** | Load articles, X.com posts/Articles or GitHub READMEs (via URL), PDFs or Word files, or paste text. Read along or use text-to-speech. Take voice or text notes anchored to your reading position. |
| **Player** | Play YouTube videos, podcasts (via a Spotify or Apple Podcasts episode link, RSS or an audio URL, including Substack podcast feeds), X.com/Twitter videos, or local audio files (e.g. Gemini Notebook podcast exports). Take voice or text notes anchored to the playback timestamp. |
| **Library** | Browse all saved sources and notes. Search, filter by read status or logged, pick sources to copy with their notes and log them, and sync. |

The **gear** in the header opens **Settings**: appearance (light, dark or system), library backup and restore, and GitHub sync.

## Add to your Home Screen

- **iPhone or iPad (Safari):** Share → **Add to Home Screen**
- **Android (Chrome or Edge):** ⋮ → **Add to Home screen**, or **Install app**

On Android the installed app opens full screen, without the browser's address
bar, and stays in portrait however the phone is held. After an update to the
manifest, Chrome can take a day or so to pick it up; removing the app from the
home screen and adding it again applies it at once.

## GitHub sync (optional)

Sync keeps the library in a **private** GitHub repository, so every device you use sees the same sources, notes and reading state. The browser's own storage stays the primary copy: the app works offline as before, and changes made offline go up the next time it syncs.

To set it up:

1. **Create a private repository** for the library, for example `harkenjot-library`. Check that it says *Private*: the library holds every note you take.
2. **Create a fine-grained personal access token** (GitHub → Settings → Developer settings). Give it access to that one repository only, with **Contents: Read and write**, and an expiry date. The steps are also in Settings, under **How to make a token**.
3. **On the device with your most complete library:**
   1. Open **Settings** (the gear). Under **GitHub sync**, enter the repository, the token, its expiry date and a name for this device, then press **Save**. A backup downloads first. **Test connection** checks the token. The app warns you from 7 days before the date.
   2. Press **Initialize**.
   3. Set the mode to **Sync**.
4. **On every other device:** enter the same repository with its own token, then choose **Pull-only** to take the library in without sending anything back. Switch to **Sync** once you're happy.

Once it is on, sync runs:

- when the app opens;
- when the connection comes back;
- when you return to it after five minutes away;
- a minute after you stop editing;
- when the app goes to the background.

Notes merge note by note, and status, speed, position and Logged merge field by field, so edits on two devices never ask which copy to keep. A sync that would delete many sources at once waits for you to confirm or undo. Set the mode back to **Off** at any time: the app carries on from its own copy, and the repository keeps its full history.

The repository's `README.md` explains its layout to agents, and `INDEX.md` lists every source with a link to its folder. An agent can add an article, a YouTube or X video, or a podcast episode as just a title and a link: HarkenJot fetches the text, or finds the video or the episode's audio, the first time you open it, and syncs it to your other devices.

## Data and backup

All notes and sources are stored locally in the browser (IndexedDB, falling back to `localStorage`). There is no HarkenJot server and no account.

Some features do reach outside services:

- **Loading a link** sends that link to the services that fetch it for the browser: public CORS proxies, Jina Reader and web archives, or the site's own API.
- **Voice notes** are transcribed by the browser's own speech service (Google's, on Chrome). The Whisper fallback runs on the device.
- **"explain" lookups** go to Wiktionary and Wikipedia.

With GitHub sync on, the library is also stored in the private GitHub repository you chose. The access token stays in that browser's local storage, and is never exported, synced or logged. Settings → Back up saves your full library as a JSON file, and Restore from backup reads one back in.

## Local development

There is no build step. Open `HarkenJot.html` in any modern browser:

```bash
# Option 1: Open directly
open HarkenJot.html

# Option 2: Serve locally (recommended for full CORS support)
python3 -m http.server 8000
# Then visit http://localhost:8000/HarkenJot.html
```

### Requirements

- A modern web browser (Chrome 90+, Edge 90+, Firefox 88+, Safari 14+)
- Microphone access for voice note recording
- Internet connection for CDN-loaded libraries and speech recognition (Whisper fallback works offline after initial model download)

### Tests

The checks in `tests/` need Node and nothing else, and run on GitHub on every push:

```bash
node --test tests/*.test.mjs
```

## Tech stack

- **React 18 + ReactDOM 18** — UI components and rendering (loaded via CDN)
- **Babel Standalone** — In-browser JSX transpilation
- **PDF.js** — PDF rendering and text extraction
- **Mammoth.js** — Word (.docx) text extraction, loaded only when a Word file is opened
- **Transformers.js** — Local Whisper AI speech recognition
- **Web Speech API** — Primary browser-native speech recognition
- **speechSynthesis** — Browser-native text-to-speech for the reader
- **Web Audio API** — Audio processing for Whisper
- **IndexedDB** — Client-side data persistence (localStorage fallback)

All dependencies are loaded from CDN at runtime. There are no build tools, bundlers, or package managers involved.

## Deploy

Upload `HarkenJot.html` to any static file host:

- **GitHub Pages** — Serve the repo root from the default branch (the `.nojekyll` file disables Jekyll processing)
- **Netlify / Vercel** — Drop the file into a project
- **S3 + CloudFront** — Upload to a bucket with static hosting enabled
- **Any web server** — Copy the file to your server's document root

Copy these alongside it for the installed-app experience:

- `site.webmanifest` — lets Android install it as an app that opens full screen, held in portrait
- `icon-android-192.png` and `icon-android-512.png` — the Android home-screen icons the manifest names
- `apple-touch-icon.png` — the iOS home-screen icon

All four are optional. Without them the app works identically: Android adds a
plain browser shortcut and iOS falls back to a screenshot thumbnail. The
browser-tab icon is embedded in the HTML either way.

HTTPS is recommended for full browser API support (microphone access, Media Session API).

## License

MIT. See [LICENSE](LICENSE).

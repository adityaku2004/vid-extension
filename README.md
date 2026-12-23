<p align="center">
  <img src="./docs/svg/hero-banner.svg" alt="Cine Media Player Live Animated Banner" width="100%" />
</p>

<h1 align="center">Cine Media Player 🎬</h1>

<p align="center">
  <strong>A high-performance, VLC-grade media player and cross-browser extension for Chrome, Edge, Brave, and Firefox.</strong>
</p>

<p align="center">
  <a href="#-feature-matrix"><img src="https://img.shields.io/badge/React-19.0-61dafb?style=for-the-badge&logo=react&logoColor=black" alt="React 19" /></a>
  <a href="#-feature-matrix"><img src="https://img.shields.io/badge/TypeScript-5.8-3178c6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript 5.8" /></a>
  <a href="#-feature-matrix"><img src="https://img.shields.io/badge/Tailwind_CSS-4.1-38bdf8?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS 4" /></a>
  <a href="#-3-installing-on-chromium-chrome--edge--brave--opera--arc"><img src="https://img.shields.io/badge/Chrome_MV3-Compatible-4285F4?style=for-the-badge&logo=googlechrome&logoColor=white" alt="Chrome MV3" /></a>
  <a href="#-4-installing--testing-on-mozilla-firefox"><img src="https://img.shields.io/badge/Firefox_MV2-AMO_Ready-FF7139?style=for-the-badge&logo=firefox&logoColor=white" alt="Firefox MV2" /></a>
  <a href="#-license"><img src="https://img.shields.io/badge/License-MIT-emerald?style=for-the-badge" alt="MIT License" /></a>
</p>

---

## 📑 Table of Contents

- [✨ Overview](#-overview)
- [🌐 Documentation Website](#-documentation-website)
- [🎯 Feature Matrix](#-feature-matrix)
- [🏗️ How It Works (Live Animated Architecture)](#️-how-it-works-live-animated-architecture)
  - [1. Cross-Browser Extension & Player Runtime Flow](#1-cross-browser-extension--player-runtime-flow)
  - [2. MKV / EBML Container Engine, Subtitle Sync & FastSeek](#2-mkv--ebml-container-engine-subtitle-sync--fastseek)
  - [3. Web Audio API 200% Booster & 10-Band Equalizer](#3-web-audio-api-200-booster--10-band-equalizer)
- [🔌 Installation & Quick Start](#-installation--quick-start)
  - [Prerequisites](#prerequisites)
  - [1. Running the Web Application Locally](#1-running-the-web-application-locally)
  - [2. Building Browser Extensions](#2-building-browser-extensions)
  - [3. Installing on Chromium (Chrome / Edge / Brave / Opera / Arc)](#3-installing-on-chromium-chrome--edge--brave--opera--arc)
  - [4. Installing & Testing on Mozilla Firefox](#4-installing--testing-on-mozilla-firefox)
- [⌨️ Keyboard Shortcuts Reference](#️-keyboard-shortcuts-reference)
- [🎛️ Audio Booster & Equalizer Console](#️-audio-booster--equalizer-console)
- [💬 Subtitles & MKV Diagnostics](#-subtitles--mkv-diagnostics)
- [🔖 Timeline Bookmarks, Library & History](#-timeline-bookmarks-library--history)
- [🛠️ Developer Guide](#️-developer-guide)
  - [Project Directory Structure](#project-directory-structure)
  - [Available NPM Scripts](#available-npm-scripts)
- [❓ Troubleshooting & FAQ](#-troubleshooting--faq)
- [🔒 Security, Privacy & AMO Compliance](#-security-privacy--amo-compliance)
- [🤝 Contributing](#-contributing)
- [📄 License](#-license)

---

## ✨ Overview

**Cine Media Player** brings desktop-class media playback (inspired by VLC and IINA) straight to the browser. It compiles into **three deployment targets** from a single clean codebase:

1. **Standalone Web Player** (`dist/`) — Zero-install React 19 application for playing local MKV, MP4, WebM, and MOV files or remote streams directly in any modern browser.
2. **Chromium Extension (Manifest V3)** (`dist-chrome/`) — Native Chrome, Edge, Brave, Opera, and Arc extension with service worker orchestration, context menus, and page video sniffing.
3. **Firefox WebExtension (Manifest V2 + `.xpi`)** (`dist-firefox/` & `release/*.xpi`) — AMO-compliant Firefox add-on with `browser.*` runtime APIs, declared `data_collection_permissions: { required: ["none"] }`, and automated `.xpi` packaging.

Everything executes **100% client-side** inside your browser sandbox—your files, playlists, watch history, and bookmarks never touch an external server.

---

## 🌐 Documentation Website

Full documentation is built with **VitePress** inside the isolated `docs/` directory and deployed automatically via GitHub Actions (`.github/workflows/deploy-docs.yml`).

- **Live Documentation URL (after enabling GitHub Pages)**: `https://<your-username>.github.io/<repo-name>/`
- **Local Documentation Server**:
  ```bash
  npm --prefix docs install
  npm --prefix docs run docs:dev
  ```
- **Build Static Docs**:
  ```bash
  npm --prefix docs run docs:build
  ```

Sections include [Features](./docs/features/index.md), [Installation Guide](./docs/installation/index.md), [User Guide](./docs/user-guide/index.md), [Searchable Keyboard Shortcuts](./docs/keyboard-shortcuts/index.md), [Settings Reference](./docs/settings/index.md), [FAQ](./docs/faq/index.md), [Troubleshooting](./docs/troubleshooting/index.md), [Privacy & Permissions](./docs/privacy/index.md), [Changelog](./docs/changelog/index.md), and [Developer Docs](./docs/developers/index.md).

---

## 🎯 Feature Matrix

| Feature | Cine Media Player | Standard Browser Player | Typical Web Players |
| :--- | :---: | :---: | :---: |
| **Local File Playback** | ✅ Drag & drop or folder scan | ⚠️ Basic file open | ❌ Upload required |
| **Fast Keyframe Seeking** | ✅ `fastSeek()` + rapid key coalescing | ❌ Full-frame decode lag | ⚠️ Often sluggish |
| **200% Audio Gain & 10-Band EQ** | ✅ Web Audio `GainNode` (up to `2.0x`) | ❌ Capped at `100%` | ❌ |
| **Embedded MKV Subtitles** | ✅ Client-side EBML demuxer (`SRT/VTT/ASS`) | ❌ | ❌ |
| **MKV Codec Diagnostics** | ✅ Detects HEVC/AC-3/DTS + lossless `ffmpeg` hint | ❌ Silent black screen | ❌ |
| **Timeline Bookmarks** | ✅ Color-coded markers & seekbar pins | ❌ | ❌ |
| **Local Folder Indexing** | ✅ File System Access API (`LibraryFolderView`) | ❌ | ❌ |
| **Resume Playback History** | ✅ IndexedDB persistent `Continue Watching` | ❌ | ⚠️ Session only |
| **Web Page Video Sniffer** | ✅ Safe DOM content script picker | ❌ | ❌ |
| **VLC Keyboard Hotkeys** | ✅ Complete player + global shortcuts | ⚠️ Minimal | ⚠️ Partial |
| **Privacy & AMO Compliance** | ✅ Zero telemetry, safe DOM APIs, MV2/MV3 | ✅ | ❌ Cloud logging |

---

## 🏗️ How It Works (Live Animated Architecture)

> *All diagrams below are self-contained live animated SVGs (`docs/svg/*.svg`) illustrating data, audio, and media streams moving through Cine Media Player in real time.*

### 1. Cross-Browser Extension & Player Runtime Flow

<p align="center">
  <img src="./docs/svg/architecture-live.svg" alt="Live Animated Cross-Browser Extension Architecture" width="100%" />
</p>

**Step-by-step execution flow:**
1. **DOM Video Sniffer (`src/extension/content/content.ts`)**: When triggered from the extension popup (`DETECT_VIDEOS`), the content script scans `<video>` and `<source>` nodes on the active tab, filters probable small ads, and renders an interactive floating picker using safe native DOM APIs (`document.createElement`, `textContent`, `appendChild` — zero `innerHTML`).
2. **Toolbar Popup (`src/extension/popup/Popup.tsx`)**: Displays **Continue Watching** cards and recent history read directly from local **IndexedDB**, alongside one-click **Open Player** and **Detect Videos on Current Page** controls.
3. **Background Orchestrator (`src/extension/background/background.ts`)**: Registers context menus (`Open Video in Cine Media Player`), listens for global keyboard commands (`Ctrl+Shift+P`, `Ctrl+Shift+Space`, next/prev), and opens or focuses a single dedicated `player.html` tab.
4. **Universal Browser Abstraction (`src/browser/browserAPI.ts`)**: Isolates `browser.*` (Firefox), `chrome.*` (Chromium), and standard `window` fallbacks (`localStorage`, `CustomEvent`, `IndexedDB`) so all React UI modules run identically across Web, Chrome, and Firefox.

---

### 2. MKV / EBML Container Engine, Subtitle Sync & FastSeek

<p align="center">
  <img src="./docs/svg/mkv-subtitle-live.svg" alt="Live Animated MKV EBML Parser, Subtitle Sync, and FastSeek Engine" width="100%" />
</p>

**How local playback, MKV extraction, and zero-lag seeking work:**
- **Client-Side EBML Demuxing (`src/utils/mkvSubtitleParser.ts` & `src/utils/mkvDiagnostics.ts`)**: When a `.mkv` file is dropped or opened, Cine Media Player reads the binary EBML header (`0x1A45DFA3`) and Matroska Segment/Track entries in browser memory—extracting embedded `S_TEXT/UTF8` (SRT), `S_TEXT/WEBVTT`, and `S_TEXT/ASS` subtitle tracks automatically.
- **Codec Health Diagnostics (`CodecDiagnosticModal.tsx` & `AudioOnlyVisualizer.tsx`)**: If a Matroska file contains a browser-unsupported video codec (such as 10-bit HEVC/H.265) or audio codec (AC-3/DTS), the player detects it immediately, switches to a real-time audio spectrum visualizer when audio is playable, and gives you a copy-ready lossless `ffmpeg` remux command.
- **Fast Keyframe Seeking (`src/hooks/useVideoPlayer.ts`)**:
  - Uses native `video.fastSeek()` for rapid keyboard skips (`←` / `→` / `J` / `L`) to jump directly to the nearest keyframe sync point.
  - Coalesces rapid consecutive key taps (`+10s`, `+20s`, `+30s`) in real time, updates the React timeline optimistically with `0ms` UI lag, debounces the buffering spinner by `200ms`, and batches IndexedDB position saves so rapid seeking stays silky smooth.

---

### 3. Web Audio API 200% Booster & 10-Band Equalizer

<p align="center">
  <img src="./docs/svg/audio-pipeline-live.svg" alt="Live Animated Web Audio API 200% Booster and 10-Band EQ Pipeline" width="100%" />
</p>

**How audio boosting breaks past 100%:**
- Standard HTML5 `<video>` elements hard-cap `.volume` at `1.0` (`100%`).
- When **Volume Boost** is active (`settings.audioBoost = true`, toggleable via `Shift + B` or Settings) and volume is pushed above `100%`, `useVideoPlayer.ts` initializes a Web Audio `AudioContext`, attaches a `MediaElementAudioSourceNode`, and routes the stream through a `GainNode` scaled up to `2.0x` (`200%`).
- The **Audio Effects & Equalizer Console (`AudioEqualizerModal.tsx`)** provides 10 frequency bands (`60Hz` through `16kHz`) and 6 instant presets (`Flat`, `Cinema`, `Bass Boost`, `Vocal Enhancer`, `Night Mode (Quiet)`, `Rock`).

---

## 🔌 Installation & Quick Start

### Prerequisites

- **Node.js**: v18.0.0 or later (v20+ recommended)
- **NPM**: v9.0.0 or later (or `bun` / `pnpm` / `yarn`)
- **Git**

```bash
# 1. Clone the repository
git clone https://github.com/your-username/cine-media-player.git
cd cine-media-player

# 2. Install dependencies
npm install
```

---

### 1. Running the Web Application Locally

Start the Vite dev server on port `3000`:

```bash
npm run dev
```

Open **`http://localhost:3000`** in any browser to drag-and-drop local `.mkv`, `.mp4`, `.webm`, `.mov`, `.srt`, `.vtt`, or `.ass` files immediately—no extension install needed.

---

### 2. Building Browser Extensions

| Target | Command | Output Artifact | Manifest Version |
| :--- | :--- | :--- | :--- |
| **Web SPA** | `npm run build` | `dist/` | Standard Web App |
| **Chromium** | `npm run build:chrome` | `dist-chrome/` | Manifest V3 |
| **Firefox (Unpacked)** | `npm run build:firefox` | `dist-firefox/` | Manifest V2 |
| **Firefox (`.xpi` Package)** | `npm run build:xpi` | `release/cine-media-player-v1.1.0.xpi` | Manifest V2 (Zipped) |
| **All Targets** | `npm run build:all` | `dist-chrome/`, `dist-firefox/`, `release/*.xpi` | MV3 + MV2 + XPI |

```bash
# Generate valid PNG icons (16x16, 48x48, 128x128) & build Chrome + Firefox + XPI:
node scripts/generate-icons.js && npm run build:all
```

---

### 3. Installing on Chromium (Chrome / Edge / Brave / Opera / Arc)

1. Build the Chromium Manifest V3 bundle:
   ```bash
   npm run build:chrome
   ```
2. Open your browser's extension page:
   - **Chrome**: `chrome://extensions`
   - **Edge**: `edge://extensions`
   - **Brave**: `brave://extensions`
   - **Opera**: `opera://extensions`
3. Toggle **Developer mode** ON (top-right corner).
4. Click **Load unpacked** and select the **`dist-chrome/`** directory.
5. Pin **Cine Media Player** to your toolbar for instant access to Continue Watching, Page Video Detection, and the dedicated player tab.

---

### 4. Installing & Testing on Mozilla Firefox

Firefox uses **Manifest V2** with `browser_specific_settings.gecko` configured for AMO submission (`id: "cine-media-player@extension.local"`, `strict_min_version: "109.0"`, `data_collection_permissions: { required: ["none"] }`).

#### Method A: Temporary Add-on via `about:debugging` (Fastest for Testing)
1. Build the Firefox unpacked bundle:
   ```bash
   npm run build:firefox
   ```
2. Navigate to **`about:debugging#/runtime/this-firefox`** in Firefox.
3. Click **Load Temporary Add-on...**
4. Select **`dist-firefox/manifest.json`** (or **`release/cine-media-player-v1.1.0.xpi`**).
5. Use **Inspect** to view background/content console logs and **Reload** after rebuilds.

#### Method B: Creating the `.xpi` Package (Production & AMO Submission)
```bash
npm run build:xpi
```
This runs `scripts/build-extension.js firefox` (forcing `NODE_ENV=production`) followed by `scripts/package-xpi.js`, producing a clean PKZip-compliant archive at **`release/cine-media-player-v1.1.0.xpi`** containing only production assets (no `node_modules` or source maps).

You can also validate the generated `.xpi` locally using Mozilla's official linter:
```bash
npx addons-linter release/cine-media-player-v1.1.0.xpi
```

#### Method C: Permanent Unsigned `.xpi` Install in Firefox Developer / Nightly
*(Retail Firefox blocks unsigned `.xpi` files outside AMO; use Firefox Developer Edition or Nightly for permanent local unsigned installs):*
1. Open `about:config` and accept the caution prompt.
2. Set **`xpinstall.signatures.required`** to **`false`**.
3. Open `about:addons` (`Ctrl+Shift+A`), click the **Gear (⚙️)** icon → **Install Add-on From File...**
4. Select **`release/cine-media-player-v1.1.0.xpi`** and confirm **Add**.

#### Method D: Automated Live Testing with `web-ext`
```bash
npm run build:firefox
npx web-ext run --source-dir dist-firefox
```

---

## ⌨️ Keyboard Shortcuts Reference

### In-Player Shortcuts (`src/hooks/useKeyboardShortcuts.ts`)

| Shortcut | Action |
| :--- | :--- |
| <kbd>Space</kbd> or <kbd>K</kbd> | Play / Pause |
| <kbd>←</kbd> / <kbd>→</kbd> | Seek backward / forward (`10s` default, configurable) |
| <kbd>Shift</kbd> + <kbd>←</kbd> / <kbd>→</kbd> | Seek backward / forward (`30s`) |
| <kbd>Ctrl/Cmd</kbd> + <kbd>←</kbd> / <kbd>→</kbd> | Seek backward / forward (`60s`) |
| <kbd>J</kbd> / <kbd>L</kbd> | Jump `-10s` / `+10s` |
| <kbd>↑</kbd> / <kbd>↓</kbd> | Volume `+5%` / `-5%` (up to `200%` when boost enabled) |
| <kbd>M</kbd> | Toggle Mute |
| <kbd>Shift</kbd> + <kbd>M</kbd> | Toggle Bookmarks Drawer |
| <kbd>F</kbd> | Toggle Fullscreen |
| <kbd>P</kbd> | Toggle Picture-in-Picture (PiP) |
| <kbd>N</kbd> / <kbd>Shift</kbd> + <kbd>P</kbd> | Next / Previous video in playlist |
| <kbd>C</kbd> | Toggle Subtitles ON / OFF |
| <kbd>S</kbd> | Cycle Playback Speed (`0.25x` – `4.0x`) |
| <kbd>Shift</kbd> + <kbd>S</kbd> | Capture Video Frame Screenshot |
| <kbd>A</kbd> | Cycle Aspect Ratio (`Original`, `Cover`, `Fill`, `16:9`, `4:3`, `2.35:1`) |
| <kbd>B</kbd> | Add Bookmark at current timestamp |
| <kbd>Shift</kbd> + <kbd>B</kbd> | Toggle 200% Volume Boost |
| <kbd>O</kbd> | Open Local File Picker |
| <kbd>?</kbd> | Open Keyboard Shortcuts Reference Modal |
| <kbd>Esc</kbd> | Close Open Modals / Menus |

### Global Extension Commands (Browser-Wide)

| Shortcut (Win/Linux) | Shortcut (macOS) | Action |
| :--- | :--- | :--- |
| <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>P</kbd> | <kbd>Cmd</kbd>+<kbd>Shift</kbd>+<kbd>P</kbd> | Open / Focus Cine Media Player Tab |
| <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Space</kbd> | <kbd>Cmd</kbd>+<kbd>Shift</kbd>+<kbd>Space</kbd> | Play / Pause Active Player Tab |
| <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>→</kbd> | <kbd>Cmd</kbd>+<kbd>Shift</kbd>+<kbd>→</kbd> | Next Video in Playlist |
| <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>←</kbd> | <kbd>Cmd</kbd>+<kbd>Shift</kbd>+<kbd>←</kbd> | Previous Video in Playlist |

---

## 🎛️ Audio Booster & Equalizer Console

1. Open the **Audio Effects & Equalizer** modal from the player bottom control bar.
2. Enable **Cine Media Volume Boost (200%)** (or press <kbd>Shift</kbd>+<kbd>B</kbd>) to unlock volume scaling up to `200%`.
3. Select from 6 audio presets (**Flat**, **Cinema**, **Bass Boost**, **Vocal Enhancer**, **Night Mode (Quiet)**, **Rock**) or fine-tune the 10 frequency bands (`60Hz` to `16kHz`, `±12 dB`).

---

## 💬 Subtitles & MKV Diagnostics

- **Supported External Formats**: Drag-and-drop or upload `.srt`, `.vtt`, `.ass`, `.ssa`, `.sub`, and `.sbv` files directly onto the player.
- **Embedded MKV Extraction**: Automatically extracts text subtitle tracks inside `.mkv` containers using the client-side EBML parser.
- **Custom Styling & Sync (`SubtitleMenu.tsx` / `SettingsModal.tsx`)**: Adjust font size (`small` to `extralarge`), font family (`sans`, `serif`, `mono`), color, background opacity, vertical position, and live sync offset (`syncOffset` in seconds).
- **Audio-Only & Codec Diagnostics**: When an MKV uses a codec unsupported by browser video decoders (like 10-bit HEVC), Cine Media Player keeps audio playing cleanly with an animated spectrum visualizer and provides lossless `ffmpeg` transcode/remux commands.

---

## 🔖 Timeline Bookmarks, Library & History

- **Timeline Bookmarks (`BookmarksList.tsx`)**: Press <kbd>B</kbd> to save a color-coded timestamp marker. Pins render directly on the seekbar for one-click scene jumps.
- **Watch History & Continue Watching (`HistoryList.tsx`)**: Automatically persists playback positions and completion status in IndexedDB; resume remote streams in one click or re-link local files seamlessly.
- **Local Folder Library (`LibraryFolderView.tsx`)**: Index local directories via the **File System Access API** so you can browse and launch video files privately without uploading anything.

---

## 🛠️ Developer Guide

### Project Directory Structure

```text
cine-media-player/
├── docs/
│   └── svg/                          # Live animated SVG diagrams for documentation
│       ├── hero-banner.svg
│       ├── architecture-live.svg
│       ├── mkv-subtitle-live.svg
│       └── audio-pipeline-live.svg
├── public/                           # Validated 16x16, 48x48, 128x128 RGBA PNG icons
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
├── scripts/                          # Build, icon, and XPI packaging scripts
│   ├── build-extension.js            # Multi-target bundler (Chrome MV3 / Firefox MV2)
│   ├── generate-icons.js             # Pure Node PNG icon generator (16, 48, 128px)
│   └── package-xpi.js                # Zero-dependency Firefox .xpi PKZip packager
├── src/
│   ├── browser/                      # Cross-browser Extension & Storage Abstraction
│   │   ├── browserAPI.ts             # Unified API (browser.* / chrome.* / Web)
│   │   ├── fileSystem.ts             # File System Access API folder indexer
│   │   ├── indexedDB.ts              # Persistent Watch History & Folder Library DB
│   │   ├── runtime.ts                # Extension message bus & fallback events
│   │   ├── storage.ts                # storage.local & localStorage wrapper
│   │   ├── tabs.ts                   # Single-instance player tab orchestration
│   │   └── types.ts                  # Shared extension message & history types
│   ├── components/                   # Modular React 19 UI Components
│   │   ├── AudioEffects/             # 10-band EQ & 200% boost modal
│   │   ├── Bookmarks/                # Bookmark manager & timeline pins
│   │   ├── Common/                   # Modal, Toast, Tooltip primitives
│   │   ├── ContextMenu/              # Custom player right-click context menu
│   │   ├── EmptyState/               # Dropzone & open-source sample loader
│   │   ├── KeyboardShortcuts/        # Interactive shortcut cheat sheet
│   │   ├── PlaybackSpeed/            # 0.25x - 4.0x speed selector
│   │   ├── PlayerControls/           # Top info bar & bottom control deck
│   │   ├── Playlist/                 # Queue, Bookmarks, History & Library drawer
│   │   ├── ResumePrompt/             # Auto-resume playback toast/banner
│   │   ├── Settings/                 # Player & subtitle customization modal
│   │   ├── SubtitleMenu/             # Track switcher, upload & sync offset menu
│   │   ├── Timeline/                 # Seekbar with hover preview & bookmark pins
│   │   ├── VideoPlayer/              # Stage, GestureOverlay, SubtitleOverlay, Diagnostics
│   │   └── VolumeControl/            # Volume slider supporting up to 200% boost
│   ├── extension/                    # Browser Extension Entry Points & Manifests
│   │   ├── background/background.ts  # Context menus, commands & tab router
│   │   ├── content/content.ts        # Safe-DOM HTML5 video sniffer & picker
│   │   ├── popup/                    # Toolbar popup React app
│   │   ├── manifest.chrome.json      # Chrome Manifest V3
│   │   └── manifest.firefox.json     # Firefox Manifest V2 (AMO compliant)
│   ├── hooks/                        # useVideoPlayer, useKeyboardShortcuts, useFullscreen
│   ├── utils/                        # MKV/EBML, SRT, VTT, ASS parsers & screenshot
│   ├── App.tsx                       # Root Player Application
│   └── main.tsx                      # Web/Player Entry Point
├── index.html                        # Standalone Web App Entry
├── player.html                       # Extension Dedicated Tab Entry
├── popup.html                        # Extension Popup Entry
├── LICENSE                           # MIT License
├── package.json
├── tsconfig.json
└── vite.config.ts
```

### Available NPM Scripts

| Command | Action |
| :--- | :--- |
| `npm run dev` | Starts Vite local development server on port `3000` |
| `npm run build` | Builds standalone web application bundle into `dist/` |
| `npm run build:chrome` | Compiles Chrome MV3 extension into `dist-chrome/` |
| `npm run build:firefox` | Compiles Firefox MV2 extension into `dist-firefox/` |
| `npm run build:xpi` | Compiles Firefox MV2 extension and packages `release/cine-media-player-v1.1.0.xpi` |
| `npm run build:all` | Compiles Chrome MV3, Firefox MV2, and Firefox `.xpi` |
| `npm run lint` | Runs `tsc --noEmit` to verify TypeScript types |
| `npm run clean` | Removes `dist`, `dist-chrome`, and `dist-firefox` |

---

## ❓ Troubleshooting & FAQ

#### Q: Why does audio play while the video screen is black on certain `.mkv` files?
> **Answer**: Browsers rely on system HTML5 decoders and often cannot decode 10-bit HEVC (H.265) or MPEG-2 inside Matroska containers. Cine Media Player detects the exact video & audio codecs, renders an audio visualizer if audio works, and provides a one-click `ffmpeg` command to transcode or losslessly remux into MP4:
> ```bash
> # Transcode HEVC video to H.264 while copying audio losslessly:
> ffmpeg -i input.mkv -c:v libx264 -crf 18 -preset fast -c:a copy output.mp4
> ```

#### Q: How do I load external subtitles?
> **Answer**: Drag and drop any `.srt`, `.vtt`, or `.ass` file onto the player window, or open the **Subtitles (CC)** menu in the control bar and click **Upload Subtitle File**.

#### Q: Why do Chromium and Firefox extensions ask for `storage`, `contextMenus`, and `activeTab`?
> **Answer**: `storage` saves user settings/bookmarks locally, `contextMenus` adds the `"Open Video in Cine Media Player"` right-click item, and `activeTab` lets the popup scan the active webpage only when you click **"Detect Videos on Current Page"**.

---

## 🔒 Security, Privacy & AMO Compliance

- **Zero Telemetry / `data_collection_permissions: ["none"]`**: Cine Media Player collects, logs, or transmits **zero** personal data, browsing history, or analytics.
- **Safe DOM Construction**: Content scripts and UI modules never assign dynamic values to `innerHTML`, `outerHTML`, or `dangerouslySetInnerHTML`.
- **100% Client-Side Processing**: Video playback, EBML/MKV subtitle extraction, audio gain scaling, and folder indexing stay strictly inside your browser profile (`IndexedDB` & `storage.local`).
- **No DRM Circumvention**: Respects web standards and Encrypted Media Extensions (EME).

---

## 🤝 Contributing

Contributions, bug reports, and pull requests are welcome! See [CONTRIBUTING.md](./CONTRIBUTING.md) for branch naming, commit conventions, and testing steps.

1. Fork the repository.
2. Create a feature branch (`git checkout -b feat/my-feature`).
3. Verify types and builds (`npm run lint && npm run build:all`).
4. Commit and open a Pull Request.

---

## 📄 License

This project is licensed under the **MIT License**. See the [LICENSE](LICENSE) file for details.

---

<p align="center">
  Built with ❤️ for cinephiles and developers everywhere.
</p>

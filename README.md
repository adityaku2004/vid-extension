# Cine Media Player 🎬

<p align="center">
  <strong>A high-performance, VLC-grade media player and cross-browser extension for Chrome, Edge, Brave, and Firefox.</strong>
</p>

<p align="center">
  <a href="#-key-features"><img src="https://img.shields.io/badge/React-19.0-61dafb?style=for-the-badge&logo=react&logoColor=black" alt="React 19" /></a>
  <a href="#-key-features"><img src="https://img.shields.io/badge/TypeScript-5.8-3178c6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript 5.8" /></a>
  <a href="#-key-features"><img src="https://img.shields.io/badge/Tailwind_CSS-4.0-38bdf8?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS 4" /></a>
  <a href="#-browser-extension-integration"><img src="https://img.shields.io/badge/Chrome_MV3-Compatible-4285F4?style=for-the-badge&logo=googlechrome&logoColor=white" alt="Chrome MV3" /></a>
  <a href="#-browser-extension-integration"><img src="https://img.shields.io/badge/Firefox_MV2-Compatible-FF7139?style=for-the-badge&logo=firefox&logoColor=white" alt="Firefox MV2" /></a>
  <a href="#-license"><img src="https://img.shields.io/badge/License-MIT-emerald?style=for-the-badge" alt="MIT License" /></a>
</p>

---

## 📑 Table of Contents

- [✨ Overview](#-overview)
- [🎯 Feature Matrix](#-feature-matrix)
- [🏗️ System Architecture](#️-system-architecture)
  - [Audio Processing Pipeline (Web Audio API)](#audio-processing-pipeline-web-audio-api)
  - [MKV Container & EBML Parsing Flow](#mkv-container--ebml-parsing-flow)
  - [Cross-Browser Extension Messaging](#cross-browser-extension-messaging)
- [🔌 Installation & Quick Start](#-installation--quick-start)
  - [Prerequisites](#prerequisites)
  - [1. Running the Web Application Locally](#1-running-the-web-application-locally)
  - [2. Building Browser Extensions](#2-building-browser-extensions)
  - [3. Installing on Chromium (Chrome / Edge / Brave / Opera / Arc)](#3-installing-on-chromium-chrome--edge--brave--opera--arc)
  - [4. Installing & Testing on Mozilla Firefox](#4-installing--testing-on-mozilla-firefox)
    - [Method A: Temporary Add-on via `about:debugging` (Rapid Development)](#method-a-temporary-add-on-via-aboutdebugging-rapid-development)
    - [Method B: Building an `.xpi` Package (Production Distribution)](#method-b-building-an-xpi-package-production-distribution)
    - [Method C: Testing `.xpi` Permanently in Firefox Developer / Nightly](#method-c-testing-xpi-permanently-in-firefox-developer--nightly)
    - [Method D: Automated Live-Reload Testing with `web-ext`](#method-d-automated-live-reload-testing-with-web-ext)
- [⌨️ Keyboard Shortcuts Reference](#️-keyboard-shortcuts-reference)
- [🎛️ Audio Booster & 5-Band Equalizer](#️-audio-booster--5-band-equalizer)
- [💬 Subtitles & Synchronization Engine](#-subtitles--synchronization-engine)
- [🔖 Timeline Bookmarks & Chapters](#-timeline-bookmarks--chapters)
- [📂 Media Library & Persistent History](#-media-library--persistent-history)
- [🛠️ Developer Guide](#️-developer-guide)
  - [Project Directory Structure](#project-directory-structure)
  - [Available NPM Scripts](#available-npm-scripts)
- [❓ Troubleshooting & FAQ](#-troubleshooting--faq)
- [🔒 Security & Privacy Policy](#-security--privacy-policy)
- [🤝 Contributing](#-contributing)
- [📄 License](#-license)

---

## ✨ Overview

**Cine Media Player** bridges the gap between powerful desktop media players (such as VLC and IINA) and modern web applications. It operates both as a **standalone, zero-install web player** and as a **browser extension** providing system-wide video integration across active browser tabs.

Built from the ground up with **React 19**, **TypeScript**, and modern browser APIs, Cine Media Player executes 100% client-side—delivering fast container parsing, audio enhancement, and media management without sending your personal media or data to any external server.

---

## 🎯 Feature Matrix

| Feature | Cine Media Player | Standard Browser Player | Typical Web Players |
| :--- | :---: | :---: | :---: |
| **Local File Playback** | ✅ (Drag & drop or directory scan) | ⚠️ (Basic file open) | ❌ (Upload required) |
| **200% Audio Gain & EQ** | ✅ (Web Audio API + Compressor) | ❌ (Capped at 100%) | ❌ |
| **Embedded MKV Subtitles** | ✅ (Client-side EBML extractor) | ❌ | ❌ |
| **Subtitle Sync Offset** | ✅ (±50ms live adjustments) | ❌ | ⚠️ (Rare) |
| **Timeline Bookmarks** | ✅ (With color tags & jump points) | ❌ | ❌ |
| **Local Folder Indexing** | ✅ (File System Access API) | ❌ | ❌ |
| **Resume Playback History** | ✅ (IndexedDB persistent state) | ❌ | ⚠️ (Session only) |
| **Web Page Video Sniffer** | ✅ (Extension content script) | ❌ | ❌ |
| **VLC Keyboard Hotkeys** | ✅ (Complete VLC mapping) | ⚠️ (Minimal) | ⚠️ (Partial) |
| **Privacy First** | ✅ (100% Local / Zero telemetry) | ✅ | ❌ (Cloud logging) |

---

## 🏗️ System Architecture

### Audio Processing Pipeline (Web Audio API)

To break through the standard 100% volume ceiling without introducing digital distortion or clipping, Cine Media Player routes all audio through an integrated Web Audio graph:

```
┌────────────────────────┐
│  <video> Media Element │
└───────────┬────────────┘
            │
            ▼
┌────────────────────────┐
│ MediaElementAudioSource│
└───────────┬────────────┘
            │
            ▼
┌────────────────────────────────────────────────────────┐
│  5-Band BiquadFilter Equalizer                         │
│  ├─ 60 Hz   (Low Shelf - Sub-bass)                     │
│  ├─ 250 Hz  (Peaking - Bass & Low Mid)                │
│  ├─ 1 kHz   (Peaking - Midrange / Vocals)              │
│  ├─ 4 kHz   (Peaking - High Mid / Dialogue clarity)   │
│  └─ 12 kHz  (High Shelf - Treble & Air)                │
└───────────┬────────────────────────────────────────────┘
            │
            ▼
┌────────────────────────────────────────────────────────┐
│  GainNode (Preamp & Booster)                           │
│  • Normal Range: 0% to 100% (1.0x Gain)                │
│  • Boost Range:  100% to 200% (Up to 2.0x / +6dB)      │
└───────────┬────────────────────────────────────────────┘
            │
            ▼
┌────────────────────────────────────────────────────────┐
│  DynamicsCompressorNode (Peak Limiter)                 │
│  • Threshold: -12 dB   • Knee: 30 dB                   │
│  • Ratio: 12:1         • Attack: 3 ms  • Release: 0.25s│
└───────────┬────────────────────────────────────────────┘
            │
            ▼
┌────────────────────────┐
│ AudioDestinationNode   │  ──►  Speakers / Headphones
└────────────────────────┘
```

---

### MKV Container & EBML Parsing Flow

Matroska (`.mkv`) files encapsulate complex video, audio, and subtitle streams. When an MKV is loaded:

```
[Local .mkv File / Stream]
            │
            ▼
   [EBML Header Reader] ──► Validates DocType ("matroska" / "webm")
            │
            ▼
   [Segment Parser]
   ├─► Track 1: Video Stream (H.264 / HEVC / VP9 / AV1) ──► Codec Health Check
   ├─► Track 2: Audio Stream (AAC / MP3 / Opus / AC-3)   ──► Browser Compatibility Diagnostic
   └─► Track 3: Embedded Subtitles (SRT / VTT / ASS)
            │
            ▼
   [Cue Extractor] ──► Decodes Timestamps, Text Strings, & Styling
            │
            ▼
   [Synchronized Overlay Engine] ──► Real-time Canvas/HTML Subtitle Rendering
```

---

### Cross-Browser Extension Messaging

```
 ┌─────────────────────────┐         ┌─────────────────────────┐
 │   Active Browser Tab    │         │  Extension Toolbar UI   │
 │   (Webpage with Video)  │         │       (Popup.tsx)       │
 └────────────┬────────────┘         └────────────┬────────────┘
              │                                   │
              │ Content Script                    │ Action Click
              ▼                                   ▼
    [DOM Video Detector]                [Continue Watching List]
    [Extract src & dimensions]          [Page Video Sniffer]
              │                                   │
              └───────────────┬───────────────────┘
                              │ Runtime Messaging
                              ▼
                ┌───────────────────────────┐
                │ Background Service Worker │
                │ (background.ts)           │
                └─────────────┬─────────────┘
                              │
              ┌───────────────┴───────────────┐
              ▼                               ▼
    [Context Menus Handler]       [Open / Focus Player Tab]
    ("Play in Cine Media")        (player.html / index.html)
```

---

---

## 🔌 Installation & Quick Start

Cine Media Player is engineered to work both as a **standalone web application** and as a **native browser extension** compiled for **Manifest V3** (Chrome, Edge, Brave, Opera, Arc) and **Manifest V2** (Firefox, LibreWolf, Waterfox).

### Prerequisites

- **Node.js**: v18.0.0 or later (v20+ recommended)
- **NPM**: v9.0.0 or later (or `pnpm` / `yarn`)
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

To start the Vite development server with hot module replacement:

```bash
npm run dev
```

Open your browser at **`http://localhost:3000`**. You can immediately drag and drop local MKV/MP4 files, test subtitles, and configure audio filters without installing any extension.

---

### 2. Building Browser Extensions

We provide convenient build scripts for individual targets or all targets simultaneously:

| Target | Command | Output Artifact | Manifest Version |
| :--- | :--- | :--- | :--- |
| **Web SPA** | `npm run build` | `dist/` | Standard Web App |
| **Chromium** | `npm run build:chrome` | `dist-chrome/` | Manifest V3 |
| **Firefox (Unpacked)** | `npm run build:firefox` | `dist-firefox/` | Manifest V2 |
| **Firefox (.xpi Package)** | `npm run build:xpi` | `release/*.xpi` | Manifest V2 (Zipped) |
| **All Platforms** | `npm run build:all` | `dist-chrome/`, `dist-firefox/`, `release/*.xpi` | MV3 + MV2 + XPI |

```bash
# Build both Chrome MV3 and Firefox MV2 + XPI bundle in one command:
npm run build:all
```

---

### 3. Installing on Chromium (Chrome / Edge / Brave / Opera / Arc)

1. Run the Chrome build:
   ```bash
   npm run build:chrome
   ```
2. Open your browser and navigate to the extension management page:
   - **Google Chrome**: `chrome://extensions`
   - **Microsoft Edge**: `edge://extensions`
   - **Brave**: `brave://extensions`
   - **Opera**: `opera://extensions`
3. In the top-right corner, enable **Developer mode**.
4. Click the **Load unpacked** button.
5. In the file explorer, select the **`dist-chrome`** folder in the project root.
6. The **Cine Media Player** extension icon will now appear in your browser toolbar!

> **Tip**: Pin the extension to your toolbar. Right-clicking any web video on YouTube or streaming sites will show **"Play in Cine Media Player"** in the context menu.

---

### 4. Installing & Testing on Mozilla Firefox

Firefox uses the Matroska/WebM compatible **Manifest V2** specification with Gecko add-on ID settings (`cine-media-player@extension.local`).

#### Method A: Temporary Add-on via `about:debugging` (Rapid Development)
This is the fastest method for local testing and debugging:

1. Build the Firefox distribution:
   ```bash
   npm run build:firefox
   ```
2. Open Firefox and type into the address bar:
   ```text
   about:debugging#/runtime/this-firefox
   ```
3. Click the **Load Temporary Add-on...** button.
4. Browse to the **`dist-firefox/`** folder in the project and select **`manifest.json`** (or select the `.xpi` file in `release/`).
5. **Cine Media Player** will appear in the *Temporary Extensions* list:
   - Click **Inspect** to open Firefox DevTools for background service workers and content scripts.
   - Click **Reload** whenever you make code modifications.

---

#### Method B: Building an `.xpi` Package (Production Distribution)

An **XPI** (`.xpi`) file is Firefox's native cross-platform installer package (a compressed PKZip archive containing the extension manifest, scripts, and assets).

Run the automated XPI packaging script:

```bash
npm run build:xpi
```

This script:
1. Compiles all React UI components and styles with Vite.
2. Bundles the background service worker and content script with `esbuild`.
3. Validates and generates `manifest.json`.
4. Assembles and compresses everything into **`release/cine-media-player-v1.0.0.xpi`**.

##### Manual / Terminal XPI Creation (Alternative)
If you prefer building the `.xpi` package manually using terminal tools:

```bash
# First compile the Firefox assets
npm run build:firefox

# Option 1: Using the built-in node script
node scripts/package-xpi.js

# Option 2: Using standard zip command (Linux / macOS)
cd dist-firefox
zip -r -FS ../release/cine-media-player.xpi *
cd ..

# Option 3: Using web-ext (Mozilla's official tool)
npx web-ext build --source-dir dist-firefox --artifacts-dir release --overwrite-dest
```

---

#### Method C: Testing `.xpi` Permanently in Firefox Developer / Nightly

*Note: In standard retail Firefox, unsigned `.xpi` files are blocked by default for security. For permanent installation of unsigned `.xpi` builds during development, use **Firefox Developer Edition** or **Firefox Nightly**:*

1. Open **Firefox Developer Edition** or **Firefox Nightly**.
2. Type `about:config` in the address bar and press <kbd>Enter</kbd> (accept the risk warning).
3. Search for the preference:
   ```text
   xpinstall.signatures.required
   ```
4. Double-click it or toggle it to **`false`**.
5. Now open `about:addons` (or press <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>A</kbd>).
6. Click the ⚙️ **Gear icon** in the top right and select **Install Add-on From File...**
7. Select **`release/cine-media-player-v1.0.0.xpi`**.
8. Click **Add** when prompted. The add-on will remain permanently installed across browser restarts!

---

#### Method D: Automated Live-Reload Testing with `web-ext`

You can also use Mozilla's official [web-ext](https://github.com/mozilla/web-ext) CLI for live-reload testing:

```bash
# 1. Build the Firefox bundle
npm run build:firefox

# 2. Launch Firefox with Cine Media Player pre-installed in an isolated test profile:
npx web-ext run --source-dir dist-firefox
```

`web-ext` will automatically launch a dedicated Firefox instance, install the extension, and reload it whenever files in `dist-firefox/` are modified.

---

## ⌨️ Keyboard Shortcuts Reference

Cine Media Player adopts industry-standard VLC and YouTube shortcuts for instant muscle-memory familiarity:

| Key Binding | Action | Description |
| :--- | :--- | :--- |
| <kbd>Space</kbd> or <kbd>K</kbd> | **Play / Pause** | Toggle media playback |
| <kbd>→</kbd> / <kbd>←</kbd> | **Seek ±10s** | Skip forward or backward by 10 seconds |
| <kbd>J</kbd> / <kbd>L</kbd> | **Seek ±10s** | Secondary skip hotkeys |
| <kbd>Shift</kbd> + <kbd>→</kbd> / <kbd>←</kbd> | **Seek ±5s** | Fine-grained short jumps |
| <kbd>↑</kbd> / <kbd>↓</kbd> | **Volume ±5%** | Increment or decrement audio volume |
| <kbd>M</kbd> | **Mute / Unmute** | Toggle audio output |
| <kbd>F</kbd> | **Fullscreen** | Enter or exit native fullscreen mode |
| <kbd>P</kbd> | **Picture-in-Picture** | Detach video to floating mini-player |
| <kbd>[</kbd> / <kbd>]</kbd> | **Subtitle Sync** | Adjust subtitle delay (-50ms / +50ms) |
| <kbd>Z</kbd> | **Cycle Subtitles** | Switch between available subtitle tracks |
| <kbd>C</kbd> | **Toggle Subtitles** | Turn subtitles ON / OFF |
| <kbd>A</kbd> | **Aspect Ratio** | Cycle: Original → Fill → 16:9 → 4:3 → 2.35:1 |
| <kbd>B</kbd> | **Add Bookmark** | Stamp a timestamped marker at current position |
| <kbd>&lt;</kbd> / <kbd>&gt;</kbd> | **Playback Speed** | Decrease / Increase speed (0.25x to 4.0x) |
| <kbd>0</kbd> – <kbd>9</kbd> | **Percentage Jump** | Jump to 0%, 10%, 20% ... 90% of duration |
| <kbd>N</kbd> | **Next Track** | Skip to next playlist item |
| <kbd>Shift</kbd> + <kbd>P</kbd> | **Previous Track** | Return to previous playlist item |
| <kbd>?</kbd> | **Keyboard Help** | Open interactive keyboard cheat sheet |

---

## 🎛️ Audio Booster & 5-Band Equalizer

### How to use Audio Effects:
1. Click the **Equalizer / Audio Effects** button in the player control bar (or open Settings).
2. Toggle **Volume Booster** to access up to **200% (+6 dB)** audio amplification.
3. Choose from curated audio presets or manually adjust the 5-band EQ sliders:
   - **Flat**: Neutral frequency response.
   - **Bass Boost**: Enriched low-end frequencies (60Hz & 250Hz) for music and action films.
   - **Vocal / Dialogue**: Boosted 1kHz and 4kHz bands to make soft speech crisp and legible.
   - **Treble Boost**: Elevated 4kHz and 12kHz for heightened clarity and detail.
   - **Rock / Cinematic**: Dynamic V-curve shaping for impactful audio.

---

## 💬 Subtitles & Synchronization Engine

### Supported Subtitle Formats:
- **SubRip (`.srt`)**: Full timestamp and basic formatting support.
- **WebVTT (`.vtt`)**: Native cue alignment, line positioning, and styling.
- **SubStation Alpha (`.ass` / `.ssa`)**: Strips styling tags for clean, synchronized cue rendering.
- **Embedded MKV Tracks**: Extracted on-the-fly during file loading.

### Subtitle Customization:
- **Live Sync Calibration**: Easily fix out-of-sync audio/subtitles by tapping <kbd>[</kbd> or <kbd>]</kbd>.
- **Font & Sizing**: Choose from small (14px) up to extra large (28px).
- **Background Contrast**: Choose between transparent, translucent dark box, or solid high-contrast backgrounds.
- **Custom Color Palettes**: White, Yellow, Green, Cyan, and Amber text styling.

---

## 🔖 Timeline Bookmarks & Chapters

- Press <kbd>B</kbd> while watching to immediately mark a scene.
- Assign **color badges** (Blue, Emerald, Purple, Amber, Rose) to categorize quotes, highlights, or study notes.
- Markers appear directly on the playback seekbar—hovering over a bookmark previews its label and time.
- All bookmarks persist automatically in **IndexedDB** keyed to the video file name or URL.

---

## 📂 Media Library & Persistent History

- **Local Folder Indexing**: Use the **Folder Library** tab to select an entire folder of movies or episodes. The player indexes video metadata (file name, size, last modified) using the **File System Access API** without uploading or copying files.
- **Continue Watching Cards**: Return to any video anytime—the player saves your precise second and completion state.
- **Smart Queueing**: Drag and drop multiple files to create instant playlists with continuous playback and repeat modes.

---

## 🛠️ Developer Guide

### Project Directory Structure

```
cine-media-player/
├── public/                       # Extension icons and static assets
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
├── scripts/                      # Build automation
│   ├── build-extension.js        # Multi-target bundler (Chrome & Firefox)
│   └── package-xpi.js            # Automated Firefox .xpi package generator
├── src/
│   ├── browser/                  # Universal Browser API Abstraction
│   │   ├── browserAPI.ts         # Unified interface for Chrome/Firefox/Web
│   │   ├── fileSystem.ts         # File System Access API integration
│   │   ├── indexedDB.ts          # History & bookmarks database layer
│   │   ├── runtime.ts            # Messaging bus
│   │   ├── storage.ts            # Cross-platform persistent key-value store
│   │   ├── tabs.ts               # Tab creation & focusing
│   │   └── types.ts              # Global type definitions
│   ├── components/               # Modular UI Components
│   │   ├── AudioEffects/         # EQ modal & audio nodes
│   │   ├── Bookmarks/            # Bookmark list & timeline pins
│   │   ├── Common/               # Modal, Tooltip, Toast, Slider primitives
│   │   ├── EmptyState/           # Landing dropzone & sample loader
│   │   ├── KeyboardShortcuts/    # Shortcut cheat sheet
│   │   ├── Playlist/             # Queue, History, Bookmarks, and Library views
│   │   ├── Settings/             # Subtitle & player preferences
│   │   └── VideoPlayer/          # Video viewport, custom overlay controls
│   ├── extension/                # Browser Extension Specifics
│   │   ├── background/           # Background Service Worker
│   │   ├── content/              # Content Script (Page video detector)
│   │   ├── popup/                # Popup React UI
│   │   ├── manifest.chrome.json  # Chrome MV3 manifest
│   │   └── manifest.firefox.json # Firefox MV2 manifest
│   ├── hooks/                    # React Custom Hooks
│   ├── utils/                    # Parsers (MKV, EBML, Subtitles, Formatters)
│   ├── App.tsx                   # Main Web App
│   └── main.tsx                  # Web Entry Point
├── index.html                    # Web Application HTML Entry
├── player.html                   # Extension Player HTML Entry
├── popup.html                    # Extension Toolbar Popup Entry
├── package.json
├── tsconfig.json
└── vite.config.ts
```

### Available NPM Scripts

| Command | Action |
| :--- | :--- |
| `npm run dev` | Starts Vite local development server on port 3000 |
| `npm run build` | Builds standard web application bundle into `dist/` |
| `npm run build:chrome` | Compiles Chrome MV3 extension into `dist-chrome/` |
| `npm run build:firefox` | Compiles Firefox MV2 extension into `dist-firefox/` |
| `npm run build:xpi` | Compiles Firefox add-on and packages into `release/*.xpi` |
| `npm run build:all` | Compiles Chrome, Firefox, and packages the Firefox `.xpi` |
| `npm run lint` | Runs TypeScript compiler (`tsc --noEmit`) to verify types |
| `npm run clean` | Removes all compiled output directories (`dist`, `dist-*`, `release`) |

---

## ❓ Troubleshooting & FAQ

#### Q: Why doesn't audio play on certain MKV files?
> **Answer**: Some MKV files contain **AC-3**, **E-AC-3 (Dolby Digital Plus)**, or **DTS** audio tracks which browsers cannot decode due to commercial codec licensing. Cine Media Player detects this and displays a one-click lossless `ffmpeg` remux command to convert the audio to AAC in seconds without re-encoding video:
> ```bash
> ffmpeg -i your_movie.mkv -c:v copy -c:a aac output.mp4
> ```

#### Q: How do I load external subtitles?
> **Answer**: Simply drag and drop any `.srt`, `.vtt`, or `.ass` file directly over the playing video, or click the **Subtitles (CC)** button and choose **Upload Subtitle File**.

#### Q: Is my data sent to any servers?
> **Answer**: **No.** Cine Media Player is strictly client-side. Your videos, subtitles, watch history, and bookmarks never leave your computer.

---

## 🔒 Security & Privacy Policy

- **Zero External Telemetry**: No third-party tracking scripts, cookies, or remote analytics are present.
- **Client-Side Sandbox**: All video decoding, Web Audio manipulation, and subtitle parsing occur locally within your browser sandbox.
- **Local Persistence**: Data stored in IndexedDB or `chrome.storage.local` is private to your browser profile.
- **Content Security**: Extension manifests follow strict Content Security Policies (`script-src 'self'`) to protect against cross-site scripting (XSS).

---

## 🤝 Contributing

Contributions, bug reports, and feature requests are welcome!

1. Fork the repository.
2. Create a descriptive feature branch (`git checkout -b feature/awesome-feature`).
3. Commit your changes (`git commit -m 'Add awesome feature'`).
4. Push to your branch (`git push origin feature/awesome-feature`).
5. Open a Pull Request.

---

## 📄 License

This project is licensed under the **MIT License**. See the [LICENSE](LICENSE) file for complete details.

---

<p align="center">
  Built with ❤️ for cinephiles and developers everywhere.
</p>

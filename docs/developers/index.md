# Developer Documentation

Cine Media Player builds from a single **React 19 + TypeScript** codebase into three targets: a standalone web SPA (`dist/`), a Chromium Manifest V3 extension (`dist-chrome/`), and an AMO-compliant Firefox Manifest V2 extension (`dist-firefox/` and `release/cine-media-player-v1.1.0.xpi`).

## Build & System Architecture

<ThemeDiagram
  file="10-build-release-pipeline.svg"
  alt="Build, XPI Packaging, and GitHub Pages Deployment Pipeline"
  caption="Automated Vite + esbuild multi-target compilation, pure Node PKZip .xpi packaging, and GitHub Pages CI"
/>

For deeper technical blueprints—including Mermaid sequence/ER/state diagrams and per-module exports—browse the [Architecture & Technical Docs](/architecture/) section.

### Key Architectural Layers

1. **Multi-Entry Vite Application (`vite.config.ts`)**:
   - `index.html` → Standalone Web Player (`src/main.tsx` → `App.tsx`)
   - `player.html` → Dedicated Extension Player Tab (`src/main.tsx` → `App.tsx`)
   - `popup.html` → Extension Toolbar Popup (`src/extension/popup/main.tsx` → `Popup.tsx`)
2. **Browser Abstraction Layer (`src/browser/`)**:
   - `browserAPI.ts`: Unified runtime interface abstracting `browser.*` (Firefox), `chrome.*` (Chromium), and standard web fallbacks.
   - `storage.ts`: Async wrapper preferring `browser.storage.local`, then `chrome.storage.local`, falling back to `window.localStorage`.
   - `indexedDB.ts`: Manages `CineMediaPlayerDB` object stores (`history`, `folders`, `libraryItems`).
   - `fileSystem.ts`: Handles `showOpenFilePicker()` / `showDirectoryPicker()` with `<input type="file">` / `webkitdirectory` fallbacks for Firefox.
   - `tabs.ts` & `runtime.ts`: Single-tab player focusing and cross-context command routing.
3. **Extension Scripts (`src/extension/`)**:
   - `background/background.ts`: Registers context menus (`Open Video in Cine Media Player`, `Open Cine Media Player`), listens for `commands` shortcuts, and routes URLs/commands to `player.html`.
   - `content/content.ts`: Responds to `DETECT_VIDEOS`, inspects `<video>` elements, filters probable ads, and renders an interactive DOM picker using `document.createElement()` and `textContent` (zero `innerHTML`).
4. **Media & Container Parsers (`src/utils/` & `src/hooks/`)**:
   - `useVideoPlayer.ts`: `<video>` event lifecycle, Web Audio `GainNode` (200% boost), `fastSeek()` keyframe seeking, and subtitle cue matching.
   - `mkvSubtitleParser.ts` & `mkvDiagnostics.ts`: Client-side EBML binary demuxer extracting Matroska track info and embedded text subtitles.
   - `srtParser.ts`, `vttParser.ts`, `assParser.ts`, `screenshot.ts`.

---

## Technology Stack

| Layer | Technology | Version (from `package.json`) |
| :--- | :--- | :--- |
| **UI Framework** | React & React DOM | `^19.0.1` |
| **Language** | TypeScript | `~5.8.2` |
| **Styling** | Tailwind CSS & `@tailwindcss/vite` | `^4.1.14` |
| **Bundler** | Vite & `@vitejs/plugin-react` | `^6.2.3` / `^5.0.4` |
| **Extension Script Bundler** | esbuild | `^0.25.0` |
| **Icons & Motion** | `lucide-react` & `motion` | `^0.546.0` / `^12.23.24` |
| **Documentation Site** | VitePress (isolated in `docs/`) | `^1.6.4` |

---

## Repository Structure

```text
cine-media-player/
├── .github/workflows/                # GitHub Pages docs deployment workflow
├── docs/                             # Isolated VitePress documentation website
│   ├── .vitepress/                   # VitePress config, custom VLC theme & Vue components
│   ├── public/                       # Docs icons, SVGs, robots.txt, and screenshots/
│   ├── svg/                          # Live animated SMIL SVGs referenced by README.md
│   └── ...                           # Markdown documentation sections
├── public/                           # Extension PNG icons (16x16, 48x48, 128x128)
├── scripts/
│   ├── build-extension.js            # Multi-target builder (chrome / firefox)
│   ├── generate-icons.js             # Zero-dependency RGBA PNG icon generator
│   └── package-xpi.js                # Zero-dependency PKZip .xpi packager
├── src/
│   ├── browser/                      # Cross-browser storage, IndexedDB, FileSystem & tabs APIs
│   ├── components/                   # React 19 UI (PlayerControls, SubtitleMenu, Settings, etc.)
│   ├── extension/                    # background.ts, content.ts, popup/, manifests (MV2 & MV3)
│   ├── hooks/                        # useVideoPlayer, useKeyboardShortcuts, useFullscreen, useLocalStorage
│   ├── types/                        # TypeScript interfaces
│   ├── utils/                        # MKV EBML demuxer, SRT/VTT/ASS parsers, screenshot helper
│   ├── App.tsx                       # Root player application
│   └── main.tsx                      # Entry point
├── CONTRIBUTING.md
├── LICENSE
├── index.html                        # Standalone Web Player HTML
├── player.html                       # Extension Dedicated Tab HTML
├── popup.html                        # Extension Popup HTML
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## Development Environment Setup

### Prerequisites
- **Node.js**: `v18+` (`v20` or `v22` recommended)
- **npm**: `v9+`
- **Git**

### Install Extension Dependencies

```bash
git clone https://github.com/your-username/cine-media-player.git
cd cine-media-player
npm install
```

### Install Documentation Dependencies (Optional)

Documentation dependencies stay isolated inside `docs/package.json`:

```bash
npm --prefix docs install
```

---

## Running & Building Commands

All commands below match `package.json`:

### 1. Run Standalone Web App Locally

```bash
npm run dev
```

Starts Vite on `http://localhost:3000`.

### 2. Build Browser Extensions

| Command | Output | Details |
| :--- | :--- | :--- |
| `npm run build` | `dist/` | Compiles standalone Vite web app |
| `npm run build:chrome` | `dist-chrome/` | Builds UI (`NODE_ENV=production`), bundles `background.js` & `content.js` with esbuild, writes Chrome MV3 `manifest.json` + icons |
| `npm run build:firefox` | `dist-firefox/` | Same pipeline using `src/extension/manifest.firefox.json` (MV2) |
| `npm run build:xpi` | `release/cine-media-player-v1.1.0.xpi` | Builds Firefox MV2 extension and packages a PKZip `.xpi` via `scripts/package-xpi.js` |
| `npm run build:all` | `dist-chrome/`, `dist-firefox/`, `release/*.xpi` | Runs Chrome, Firefox, and XPI targets sequentially |
| `npm run clean` | — | Removes `dist`, `dist-chrome`, and `dist-firefox` |

### 3. Regenerate Extension PNG Icons

```bash
node scripts/generate-icons.js
```

Generates genuine 8-bit RGBA PNG icons (`16×16`, `48×48`, `128×128`) directly in `public/`.

---

## Validation & Linting

### TypeScript Type Checking

```bash
npm run lint
```

Runs `tsc --noEmit` across the extension source code.

### Mozilla Add-ons Validation (`addons-linter`)

```bash
npm run build:xpi
npx addons-linter release/cine-media-player-v1.1.0.xpi
```

Verify `0` errors and `0` warnings before submitting to AMO.

### Live Firefox Testing (`web-ext`)

```bash
npm run build:firefox
npx web-ext run --source-dir dist-firefox
```

---

## Documentation Website Commands

```bash
# Start local VitePress dev server
npm --prefix docs run docs:dev

# Build static documentation site into docs/.vitepress/dist
npm --prefix docs run docs:build

# Preview built documentation site
npm --prefix docs run docs:preview
```

For branch conventions, commit style, and PR review steps, read the [Contributing Guide](/contributing/).

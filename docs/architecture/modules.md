# Module Technical Reference

Complete module-by-module engineering reference grounded directly in the source files under `src/` and `scripts/`.

---

## 1. Browser & Storage Abstraction (`src/browser/`)

| Module Path | Core Responsibility | Key Exports / APIs | Dependencies |
| :--- | :--- | :--- | :--- |
| `src/browser/browserAPI.ts` | Unified facade isolating Firefox `browser.*`, Chromium `chrome.*`, and Web `window` fallbacks. | `browserAPI` (`.storage`, `.tabs`, `.runtime`, `.fileSystem`, `.indexedDB`, `.isFirefox()`, `.isChrome()`, `.notifications`, `.contextMenus`, `.commands`) | `storage.ts`, `tabs.ts`, `runtime.ts`, `fileSystem.ts`, `indexedDB.ts` |
| `src/browser/indexedDB.ts` | Manages `CineMediaPlayerDB` (`history`, `folders`, `libraryItems` object stores) for watch progress and local folders. | `indexedDBManager` (`.addHistoryItem`, `.getHistory`, `.getContinueWatching`, `.toggleFavorite`, `.saveFolder`, `.getFolders`, `.saveLibraryItems`) | IndexedDB API, `src/browser/types.ts` |
| `src/browser/fileSystem.ts` | Directory scanner using Chromium `showDirectoryPicker()` or `<input webkitdirectory>` fallback. | `fileSystem` (`.isSupported()`, `.pickDirectory()`, `.scanDirectory()`, `.pickDirectoryFallback()`, `.reopenFileHandle()`) | `src/browser/types.ts`, `src/utils/fileHelpers.ts` |
| `src/browser/storage.ts` | Key-value storage adapter prioritizing `browser.storage.local` / `chrome.storage.local` with `localStorage` fallback. | `storage` (`.get()`, `.set()`, `.remove()`, `.clear()`, `.isExtension()`) | WebExtension `storage` API / `window.localStorage` |
| `src/browser/tabs.ts` | Opens or focuses a single reusable `player.html` tab (`?src=...&title=...`), or dispatches `cine:open-video` in Web SPA mode. | `tabs` (`.openPlayer()`, `.getActiveTab()`) | WebExtension `tabs` & `windows` APIs |
| `src/browser/runtime.ts` | Cross-browser message bus (`sendMessage`, `onMessage`, `getURL`) with `cine:extension-message` custom event fallback. | `runtime` | WebExtension `runtime` API, `src/browser/types.ts` |
| `src/browser/types.ts` | Shared interfaces for extension messaging, watch history, folder library, and video sniffer results. | `WatchHistoryItem`, `LibraryFolder`, `LibraryItem`, `ExtensionMessageType`, `DetectedVideoInfo` | None |

---

## 2. Extension Entry Points (`src/extension/`)

| Module Path | Core Responsibility | Key Exports / Contracts | Dependencies |
| :--- | :--- | :--- | :--- |
| `src/extension/background/background.ts` | Registers context menus (`cine-open-media`, `cine-open-page-player`), handles global commands (`open-player`, `toggle-play`, `next-video`, `prev-video`), and routes `OPEN_PLAYER` / `OPEN_VIDEO_URL`. | Background event/service worker listeners | WebExtension `runtime`, `contextMenus`, `commands`, `tabs`, `windows` |
| `src/extension/content/content.ts` | Listens for `DETECT_VIDEOS`, scans DOM `<video>`/`<source>` nodes, filters probable tiny ad elements, and renders picker overlay using safe DOM APIs (`createElement` / `textContent`, zero `innerHTML`). | `scanPageForVideos()`, `showVideoSelectionModal()` | `src/browser/types.ts` |
| `src/extension/popup/Popup.tsx` | Toolbar popup UI reading up to 3 Continue Watching and 5 recent history entries from IndexedDB, launching the player tab, or triggering page video detection. | `Popup` React component | `browserAPI`, `formatTime.ts` |
| `src/extension/manifest.firefox.json` | Firefox MV2 manifest declaring `gecko.id`, `strict_min_version: "109.0"`, `data_collection_permissions: { required: ["none"] }`, permissions (`storage`, `contextMenus`, `activeTab`), and global commands. | Static manifest JSON | Extension build script |
| `src/extension/manifest.chrome.json` | Chromium MV3 manifest declaring service worker `background.js` and permissions (`storage`, `contextMenus`, `activeTab`, `scripting`). | Static manifest JSON | Extension build script |

---

## 3. Core Hooks & State (`src/hooks/`, `src/App.tsx`, `src/types/`)

| Module Path | Core Responsibility | Key Exports / Contracts | Dependencies |
| :--- | :--- | :--- | :--- |
| `src/App.tsx` | Root coordinator managing playlist state, local/sample media loading, MKV diagnostics & subtitle extraction triggers, bookmark CRUD, IndexedDB sync, and active modals/drawers. | `App` (`DEFAULT_PLAYER_SETTINGS`, `DEFAULT_SUBTITLE_SETTINGS`) | All UI components, `useVideoPlayer`, `browserAPI`, `utils/*` |
| `src/hooks/useVideoPlayer.ts` | Controls `<video>` playback lifecycle, `fastSeek()` + 450ms coalescing, `200ms` buffer spinner debounce, `600ms` position save debounce, Web Audio `GainNode` up to `2.0x`, PiP, and active subtitle cue resolution with `syncOffset`. | `useVideoPlayer()` | `useLocalStorage`, `src/types/index.ts` |
| `src/hooks/useKeyboardShortcuts.ts` | Global keydown handler ignoring editable form controls and mapping `Space/K`, `←/→`, `J/L`, `↑/↓`, `M`, `F`, `P`, `N`, `Shift+P`, `C`, `S`, `A`, `B`, `Shift+M`, `Shift+S`, `Shift+B`, `O`, `?`, `Esc`. | `useKeyboardShortcuts()` | React hooks |
| `src/hooks/useFullscreen.ts` | Cross-browser vendor-prefixed Fullscreen API wrapper (`fullscreenchange`, `webkit`, `moz`). | `useFullscreen()` | Browser DOM Fullscreen API |
| `src/hooks/useLocalStorage.ts` | Synchronizes React state synchronously with `window.localStorage` and asynchronously with `extensionStorage`. | `useLocalStorage<T>()` | `src/utils/extensionStorage.ts` |
| `src/types/index.ts` | Core TypeScript domain models (`PlaylistItem`, `SubtitleCue`, `SubtitleTrack`, `SubtitleSettings`, `PlayerSettings`, `PlayerState`, `VideoMetadata`, `VideoBookmark`, `EqualizerBand`). | TypeScript interfaces & unions | None |

---

## 4. Parsers, Diagnostics & Utilities (`src/utils/`)

| Module Path | Core Responsibility | Key Exports / Contracts | Dependencies |
| :--- | :--- | :--- | :--- |
| `src/utils/mkvSubtitleParser.ts` | Client-side Matroska/EBML binary parser extracting UTF-8 `SRT`, `WebVTT`, and `ASS/SSA` embedded subtitle tracks (scans up to `128 MB`). | `extractMkvSubtitles()`, `isMkvFile()` | `srtParser.ts`, `vttParser.ts`, `assParser.ts` |
| `src/utils/mkvDiagnostics.ts` | Reads up to `16 MB` EBML headers to identify video/audio CodecIDs, flag unsupported codecs (HEVC, MPEG-1/2, VC-1, DTS, 10-bit Hi10P), and generate `ffmpeg` commands. | `inspectAndDiagnoseMkv()`, `isMkvContainer()` | `src/types/index.ts` |
| `src/utils/srtParser.ts` | Parses `.srt` captions, strips HTML/ASS tags safely, and generates WebVTT Blob URLs. | `parseSRT()`, `cuesToWebVTT()`, `createVttBlobUrl()` | `src/types/index.ts` |
| `src/utils/vttParser.ts` | Parses `.vtt` WebVTT files into clean `SubtitleCue[]` objects. | `parseVTT()` | `src/types/index.ts` |
| `src/utils/assParser.ts` | Parses `.ass`/`.ssa` `[Events]` Dialogue rows, preserves `\N` line breaks, strips override blocks (`{\...}`). | `parseASS()`, `assTimeToSeconds()`, `cleanAssText()` | `src/types/index.ts` |
| `src/utils/screenshot.ts` | Draws native-resolution `<video>` frame onto offscreen canvas, burns active subtitle text if enabled, triggers download, and copies PNG to clipboard. | `captureVideoScreenshot()` | `formatTime.ts`, Canvas 2D API |
| `src/utils/fileHelpers.ts` | Detects video/subtitle extensions, generates stable video storage IDs, formats byte sizes, and reads `File` objects as UTF-8 text. | `isVideoFile()`, `isSubtitleFile()`, `formatFileSize()`, `generateVideoId()`, `readFileAsText()` | Browser File API |
| `src/utils/sampleMedia.ts` | Catalog of open-source sample media items (Big Buck Bunny, Sintel, Tears of Steel, Elephants Dream, Cosmos Laundromat, HEVC MKV diagnostic sample). | `SAMPLE_VIDEOS` | `src/types/index.ts` |
| `src/utils/extensionStorage.ts` | Lightweight helper wrapping `browser.storage.local` / `chrome.storage.local` / `localStorage`. | `extensionStorage` | Browser / WebExtension storage APIs |
| `src/utils/formatTime.ts` | Formats timestamps (`HH:MM:SS` / `MM:SS`), remaining countdown strings (`-MM:SS`), and parses user bookmark time strings. | `formatTime()`, `formatRemainingTime()`, `parseTimeString()` | None |

---

## 5. Build & Packaging Scripts (`scripts/`)

| Script Path | Core Responsibility | Output Artifact |
| :--- | :--- | :--- |
| `scripts/build-extension.js` | Forces `NODE_ENV=production`, runs `vite build`, bundles `background.ts` and `content.ts` with `esbuild`, and copies icons + target manifest (`chrome` MV3 or `firefox` MV2). | `dist-chrome/` or `dist-firefox/` |
| `scripts/package-xpi.js` | Pure Node PKZip creator archiving `dist-firefox/` cleanly into an AMO-ready `.xpi` package without `node_modules` or dev files. | `release/cine-media-player-v1.1.0.xpi` |
| `scripts/generate-icons.js` | Deterministic Node RGBA PNG encoder producing valid `16×16`, `48×48`, and `128×128` PNG files compliant with AMO image checks. | `public/icon16.png`, `icon48.png`, `icon128.png` |

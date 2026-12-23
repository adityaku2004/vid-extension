# Release Notes / Changelog

All notable releases of **Cine Media Player** are documented here in reverse chronological order. Only verified version history from the repository (`package.json`, `manifest.firefox.json`, `manifest.chrome.json`) is listed.

<ReleaseTimeline />

---

## v1.1.0 — Smart Media Library, Timeline Preview & Seeking Fixes

**Release Date:** 2026-12-23 (Current Repository Release `1.1.0`)
**Targets:** Mozilla Firefox (Manifest V2, Gecko `109.0+`), Chromium (Manifest V3), Standalone Web App (`dist/`)

### Added
- **Smart Media Library & Media Center**: Upgraded `CineMediaPlayerDB` (IndexedDB schema v3) with dedicated **TV Shows**, **Playlists**, **Collections**, **Continue Watching**, **Recently Added**, **Most Played**, and **Library Settings** sections alongside a cinematic **Featured Hero** banner and collapsible sidebar navigation.
- **TV Show & Playlist Queue Playback**: Added automatic episode parsing (`mediaParser.ts`), season/episode grouping (`TVShowsView.tsx`), custom playlist management (`PlaylistsView.tsx`), and sequential autoplay queuing directly inside the main player.
- **Video Details & Metadata Management**: Added `VideoDetailsModal.tsx`, `CollectionModal.tsx`, and `libraryMetadata.ts` for rich local metadata editing, poster/thumbnail management, and library organization.
- **VLC-Style Timeline Hover Preview**: Added floating thumbnail and timestamp preview when hovering across the playback seekbar without interrupting, pausing, or seeking the main video element.

### Improvements
- **Packaging & Release Bump**: Updated repository, Firefox MV2 manifest, Chrome MV3 manifest, docs, and XPI packaging output to `v1.1.0` (`release/cine-media-player-v1.1.0.xpi`) while preserving Mozilla AMO `data_collection_permissions: { required: ["none"] }`.

### Bug Fixes
- **Accurate Backward Seeking**: Fixed backward seek jumps moving further than the configured interval (e.g., 6s or 9s instead of 3s) so repeated step-back actions match the user's setting precisely.

---

## v1.0.0 — Initial Extension & Player Release

**Release Date:** 2026 (Previous Release `1.0.0`)
**Targets:** Mozilla Firefox (Manifest V2, Gecko `109.0+`), Chromium (Manifest V3), Standalone Web App (`dist/`)

### Added
- **Dedicated Player & Toolbar Extension**: Launched `player.html` dedicated tab orchestration (`background.ts`), toolbar popup (`Popup.tsx`) with **Continue Watching** and **Detect Videos on Current Page**, and safe-DOM video sniffer (`content.ts`).
- **Local & Folder Media Playback**: Added drag-and-drop playback for `.mp4`, `.mkv`, `.webm`, `.mov`, `.m4v`, `.ogv`, and `.avi` files plus local folder indexing (`LibraryFolderView.tsx`, `fileSystem.ts`).
- **MKV / EBML Container Engine**: Implemented client-side EBML parsing (`mkvSubtitleParser.ts`, `mkvDiagnostics.ts`) to extract embedded text subtitles (`S_TEXT/UTF8`, `S_TEXT/WEBVTT`, `S_TEXT/ASS`, `S_SSA`, `S_ASS`) and inspect video/audio track codecs with FFmpeg diagnostics (`CodecDiagnosticModal.tsx`) and audio-only visualizer fallback (`AudioOnlyVisualizer.tsx`).
- **Multi-Track Subtitle Engine**: Added parsers for `.srt`, `.vtt`, `.ass`, `.ssa`, `.sub`, and `.sbv`, live `±0.5s` sync offsets, and customizable typography/placement/opacity (`SubtitleMenu.tsx`, `SubtitleOverlay.tsx`).
- **200% Web Audio Volume Boost**: Added Web Audio `AudioContext` + `GainNode` preamp scaling up to `2.0x` alongside the 10-band Equalizer console UI (`AudioEqualizerModal.tsx`).
- **Timeline Bookmarks, History & Screenshots**: Added `CineMediaPlayerDB` IndexedDB persistence for Watch History & Favorites, color-coded seekbar bookmark pins (`BookmarksList.tsx`), and PNG frame screenshots (`Shift + S`).
- **Cross-Browser Build & Packaging Automation**: Added `scripts/build-extension.js`, `scripts/generate-icons.js`, and zero-dependency `scripts/package-xpi.js` producing `release/cine-media-player-v1.0.0.xpi`.

### Improvements
- **Fast Keyframe Seeking**: Implemented native `video.fastSeek()` with `450ms` rapid keypress coalescing, optimistic UI timeline state, `200ms` buffering spinner debounce, and `600ms` debounced storage saves in `src/hooks/useVideoPlayer.ts`.
- **AMO Validation & Security Hardening**:
  - Added `browser_specific_settings.gecko.data_collection_permissions: { required: ["none"] }` to `src/extension/manifest.firefox.json`.
  - Regenerated genuine RGBA PNG icons (`16×16`, `48×48`, `128×128`) via `scripts/generate-icons.js`.
  - Eliminated dynamic `innerHTML` in `src/extension/content/content.ts` in favor of safe DOM construction (`document.createElement`, `textContent`, `appendChild`).
  - Enforced `NODE_ENV=production` during extension compilation (`scripts/build-extension.js`) and added `browser.*` API compatibility in `src/browser/browserAPI.ts` and `background.ts`.

### Bug Fixes
- Fixed Firefox `addons-linter` validation failures regarding missing `data_collection_permissions`, PNG icon encoding, `content.js` DOM warnings, and development-mode React bundle warnings.

---

<!-- Future Release Template
## v1.2.0 — YYYY-MM-DD

### Added
- ...

### Improvements
- ...

### Bug Fixes
- ...

### Breaking Changes
- ...
-->

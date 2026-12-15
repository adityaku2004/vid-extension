# Features

<script setup>
import { withBase } from 'vitepress';
</script>

Cine Media Player brings desktop-style local and web media playback directly into Firefox and Chromium browsers without uploading files to external servers. Every capability documented below reflects the verified source implementation in `src/`.

<FeatureEcosystemMap />

### Dedicated Feature Guides

<div class="cine-card-grid">
  <a :href="withBase('/features/mkv-playback')" class="cine-feature-card">
    <h3>MKV Playback &amp; Diagnostics</h3>
    <p>EBML container inspection, audio-only visualizer fallback, and FFmpeg repair commands.</p>
  </a>
  <a :href="withBase('/features/subtitles')" class="cine-feature-card">
    <h3>Multi-Track Subtitles</h3>
    <p>Embedded MKV &amp; external SRT/VTT/ASS/SSA/SUB/SBV parsing with live ±0.5s sync.</p>
  </a>
  <a :href="withBase('/features/audio-boost')" class="cine-feature-card">
    <h3>200% Audio Amplification</h3>
    <p>Web Audio GainNode boost (0%–200%) plus honest 10-band EQ planned DSP status.</p>
  </a>
  <a :href="withBase('/features/local-library')" class="cine-feature-card">
    <h3>Local Files &amp; Folder Library</h3>
    <p>Drag-and-drop queues, File System Access directory indexing, and sample demos.</p>
  </a>
  <a :href="withBase('/features/history-bookmarks')" class="cine-feature-card">
    <h3>Watch History &amp; Bookmarks</h3>
    <p>IndexedDB Continue Watching, ResumePrompt, Favorites, and timeline pins.</p>
  </a>
  <a :href="withBase('/features/controls-sniffer')" class="cine-feature-card">
    <h3>Controls, Shots &amp; Web Sniffer</h3>
    <p>Mouse/touch gestures, PNG frame screenshots, context menu, and webpage video picker.</p>
  </a>
</div>

---

## 1. Advanced Video Playback

### Description
A distraction-free HTML5 `<video>` stage (`src/components/VideoPlayer/VideoPlayer.tsx`) wrapped in custom React 19 controls, aspect ratio overrides, Picture-in-Picture, frame screenshots, and auto-hiding HUD overlays.

### How It Works
- Binds directly to the browser's native hardware-accelerated HTML5 media pipeline (`preload="auto"`, `playsInline`, `crossOrigin="anonymous"`).
- **Speed Control (`PlaybackSpeedMenu.tsx`)**: Quick presets from `0.25x` to `3.0x` plus fine-tuning buttons (`±0.05x`) spanning `0.20x` to `4.0x`.
- **Aspect Ratio Modes**: Cycles `contain` (Original), `cover` (Crop), `16:9`, `4:3`, `21:9`, and `fill` (Stretch) via CSS `object-fit` and `aspect-ratio`.
- **Frame Screenshots (`src/utils/screenshot.ts`)**: Renders the active `<video>` frame onto an offscreen canvas (with optional active subtitle line burned in) and downloads a PNG file.

### How to Use It
1. Open a local video or stream in `player.html`.
2. Use the bottom bar to adjust speed (`S`), aspect ratio (`A`), loop (`Repeat`), Picture-in-Picture (`P`), fullscreen (`F`), or screenshots (`Shift + S`).
3. Right-click anywhere on the video stage to open the custom `PlayerContextMenu` for quick access to stats and actions.

<ScreenshotSlot
  title="Main Player Interface"
  filename="player-main.png"
  description="Full player viewport with TopInfoBar, auto-hiding bottom control bar, timeline bookmarks, and active subtitle overlay."
  capture-hint="Play any MP4 or MKV file, hover over the bottom controls, and save a screenshot as player-main.png."
/>

### Limitations
- Codec support depends on the host browser's HTML5 media decoders; Cine Media Player does not ship a WASM software video decoder.

---

## 2. MKV Format Support

### Description
Client-side Matroska (`.mkv`) container inspection, embedded text subtitle extraction, and codec health diagnostics (`src/utils/mkvSubtitleParser.ts` and `src/utils/mkvDiagnostics.ts`).

### How It Works
- **Container Detection (`isMkvContainer`)**: Checks the `.mkv` file extension and inspects the first 32 bytes for the EBML magic header (`0x1A 0x45 0xDF 0xA3`).
- **Stream Diagnostics (`inspectAndDiagnoseMkv`)**: Reads up to the first `16 MB` to parse Matroska `Tracks` elements (`TrackType`, `CodecID`, resolution, pixel bit depth, audio channels, and sampling frequency).
- **Audio-Only Visualizer Fallback (`AudioOnlyVisualizer.tsx`)**: When a container holds an audio stream that Firefox/Chrome can decode alongside an unsupported video stream (e.g., HEVC/H.265, MPEG-2, or 10-bit Hi10P AVC), the player keeps audio playing cleanly with a live visualizer and opens `CodecDiagnosticModal.tsx` with copy-ready `ffmpeg` transcode and lossless remux commands.

<div class="cine-svg-frame">

![MKV EBML Demuxer and FastSeek Architecture](/svg/mkv-subtitle-live.svg)

</div>

### How to Use It
1. Drop an `.mkv` file onto the player dropzone or select it via **Browse Local Video**.
2. Embedded text subtitle tracks are automatically parsed and attached to the **CC** menu.
3. Click the **Stream Diagnostic** button in the top bar (or open it from the context menu) to inspect detected video/audio codecs and copy `ffmpeg` conversion commands if video frames fail to render.

### Limitations
- Subtitle cue extraction scans up to the first `128 MB` of an `.mkv` file (`MAX_PARSE_SIZE`) to keep browser memory responsive.
- Playback of video streams inside `.mkv` still relies on browser codec support (`H.264 8-bit`, `VP8`, `VP9`, `AV1`, `Theora` are broadly supported; `HEVC/H.265` and `MPEG-2` are flagged as browser-incompatible when hardware/OS decoding is absent).

---

## 3. Multi-Track Subtitle Support

### Description
Full client-side subtitle engine supporting multiple embedded MKV tracks and external subtitle files (`SubtitleMenu.tsx`, `SubtitleOverlay.tsx`).

### How It Works
- **Supported Formats**:
  - External files (`src/utils/fileHelpers.ts`): `.srt`, `.vtt`, `.ass`, `.ssa`, `.sub`, `.sbv`
  - Embedded MKV codecs (`src/utils/mkvSubtitleParser.ts`): `S_TEXT/UTF8`, `S_TEXT/WEBVTT`, `S_TEXT/ASS`, `S_SSA`, `S_ASS`
- Parsers (`srtParser.ts`, `vttParser.ts`, `assParser.ts`) normalize cue timestamps into seconds and match active cues in `useVideoPlayer.ts` on every playback tick after applying `subtitleSettings.syncOffset`.

### How to Use It
1. Drag and drop subtitle files alongside your video or onto an actively playing video.
2. Or click the **CC** icon in the bottom control bar and choose **Load File (.srt / .vtt / .ass)**.
3. Switch between any loaded or extracted track, toggle captions with `C`, or adjust live timing by `±0.5s` directly inside the popover.

<ScreenshotSlot
  title="Subtitle Track Selection & Styling"
  filename="subtitle-menu.png"
  description="The SubtitleMenu popover showing available MKV/external tracks, font size pills, placement options, color presets, opacity slider, and ±0.5s sync controls."
  capture-hint="Click the CC button in PlayerControls while a multi-track MKV or external subtitle is loaded."
/>

### Limitations
- Image-based subtitle formats inside MKV containers (such as PGS `.sup` or VobSub `.idx`/`.sub`) are not OCR'd or rendered; only text-based subtitle tracks (`S_TEXT/*`, `S_ASS`, `S_SSA`) are extracted.
- Complex ASS/SSA positioning tags are stripped to clean readable text via `cleanAssText()`.

---

## 4. Audio Boost up to 200%

### Description
Web Audio API preamp pipeline (`useVideoPlayer.ts`) coupled with a 10-band equalizer console (`AudioEqualizerModal.tsx`).

### How It Works
- Standard HTML5 `<video>.volume` stops at `1.0` (`100%`).
- When **Audio Boost** is enabled (`playerSettings.audioBoost = true`) and volume is raised above `100%`, `useVideoPlayer.ts` builds a Web Audio graph:
  - `AudioContext` → `MediaElementAudioSourceNode` → `GainNode` (`gain.value` up to `2.0`) → `AudioDestinationNode`.
- The **Audio Effects & Equalizer** modal displays a 10-band console (`60Hz` to `16kHz`, `±12 dB`) with 6 presets (`Flat`, `Cinema`, `Bass Boost`, `Vocal Enhancer`, `Night Mode (Quiet)`, `Rock`).

<div class="cine-svg-frame">

![Web Audio API 200% Boost Pipeline](/svg/audio-pipeline-live.svg)

</div>

### How to Use It
1. Press `Shift + B` or open **Audio Effects & Equalizer** from the top bar (`Sliders` / equalizer trigger) or **Settings → Playback**.
2. Drag the volume slider past `100%` (or press `ArrowUp` / swipe up on the right half of the player) to boost volume up to `200%`.

### Limitations
- **Audio Equalizer DSP Status (Planned)**: While the `GainNode` up to `200%` is fully wired to live audio output in `useVideoPlayer.ts`, connecting the 10 visual `AudioEqualizerModal` sliders to live `BiquadFilterNode` filters in the Web Audio graph is currently **planned** (at present, the modal updates UI presets/sliders and toggles the active 200% Volume Boost).
- Cross-origin remote video streams that do not send CORS headers (`Access-Control-Allow-Origin`) may block `MediaElementAudioSourceNode` amplification due to browser Web Audio security rules.

---

## 5. Watch History

### Description
Persistent local watch history, **Continue Watching** detection, **Favorites** filtering, and **Auto-Resume** prompts powered by `IndexedDB` (`src/browser/indexedDB.ts`).

### How It Works
- Every ~4 seconds during playback (and upon crossing `95%` completion), `App.tsx` writes a `WatchHistoryItem` to the `CineMediaPlayerDB` IndexedDB `history` store.
- Items between `5s` and `95%` completion appear under **Continue Watching** in both the toolbar extension popup (`Popup.tsx`) and the **History** tab inside `PlaylistPanel.tsx`.
- Individual per-video timestamps are also cached under `cine_video_positions` in `browser.storage.local` / `localStorage` so `ResumePrompt.tsx` can offer an instant **Resume** banner when re-opening a video (`>10s` saved).

### How to Use It
1. Open the extension popup from the Firefox toolbar to view **Continue Watching** and **Recently Played**, or open the **Playlist / Drawer** inside the player and select the **History** tab.
2. Filter by **All**, **Continue**, or **Favorites** (toggle stars on any entry), or click the trash icon to remove individual entries or clear all history.

<ScreenshotSlot
  title="Watch History & Continue Watching"
  filename="watch-history.png"
  description="The HistoryList panel inside PlaylistPanel showing progress bars, completion status, Favorites filter, and local file re-selection notice."
  capture-hint="Open the Playlist drawer in the player and switch to the History tab after playing one or more videos."
/>

### Limitations
- **Local file security rule**: Browsers do not allow web pages or extensions to silently re-read raw local disk `File` objects across browser restarts without user gesture. Remote URLs resume in one click, whereas local files display `"File needs to be selected again on resume"` so you can pick the file again securely.

---

## 6. Local File Playback

### Description
Zero-upload local playback of single files, multi-file queues, and local media folders (`EmptyState.tsx`, `src/browser/fileSystem.ts`, `LibraryFolderView.tsx`).

### How It Works
- Uses `URL.createObjectURL(file)` for local `File` instances dropped onto the window or selected via `<input type="file">`.
- `LibraryFolderView.tsx` uses `window.showDirectoryPicker()` (Chromium File System Access API) with automatic fallback to `<input webkitdirectory>` (Firefox) to index video files inside a chosen folder and store metadata in IndexedDB `folders` and `libraryItems` stores.
- Recognized extensions (`isVideoFile`): `.mp4`, `.mkv`, `.webm`, `.mov`, `.m4v`, `.ogv`, `.avi` (plus `.flv`, `.wmv`, `.ts` in `fileSystem.ts` picker filters).

### How to Use It
1. Drag and drop files anywhere on the initial landing screen or directly onto an active video (`GestureOverlay.tsx`).
2. Or open **Playlist Drawer → Library** and click **Add Folder to Library** to scan a local media directory.

### Limitations
- In Firefox (where `showDirectoryPicker` is not supported), `webkitdirectory` folder indexing populates the list for the current `File` selection, whereas persistent `FileSystemFileHandle` re-opening across restarts is only supported in browsers implementing `showDirectoryPicker`.

---

## 7. Playback Controls

### Description
Auto-hiding glassmorphic control surfaces (`TopInfoBar.tsx`, `PlayerControls.tsx`, `GestureOverlay.tsx`, `PlayerContextMenu.tsx`).

### How It Works
- Controls stay visible on hover, pause, or context-menu open, and fade out automatically after `2.8 seconds` of mouse inactivity during playback.
- Interactive touch/mouse gestures (`GestureOverlay.tsx`):
  - Single click/tap: Play/Pause (`260ms` double-click disambiguation)
  - Double-click center (`40%–60%` width): Toggle Fullscreen
  - Double-click left (`<40%`) or right (`>60%`): Seek `±skipSeconds`
  - Vertical drag/swipe on right side (`>45%` width): Live volume HUD (`0%`–`100%` or `200%`)

<ScreenshotSlot
  title="Playback Controls & Gesture HUD"
  filename="player-controls.png"
  description="Bottom control deck with Play/Pause, skip buttons, VolumeControl up to 200%, remaining time toggle, Bookmark/Screenshot/CC/Speed/PiP/Fullscreen buttons."
  capture-hint="Play a video, expand the VolumeControl or Speed menu, and capture the bottom bar."
/>

### Limitations
- Touch/swipe volume requires pointer drag on the right side of the canvas above the bottom control bar.

---

## 8. Video Navigation and Seeking

### Description
Low-latency keyframe seeking, playlist queue management, and color-coded timeline bookmarks (`useVideoPlayer.ts`, `Timeline.tsx`, `BookmarksList.tsx`).

### How It Works
- **Fast Keyframe Seeking (`seekTo` / `seekRelative`)**:
  - Uses native `video.fastSeek(clampedTime)` when available for rapid jumps to the nearest keyframe instead of waiting for full-frame decode.
  - Coalesces consecutive arrow-key presses within `450ms` (e.g., rapid taps add `+10s`, `+20s`, `+30s` before committing).
  - Applies optimistic React state updates immediately, debounces the buffering overlay by `200ms`, and debounces storage writes by `600ms`.
- **Timeline Bookmarks (`BookmarksList.tsx`)**: Save labeled, color-coded timestamps (`B`), render clickable pins directly on `Timeline.tsx`, search across bookmarks, and copy formatted scene notes.

### How to Use It
- Press `←` / `→` (`skipSeconds`, default `10s`), `Shift + ←/→` (`30s`), `Ctrl/Cmd + ←/→` (`60s`), or `J` / `L` (`±10s`).
- Press `B` to drop a bookmark at the current timestamp, or `Shift + M` to open the Bookmarks manager.

### Limitations
- `fastSeek()` jumps to the nearest intra-frame (keyframe) rather than exact frame boundaries when seeking with keyboard shortcuts; dragging the timeline scrubber uses exact `video.currentTime` seeking (`{ fast: false }`).

---

## 9. Subtitle Management

### Description
Integrated subtitle track switching, upload, styling, and synchronization (`SubtitleMenu.tsx` and `SettingsModal.tsx`).

### How It Works
- Lets users switch tracks on the fly, disable subtitles completely (`Off` or `C`), upload custom files mid-playback, and configure font size (`small`, `medium`, `large`, `extralarge`), font family (`sans`, `serif`, `mono`), color presets, background opacity (`0%`–`100%`), vertical screen position (`bottom`, `middle`, `top`), and timing offset (`syncOffset` in `0.5s` increments).

### How to Use It
- Click **CC** in `PlayerControls.tsx` for quick live adjustments, or open **Settings → Subtitles** for persistent styling preferences.

### Limitations
- Styled captions render via React `SubtitleOverlay.tsx` rather than native `<track>` elements, so external Picture-in-Picture windows may not display custom overlay subtitles inside the detached PiP frame.

---

## 10. Audio Track Selection & Inspection

### Description
Matroska audio stream inspection (`src/utils/mkvDiagnostics.ts`) and planned multi-audio track switching.

### How It Works (Implemented Today)
- When loading an `.mkv` file, `inspectAndDiagnoseMkv()` reads audio track entries (`TrackType === 2` / `A_*` CodecIDs) and identifies:
  - Codec name (`AAC`, `AAC-LC`, `MP3`, `Opus`, `Vorbis`, `FLAC`, `AC-3`, `E-AC-3`, `PCM`, `DTS`)
  - Browser compatibility flag (`DTS` is flagged incompatible)
  - Channel count, sampling frequency, and bit depth when present in EBML headers.
- Results appear inside `CodecDiagnosticModal.tsx` alongside FFmpeg remediation guidance.

<ScreenshotSlot
  title="Audio Track Inspection & Codec Diagnostic Modal"
  filename="codec-diagnostics.png"
  description="MKV Stream & Codec Diagnostic modal displaying video track compatibility, detected audio track details, and copy-ready FFmpeg commands."
  capture-hint="Load an MKV sample (such as the Cyberpunk Odyssey HEVC demo or any local MKV) and click the diagnostic button in TopInfoBar."
/>

### Planned Feature: Interactive Multi-Audio Track Switching
::: info Planned Feature
Interactive switching between multiple embedded audio tracks (e.g., Dual-Audio `Japanese` / `English` inside one `.mkv` or `.mp4` container) is **planned** and **not yet implemented** in the player UI. Standard Firefox and Chromium builds disable the `HTMLMediaElement.audioTracks` API by default behind browser preferences (`media.track.enabled` in Firefox), which prevents JavaScript players from switching audio streams natively without a custom demuxer/MSE audio pipeline.
:::

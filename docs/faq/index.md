# Frequently Asked Questions (FAQ)

## General

### What is Cine Media Player?
Cine Media Player is a VLC-inspired HTML5 media player and cross-browser extension (Firefox Manifest V2 and Chromium Manifest V3) built with React 19 and TypeScript. It adds local file/folder playback, client-side MKV inspection and subtitle extraction, multi-track subtitles, timeline bookmarks, local watch history, and 200% Web Audio boost right inside your browser.

### Does the extension work offline?
**Yes.** Once installed, the extension UI, MKV EBML parser, subtitle parsers (`.srt`, `.vtt`, `.ass`, `.ssa`, `.sub`, `.sbv`), IndexedDB watch history, bookmarks, and Web Audio boost execute **100% locally** inside your browser with zero backend servers. The only network-dependent action is playing remote HTTP/HTTPS video streams or loading the built-in open-source Blender sample videos.

### Can I play local video files?
**Yes.** Drag and drop files onto the landing screen or active player, click **Browse Local Video** (<kbd>O</kbd>), or index an entire folder via **Playlist → Library**. Local files are streamed via `URL.createObjectURL(file)` without ever leaving your computer.

---

## Formats, MKV & Codecs

### Does it support MKV files?
**Yes, with browser decoder awareness.** Cine Media Player automatically detects `.mkv` containers via their EBML header (`0x1A45DFA3`), parses track metadata (`mkvDiagnostics.ts`), and extracts embedded text subtitles (`S_TEXT/UTF8`, `S_TEXT/WEBVTT`, `S_TEXT/ASS`, `S_SSA`, `S_ASS`) directly in the browser.

Actual video/audio frame decoding still uses your browser's HTML5 media engine: `H.264 (8-bit)`, `VP8`, `VP9`, `AV1`, `AAC`, `MP3`, `Opus`, `Vorbis`, and `FLAC` generally play natively, whereas `HEVC (H.265)`, `MPEG-2`, `10-bit AVC`, or `DTS` may trigger audio-only playback or an error depending on your OS/browser build.

### Why is a video not playing or showing a black screen while audio plays?
This typically happens when an `.mkv` container holds an **unsupported video codec** (such as 10-bit HEVC/H.265 or MPEG-2) paired with a supported audio codec (AAC/Opus/FLAC). Cine Media Player automatically switches to `AudioOnlyVisualizer` so audio keeps playing, and opens the **MKV Stream & Codec Diagnostic** modal with ready-to-copy `ffmpeg` remux and H.264 transcode commands.

---

## Subtitles

### How do I load subtitles?
You can load subtitles in three ways:
1. Drag and drop `.srt`, `.vtt`, `.ass`, `.ssa`, `.sub`, or `.sbv` files together with (or onto) your video.
2. Click **Load Subtitles** on the landing screen or **CC → Load File** inside the player controls.
3. Open an `.mkv` file containing embedded text subtitle tracks—they are extracted automatically.

### Why are subtitles not appearing?
Check these common causes:
- Press <kbd>C</kbd> or open the **CC** menu and verify captions are **Enabled** and a track (not **Off**) is selected.
- Check whether the subtitle track inside your `.mkv` file is image-based (PGS `.sup` or VobSub), which browsers and text parsers cannot extract without OCR.
- If the subtitle cue appears outside the first `128 MB` of an `.mkv` file, external `.srt`/`.vtt`/`.ass` loading is recommended (`extractMkvSubtitles` caps reads at `128 MB`).
- Check **Subtitle Sync** in the **CC** menu (`syncOffset`) if timing is shifted.

---

## Audio & Playback Controls

### Can I switch between audio tracks?
**Not interactively yet.** Cine Media Player inspects MKV audio track metadata (`mkvDiagnostics.ts`) to display codec and channel compatibility, while multi-audio track switching in the player UI is **planned** (Firefox and Chromium disable `HTMLMediaElement.audioTracks` by default). See [Features → Audio Track Selection](/features/#10-audio-track-selection--inspection).

### How does Audio Boost work?
Standard HTML5 `<video>.volume` caps at `1.0` (`100%`). When **Audio Boost** is enabled (<kbd>Shift</kbd>+<kbd>B</kbd>) and volume goes above `100%`, `useVideoPlayer.ts` routes audio through a Web Audio `AudioContext` and `GainNode` up to `2.0x` (`200%`).

---

## Storage & Bugs

### Where is playback history stored?
Playback history, Continue Watching state, favorites, and indexed folders are stored **exclusively on your device** in IndexedDB (`CineMediaPlayerDB`). Settings, bookmarks, and per-video resume timestamps are stored locally in `browser.storage.local` / `localStorage`. Nothing is sent to external servers.

### How can I report a bug?
See [Troubleshooting → Reporting Unresolved Issues](/troubleshooting/#how-to-report-unresolved-problems) and the [Contributing Guide](/contributing/) to open a GitHub issue with your Firefox/Chromium version, browser console logs, and reproduction steps.

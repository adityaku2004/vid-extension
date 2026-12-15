# System Requirements, Formats & Compatibility

## System & Browser Requirements

| Environment | Requirement | Details |
| :--- | :--- | :--- |
| **Mozilla Firefox** | `109.0` or newer | Enforced by `strict_min_version: "109.0"` in `src/extension/manifest.firefox.json` (Manifest V2). |
| **Chromium Browsers** | Chrome, Edge, Brave, Opera, Arc | Uses Manifest V3 service worker & scripting permissions (`src/extension/manifest.chrome.json`). |
| **Folder Library Persistence** | Chromium (`showDirectoryPicker`) or Firefox (`webkitdirectory`) | Chromium supports persistent `FileSystemDirectoryHandle` entries across sessions; Firefox uses session `webkitdirectory` selection (`src/browser/fileSystem.ts`). |
| **Build Tools (Developers)** | Node.js `v18+` (`v20+`/`v22` recommended), `npm v9+` | Required only when building from source or packaging `.xpi` archives. |

---

## Supported Video Formats (`fileHelpers.ts` & `fileSystem.ts`)

| Extension | Accepted By | Playback Behavior |
| :--- | :--- | :--- |
| `.mp4`, `.m4v` | Dropzone, Library, Picker | Full HTML5 `<video>` playback when encoded with H.264, VP9, or AV1. |
| `.webm`, `.ogv` | Dropzone, Library, Picker | Native VP8, VP9, AV1, Theora + Opus/Vorbis support in Firefox & Chrome. |
| `.mov` | Dropzone, Library, Picker | Supported natively if stream uses browser-compatible H.264/AAC tracks. |
| `.mkv` | Dropzone, Library, Picker | Parsed by `mkvDiagnostics.ts` & `mkvSubtitleParser.ts`. Video plays when tracks use H.264 (8-bit)/VP9/AV1; HEVC/MPEG-2 triggers diagnostic helper + `AudioOnlyVisualizer`. |
| `.avi`, `.flv`, `.wmv`, `.ts` | `fileHelpers.ts` / `fileSystem.ts` | Listed as accepted extensions in file helpers/pickers; actual decoding depends entirely on the host browser's HTML5 media codecs. |

::: warning Hardware & Codec Dependency
Cine Media Player does **not** embed a WebAssembly FFmpeg video decoder. If a browser cannot natively decode a video codec (for example, 10-bit HEVC/H.265 or MPEG-2 on systems without hardware support), `CodecDiagnosticModal.tsx` displays exact `ffmpeg` commands to transcode or losslessly remux the file.
:::

---

## Supported Subtitle Formats

### External Subtitle Files
Parsed by `src/utils/srtParser.ts`, `vttParser.ts`, `assParser.ts`, and accepted in `src/utils/fileHelpers.ts`:
- **`.srt`** (SubRip Text)
- **`.vtt`** (WebVTT)
- **`.ass` / `.ssa`** (SubStation Alpha — override tags stripped safely to clean text)
- **`.sub` / `.sbv`** (Plain cue-compatible text formats parsed through the cue loader)

### Embedded MKV Subtitle Tracks
Extracted client-side (scanning up to `128 MB`) by `src/utils/mkvSubtitleParser.ts`:
- `S_TEXT/UTF8` (UTF-8 Matroska SRT)
- `S_TEXT/WEBVTT` (Matroska WebVTT)
- `S_TEXT/ASS`, `S_ASS`, `S_SSA` (Matroska ASS/SSA text tracks)
- *Limitation*: Binary bitmap subtitle tracks inside MKV (`S_HDMV/PGS`, `S_VOBSUB`) are not OCR'd or rendered.

---

## Browser Feature Parity Matrix

| Capability | Firefox (MV2) | Chromium (MV3) | Standalone Web SPA |
| :--- | :---: | :---: | :---: |
| Local drag-and-drop & multi-file playback | Full | Full | Full |
| Embedded MKV subtitle extraction & diagnostics | Full | Full | Full |
| 200% Web Audio `GainNode` Boost | Full | Full | Full |
| Fast Keyframe Seeking (`fastSeek()`) | Full | Full | Full |
| Toolbar Popup & Context Menus | Full | Full | N/A |
| Global Extension Commands | Full | Full | N/A |
| Persistent Directory Handles Across Restarts | Session (`webkitdirectory`) | Persistent (`showDirectoryPicker`) | Browser-dependent |

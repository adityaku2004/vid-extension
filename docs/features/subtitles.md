# Multi-Track Subtitle Engine

Cine Media Player normalizes both external subtitle files and embedded `.mkv` text subtitle tracks into a single timeline-synced `SubtitleCue[]` structure (`src/types/index.ts`), rendered via **`SubtitleOverlay.tsx`** and controlled via **`SubtitleMenu.tsx`**.

<ThemeDiagram
  file="04-subtitle-architecture.svg"
  alt="Multi-Track Subtitle Extraction and Rendering Architecture"
  caption="Parsers, cue normalization, ±0.5s syncOffset adjustment, React overlay, and screenshot burn-in"
/>

## Supported Formats & Parsers

| Source / Extension | Parser Module | Behavior |
| :--- | :--- | :--- |
| **`.srt`** (SubRip) | `src/utils/srtParser.ts` | Supports comma/dot millisecond separators, sequence counters, strips unsafe inline HTML & `{...}` ASS tags cleanly via `cleanSubtitleText()`. |
| **`.vtt`** (WebVTT) | `src/utils/vttParser.ts` | Handles `HH:MM:SS.mmm` and `MM:SS.mmm`, ignores cue positioning metadata, strips HTML markup safely. |
| **`.ass` / `.ssa`** (SubStation Alpha) | `src/utils/assParser.ts` | Parses `[Events]` headers dynamically, translates `\N` to hard line breaks, `\h` to spaces, removes `{\...}` override tags via `cleanAssText()`. |
| **`.sub` / `.sbv`** | `fileHelpers.ts` + cue loader | Accepted in drag/drop and file pickers alongside `.srt`/`.vtt`/`.ass`. |
| **Embedded MKV** (`S_TEXT/UTF8`, `WEBVTT`, `ASS`, `SSA`) | `src/utils/mkvSubtitleParser.ts` | Scans up to `128 MB` of `.mkv` files client-side and attaches all detected text subtitle tracks automatically. |

## Live Sync, Styling & Screenshot Burn-In

- **Live Sync (`±0.5s`)**: `useVideoPlayer.ts` computes `effectiveTime = currentTime - subtitleSettings.syncOffset`, shifting captions forward or backward in real time without altering source files.
- **Appearance Options**: Configure size (`small`, `medium`, `large`, `extralarge`), font (`sans`, `serif`, `mono`), color swatches, box opacity (`0%–100%`), and position (`bottom`, `middle`, `top`).
- **Screenshot Burn-In (`src/utils/screenshot.ts`)**: Pressing <kbd>Shift</kbd>+<kbd>S</kbd> optionally draws the currently visible subtitle cue onto the exported PNG frame with legible stroke/shadow framing.

::: info Subtitle Security & Limitations
- All HTML tags inside subtitle files are stripped before React text rendering (zero `innerHTML` / `dangerouslySetInnerHTML`).
- Image/bitmap subtitle formats inside `.mkv` containers (`PGS .sup`, `VobSub .idx/.sub`) are not supported or OCR'd.
:::

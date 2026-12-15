# Subtitles & Live Timing Sync

Cine Media Player supports both **automatically extracted embedded Matroska (`.mkv`) subtitles** and **external subtitle files**, rendered through `SubtitleOverlay.tsx` and managed inside the **CC** popover (`SubtitleMenu.tsx`).

<ThemeDiagram
  file="04-subtitle-architecture.svg"
  alt="Subtitle Extraction, Normalization, and Live Sync Pipeline"
  caption="Embedded MKV demuxing + external SRT/VTT/ASS parsing converging into unified SubtitleCue[] objects"
/>

## Loading Subtitles

1. **Automatic MKV Extraction**: Opening or dropping any `.mkv` file runs `mkvSubtitleParser.ts` across up to the first `128 MB`, extracting UTF-8 `S_TEXT/UTF8`, `S_TEXT/WEBVTT`, `S_TEXT/ASS`, `S_SSA`, and `S_ASS` tracks into the **CC** menu.
2. **Drag & Drop External Files**: Drop `.srt`, `.vtt`, `.ass`, `.ssa`, `.sub`, or `.sbv` files directly onto `EmptyState.tsx` or an active video (`GestureOverlay.tsx`).
3. **CC Menu Uploader**: Click **CC** in `PlayerControls.tsx` and click **Load File (.srt / .vtt / .ass)**.

## Switching Tracks & Toggling Captions

- Click **CC** and select any loaded track name, or click **Off** to hide subtitles.
- Press <kbd>C</kbd> at any time to toggle captions ON/OFF while keeping your selected track active.

## Live Synchronization Offset (`±0.5s`)

When captions drift ahead or behind audio:
1. Click the **CC** icon in `PlayerControls.tsx`.
2. Under **Subtitle Sync**, click **- 0.5s** to pull captions earlier or **+ 0.5s** to delay captions.
3. Click **Reset** (`0.0s`) to restore original cue timestamps.

Internally, `useVideoPlayer.ts` evaluates cues against `currentTime - subtitleSettings.syncOffset`, preserving the source subtitle file untouched.

## Styling Preferences

Configure defaults globally in **Settings → Subtitles** or adjust on the fly inside **CC**:
- **Size**: `Small`, `Medium` (default), `Large`, `Extra Large`
- **Typography**: `Modern Sans`, `Classic Serif`, `Monospace`
- **Color**: `#FFFFFF` (default), `#FFEB3B`, `#00F0FF`, `#69F0AE`, `#FFAB40`
- **Background Box Opacity**: `0%` to `100%` (default `60%`)
- **Vertical Position**: `Bottom` (default), `Middle`, `Top`

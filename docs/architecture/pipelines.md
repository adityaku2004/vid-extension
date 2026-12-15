# Media, Audio & Subtitle Pipelines

This page details the internal execution pipelines inside **Cine Media Player** from raw file/URL ingestion down to keyframe seeking, Web Audio gain amplification, and cue rendering.

---

<script setup>
const seqSeek = `
sequenceDiagram
  actor User
  participant Keys as useKeyboardShortcuts.ts
  participant Hook as useVideoPlayer.ts
  participant Video as HTMLVideoElement
  participant Store as storage / IndexedDB

  User->>Keys: Press ArrowRight (+10s) rapidly
  Keys->>Hook: seekRelative(+10, { fast: true })
  Hook->>Hook: Accumulate delta (450ms coalescing timer)
  Hook-->>User: Immediate 0ms optimistic timeline update
  Hook->>Video: video.fastSeek(targetTime)
  Note over Hook,Video: Debounce buffering indicator (200ms)
  Hook->>Store: Persist position (600ms debounced)
`;

const seqMkv = `
sequenceDiagram
  actor User
  participant App as App.tsx
  participant Diag as mkvDiagnostics.ts
  participant SubP as mkvSubtitleParser.ts
  participant Stage as VideoPlayer.tsx

  User->>App: Drop local .mkv file
  par Codec Inspection (16 MB cap)
    App->>Diag: inspectAndDiagnoseMkv(file)
    Diag-->>App: Video/Audio CodecIDs + compatibility flags
  and Embedded Subtitles (128 MB cap)
    App->>SubP: extractMkvSubtitles(file)
    SubP-->>App: SubtitleTrack[] (UTF8 / VTT / ASS)
  end
  alt Video codec unsupported + Audio playable
    App->>Stage: Render AudioOnlyVisualizer + CodecDiagnosticModal hint
  else Browser supports stream
    App->>Stage: Play HTML5 video + SubtitleOverlay
  end
`;
</script>

## 1. Media Playback & FastSeek Pipeline

<ThemeDiagram
  file="02-media-playback-pipeline.svg"
  alt="Media Playback and FastSeek Pipeline"
  caption="Media ingestion, MKV inspection, fastSeek keyframe coalescing, and AudioOnlyVisualizer fallback"
/>

### Fast Keyframe Seeking Mechanics (`src/hooks/useVideoPlayer.ts`)

When the user triggers relative keyboard jumps (<kbd>←</kbd>, <kbd>→</kbd>, <kbd>J</kbd>, <kbd>L</kbd>, or `Shift/Ctrl + Arrow`):

1. **Coalescing Window (`450ms`)**: Rapid consecutive taps accumulate inside a `pendingRelativeSeek` delta ref before dispatching redundant seeks to the decoder.
2. **Native Keyframe Jump**: Invokes `video.fastSeek(clampedTime)` when `{ fast: true }` (keyboard/double-click), allowing hardware decoders to snap straight to the nearest intra-frame rather than decoding every intermediate B/P frame. Scrubber drags (`Timeline.tsx`) pass `{ fast: false }` and set `video.currentTime` for frame-exact precision.
3. **Zero-Lag Optimistic UI**: Updates React `currentTime` immediately upon keystroke while debouncing the buffering spinner (`200ms`) and debouncing storage persistence (`600ms`).

<MermaidDiagram
  id="mermaid-seq-seek"
  caption="Sequence flow for rapid keyboard seeking in useKeyboardShortcuts + useVideoPlayer"
  :code="seqSeek"
/>

---

## 2. Audio Processing Pipeline (`0%–200%`)

<ThemeDiagram
  file="03-audio-processing-pipeline.svg"
  alt="Audio Processing Pipeline with 200% GainNode"
  caption="Web Audio AudioContext -> MediaElementAudioSourceNode -> GainNode (0.0x–2.0x) routing"
/>

- **Standard Range (`0%–100%`)**: Volume updates apply straight to `video.volume = Math.min(1, volume)`.
- **Amplified Range (`101%–200%`)**: When `settings.audioBoost` is `true`, `useVideoPlayer.ts` lazily builds `AudioContext`, wraps the `<video>` element via `createMediaElementSource()`, connects a `GainNode` with `gain.value = volume` (`1.01` to `2.0`), and outputs to `audioCtx.destination`.
- **10-Band EQ UI (`AudioEqualizerModal.tsx`)**: Currently renders 10 bands (`60Hz–16kHz`) and 6 presets at the UI layer; chaining `BiquadFilterNode` nodes between source and gain is **Planned**.

---

## 3. Subtitle Parsing & Live Sync Pipeline

<ThemeDiagram
  file="04-subtitle-architecture.svg"
  alt="Subtitle Parsing and Live Sync Pipeline"
  caption="External and embedded MKV parsers outputting unified SubtitleCue[] arrays"
/>

<MermaidDiagram
  id="mermaid-seq-mkv"
  caption="MKV local file inspection, subtitle extraction, and codec diagnostic sequence"
  :code="seqMkv"
/>

---

## 4. Local File & Folder Library Pipeline (`src/browser/fileSystem.ts`)

1. **Direct Files**: Drag-and-drop or `<input type="file" multiple>` binds local files via `URL.createObjectURL(file)`. Memory references are revoked cleanly via `URL.revokeObjectURL` when removed from queue or unmounted.
2. **Directory Scanning (`fileSystem.ts`)**:
   - In **Chromium**: `window.showDirectoryPicker()` yields a persistent `FileSystemDirectoryHandle`, recursively traversed (`readDirectoryRecursive`) into `LibraryFolder` and `LibraryItem` objects saved in IndexedDB.
   - In **Firefox**: Falls back automatically to `<input webkitdirectory>`, producing session-scoped `File` objects filtered by supported video extensions.

# Audio Boost (200%) & Audio Track Status

## Interactive 0%–200% Web Audio Boost Preview

<AudioBoostVisualizerLive />

## Adjusting Volume & Activating 200% Boost

Standard browser `<video>` players cap `.volume` at `1.0` (`100%`). Cine Media Player unlocks up to `200%` (`2.0x`) amplification client-side:

1. Verify **Audio Boost** is active (enabled by default in `DEFAULT_PLAYER_SETTINGS.audioBoost`). Toggle anytime with <kbd>Shift</kbd>+<kbd>B</kbd>, inside **Settings → Playback**, or via **Audio Effects & Boost** (`TopInfoBar.tsx` Sliders button).
2. Raise volume past `100%` using:
   - The hover **Volume Slider** (`VolumeControl.tsx`)
   - Mouse scroll wheel while hovering over the speaker button
   - Keyboard <kbd>ArrowUp</kbd> / <kbd>ArrowDown</kbd> (`±5%` steps)
   - Vertical swipe/drag on the right side of the canvas (`GestureOverlay.tsx`)

When volume climbs above `1.0`, `useVideoPlayer.ts` lazily creates a Web Audio `AudioContext`, binds `createMediaElementSource(video)`, and routes playback through a `GainNode` up to `2.0x`.

::: warning Cross-Origin CORS Restriction
Browsers enforce Web Audio taint rules: if you play a remote stream URL from a server without `Access-Control-Allow-Origin` headers, `MediaElementAudioSourceNode` cannot amplify or read its samples, so only local files (`blob:` URLs) and CORS-enabled streams support `>100%` boost.
:::

---

## Audio Track Inspection vs. Switching Status

| Capability | Status | Details |
| :--- | :--- | :--- |
| **MKV Audio Track Inspection** | <span class="cine-tag-live">IMPLEMENTED</span> | `src/utils/mkvDiagnostics.ts` inspects Matroska audio track entries (`A_AAC`, `A_OPUS`, `A_FLAC`, `A_VORBIS`, `A_MP3`, `A_AC3`, `A_EAC3`, `A_DTS`) and warns when DTS audio lacks browser decoder support. |
| **Interactive Multi-Audio Track Switcher** | <span class="cine-tag-planned">PLANNED</span> | Selecting between dual/multi-audio streams inside a single MKV/MP4 container (`Audio Track 1 / Track 2`) is **not yet implemented**. Browsers disable `HTMLMediaElement.audioTracks` by default without special flags or MSE audio demuxing. |
| **10-Band EQ DSP Filter Graph (`60Hz–16kHz`)** | <span class="cine-tag-planned">PLANNED</span> | `AudioEqualizerModal.tsx` renders 10 bands and 6 presets in the UI today; chaining them into `BiquadFilterNode` filters inside the Web Audio graph is planned. |

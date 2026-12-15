# 200% Audio Amplification & Equalizer

Standard HTML5 `<video>` playback caps `.volume` at `1.0` (`100%`). Cine Media Player breaks through this ceiling using the browser's **Web Audio API**.

<ThemeDiagram
  file="03-audio-processing-pipeline.svg"
  alt="Web Audio API 200% GainNode Amplification Pipeline"
  caption="Live GainNode preamp up to 2.0x with transparent Planned status for 10-band EQ BiquadFilterNode DSP"
/>

<AudioBoostVisualizerLive />

## How the `GainNode` Preamp Works (`src/hooks/useVideoPlayer.ts`)

1. Between `0%` and `100%`, Cine Media Player sets `<video>.volume` directly (`0.0–1.0`) and leaves `GainNode` bypassed or at `1.0`.
2. When `playerSettings.audioBoost` is enabled (`true` by default, toggle via <kbd>Shift</kbd>+<kbd>B</kbd>) and volume exceeds `1.0` (`101%–200%`):
   - A lazy `AudioContext` is instantiated.
   - `audioCtx.createMediaElementSource(video)` attaches the video's audio stream cleanly once per element.
   - `GainNode.gain.value` scales dynamically up to `2.0` (`200%`), keeping native `<video>.volume` clamped at `1.0`.

## Controls Supporting `0%–200%` Boost

- **Volume Hover Slider & Mouse Wheel**: `src/components/VolumeControl/VolumeControl.tsx` (`maxVolume = audioBoostEnabled ? 2.0 : 1.0`).
- **Keyboard Shortcuts**: <kbd>↑</kbd> / <kbd>↓</kbd> (`5%` steps) and <kbd>Shift</kbd>+<kbd>B</kbd> boost toggle.
- **Right-Half Vertical Touch/Mouse Swipe**: `src/components/VideoPlayer/GestureOverlay.tsx`.

## Equalizer Console (`AudioEqualizerModal.tsx`)

`AudioEqualizerModal.tsx` exposes a 10-band console (`60Hz`, `170Hz`, `310Hz`, `600Hz`, `1kHz`, `3kHz`, `6kHz`, `12kHz`, `14kHz`, `16kHz` from `-12 dB` to `+12 dB`) and 6 instant presets (**Flat**, **Cinema**, **Bass Boost**, **Vocal Enhancer**, **Night Mode (Quiet)**, **Rock**) alongside the live **200% Boost** switch.

::: warning Honest Implementation Status: Equalizer DSP is Planned
The **200% Volume Boost (`GainNode`)** is **live and active** on audio output today. Wiring the 10 visual `AudioEqualizerModal` slider bands into live Web Audio `BiquadFilterNode` nodes is currently **Planned** and not yet active on the audio graph.
:::

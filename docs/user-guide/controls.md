# Playback Controls, Speed & Seeking

Cine Media Player separates playback controls cleanly across an auto-hiding top metadata bar (`TopInfoBar.tsx`), an interactive bottom deck (`PlayerControls.tsx`), center mouse/touch gesture zones (`GestureOverlay.tsx`), and a custom right-click menu (`PlayerContextMenu.tsx`).

<PlaybackVisualizerLive />

## Auto-Hiding Control Surfaces

During active playback, the top and bottom HUD bars stay visible whenever:
- Your pointer hovers over the video stage (`2.8s` idle timeout hides HUD cleanly)
- Playback is paused
- A menu popover, modal, or context menu is open

## Transport, Speed & Aspect Ratios

| Control | Interface Location | Range / Options | Shortcut |
| :--- | :--- | :--- | :--- |
| **Play / Pause** | Bottom bar / Single-click stage | Play / Pause | <kbd>Space</kbd>, <kbd>K</kbd> |
| **Skip Step** | Bottom bar skip buttons / Arrows | Custom `skipSeconds` (`1s–120s`, default `10s`) | <kbd>←</kbd> / <kbd>→</kbd> |
| **Long Jumps** | Keyboard shortcuts | `±30s` (`Shift`) or `±60s` (`Ctrl/Cmd`) | <kbd>Shift</kbd>+<kbd>←/→</kbd> |
| **Playback Speed** | Speed menu (`PlaybackSpeedMenu.tsx`) | Presets `0.25x–3.0x`, fine `±0.05x` (`0.20x–4.0x`) | <kbd>S</kbd> |
| **Aspect Ratio** | Top bar Ratio button | `contain`, `cover`, `16:9`, `4:3`, `21:9`, `fill` | <kbd>A</kbd> |
| **Loop Video** | Bottom bar Repeat button | Repeat current video / wrap queue | *(UI button)* |
| **Picture-in-Picture** | Bottom bar PiP button | Browser floating window | <kbd>P</kbd> |
| **Fullscreen** | Bottom bar / Double-click center | Browser fullscreen toggle | <kbd>F</kbd> |
| **Screenshot** | Top bar Camera / Bottom bar | PNG download + clipboard copy | <kbd>Shift</kbd>+<kbd>S</kbd> |

::: tip Why Keyboard Seeking Feels Instant
When you tap <kbd>←</kbd> or <kbd>→</kbd> repeatedly, `useVideoPlayer.ts` accumulates deltas inside a `450ms` coalescing window, calls `video.fastSeek()` (jumping straight to the nearest keyframe), updates the UI slider at `0ms`, and delays showing any buffering spinner by `200ms`. Dragging the timeline slider directly performs exact frame-accurate seeking (`{ fast: false }`).
:::

## Mouse & Touch Gestures (`GestureOverlay.tsx`)

- **Single Click / Tap**: Play/Pause (`260ms` double-click disambiguation timer).
- **Double-Click Left (`<40%` width)**: Rewind by `skipSeconds` with ripple indicator.
- **Double-Click Right (`>60%` width)**: Fast-forward by `skipSeconds` with ripple indicator.
- **Double-Click Center (`40%–60%`)**: Toggle fullscreen mode.
- **Vertical Drag (`>45%` right half)**: Adjust playback volume smoothly (`0%–100%` or `200%`) with live HUD gauge.
- **Right-Click Anywhere**: Opens `PlayerContextMenu.tsx` with quick toggles, Stats for Nerds, and Codec Diagnostics.

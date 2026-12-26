# Roadmap

The roadmap below clearly distinguishes **already shipped capabilities (`v1.2.0`)** from **planned future enhancements** identified directly from architecture notes and partial UI surfaces in the codebase.

## Implemented Today (`v1.2.0`)

- Cross-browser extension packaging (**Firefox MV2 + `.xpi`**, **Chromium MV3**, and **Standalone Web SPA**)
- Smart Media Library (`CineMediaPlayerDB` v3) with Featured Hero banner, TV Shows & episode grouping, custom Playlists, Collections, and sequential queue autoplay
- VLC-style floating timeline hover preview (thumbnail + timestamp) without interrupting playback
- Fast keyframe seeking (`fastSeek()` + `450ms` coalescing + `200ms` buffer debounce + optimistic timeline UI) and exact configured backward-skip intervals
- Client-side MKV EBML header inspection (`16 MB` cap), embedded text subtitle extraction (`128 MB` cap), and `CodecDiagnosticModal` with copyable `ffmpeg` commands
- External subtitle support (`.srt`, `.vtt`, `.ass`, `.ssa`, `.sub`, `.sbv`) with live `±0.5s` sync offset
- Web Audio API `GainNode` amplification up to `200%`
- Local IndexedDB (`CineMediaPlayerDB`) Watch History, Continue Watching popup cards, Auto-Resume banner, color-coded timeline bookmarks, and File System Access / `webkitdirectory` folder library
- Canvas PNG frame screenshots (`Shift + S`) with optional caption burn-in

---

## Planned Enhancements

| Milestone | Scope | Current Codebase State | Technical Notes |
| :--- | :--- | :--- | :--- |
| **10-Band Equalizer DSP Chaining** | Wire the 10 visual equalizer bands (`60Hz–16kHz`, `±12 dB`) and 6 presets (`Cinema`, `Bass Boost`, `Vocal`, `Night Mode`, `Rock`) to active Web Audio filtering. | <span class="cine-tag-planned">UI PRESENT · DSP PLANNED</span> | `AudioEqualizerModal.tsx` renders sliders and presets today; needs `BiquadFilterNode` filters inserted between `MediaElementAudioSourceNode` and `GainNode` inside `useVideoPlayer.ts`. |
| **Interactive Multi-Audio Track Switching** | Switch between multiple embedded audio tracks (e.g., dual-language MKV/MP4 audio streams) from a track menu. | <span class="cine-tag-planned">DIAGNOSTICS ONLY</span> | `mkvDiagnostics.ts` inspects audio stream codecs today; live switching requires either browser `HTMLMediaElement.audioTracks` support or MSE audio demuxing. |
| **Real Repository Screenshots** | Populate `docs/public/screenshots/` with verified production UI captures. | <span class="cine-tag-planned">CHECKLIST READY</span> | `<ScreenshotSlot>` and `<ScreenshotChecklist>` automatically display real `.png` screenshots once dropped into `docs/public/screenshots/`. |

Want to pick up one of these milestones? Read the [Contributing Guidelines](/contributing/) and [Module Technical Reference](/architecture/modules).

# Known Issues & Browser Limitations

Every item below stems from real browser sandbox rules or verified implementation boundaries in the current `v1.2.0` codebase.

## 1. Local File Handles Across Browser Restarts (Firefox & Web Sandbox)

- **Behavior**: Remote stream URLs resume with one click from **Continue Watching** or **History**. Local disk files played via drag-and-drop or `<input type="file">` show `"File needs to be selected again on resume"` after closing/reloading the browser.
- **Cause**: Browsers restrict silent persistent access to raw disk `File` handles across restarts for security. Once you re-select the file, Cine Media Player matches its ID in `cine_video_positions` and triggers **ResumePrompt**.
- **Folder Library Note**: `window.showDirectoryPicker()` persistence works in Chromium browsers; Firefox falls back cleanly to session `<input webkitdirectory>`.

## 2. HEVC / H.265 or MPEG-2 `.mkv` Videos Play Audio with No Video

- **Behavior**: Audio plays cleanly (triggering `AudioOnlyVisualizer.tsx`), while video frames cannot render.
- **Cause**: Cine Media Player relies on the host browser's HTML5 decoders and does not bundle a software WASM decoder.
- **Workaround**: Open **Codec Diagnostic** (`TopInfoBar` wrench button or right-click menu) to copy a lossless remux or `libx264` FFmpeg conversion command.

## 3. Web Audio 200% Boost on Non-CORS Remote Streams

- **Behavior**: Raising volume past `100%` works reliably on local files and CORS-enabled demo streams, whereas some third-party HTTP streams cap at native `100%` or silence if `MediaElementAudioSourceNode` attaches.
- **Cause**: Browser Web Audio Same-Origin / CORS taint enforcement blocks reading PCM samples from servers omitting `Access-Control-Allow-Origin`.

## 4. Subtitles in Detached Picture-in-Picture Windows

- **Behavior**: Picture-in-Picture (<kbd>P</kbd>) displays the video frame cleanly, while stylized captions rendered via `SubtitleOverlay.tsx` stay inside the main player tab.
- **Cause**: Custom React caption overlays provide styling, typography, and `±0.5s` sync offsets outside browser-native `<track>` PiP surfaces.

## 5. Multi-Audio Track Selection & Equalizer Slider DSP

- **Behavior**: `mkvDiagnostics.ts` inspects audio track codecs, and `AudioEqualizerModal.tsx` renders 10 bands + 6 presets UI, but neither switches embedded multi-audio streams nor filters frequencies via `BiquadFilterNode` yet.
- **Status**: Explicitly documented as **Planned** on the [Roadmap](/roadmap/).

## 6. Minor `L` Key Label Note Inside `KeyboardShortcutsModal.tsx`

- **Behavior**: Pressing <kbd>L</kbd> at runtime seeks forward `+10s` (`src/hooks/useKeyboardShortcuts.ts`). Loop is toggled via the **Repeat** button in `PlayerControls.tsx`. (An in-app cheat sheet string inside `KeyboardShortcutsModal.tsx` mentions Loop under `L`, while runtime behavior is `+10s` seek—documented accurately across [Keyboard Shortcuts](/keyboard-shortcuts/)).

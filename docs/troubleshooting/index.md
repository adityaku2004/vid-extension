# Troubleshooting

Use this guide to diagnose playback, MKV, subtitle, audio, and extension issues in Cine Media Player.

## 1. Video Playback Failures (`Unable to play video`)

### Symptoms
- Player displays the error screen: *"Unable to play video — Video decoding error occurred"* (`code 3`) or *"Format or codec not supported by browser"* (`code 4`).

### Possible Causes
- The file uses a container or codec unsupported by Firefox/Chromium's HTML5 `<video>` decoder (e.g., AVI DivX/XviD, MPEG-2, DTS audio, or proprietary DRM-protected streams).
- A remote URL blocked cross-origin access or returned an expired/404 response.

### Troubleshooting Steps
1. Open the **MKV Stream & Codec Diagnostic** modal (from TopInfoBar or right-click → Diagnostic) to verify detected codecs.
2. Convert or remux the file with FFmpeg into H.264 + AAC MP4:
   ```bash
   # Fast lossless remux (if already H.264 inside MKV):
   ffmpeg -i "input.mkv" -c copy "output_remuxed.mp4"

   # Transcode incompatible video to H.264 while copying audio losslessly:
   ffmpeg -i "input.mkv" -c:v libx264 -crf 18 -preset fast -c:a copy "output_h264.mp4"
   ```
3. For remote URLs, verify the URL points directly to a playable `.mp4`/`.webm` stream rather than an HTML wrapper page.

---

## 2. Unsupported Media Formats (Audio Plays, Black Video Screen)

### Symptoms
- Audio plays clearly and `AudioOnlyVisualizer` appears, but no video picture renders.

### Possible Causes
- The file is encoded with **HEVC / H.265**, **10-bit H.264 (Hi10P)**, **MPEG-1/2**, or **VC-1** inside an `.mkv` container.

### Troubleshooting Steps
1. Click **Open Diagnostic** on the visualizer overlay (`AudioOnlyVisualizer.tsx`) to inspect exact video and audio codecs.
2. Run the recommended FFmpeg command provided inside `CodecDiagnosticModal.tsx` to convert the video track to 8-bit H.264 while preserving audio losslessly.
3. On Windows/Chromium systems with compatible GPUs, check OS HEVC extensions or hardware decoding settings if supported by your browser build.

---

## 3. Subtitle Loading Problems

### Symptoms
- Loaded `.srt` / `.vtt` / `.ass` file shows no text, or MKV embedded subtitles do not appear.

### Possible Causes
- Captions are toggled **Off** (`subtitleSettings.enabled === false`).
- An MKV file uses bitmap/image subtitles (PGS/VobSub) rather than text tracks, or subtitle clusters begin past the `128 MB` EBML read limit (`extractMkvSubtitles`).
- Subtitle timestamps are out of sync with the video cut.

### Troubleshooting Steps
1. Press <kbd>C</kbd> or open **CC** and confirm a track is highlighted and status reads **Enabled**.
2. Nudge **Subtitle Sync** (`- 0.5s` / `+ 0.5s`) inside the **CC** menu.
3. If your `.mkv` file exceeds `128 MB` or uses PGS tracks, extract/convert the subtitle to an external `.srt` or `.vtt` file and drop it onto the player.

---

## 4. Audio Track Issues

### Symptoms
- No option appears to switch secondary commentary/language audio tracks inside a dual-audio `.mkv`.

### Possible Causes
- Browsers disable `HTMLMediaElement.audioTracks` by default; multi-audio switching is currently **planned** in Cine Media Player.
- The audio stream uses **DTS**, which browsers cannot decode natively.

### Troubleshooting Steps
1. Check `CodecDiagnosticModal` to verify the audio codec.
2. If DTS is detected, transcode audio to AAC or Opus while keeping video copied losslessly:
   ```bash
   ffmpeg -i "input.mkv" -c:v copy -c:a aac -b:a 256k "output_aac.mp4"
   ```

---

## 5. Audio Boost Problems

### Symptoms
- Volume stops at `100%`, or boosting above `100%` causes silence on a remote video stream.

### Possible Causes
- **Audio Boost** setting is turned off.
- A remote video server lacks CORS `Access-Control-Allow-Origin` headers, so connecting `MediaElementAudioSourceNode` (`useVideoPlayer.ts`) triggers browser Web Audio muting of cross-origin media.

### Troubleshooting Steps
1. Press <kbd>Shift</kbd>+<kbd>B</kbd> or check **Settings → Playback → Cine Media Audio Boost** to confirm it is enabled.
2. For remote streams without CORS headers, keep volume at or below `100%` (`AudioContext` is only attached when volume exceeds `1.0`). Local files (`blob:`) never encounter CORS restrictions.

---

## 6. Local File Access & Resume Problems

### Symptoms
- Clicking an older local file in **Watch History** or **Library** asks you to select the file again.

### Possible Causes
- Browser security prevents persisting direct local disk file read access across browser restarts without user re-selection (especially in Firefox, where `showDirectoryPicker` is unavailable and `webkitdirectory` is used).

### Troubleshooting Steps
1. Click **Browse** on the history card (or press <kbd>O</kbd>) to re-select the local video file.
2. Once loaded, saved playback positions (`cine_video_positions`) and bookmarks (`cine_video_bookmarks_list`) continue working as expected.

---

## 7. Extension Permission & Page Video Detection Issues

### Symptoms
- Clicking **Detect Videos on Current Page** in the toolbar popup shows no picker or reports *"Unable to scan current tab"*.

### Possible Causes
- You are on a privileged browser page (`about:*`, `chrome://*`, `addons.mozilla.org`), where browsers block content script injection.
- The page uses encrypted DRM streams or MSE `blob:` streams incompatible with direct URL handoff.
- Temporary Firefox add-on session expired after restarting Firefox.

### Troubleshooting Steps
1. Test on a standard `http://` or `https://` page hosting an HTML5 `<video>` element.
2. Check `about:debugging#/runtime/this-firefox` (Firefox) to ensure the temporary add-on is loaded, and click **Inspect** to view `background.js` / `content.js` logs.

---

## 8. Unexpected Player Behavior

### Troubleshooting Steps
1. Open **Settings → Reset Defaults** if aspect ratio, subtitle offset, or playback speed feels misconfigured.
2. Clear cached extension history from **Playlist → History → Clear All** if stale entries appear.
3. Reload the extension in `about:debugging` or `chrome://extensions` after updating builds.

---

## How to Report Unresolved Problems

If an issue persists after trying the steps above, open an issue on GitHub with:
1. Browser name and exact version (e.g., Firefox 133.0, Chrome 131).
2. Operating system (Windows, macOS, Linux).
3. Extension version (`1.1.0`) and installation method (`AMO`, `about:debugging`, `.xpi`, or unpacked MV3).
4. Any console errors from `about:debugging` → **Inspect** or DevTools Console (`F12`).
5. Video container/codec details (if applicable, copied from `CodecDiagnosticModal`).

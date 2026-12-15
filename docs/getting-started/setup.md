# First-Time Setup & Workflow

Once Cine Media Player is installed in Firefox or Chromium (see [Installation Guide](/installation/)), follow these steps to configure your optimal playback workspace.

## Step 1: Pin the Toolbar Popup

1. Click the browser **Extensions** puzzle piece in your toolbar.
2. Pin **Cine Media Player - VLC-Like Video Player** so its blue/dark icon remains visible.
3. Click the icon at any time to reveal:
   - **Open Player**: Opens or focuses a single dedicated `player.html` tab.
   - **Detect Videos on Current Page**: Scans the active webpage's DOM for HTML5 `<video>` tags.
   - **Continue Watching**: Lists recent unfinished streams/files saved in IndexedDB.

## Step 2: Configure Key Playback Preferences

Open the player tab (`player.html`) and click the **Settings** gear icon (`SettingsModal.tsx`):

1. **Arrow Keys Seek Step (`skipSeconds`)**: Default is `10s`. Change it anywhere from `1s` to `120s` (presets: `1, 3, 5, 10, 15, 30, 60s`) for fine or rapid <kbd>←</kbd>/<kbd>→</kbd> jumping.
2. **Audio Boost (`audioBoost`)**: Enabled (`true`) by default, allowing volume up to `200%` via <kbd>↑</kbd>, the volume slider, or right-half swipe gestures.
3. **Remember Playback Position (`autoResume`)**: Enabled (`true`) by default so reopening any video with `>10s` watched displays a **Resume Playback?** prompt.
4. **Subtitle Styling**: Adjust default font size, family (`Sans`, `Serif`, `Mono`), text color, background opacity (`60%` default), and screen position (`Bottom`, `Middle`, `Top`).

## Step 3: Load Your First Video

- **Local Files**: Drag `.mp4`, `.mkv`, `.webm`, or `.mov` files plus `.srt`/`.vtt`/`.ass` files straight onto the EmptyState dropzone.
- **Local Folder**: Open **Playlist → Library** and add a folder containing movies or episodes.
- **Open-Source Demo Streams**: Click **Load Sample Movies** on the landing screen or inside the Queue drawer to test streaming, speed controls, bookmarks, and MKV codec diagnostics immediately.

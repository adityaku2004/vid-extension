# User Guide

This guide walks through every workflow supported by **Cine Media Player** based on the current player, popup, and content-script implementation.

## 1. Opening the Media Player

You can launch the dedicated player tab (`player.html`) in four ways:

1. **Toolbar Popup**: Click the **Cine Media Player** icon in the Firefox toolbar and click **Open Player** (or the pop-out icon in the top-right corner of `Popup.tsx`).
2. **Global Keyboard Shortcut**: Press <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>P</kbd> (<kbd>Cmd</kbd>+<kbd>Shift</kbd>+<kbd>P</kbd> on macOS).
3. **Page Right-Click Context Menu**: Right-click any webpage background or toolbar icon and select **Open Cine Media Player**.
4. **Video Context Menu**: Right-click a `<video>`, `<audio>`, or direct media link and select **Open Video in Cine Media Player**.

::: tip Single-Tab Focus
`background.ts` checks for an existing `player.html` tab first and focuses/reuses it instead of opening duplicate player tabs.
:::

---

## 2. Playing Local Video Files

From the player's **Empty State** screen (`EmptyState.tsx`) or while another video is playing:

- **Drag & Drop**: Drag one or more `.mkv`, `.mp4`, `.webm`, `.mov`, `.m4v`, `.ogv`, or `.avi` files directly onto the dropzone or onto an active video (`GestureOverlay.tsx`).
- **Browse Picker**: Click **Browse Local Video** (or press <kbd>O</kbd> during playback to return to the picker) and select multiple video and/or subtitle files at once.
- **Local Folder Library**:
  1. Click the **Playlist** button in `TopInfoBar.tsx`.
  2. Switch to the **Library** tab (`LibraryFolderView.tsx`).
  3. Click **Add Folder to Library** and select a media folder to index all compatible videos privately inside IndexedDB.

---

## 3. Playing Supported Media Sources & Web Videos

### Direct Stream URLs
- If you right-click a direct HTML5 video or media link and select **Open Video in Cine Media Player**, `background.ts` launches `player.html?src=<url>&title=<title>`.
- You can also load the built-in open-source demo movies (**Big Buck Bunny**, **Sintel**, **Tears of Steel**, **Elephants Dream**, **Cosmos Laundromat**, and **Cyberpunk Odyssey HEVC Demo**) from the Playlist drawer's **Add Samples** action.

### Detecting Videos on the Active Webpage
1. Click the **Cine Media Player** toolbar icon on any webpage containing `<video>` elements.
2. Click **Detect Videos on Current Page**.
3. `content.ts` scans `<video>` and `<source>` elements:
   - If **one video** is found, it opens immediately in Cine Media Player.
   - If **multiple videos** are found, a non-intrusive picker overlay appears in the top-right corner, sorting likely ad previews (`<200×150` or ad class names) below main streams.

::: warning Limitations on Protected or MSE Streams
Sites using DRM (Encrypted Media Extensions) or ephemeral cross-tab `blob:` MediaSource streams cannot be played outside their host page. Cine Media Player never bypasses DRM.
:::

---

## 4. Loading and Managing Subtitles

- **Load External Subtitles**: Drop `.srt`, `.vtt`, `.ass`, `.ssa`, `.sub`, or `.sbv` files onto the player, click **Load Subtitles** on the landing screen, or click **CC → Load File (.srt / .vtt / .ass)** inside the player bar.
- **Automatic MKV Extraction**: Dropping an `.mkv` file automatically extracts embedded text subtitle tracks (`S_TEXT/UTF8`, `S_TEXT/WEBVTT`, `S_TEXT/ASS`, `S_SSA`, `S_ASS`) from up to the first `128 MB` of the file.
- **Live Timing Sync**: Inside the **CC** menu (`SubtitleMenu.tsx`), use **- 0.5s**, **Reset**, and **+ 0.5s** to nudge subtitles earlier or later in real time.

---

## 5. Switching Subtitle Tracks

1. Click the **CC** button on the bottom control deck (`PlayerControls.tsx`).
2. Select any listed track to activate it, or select **Off** to hide captions.
3. Press <kbd>C</kbd> at any time to toggle subtitle visibility ON or OFF without losing your active track selection.

<ScreenshotSlot
  title="Subtitle Selection Popover"
  filename="subtitle-menu.png"
  description="CC menu showing embedded MKV and external subtitle tracks alongside appearance and timing sync controls."
  capture-hint="Open the CC popover while playing a video with multiple subtitle tracks."
/>

---

## 6. Inspecting & Switching Audio Tracks

- **Implemented — MKV Audio Track Diagnostics**: Open the **MKV Stream & Codec Diagnostic** modal from the top bar wrench/diagnostic action or the right-click context menu to view the detected audio track codec (e.g., `AAC-LC`, `Opus`, `FLAC`, `AC-3`, `DTS`) and browser compatibility status.
- **Planned — Multi-Audio Track Switcher**: Switching between multiple embedded audio streams (`Track 1 / Track 2`) inside a container is currently **planned** and not yet available in the UI due to default browser `HTMLMediaElement.audioTracks` restrictions.

---

## 7. Adjusting Playback Volume

You can control playback volume in three ways:

1. **Bottom Control Bar Slider (`VolumeControl.tsx`)**: Hover or click the speaker icon and drag the slider.
2. **Keyboard**: Press <kbd>↑</kbd> / <kbd>↓</kbd> to step volume by `±5%`, or <kbd>M</kbd> to mute/unmute.
3. **Touch / Mouse Swipe Gesture**: Drag vertically up or down on the right half (`>45%`) of the video surface to adjust volume with a live on-screen vertical HUD.

---

## 8. Using Audio Boost (Up to 200%)

1. Ensure **Audio Boost** is enabled (`playerSettings.audioBoost` defaults to `true`). You can toggle it anytime with <kbd>Shift</kbd>+<kbd>B</kbd>, inside **Settings → Playback**, or in the **Audio Effects & Equalizer** modal.
2. Slide volume above `100%` (up to `200%`) using the volume bar, <kbd>↑</kbd>, or right-side swipe.
3. `useVideoPlayer.ts` automatically attaches a Web Audio `GainNode` scaled up to `2.0x` to amplify quiet recordings.

::: info Equalizer Presets Note
Opening **Audio Effects & Equalizer** also exposes 10 frequency bands (`60Hz–16kHz`) and 6 presets (`Flat`, `Cinema`, `Bass Boost`, `Vocal Enhancer`, `Night Mode (Quiet)`, `Rock`). Live `GainNode` amplification up to `200%` is active today; wiring the 10 EQ sliders into Web Audio `BiquadFilterNode` nodes is planned.
:::

---

## 9. Managing Playback History & Bookmarks

### Watch History
- **Popup Quick Resume**: Open the browser toolbar popup to see up to 3 **Continue Watching** entries (`5s`–`95%` progress) and 5 **Recently Played** entries.
- **Full History Drawer (`HistoryList.tsx`)**: Open **Playlist → History** inside the player to filter by **All**, **Continue**, or **Favorites**, star favorites, remove individual items, or clear all history.
- **Resume Banner (`ResumePrompt.tsx`)**: If `Remember Playback Position` is enabled and saved progress exceeds `10s`, a prompt lets you **Resume** or **Start Over**.

### Timeline Bookmarks
- Press <kbd>B</kbd> or click the **Bookmark+** icon to save a timestamp pin at the current playback time.
- Press <kbd>Shift</kbd>+<kbd>M</kbd> to open the **Bookmarks** tab (`BookmarksList.tsx`), add custom-colored labels or manual `MM:SS` timestamps, search bookmarks, and click pins directly on the seekbar to jump immediately.

---

## 10. Using Keyboard Shortcuts

Press <kbd>?</kbd> anywhere inside the player to inspect the interactive shortcut overlay (`KeyboardShortcutsModal.tsx`), or browse the searchable [Keyboard Shortcuts Reference](/keyboard-shortcuts/).

---

## 11. Configuring Available Player Settings

Click the **Settings** gear icon (or right-click → **Player Settings**) to open `SettingsModal.tsx` with five tabs: **Playback**, **Subtitles**, **Appearance**, **Shortcuts**, and **Extension Info**. See the [Settings & Configuration](/settings/) reference for every option and default value.

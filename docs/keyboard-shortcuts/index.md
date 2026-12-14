# Keyboard Shortcuts

Every shortcut below is verified directly against `src/hooks/useKeyboardShortcuts.ts`, `src/components/VideoPlayer/GestureOverlay.tsx`, `src/extension/manifest.firefox.json`, and `src/extension/manifest.chrome.json`. Shortcuts automatically pause when typing inside any `<input>`, `<textarea>`, `<select>`, or `contentEditable` field.

## Interactive Shortcut Search

<ShortcutsExplorer />

---

## Playback

| Shortcut | Action | Description |
| :--- | :--- | :--- |
| <kbd>Space</kbd> or <kbd>K</kbd> | Play / Pause | Toggles playback state between playing and paused (`togglePlay()`). |
| <kbd>S</kbd> | Cycle Playback Speed | Cycles through `0.5x`, `0.75x`, `1.0x`, `1.25x`, `1.5x`, and `2.0x`. Use the Speed Menu for `0.25x–4.0x`. |
| <kbd>N</kbd> | Next Video | Advances to the next video in the playlist (wraps to index `0` if **Loop** is enabled). |
| <kbd>Shift</kbd> + <kbd>P</kbd> | Previous Video | Switches to the previous item in the playlist. |

::: info Note on Loop Control
Repeat / Loop is toggled via the **Repeat** button in `PlayerControls.tsx` or via `Settings`. In `useKeyboardShortcuts.ts`, the <kbd>L</kbd> key is mapped to `+10s` forward seeking alongside <kbd>J</kbd> (`-10s`).
:::

## Volume

| Shortcut | Action | Description |
| :--- | :--- | :--- |
| <kbd>↑</kbd> | Volume Up (`+5%`) | Raises volume by `5%` up to `100%`, or up to `200%` when Audio Boost is enabled. |
| <kbd>↓</kbd> | Volume Down (`-5%`) | Lowers volume by `5%` down to `0%`. |
| <kbd>M</kbd> | Toggle Mute | Mutes or unmutes audio without losing the active volume slider level. |

## Seeking

| Shortcut | Action | Description |
| :--- | :--- | :--- |
| <kbd>←</kbd> / <kbd>→</kbd> | Seek Backward / Forward | Jumps by `skipSeconds` (default `10s`, configurable `1s–120s`) using `video.fastSeek()` with `450ms` rapid-tap coalescing. |
| <kbd>Shift</kbd> + <kbd>←</kbd> / <kbd>→</kbd> | Medium Jump (`±30s`) | Seeks backward or forward by `30` seconds. |
| <kbd>Ctrl/Cmd</kbd> + <kbd>←</kbd> / <kbd>→</kbd> | Long Jump (`±60s`) | Seeks backward or forward by `60` seconds. |
| <kbd>J</kbd> / <kbd>L</kbd> | Standard Jump (`-10s` / `+10s`) | <kbd>J</kbd> rewinds `10s`; <kbd>L</kbd> fast-forwards `10s`. |

## Subtitles

| Shortcut | Action | Description |
| :--- | :--- | :--- |
| <kbd>C</kbd> | Toggle Subtitles | Turns `subtitleSettings.enabled` ON or OFF immediately while preserving the selected track. |

## Audio

| Shortcut | Action | Description |
| :--- | :--- | :--- |
| <kbd>Shift</kbd> + <kbd>B</kbd> | Toggle 200% Audio Boost | Enables or disables Web Audio `GainNode` preamp scaling (`playerSettings.audioBoost`) up to `200%`. |

## Player Controls

| Shortcut | Action | Description |
| :--- | :--- | :--- |
| <kbd>F</kbd> | Toggle Fullscreen | Toggles browser fullscreen mode on the player container. |
| <kbd>P</kbd> | Toggle Picture-in-Picture | Pop-out playback into a floating Picture-in-Picture window via `requestPictureInPicture()`. |
| <kbd>A</kbd> | Cycle Aspect Ratio | Cycles aspect ratio modes: `contain`, `cover`, `16:9`, `4:3`, `21:9`, and `fill`. |
| <kbd>B</kbd> | Add Bookmark | Saves a timestamped bookmark at the current playback time. |
| <kbd>Shift</kbd> + <kbd>M</kbd> | Open Bookmarks Panel | Opens the slide-in drawer directly to the **Bookmarks** tab. |
| <kbd>Shift</kbd> + <kbd>S</kbd> | Capture Screenshot | Saves a PNG screenshot of the current frame (including active subtitle text if enabled). |
| <kbd>O</kbd> | Open File Picker | Returns to the local file / dropzone view (`onBackToLibrary`). |
| <kbd>?</kbd> | Show Shortcuts Help | Opens `KeyboardShortcutsModal` inside the player. |
| <kbd>Esc</kbd> | Dismiss Overlay / Exit Fullscreen | Closes an open context menu or exits fullscreen mode. |

## Global Extension Commands

Defined in `manifest.firefox.json` and `manifest.chrome.json` and customizable in `about:addons` (**Manage Extension Shortcuts**) or `chrome://extensions/shortcuts`:

| Windows / Linux | macOS | Action |
| :--- | :--- | :--- |
| <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>P</kbd> | <kbd>Cmd</kbd>+<kbd>Shift</kbd>+<kbd>P</kbd> | Open or focus Cine Media Player tab |
| <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Space</kbd> | <kbd>Cmd</kbd>+<kbd>Shift</kbd>+<kbd>Space</kbd> | Play / Pause active player tab |
| <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>→</kbd> | <kbd>Cmd</kbd>+<kbd>Shift</kbd>+<kbd>→</kbd> | Next video in playlist |
| <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>←</kbd> | <kbd>Cmd</kbd>+<kbd>Shift</kbd>+<kbd>←</kbd> | Previous video in playlist |

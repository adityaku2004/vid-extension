# Settings & Configuration

Cine Media Player persists player preferences under `cine_player_settings` and subtitle preferences under `cine_subtitle_settings` via `useLocalStorage` (`src/App.tsx`). You can access them from the **Settings** gear icon in `EmptyState.tsx`, `TopInfoBar.tsx`, or the right-click context menu.

<ScreenshotSlot
  title="Player & Extension Settings Modal"
  filename="settings-modal.png"
  description="SettingsModal displaying the Playback, Subtitles, Appearance, Shortcuts, and Extension Info tabs."
  capture-hint="Click the Settings gear icon in the player top bar or landing page and capture the modal dialog."
/>

---

## Playback Settings (`PlayerSettings`)

All defaults below come directly from `DEFAULT_PLAYER_SETTINGS` in `src/App.tsx`:

| Setting Name | Purpose | Default Value | How to Change | Expected Behavior |
| :--- | :--- | :--- | :--- | :--- |
| **Default Playback Speed** (`defaultSpeed`) | Sets initial playback rate when loading video metadata. | `1.0` (`1.0x`) | **Settings → Playback** dropdown (`0.5x`–`2.0x`) | New videos start at the selected speed; mid-playback changes via Speed Menu override for the active session. |
| **Arrow Keys Seek Step** (`skipSeconds`) | Controls how many seconds <kbd>←</kbd> / <kbd>→</kbd>, on-screen skip buttons, and double-click zones jump. | `10` (`10s`) | **Settings → Playback** presets (`1, 3, 5, 10, 15, 30, 60s`), range slider (`1–60s`), or numeric input (`1–120s`) | Pressing <kbd>←</kbd> / <kbd>→</kbd> or double-clicking left/right skips by the exact configured duration using `fastSeek()`. |
| **Audio Boost (Up to 200%)** (`audioBoost`) | Allows raising playback volume above `100%` using a Web Audio `GainNode`. | `true` (`Enabled`) | **Settings → Playback** checkbox, **Audio Equalizer** modal, or <kbd>Shift</kbd>+<kbd>B</kbd> | Volume slider and <kbd>↑</kbd> scale from `0%` to `200%`. When disabled, volume caps at `100%`. |
| **Remember Playback Position** (`autoResume`) | Prompts to resume videos with >10 seconds of saved progress. | `true` (`Enabled`) | **Settings → Playback** checkbox | Shows `ResumePrompt` banner (`Resume` / `Start Over`) when reopening a previously played item. |
| **Auto-Play Next in Playlist** (`autoPlay`) | Controls playlist auto-advance preference (`autoPlay`). | `true` (`Enabled`) | **Settings → Playback** checkbox | Stores auto-advance preference; when playback ends without Loop enabled, `onVideoEnd` advances to the next playlist track. |
| **Default Aspect Ratio** (`defaultAspectRatio`) | Sets initial video scaling/crop presentation mode. | `'contain'` | **Settings → Playback** dropdown (`contain`, `cover`, `16:9`, `4:3`, `21:9`, `fill`) | Applies CSS `objectFit` and `aspectRatio` on `<video>` when the player mounts; press <kbd>A</kbd> to cycle live. |
| **Loop Video** (`loop`) | Repeats the active video (or wraps playlist when advancing). | `false` | **PlayerControls** Repeat button | Rewinds to `0` and replays automatically on `ended`. |
| **Show Remaining Time** (`showRemainingTime`) | Displays `-MM:SS` remaining duration instead of total duration in the time counter. | `false` | Click the time counter in `PlayerControls.tsx` | Toggles total duration vs. remaining time display and persists preference. |

---

## Subtitle Settings (`SubtitleSettings`)

All defaults below come directly from `DEFAULT_SUBTITLE_SETTINGS` in `src/App.tsx`:

| Setting Name | Purpose | Default Value | How to Change | Expected Behavior |
| :--- | :--- | :--- | :--- | :--- |
| **Subtitles Enabled** (`enabled`) | Master visibility toggle for subtitle rendering. | `true` | **CC Menu** toggle button or <kbd>C</kbd> | Shows or hides the active subtitle track in `SubtitleOverlay.tsx`. |
| **Subtitle Font Size** (`size`) | Controls responsive caption text scale. | `'medium'` | **Settings → Subtitles** or **CC Menu** (`Small`, `Medium`, `Large`, `Extra Large`) | Updates `SubtitleOverlay` font classes immediately (`text-sm` up to `text-4xl`). |
| **Subtitle Typography** (`font`) | Chooses caption font stack. | `'sans'` | **Settings → Subtitles** (`Modern Sans`, `Classic Serif`, `Monospace`) | Renders captions in `Plus Jakarta Sans`, `Georgia`, or `JetBrains Mono`. |
| **Subtitle Color** (`color`) | Sets caption foreground text color. | `'#FFFFFF'` | **Settings → Subtitles** or **CC Menu** swatches (`#FFFFFF`, `#FFEB3B`, `#00F0FF`, `#69F0AE`, `#FFAB40`) | Changes live caption text color immediately. |
| **Background Box Opacity** (`backgroundOpacity`) | Controls dark backdrop behind subtitle lines for legibility. | `0.6` (`60%`) | **Settings → Subtitles** or **CC Menu** slider (`0%`–`100%`, step `5%`) | Adjusts `rgba(0, 0, 0, opacity)` behind text. |
| **Screen Placement** (`position`) | Vertical caption anchor on the video stage. | `'bottom'` | **Settings → Subtitles** or **CC Menu** (`bottom`, `middle`, `top`) | Anchors captions at the bottom (lifting above controls when visible), vertical center, or top. |
| **Subtitle Sync Offset** (`syncOffset`) | Nudges subtitle timestamps earlier or later during playback. | `0` (`0.0s`) | **CC Menu** (`- 0.5s`, `Reset`, `+ 0.5s`) | Shifts cue matching (`currentTime - syncOffset`) in `0.5s` steps without modifying the source file. |

---

## Appearance & System Info (`Settings → Appearance`)

| Setting Name | Purpose | Default Value | How to Change | Expected Behavior |
| :--- | :--- | :--- | :--- | :--- |
| **Accent Theme Highlight** (`themeAccent`) | Colors timeline fill and UI highlights. | `'#00F0FF'` (Electric Cyan) | **Settings → Appearance** presets (`Electric Cyan`, `Cine Blue`, `Cyber Purple`, `Matrix Green`, `Amber Glow`) | Updates `Timeline.tsx` progress accent color immediately. |
| **Compact Control Dock** (`compactControls`) | Preference flag for compact control spacing. | `false` | **Settings → Appearance** checkbox | Persists `compactControls` flag inside `PlayerSettings`. |
| **GPU Video Acceleration** (`hardwareAcceleration`) | Displays browser hardware decoding status. | `true` (`Active`) | Read-only status badge in **Settings → Appearance** | Hardware video decoding is managed by the host browser's media engine (`WebGL/WebGPU` / OS decoder). |

---

## Resetting to Defaults

Click **Reset Defaults** at the bottom-left of `SettingsModal` to restore both `DEFAULT_PLAYER_SETTINGS` and `DEFAULT_SUBTITLE_SETTINGS` immediately. Watch history (`CineMediaPlayerDB` in IndexedDB) and bookmarks (`cine_video_bookmarks_list`) are preserved separately.

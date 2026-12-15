# Controls, Gestures, Screenshots & Web Sniffer

Beyond media decoding and subtitles, Cine Media Player ships desktop-grade convenience features engineered specifically for keyboard-centric and browser-native workflows.

## 1. Frame-Accurate Screenshots (`src/utils/screenshot.ts`)

Press <kbd>Shift</kbd>+<kbd>S</kbd> or click the **Camera** icon in `TopInfoBar.tsx` / context menu:
- Renders the current `<video>` frame onto an offscreen canvas at native video resolution (`videoWidth × videoHeight`).
- **Optional Subtitle Burn-In**: If subtitles are currently active (`subtitleSettings.enabled` and an active cue matches `currentTime - syncOffset`), renders the caption text neatly onto the bottom of the snapshot.
- Downloads the file immediately as `<Title>_Snapshot_HH-MM-SS.png` and attempts to copy the PNG into the system clipboard via `ClipboardItem` (failing gracefully if clipboard permissions are restricted).

## 2. Custom Right-Click Context Menu (`PlayerContextMenu.tsx`)

Right-clicking anywhere inside the player stage opens a glassmorphic menu for:
- Play/Pause, Skip `-10s`/`+10s`, Add/View Bookmarks, Take Screenshot
- Speed cycle (`S`), Subtitles toggle (`C`), Aspect Ratio cycle (`A`), 200% Audio Boost toggle
- Picture-in-Picture (`P`), Fullscreen (`F`), **Stats for Nerds**, **MKV & Codec Diagnostic**, and **Player Settings**

## 3. Webpage HTML5 Video Sniffer (`src/extension/content/content.ts`)

When browsing external websites:
1. Click the **Cine Media Player** toolbar icon and click **Detect Videos on Current Page** (uses `activeTab` permission—only triggered explicitly by you).
2. `content.ts` scans visible HTML5 `<video>` and `<source>` nodes and heuristically sorts probable tiny ad previews (`<200×150` or ad class names) below real video streams.
3. If multiple streams exist, a floating picker modal is rendered exclusively with safe DOM APIs (`document.createElement`, `textContent`, `appendChild`—zero `innerHTML` for strict AMO security compliance).
4. Note: Sites protected by DRM (EME) or ephemeral cross-origin `blob:` MediaSource streams cannot be extracted externally.

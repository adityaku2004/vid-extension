# Privacy & Permissions

Cine Media Player is engineered around **local-first execution** and strict compliance with Mozilla Add-ons (AMO) data consent standards.

## Data Collection Declaration (`data_collection_permissions`)

In `src/extension/manifest.firefox.json`:

```json
"browser_specific_settings": {
  "gecko": {
    "id": "cine-media-player@extension.local",
    "strict_min_version": "109.0",
    "data_collection_permissions": {
      "required": [
        "none"
      ]
    }
  }
}
```

- **Analytics / Telemetry**: **None.** Cine Media Player contains zero analytics SDKs, error trackers, advertising beacons, or telemetry endpoints.
- **External Data Transmission**: **None.** Local video files, subtitle files, playlists, watch history, bookmarks, screenshots, and folder indexes never leave your browser.

::: info Network Connections Initiated Only by User Action
The extension itself never phones home. External network requests occur only when **you explicitly choose** to load a remote stream URL (including the built-in open-source Blender sample videos hosted on `commondatastorage.googleapis.com`), or when loading web font stylesheets declared in HTML entry points.
:::

---

## What Information Is Stored Locally

All data persists exclusively within your browser profile:

| Storage Mechanism | Store / Key | Purpose |
| :--- | :--- | :--- |
| **IndexedDB (`CineMediaPlayerDB`)** | `history` | Records video title, source URL (remote streams only—local files set `isLocalFile: true` with `sourceUrl: undefined`), duration, position, favorites flag, and completion state. |
| **IndexedDB (`CineMediaPlayerDB`)** | `folders`, `libraryItems` | Stores names and metadata of local folders indexed via **Library**. |
| **Extension Storage (`browser.storage.local` / `localStorage`)** | `cine_player_settings` | Stores `PlayerSettings` (default speed, skip seconds, boost toggle, aspect ratio, accent color). |
| **Extension Storage (`browser.storage.local` / `localStorage`)** | `cine_subtitle_settings` | Stores `SubtitleSettings` (font, size, color, opacity, position, sync offset). |
| **Extension Storage (`browser.storage.local` / `localStorage`)** | `cine_video_bookmarks_list` | Stores timestamped bookmarks and labels. |
| **Extension Storage (`browser.storage.local` / `localStorage`)** | `cine_video_positions` | Stores per-video resume timestamps (`Math.floor(seconds)`). |

---

## Extension Permissions Breakdown

Every permission requested in `manifest.firefox.json` (and `manifest.chrome.json`) serves a specific user-facing capability:

| Permission | Firefox MV2 | Chrome MV3 | Why It Is Needed |
| :--- | :---: | :---: | :--- |
| `storage` | Yes | Yes | Persists user settings, resume timestamps, and bookmarks locally via `browser.storage.local` / `chrome.storage.local`. |
| `contextMenus` | Yes | Yes | Registers `"Open Video in Cine Media Player"` on video/audio/link right-clicks and `"Open Cine Media Player"` on page context menus. |
| `activeTab` | Yes | Yes | Grants temporary access to the active tab **only when you click** **"Detect Videos on Current Page"** in the toolbar popup. |
| `scripting` | No | Yes | Used only in the Chrome MV3 manifest alongside `activeTab` and `content_scripts`. |

`content_scripts` match `http://*/*` and `https://*/*` at `document_idle` solely to respond when you request `DETECT_VIDEOS` from the popup; it never modifies pages automatically or injects remote scripts, and all DOM creation in `src/extension/content/content.ts` uses safe `document.createElement()` / `textContent` APIs without `innerHTML`.

---

## How to Clear Stored Data

You can clear all locally stored data at any time:

1. **Clear Watch History**: Open **Playlist → History** inside the player and click the **Trash** icon (`clearHistory()`).
2. **Clear Bookmarks**: Open **Playlist → Bookmarks** and click **Clear Video Bookmarks**.
3. **Reset Settings**: Open **Settings → Reset Defaults**.
4. **Delete Everything**: Remove the extension via `about:addons` (Firefox) or `chrome://extensions` (Chromium), or clear site/extension data in browser privacy settings to purge both `CineMediaPlayerDB` IndexedDB stores and `storage.local`.

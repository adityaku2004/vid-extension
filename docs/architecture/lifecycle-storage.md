# Data Flow, Storage, Lifecycle & Error Handling

This page documents how **Cine Media Player** manages client-side persistence, inter-component events, extension lifecycle transitions, and defensive error recovery.

---

<script setup>
const erStorage = `
erDiagram
  HISTORY_STORE {
    string id PK
    string name
    number duration
    number position
    number lastPlayed
    boolean completed
    boolean isFavorite
    string sourceUrl
    boolean isLocalFile
  }
  FOLDERS_STORE {
    string id PK
    string name
    number dateAdded
    number fileCount
    object handle
  }
  LIBRARY_ITEMS_STORE {
    string id PK
    string folderId FK
    string name
    string path
    number fileSize
    number lastModified
    object handle
  }
  FOLDERS_STORE ||--o{ LIBRARY_ITEMS_STORE : contains
`;

const stateLifecycle = `
stateDiagram-v2
  [*] --> EmptyState : Open player.html without ?src
  [*] --> LoadingMedia : Open player.html?src=...
  EmptyState --> LoadingMedia : Drop files / Pick folder / Click Sample
  LoadingMedia --> Playing : HTMLVideoElement loadedmetadata + play()
  LoadingMedia --> AudioOnlyFallback : Unsupported video codec + playable audio
  LoadingMedia --> ErrorOverlay : Network / Decode / MediaError
  Playing --> Paused : Space / K / Click
  Paused --> Playing : Space / K / Click
  AudioOnlyFallback --> Playing : Open another compatible track
  Playing --> EmptyState : Clear queue / Close player (Key O)
`;
</script>

## 1. Data Flow & Local Storage Architecture

<ThemeDiagram
  file="06-data-flow.svg"
  alt="Client-Side Data Flow and Storage Diagram"
  caption="Separation between key-value settings (extensionStorage) and structured watch history/folder data (IndexedDB)"
/>

### IndexedDB Schema (`CineMediaPlayerDB`, `src/browser/indexedDB.ts`)

<MermaidDiagram
  id="mermaid-er-storage"
  caption="Client-side persistence schema across IndexedDB object stores and storage.local keys"
  :code="erStorage"
/>

### Key-Value Storage Keys (`src/hooks/useLocalStorage.ts`, `src/browser/storage.ts`)

| Storage Key | Managed By | Stored Payload |
| :--- | :--- | :--- |
| `cine_player_settings` | `App.tsx` | Default speed, `skipSeconds`, `audioBoost`, `autoResume`, aspect ratio, accent color, UI prefs. |
| `cine_subtitle_settings` | `App.tsx` | Enabled state, font size, font family, color, background opacity, vertical position, `syncOffset`. |
| `cine_video_bookmarks_list` | `App.tsx` | Array of `VideoBookmark` objects (`id`, `videoId`, `timestamp`, `label`, `color`). |
| `cine_video_positions` | `useVideoPlayer.ts` | Map of `videoId -> number` seconds for immediate `ResumePrompt` detection. |

---

## 2. Browser Extension Lifecycle

<ThemeDiagram
  file="08-extension-lifecycle.svg"
  alt="Browser Extension Lifecycle Diagram"
  caption="Lifecycle stages from onInstalled context-menu registration to singleton player.html tab reuse"
/>

<MermaidDiagram
  id="mermaid-state-lifecycle"
  caption="Playback & extension state machine from idle dropzone through playback or codec fallback"
  :code="stateLifecycle"
/>

---

## 3. Event Flow & Inter-Component Communication

- **Extension Messages (`src/browser/types.ts`)**: `OPEN_PLAYER`, `OPEN_VIDEO_URL`, `DETECT_VIDEOS`, `VIDEOS_DETECTED`, `COMMAND_PLAY_PAUSE`, `COMMAND_NEXT`, `COMMAND_PREV`.
- **Web SPA Fallback Events (`src/browser/runtime.ts`, `src/browser/tabs.ts`)**: When running outside an extension (`npm run dev`), `browserAPI.runtime` and `browserAPI.tabs` fall back transparently to `window.dispatchEvent(new CustomEvent('cine:extension-message' | 'cine:open-video'))` so component code remains runtime-agnostic.

---

## 4. Error Handling & Resilience Patterns

| Failure Condition | Module Handling | Recovery Behavior |
| :--- | :--- | :--- |
| **Unsupported MKV video codec (HEVC, MPEG-2, 10-bit Hi10P)** | `mkvDiagnostics.ts` + `AudioOnlyVisualizer.tsx` | Keeps audio stream playing when supported, displays frequency visualizer, and generates copy-ready `ffmpeg` transcode & remux commands. |
| **Local file re-opened from History after browser restart** | `Popup.tsx` + `HistoryList.tsx` | Detects missing disk handle, surfaces clear prompt (`"File needs to be selected again on resume"`), and retains saved timestamp in storage so picking the file offers immediate Resume. |
| **Web Audio CORS taint on external HTTP stream** | `useVideoPlayer.ts` | Catches `createMediaElementSource` / security errors gracefully and continues standard `0%–100%` `<video>` playback without breaking controls. |
| **Browser blocks `Notification` or `ClipboardItem`** | `browserAPI.ts` + `screenshot.ts` | Fails silently on optional OS features while still downloading PNG screenshots locally (`<a download>`). |

---

## 5. Build & Release Pipeline

<ThemeDiagram
  file="10-build-release-pipeline.svg"
  alt="Build, Packaging, and Documentation CI/CD Pipeline"
  caption="End-to-end compilation from TypeScript source to Chrome MV3, Firefox MV2, .xpi archive, and GitHub Pages docs"
/>

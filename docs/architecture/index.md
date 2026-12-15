# System & Component Architecture

Cine Media Player compiles one unified **React 19 + TypeScript** codebase across three target environments (**Firefox MV2**, **Chromium MV3**, and **Standalone Web SPA**) without duplicating UI logic or media engines.

## Interactive Component Architecture Explorer

Click any module below to inspect its exact file path, core responsibilities, dependencies, and communication paths:

<ArchitectureExplorer />

---

## 1. High-Level System Architecture

<ThemeDiagram
  file="01-system-architecture.svg"
  alt="High-Level System Architecture Diagram"
  caption="Multi-target architecture routing Web, Chrome MV3, and Firefox MV2 through browserAPI.ts"
/>

### Runtime Architectural Layers

1. **Extension Shell (`src/extension/`)**: Hosts browser-specific entry points (`background.ts`, `content.ts`, `Popup.tsx`) and manifests (`manifest.firefox.json` MV2 and `manifest.chrome.json` MV3).
2. **Unified Browser Abstraction (`src/browser/`)**: Wraps `browser.*`, `chrome.*`, `window.localStorage`, `IndexedDB`, `File System Access API`, and `CustomEvent` fallbacks behind `browserAPI.ts`.
3. **Player Orchestration & Hooks (`src/App.tsx`, `src/hooks/`)**: Drives active playlist queues, HTML5 `<video>` synchronization, `fastSeek()` keyframe coalescing, keyboard bindings, and Web Audio `GainNode` boost.
4. **Media & Subtitle Utilities (`src/utils/`)**: Pure TypeScript parsers for `.srt`, `.vtt`, `.ass`, and client-side EBML `.mkv` binary inspection/subtitle extraction.
5. **Modular React UI (`src/components/`)**: 15 cohesive UI feature directories rendering the stage, HUD controls, drawers, and diagnostic modals.

---

<script setup>
const componentGraph = `
flowchart LR
  P[Popup.tsx - popup.html] -->|DETECT_VIDEOS / openPlayer| BG[background.ts Worker]
  C[content.ts - Active Tab] -->|OPEN_VIDEO_URL| BG
  P <-->|Continue Watching| IDB[(IndexedDB CineMediaPlayerDB)]
  BG -->|tabs.update / create| PL[App.tsx - player.html]
  BG -->|COMMAND_PLAY_PAUSE / NEXT / PREV| PL
  PL <-->|History / Library| IDB
`;

const classTypes = `
classDiagram
  class PlaylistItem {
    +string id
    +string title
    +string url
    +File originalFile
    +VideoMetadata metadata
    +SubtitleTrack[] subtitleTracks
    +string selectedSubtitleTrackId
    +number lastPosition
    +VideoBookmark[] bookmarks
  }
  class SubtitleTrack {
    +string id
    +string label
    +string language
    +boolean isCustom
    +SubtitleCue[] cues
  }
  class SubtitleCue {
    +string id
    +number startTime
    +number endTime
    +string text
  }
  class WatchHistoryItem {
    +string id
    +string name
    +number duration
    +number position
    +boolean completed
    +boolean isFavorite
    +string sourceUrl
    +boolean isLocalFile
  }
  PlaylistItem *-- SubtitleTrack : contains
  SubtitleTrack *-- SubtitleCue : contains
`;
</script>

## 2. Extension Component Architecture

<ThemeDiagram
  file="05-extension-components.svg"
  alt="Extension Component Communication Architecture"
  caption="Message routing across toolbar popup, background worker, DOM content script, and dedicated player tab"
/>

<MermaidDiagram
  id="mermaid-component-graph"
  caption="Inter-process message topology inside the browser extension runtime"
  :code="componentGraph"
/>

---

## 3. Core Data Types & Feature Dependency Graph

<ThemeDiagram
  file="09-feature-dependency-graph.svg"
  alt="Feature and Module Dependency Graph"
  caption="How App.tsx and useVideoPlayer connect MKV diagnostics, subtitles, audio boost, bookmarks, and local storage"
/>

<MermaidDiagram
  id="mermaid-class-types"
  caption="Core TypeScript interfaces defined in src/types/index.ts and src/browser/types.ts"
  :code="classTypes"
/>

---

## 4. Repository Directory Structure

<ThemeDiagram
  file="07-directory-structure.svg"
  alt="Project Directory Architecture Map"
  caption="Overview of source, extension, build scripts, static icons, and VitePress documentation"
/>

<RepoTreeExplorer />

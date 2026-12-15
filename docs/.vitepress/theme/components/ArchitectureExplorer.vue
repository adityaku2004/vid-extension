<script setup lang="ts">
import { ref, computed } from 'vue';

interface ArchNode {
  id: string;
  name: string;
  layer: 'Extension Surface' | 'Player Core' | 'Media & Subtitles' | 'Persistence & OS';
  path: string;
  summary: string;
  responsibilities: string[];
  dependencies: string[];
  communicatesWith: string[];
}

const nodes: ArchNode[] = [
  {
    id: 'popup',
    name: 'Toolbar Popup',
    layer: 'Extension Surface',
    path: 'src/extension/popup/Popup.tsx',
    summary: 'Browser action popup reading IndexedDB Continue Watching history and triggering tab scans or player launches.',
    responsibilities: [
      'Reads up to 3 Continue Watching items and 5 recent entries directly from IndexedDB',
      'Opens or focuses the dedicated player.html tab via browserAPI.tabs.openPlayer()',
      'Dispatches DETECT_VIDEOS messages for the active browser tab'
    ],
    dependencies: ['src/browser/browserAPI.ts', 'src/browser/types.ts', 'src/utils/formatTime.ts'],
    communicatesWith: ['Background Script', 'IndexedDB Manager', 'Player Tab']
  },
  {
    id: 'background',
    name: 'Background Orchestrator',
    layer: 'Extension Surface',
    path: 'src/extension/background/background.ts',
    summary: 'Cross-browser event page (Firefox MV2) and service worker (Chrome MV3) coordinating menus, commands, and single-tab focus.',
    responsibilities: [
      'Registers context menus (cine-open-media, cine-open-page-player) dynamically for MV2/MV3',
      'Handles browser-wide keyboard commands (open-player, toggle-play, next-video, prev-video)',
      'Routes OPEN_PLAYER and OPEN_VIDEO_URL messages to reuse an open player.html tab'
    ],
    dependencies: ['WebExtension runtime, tabs, windows, contextMenus, commands APIs'],
    communicatesWith: ['Toolbar Popup', 'Content Script', 'Player Tab']
  },
  {
    id: 'content',
    name: 'DOM Video Sniffer',
    layer: 'Extension Surface',
    path: 'src/extension/content/content.ts',
    summary: 'On-demand HTML5 video detector using strict safe DOM construction with zero innerHTML.',
    responsibilities: [
      'Scans <video> and <source> nodes in the active DOM upon DETECT_VIDEOS',
      'Heuristically flags small dimensions (<200x150) or ad classes as likely ads',
      'Builds floating picker UI exclusively via document.createElement and textContent'
    ],
    dependencies: ['src/browser/types.ts'],
    communicatesWith: ['Background Orchestrator', 'Toolbar Popup']
  },
  {
    id: 'player-core',
    name: 'useVideoPlayer Hook',
    layer: 'Player Core',
    path: 'src/hooks/useVideoPlayer.ts',
    summary: 'Core playback controller managing HTML5 <video>, fastSeek coalescing, GainNode boost, and debounced saves.',
    responsibilities: [
      'Manages play/pause, speed (0.25x–4.0x), volume (0%–200%), PiP, and aspect ratios',
      'Uses native video.fastSeek() + 450ms keypress coalescing + optimistic timeline state',
      'Initializes Web Audio AudioContext -> MediaElementAudioSourceNode -> GainNode up to 2.0x'
    ],
    dependencies: ['src/types/index.ts', 'src/hooks/useLocalStorage.ts'],
    communicatesWith: ['App.tsx', 'VideoPlayer.tsx', 'VolumeControl.tsx', 'Timeline.tsx']
  },
  {
    id: 'mkv-engine',
    name: 'MKV EBML & Diagnostics',
    layer: 'Media & Subtitles',
    path: 'src/utils/mkvSubtitleParser.ts & mkvDiagnostics.ts',
    summary: 'Client-side binary Matroska inspector for embedded subtitle extraction and unsupported codec detection.',
    responsibilities: [
      'Reads up to 16 MB header for codec inspection (flags HEVC, MPEG-1/2, VC-1, DTS)',
      'Scans up to 128 MB for embedded S_TEXT/UTF8, S_TEXT/WEBVTT, S_TEXT/ASS, S_SSA tracks',
      'Generates lossless FFmpeg remux and libx264 transcode CLI hints for CodecDiagnosticModal'
    ],
    dependencies: ['src/utils/srtParser.ts', 'src/utils/vttParser.ts', 'src/utils/assParser.ts'],
    communicatesWith: ['App.tsx', 'CodecDiagnosticModal.tsx', 'AudioOnlyVisualizer.tsx']
  },
  {
    id: 'subtitles',
    name: 'Subtitle Overlay & Sync',
    layer: 'Media & Subtitles',
    path: 'src/components/VideoPlayer/SubtitleOverlay.tsx & SubtitleMenu.tsx',
    summary: 'Multi-track cue renderer with real-time ±0.5s syncOffset correction and typography styling.',
    responsibilities: [
      'Parses and normalizes .srt, .vtt, .ass, .ssa, .sub, .sbv and extracted MKV tracks',
      'Applies live syncOffset against currentTime when matching active cues',
      'Provides font family, size, color, opacity, and vertical placement customization'
    ],
    dependencies: ['src/types/index.ts', 'src/utils/srtParser.ts'],
    communicatesWith: ['VideoPlayer.tsx', 'screenshot.ts']
  },
  {
    id: 'storage',
    name: 'browserAPI & IndexedDB',
    layer: 'Persistence & OS',
    path: 'src/browser/browserAPI.ts & indexedDB.ts & fileSystem.ts',
    summary: 'Unified persistence and local directory indexing layer across Firefox, Chrome, and Web SPA.',
    responsibilities: [
      'Wraps browser.*, chrome.*, and window fallbacks cleanly behind a single interface',
      'Maintains CineMediaPlayerDB IndexedDB stores: history, folders, and libraryItems',
      'Persists settings and bookmarks locally via extensionStorage / localStorage'
    ],
    dependencies: ['src/browser/storage.ts', 'src/browser/tabs.ts', 'src/browser/runtime.ts'],
    communicatesWith: ['App.tsx', 'Toolbar Popup', 'HistoryList.tsx', 'LibraryFolderView.tsx']
  }
];

const selectedId = ref<string>('player-core');
const activeNode = computed(() => nodes.find((n) => n.id === selectedId.value) || nodes[0]);
</script>

<template>
  <div class="cine-arch-explorer">
    <div class="cine-arch-grid" role="listbox" aria-label="Architecture modules">
      <button
        v-for="node in nodes"
        :key="node.id"
        type="button"
        role="option"
        :aria-selected="node.id === selectedId"
        :class="['cine-arch-btn', { active: node.id === selectedId }]"
        @click="selectedId = node.id"
      >
        <span class="cine-arch-layer">{{ node.layer }}</span>
        <span class="cine-arch-name">{{ node.name }}</span>
        <code class="cine-arch-path">{{ node.path }}</code>
      </button>
    </div>

    <div class="cine-arch-detail">
      <div class="cine-detail-head">
        <div>
          <span class="cine-detail-layer">{{ activeNode.layer }}</span>
          <h4 class="cine-detail-title">{{ activeNode.name }}</h4>
        </div>
        <code class="cine-detail-path">{{ activeNode.path }}</code>
      </div>

      <p class="cine-detail-summary">{{ activeNode.summary }}</p>

      <div class="cine-detail-cols">
        <div>
          <h5>Core Responsibilities</h5>
          <ul>
            <li v-for="item in activeNode.responsibilities" :key="item">{{ item }}</li>
          </ul>
        </div>
        <div>
          <h5>Dependencies &amp; Communication</h5>
          <p class="cine-sub-label">Imports / APIs:</p>
          <ul class="cine-compact-list">
            <li v-for="dep in activeNode.dependencies" :key="dep"><code>{{ dep }}</code></li>
          </ul>
          <p class="cine-sub-label">Connected Modules:</p>
          <p class="cine-comm-text">{{ activeNode.communicatesWith.join(' · ') }}</p>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.cine-arch-explorer {
  margin: 20px 0 28px;
  border-radius: 16px;
  border: 1px solid var(--cine-card-border);
  background: var(--cine-card-bg);
  padding: 18px;
}

.cine-arch-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 10px;
  margin-bottom: 18px;
}

.cine-arch-btn {
  text-align: left;
  padding: 12px 14px;
  border-radius: 12px;
  border: 1px solid var(--vp-c-border);
  background: var(--vp-c-bg-soft);
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 4px;
  transition: border-color 0.16s ease, transform 0.16s ease, background-color 0.16s ease;
}

.cine-arch-btn:hover {
  border-color: var(--cine-accent-electric);
  transform: translateY(-1px);
}

.cine-arch-btn.active {
  border-color: var(--cine-accent-primary);
  background: var(--vp-c-brand-soft);
}

.cine-arch-layer {
  font-size: 0.7rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--vp-c-brand-1);
}

.cine-arch-name {
  font-family: 'Outfit', sans-serif;
  font-size: 0.96rem;
  font-weight: 700;
  color: var(--vp-c-text-1);
}

.cine-arch-path {
  font-size: 0.72rem;
  color: var(--vp-c-text-3);
  word-break: break-word;
}

.cine-arch-detail {
  border-radius: 12px;
  border: 1px solid var(--vp-c-border);
  background: var(--vp-c-bg-elv);
  padding: 18px 20px;
}

.cine-detail-head {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: flex-start;
  gap: 10px;
  margin-bottom: 10px;
}

.cine-detail-layer {
  font-size: 0.74rem;
  font-weight: 700;
  color: var(--vp-c-brand-1);
  text-transform: uppercase;
}

.cine-detail-title {
  margin: 2px 0 0;
  font-size: 1.15rem;
  font-weight: 700;
  color: var(--vp-c-text-1);
}

.cine-detail-path {
  font-size: 0.8rem;
  padding: 4px 8px;
  border-radius: 6px;
  background: var(--vp-c-bg-soft);
  border: 1px solid var(--vp-c-border);
}

.cine-detail-summary {
  margin: 0 0 14px;
  font-size: 0.92rem;
  color: var(--vp-c-text-2);
  line-height: 1.6;
}

.cine-detail-cols {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 18px;
}

.cine-detail-cols h5 {
  margin: 0 0 8px;
  font-size: 0.84rem;
  font-weight: 700;
  color: var(--vp-c-text-1);
}

.cine-detail-cols ul {
  margin: 0;
  padding-left: 18px;
  font-size: 0.86rem;
  color: var(--vp-c-text-2);
}

.cine-sub-label {
  margin: 0 0 4px;
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--vp-c-text-3);
}

.cine-compact-list {
  margin-bottom: 10px !important;
}

.cine-comm-text {
  margin: 0;
  font-size: 0.86rem;
  font-weight: 600;
  color: var(--vp-c-brand-1);
}
</style>

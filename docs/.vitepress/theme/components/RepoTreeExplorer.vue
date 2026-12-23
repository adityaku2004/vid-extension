<script setup lang="ts">
import { ref } from 'vue';

interface TreeItem {
  name: string;
  type: 'dir' | 'file';
  desc: string;
  children?: TreeItem[];
}

const tree: TreeItem = {
  name: 'cine-media-player/',
  type: 'dir',
  desc: 'Workspace root containing Web SPA, Chrome MV3, Firefox MV2, and isolated VitePress docs.',
  children: [
    {
      name: 'src/',
      type: 'dir',
      desc: 'Primary TypeScript and React 19 application source code.',
      children: [
        {
          name: 'browser/',
          type: 'dir',
          desc: 'Cross-browser extension API, storage, IndexedDB, tabs, and File System Access abstractions.',
          children: [
            { name: 'browserAPI.ts', type: 'file', desc: 'Unified entry point wrapping storage, tabs, runtime, commands, notifications, contextMenus' },
            { name: 'fileSystem.ts', type: 'file', desc: 'File System Access API recursive local directory scanner' },
            { name: 'indexedDB.ts', type: 'file', desc: 'CineMediaPlayerDB stores: history, folders, libraryItems' },
            { name: 'runtime.ts', type: 'file', desc: 'Cross-browser message passing with window CustomEvent fallback' },
            { name: 'storage.ts', type: 'file', desc: 'storage.local wrapper falling back to localStorage' },
            { name: 'tabs.ts', type: 'file', desc: 'Opens or focuses singleton player.html extension tab' },
            { name: 'types.ts', type: 'file', desc: 'Extension message types, WatchHistoryItem, LibraryFolder, DetectedVideoInfo' }
          ]
        },
        {
          name: 'components/',
          type: 'dir',
          desc: '15 modular UI feature folders powering player controls, overlays, drawers, and modals.',
          children: [
            { name: 'AudioEffects/AudioEqualizerModal.tsx', type: 'file', desc: '200% boost toggle + 10-band EQ UI presets (DSP chaining planned)' },
            { name: 'Bookmarks/BookmarksList.tsx', type: 'file', desc: 'Timestamped, color-coded scene bookmarks manager' },
            { name: 'Common/{Modal,Toast,Tooltip}.tsx', type: 'file', desc: 'Reusable UI primitives for dialogs and notifications' },
            { name: 'ContextMenu/PlayerContextMenu.tsx', type: 'file', desc: 'Custom right-click player menu for playback, screenshots, stats, and diagnostics' },
            { name: 'EmptyState/EmptyState.tsx', type: 'file', desc: 'File dropzone, local browse triggers, and 4 open-source sample streams' },
            { name: 'KeyboardShortcuts/KeyboardShortcutsModal.tsx', type: 'file', desc: 'In-app hotkey cheat sheet overlay' },
            { name: 'PlaybackSpeed/PlaybackSpeedMenu.tsx', type: 'file', desc: '0.25x to 4.0x playback speed selector menu' },
            { name: 'PlayerControls/{PlayerControls,TopInfoBar}.tsx', type: 'file', desc: 'Bottom transport controls and auto-hiding top metadata bar' },
            { name: 'Playlist/{PlaylistPanel,PlaylistItem,HistoryList,LibraryFolderView}.tsx', type: 'file', desc: '4-tab drawer: Queue, Bookmarks, IndexedDB History, and Folder Library' },
            { name: 'ResumePrompt/ResumePrompt.tsx', type: 'file', desc: 'Interactive prompt offering Resume vs Start Over for tracked videos' },
            { name: 'Settings/SettingsModal.tsx', type: 'file', desc: 'Playback, Audio Boost, Aspect Ratio, Accent Theme, and Subtitle style settings' },
            { name: 'SubtitleMenu/SubtitleMenu.tsx', type: 'file', desc: 'Track selector, external file uploader, and ±0.5s syncOffset controls' },
            { name: 'Timeline/{Timeline,TimeTooltip}.tsx', type: 'file', desc: 'Seekbar showing buffer, hover time preview, and bookmark pins' },
            { name: 'VideoPlayer/{VideoPlayer,SubtitleOverlay,GestureOverlay,AudioOnlyVisualizer,CodecDiagnosticModal,ScreenshotNotification}.tsx', type: 'file', desc: 'Core video stage, gestures, cue rendering, audio-only fallback, and codec repair guide' },
            { name: 'VolumeControl/VolumeControl.tsx', type: 'file', desc: '0%–200% volume control slider and mouse-wheel handler' }
          ]
        },
        {
          name: 'extension/',
          type: 'dir',
          desc: 'Manifests, background worker, DOM content script, and browser toolbar popup.',
          children: [
            { name: 'background/background.ts', type: 'file', desc: 'Context menus, command listeners, and player tab orchestration' },
            { name: 'content/content.ts', type: 'file', desc: 'Safe-DOM HTML5 video detector and floating picker (zero innerHTML)' },
            { name: 'popup/{Popup.tsx,popup-entry.tsx}', type: 'file', desc: 'Toolbar popup with Continue Watching and Detect Videos button' },
            { name: 'manifest.chrome.json', type: 'file', desc: 'Chrome Manifest V3 configuration (service_worker + scripting)' },
            { name: 'manifest.firefox.json', type: 'file', desc: 'Firefox Manifest V2 config (Gecko 109.0+, data_collection_permissions: none)' }
          ]
        },
        {
          name: 'hooks/',
          type: 'dir',
          desc: 'Custom React hooks driving media playback, hotkeys, fullscreen, and storage.',
          children: [
            { name: 'useVideoPlayer.ts', type: 'file', desc: 'Video lifecycle, fastSeek coalescing, Web Audio GainNode boost, and persistence' },
            { name: 'useKeyboardShortcuts.ts', type: 'file', desc: 'Keyboard listener ignoring inputs and routing player shortcuts' },
            { name: 'useFullscreen.ts', type: 'file', desc: 'Cross-browser fullscreen API wrapper' },
            { name: 'useLocalStorage.ts', type: 'file', desc: 'Reactive state synced with localStorage + extension storage.local' }
          ]
        },
        {
          name: 'utils/',
          type: 'dir',
          desc: 'Format parsers, MKV binary analyzers, screenshot export, and storage helpers.',
          children: [
            { name: 'mkvSubtitleParser.ts', type: 'file', desc: 'Client-side EBML parser extracting UTF-8 SRT/WebVTT/ASS tracks from MKV' },
            { name: 'mkvDiagnostics.ts', type: 'file', desc: 'Detects HEVC/MPEG-2/VC-1/DTS tracks and emits FFmpeg commands' },
            { name: 'srtParser.ts · vttParser.ts · assParser.ts', type: 'file', desc: 'Subtitle format parsers normalizing cues into clean SubtitleCue[] objects' },
            { name: 'screenshot.ts', type: 'file', desc: 'Canvas PNG/JPEG/WebP capture with optional subtitle burn-in and clipboard copy' },
            { name: 'fileHelpers.ts · formatTime.ts · sampleMedia.ts · extensionStorage.ts', type: 'file', desc: 'File metadata detection, timestamp formatting, sample catalog, and storage' }
          ]
        },
        { name: 'types/index.ts', type: 'file', desc: 'Central TypeScript interfaces for player, subtitles, bookmarks, and settings' },
        { name: 'App.tsx & main.tsx', type: 'file', desc: 'Root player orchestrator and DOM mount entry' }
      ]
    },
    {
      name: 'scripts/',
      type: 'dir',
      desc: 'Node ESM build, PNG icon generation, and Firefox .xpi packaging scripts.',
      children: [
        { name: 'build-extension.js', type: 'file', desc: 'Builds Vite multi-entry HTML + esbuild extension scripts into dist-chrome/ & dist-firefox/' },
        { name: 'package-xpi.js', type: 'file', desc: 'Zero-dependency PKZip archiver outputting release/cine-media-player-v1.1.0.xpi' },
        { name: 'generate-icons.js', type: 'file', desc: 'Generates valid 16x16, 48x48, and 128x128 RGBA PNG icons' }
      ]
    },
    {
      name: 'public/',
      type: 'dir',
      desc: 'Verified 16x16, 48x48, and 128x128 extension PNG icon assets.'
    },
    {
      name: 'assets/diagrams/',
      type: 'dir',
      desc: '10 standalone animated, theme-aware SVG architecture and pipeline diagrams.'
    },
    {
      name: 'docs/',
      type: 'dir',
      desc: 'Isolated VitePress documentation website with theme, components, pages, and public diagrams.'
    },
    {
      name: '.github/workflows/deploy-docs.yml',
      type: 'file',
      desc: 'GitHub Actions workflow building and deploying VitePress docs to GitHub Pages.'
    },
    {
      name: 'package.json · vite.config.ts · tsconfig.json · LICENSE',
      type: 'file',
      desc: 'Root workspace manifest, multi-entry bundler config, TypeScript rules, and MIT License.'
    }
  ]
};

const expanded = ref<Record<string, boolean>>({
  'cine-media-player/': true,
  'src/': true,
  'scripts/': false
});

const toggle = (key: string) => {
  expanded.value[key] = !expanded.value[key];
};

const expandAll = () => {
  const mark = (item: TreeItem) => {
    if (item.type === 'dir') expanded.value[item.name] = true;
    item.children?.forEach(mark);
  };
  mark(tree);
};

const collapseAll = () => {
  Object.keys(expanded.value).forEach((k) => {
    expanded.value[k] = k === 'cine-media-player/';
  });
};
</script>

<template>
  <div class="cine-tree-box">
    <div class="cine-tree-toolbar">
      <span class="cine-tree-heading">Interactive Repository Explorer (Real Project Structure)</span>
      <div class="cine-tree-actions">
        <button type="button" class="cine-tree-btn" @click="expandAll">Expand All</button>
        <button type="button" class="cine-tree-btn" @click="collapseAll">Collapse</button>
      </div>
    </div>

    <div class="cine-tree-body">
      <!-- Root -->
      <div class="cine-tree-row root">
        <span class="cine-badge dir">DIR</span>
        <code class="cine-node-name">{{ tree.name }}</code>
        <span class="cine-node-desc">{{ tree.desc }}</span>
      </div>

      <!-- Level 1 -->
      <div v-for="l1 in tree.children" :key="l1.name" class="cine-tree-branch">
        <div class="cine-tree-row">
          <button
            v-if="l1.type === 'dir' && l1.children?.length"
            type="button"
            class="cine-toggle"
            :aria-expanded="!!expanded[l1.name]"
            @click="toggle(l1.name)"
          >
            {{ expanded[l1.name] ? '▾' : '▸' }}
          </button>
          <span v-else class="cine-leaf-dot" aria-hidden="true">•</span>
          <span :class="['cine-badge', l1.type]">{{ l1.type.toUpperCase() }}</span>
          <code class="cine-node-name">{{ l1.name }}</code>
          <span class="cine-node-desc">{{ l1.desc }}</span>
        </div>

        <!-- Level 2 -->
        <div v-if="l1.type === 'dir' && expanded[l1.name] && l1.children" class="cine-tree-sub">
          <div v-for="l2 in l1.children" :key="l2.name" class="cine-tree-branch">
            <div class="cine-tree-row">
              <button
                v-if="l2.type === 'dir' && l2.children?.length"
                type="button"
                class="cine-toggle"
                :aria-expanded="!!expanded[l2.name]"
                @click="toggle(l2.name)"
              >
                {{ expanded[l2.name] ? '▾' : '▸' }}
              </button>
              <span v-else class="cine-leaf-dot" aria-hidden="true">•</span>
              <span :class="['cine-badge', l2.type]">{{ l2.type.toUpperCase() }}</span>
              <code class="cine-node-name">{{ l2.name }}</code>
              <span class="cine-node-desc">{{ l2.desc }}</span>
            </div>

            <!-- Level 3 -->
            <div v-if="l2.type === 'dir' && expanded[l2.name] && l2.children" class="cine-tree-sub">
              <div v-for="l3 in l2.children" :key="l3.name" class="cine-tree-row leaf">
                <span class="cine-leaf-dot" aria-hidden="true">•</span>
                <span :class="['cine-badge', l3.type]">{{ l3.type.toUpperCase() }}</span>
                <code class="cine-node-name">{{ l3.name }}</code>
                <span class="cine-node-desc">{{ l3.desc }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.cine-tree-box {
  margin: 20px 0 28px;
  border-radius: 16px;
  border: 1px solid var(--cine-card-border);
  background: var(--cine-card-bg);
  overflow: hidden;
}

.cine-tree-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 12px 16px;
  border-bottom: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-elv);
}

.cine-tree-heading {
  font-family: 'Outfit', sans-serif;
  font-weight: 700;
  font-size: 0.92rem;
  color: var(--vp-c-text-1);
}

.cine-tree-actions {
  display: flex;
  gap: 8px;
}

.cine-tree-btn {
  padding: 5px 11px;
  border-radius: 8px;
  border: 1px solid var(--vp-c-border);
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-1);
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
}

.cine-tree-btn:hover {
  border-color: var(--cine-accent-electric);
}

.cine-tree-body {
  padding: 14px 16px;
  font-size: 0.85rem;
}

.cine-tree-branch {
  margin-left: 14px;
  border-left: 1px dashed var(--vp-c-border);
  padding-left: 10px;
}

.cine-tree-sub {
  margin-top: 2px;
}

.cine-tree-row {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 8px;
  padding: 5px 4px;
  border-radius: 6px;
}

.cine-tree-row:hover {
  background: var(--vp-c-bg-soft);
}

.cine-toggle {
  width: 20px;
  height: 20px;
  border-radius: 5px;
  border: 1px solid var(--vp-c-border);
  background: var(--vp-c-bg-elv);
  color: var(--vp-c-brand-1);
  cursor: pointer;
  font-size: 0.78rem;
  line-height: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.cine-leaf-dot {
  width: 20px;
  text-align: center;
  color: var(--vp-c-text-3);
}

.cine-badge {
  font-family: var(--vp-font-family-mono);
  font-size: 0.65rem;
  font-weight: 700;
  padding: 1px 5px;
  border-radius: 4px;
}

.cine-badge.dir {
  background: var(--vp-c-brand-soft);
  color: var(--vp-c-brand-1);
}

.cine-badge.file {
  background: var(--vp-c-bg-elv);
  color: var(--vp-c-text-3);
  border: 1px solid var(--vp-c-border);
}

.cine-node-name {
  font-weight: 600;
  color: var(--vp-c-text-1);
  font-size: 0.82rem;
}

.cine-node-desc {
  color: var(--vp-c-text-2);
  font-size: 0.82rem;
}
</style>

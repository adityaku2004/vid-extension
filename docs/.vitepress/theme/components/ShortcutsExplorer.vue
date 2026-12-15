<script setup lang="ts">
import { ref, computed } from 'vue';

type Category =
  | 'All'
  | 'Playback'
  | 'Volume'
  | 'Seeking'
  | 'Subtitles'
  | 'Audio'
  | 'Player controls'
  | 'Mouse & Touch'
  | 'Global Extension';

interface ShortcutEntry {
  shortcut: string;
  action: string;
  description: string;
  category: Exclude<Category, 'All'>;
  source: string;
}

const categories: Category[] = [
  'All',
  'Playback',
  'Volume',
  'Seeking',
  'Subtitles',
  'Audio',
  'Player controls',
  'Mouse & Touch',
  'Global Extension'
];

const shortcuts: ShortcutEntry[] = [
  // Playback
  {
    shortcut: 'Space / K',
    action: 'Play / Pause',
    description: 'Toggles playback state between playing and paused.',
    category: 'Playback',
    source: 'useKeyboardShortcuts.ts'
  },
  {
    shortcut: 'S',
    action: 'Cycle Playback Speed',
    description: 'Cycles through 0.5x, 0.75x, 1.0x, 1.25x, 1.5x, and 2.0x playback speeds.',
    category: 'Playback',
    source: 'VideoPlayer.tsx'
  },
  {
    shortcut: 'N',
    action: 'Next Video',
    description: 'Advances to the next item in the active playlist (loops to start if Loop is enabled).',
    category: 'Playback',
    source: 'useKeyboardShortcuts.ts'
  },
  {
    shortcut: 'Shift + P',
    action: 'Previous Video',
    description: 'Jumps back to the previous item in the active playlist.',
    category: 'Playback',
    source: 'useKeyboardShortcuts.ts'
  },

  // Volume
  {
    shortcut: 'ArrowUp',
    action: 'Volume Up (+5%)',
    description: 'Increases playback volume by 5% up to 100%, or up to 200% when Audio Boost is enabled.',
    category: 'Volume',
    source: 'useKeyboardShortcuts.ts'
  },
  {
    shortcut: 'ArrowDown',
    action: 'Volume Down (-5%)',
    description: 'Decreases playback volume by 5% down to 0%.',
    category: 'Volume',
    source: 'useKeyboardShortcuts.ts'
  },
  {
    shortcut: 'M',
    action: 'Toggle Mute',
    description: 'Mutes or restores the current audio volume.',
    category: 'Volume',
    source: 'useKeyboardShortcuts.ts'
  },

  // Seeking
  {
    shortcut: 'ArrowLeft / ArrowRight',
    action: 'Seek Backward / Forward (Custom Step)',
    description: 'Seeks by the configured skipSeconds value (default 10s; customizable from 1s to 120s in Settings) using native fastSeek().',
    category: 'Seeking',
    source: 'useKeyboardShortcuts.ts'
  },
  {
    shortcut: 'Shift + ArrowLeft / ArrowRight',
    action: 'Medium Seek (-30s / +30s)',
    description: 'Jumps backward or forward by 30 seconds.',
    category: 'Seeking',
    source: 'useKeyboardShortcuts.ts'
  },
  {
    shortcut: 'Ctrl/Cmd + ArrowLeft / ArrowRight',
    action: 'Long Seek (-60s / +60s)',
    description: 'Jumps backward or forward by 60 seconds.',
    category: 'Seeking',
    source: 'useKeyboardShortcuts.ts'
  },
  {
    shortcut: 'J / L',
    action: 'Standard Jump (-10s / +10s)',
    description: 'J seeks backward 10 seconds; L seeks forward 10 seconds.',
    category: 'Seeking',
    source: 'useKeyboardShortcuts.ts'
  },

  // Subtitles
  {
    shortcut: 'C',
    action: 'Toggle Subtitles',
    description: 'Turns subtitle overlay rendering ON or OFF without removing loaded tracks.',
    category: 'Subtitles',
    source: 'useKeyboardShortcuts.ts'
  },

  // Audio
  {
    shortcut: 'Shift + B',
    action: 'Toggle 200% Audio Boost',
    description: 'Enables or disables Web Audio API GainNode preamp scaling up to 200% (2.0x).',
    category: 'Audio',
    source: 'useKeyboardShortcuts.ts'
  },

  // Player controls
  {
    shortcut: 'F',
    action: 'Toggle Fullscreen',
    description: 'Enters or exits fullscreen mode for the player container.',
    category: 'Player controls',
    source: 'useKeyboardShortcuts.ts'
  },
  {
    shortcut: 'P',
    action: 'Toggle Picture-in-Picture',
    description: 'Pop-out video into a floating browser Picture-in-Picture window when supported.',
    category: 'Player controls',
    source: 'useKeyboardShortcuts.ts'
  },
  {
    shortcut: 'A',
    action: 'Cycle Aspect Ratio',
    description: 'Cycles aspect ratio modes: contain, cover, 16:9, 4:3, 21:9, and fill.',
    category: 'Player controls',
    source: 'VideoPlayer.tsx'
  },
  {
    shortcut: 'B',
    action: 'Add Bookmark',
    description: 'Saves a timestamped bookmark at the current playback position.',
    category: 'Player controls',
    source: 'useKeyboardShortcuts.ts'
  },
  {
    shortcut: 'Shift + M',
    action: 'Open Bookmarks Drawer',
    description: 'Opens the right-side drawer directly on the Bookmarks tab.',
    category: 'Player controls',
    source: 'useKeyboardShortcuts.ts'
  },
  {
    shortcut: 'Shift + S',
    action: 'Capture Screenshot',
    description: 'Captures a PNG frame screenshot (with active subtitle text burned in if enabled).',
    category: 'Player controls',
    source: 'VideoPlayer.tsx'
  },
  {
    shortcut: 'O',
    action: 'Open Local File Picker / Library',
    description: 'Returns to the file dropzone / local file selection view.',
    category: 'Player controls',
    source: 'VideoPlayer.tsx'
  },
  {
    shortcut: '? (or Shift + /)',
    action: 'Keyboard Shortcuts Modal',
    description: 'Opens the in-player Keyboard Shortcuts reference dialog.',
    category: 'Player controls',
    source: 'useKeyboardShortcuts.ts'
  },
  {
    shortcut: 'Esc',
    action: 'Close Active Menu / Exit Fullscreen',
    description: 'Closes open right-click context menus or exits browser fullscreen mode.',
    category: 'Player controls',
    source: 'useKeyboardShortcuts.ts'
  },

  // Mouse & Touch
  {
    shortcut: 'Single Click / Tap',
    action: 'Play / Pause',
    description: 'Toggles playback on the center video canvas (260ms disambiguation window).',
    category: 'Mouse & Touch',
    source: 'GestureOverlay.tsx'
  },
  {
    shortcut: 'Double-Click Left (<40% width)',
    action: 'Seek Backward',
    description: 'Seeks backward by the configured skipSeconds value with visual ripple feedback.',
    category: 'Mouse & Touch',
    source: 'GestureOverlay.tsx'
  },
  {
    shortcut: 'Double-Click Right (>60% width)',
    action: 'Seek Forward',
    description: 'Seeks forward by the configured skipSeconds value with visual ripple feedback.',
    category: 'Mouse & Touch',
    source: 'GestureOverlay.tsx'
  },
  {
    shortcut: 'Double-Click Center (40%–60%)',
    action: 'Toggle Fullscreen',
    description: 'Enters or exits fullscreen playback.',
    category: 'Mouse & Touch',
    source: 'GestureOverlay.tsx'
  },
  {
    shortcut: 'Vertical Drag / Swipe (Right Side)',
    action: 'Adjust Volume (0%–200%)',
    description: 'Swiping up/down on the right half of the player adjusts volume with a live vertical HUD.',
    category: 'Mouse & Touch',
    source: 'GestureOverlay.tsx'
  },
  {
    shortcut: 'Drag & Drop Files',
    action: 'Load Video or Subtitles',
    description: 'Drops local .mkv, .mp4, .webm, .mov, .srt, .vtt, or .ass files straight into playback.',
    category: 'Mouse & Touch',
    source: 'GestureOverlay.tsx'
  },

  // Global Extension Commands
  {
    shortcut: 'Ctrl+Shift+P (Cmd+Shift+P)',
    action: 'Open Cine Media Player Tab',
    description: 'Browser-wide command to open or focus the dedicated Cine Media Player tab.',
    category: 'Global Extension',
    source: 'manifest.firefox.json'
  },
  {
    shortcut: 'Ctrl+Shift+Space (Cmd+Shift+Space)',
    action: 'Play / Pause Active Player Tab',
    description: 'Browser-wide command routed via background script to active player tabs.',
    category: 'Global Extension',
    source: 'manifest.firefox.json'
  },
  {
    shortcut: 'Ctrl+Shift+Right (Cmd+Shift+Right)',
    action: 'Next Video in Playlist',
    description: 'Browser-wide command to advance to the next playlist track.',
    category: 'Global Extension',
    source: 'manifest.firefox.json'
  },
  {
    shortcut: 'Ctrl+Shift+Left (Cmd+Shift+Left)',
    action: 'Previous Video in Playlist',
    description: 'Browser-wide command to return to the previous playlist track.',
    category: 'Global Extension',
    source: 'manifest.firefox.json'
  }
];

const query = ref('');
const activeCategory = ref<Category>('All');

const filtered = computed(() => {
  const q = query.value.trim().toLowerCase();
  return shortcuts.filter((item) => {
    const matchesCat = activeCategory.value === 'All' || item.category === activeCategory.value;
    if (!matchesCat) return false;
    if (!q) return true;
    return (
      item.shortcut.toLowerCase().includes(q) ||
      item.action.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q)
    );
  });
});
</script>

<template>
  <div class="cine-shortcuts-explorer">
    <div class="cine-controls-bar">
      <div class="cine-search-wrap">
        <input
          v-model="query"
          type="search"
          class="cine-search-input"
          placeholder="Filter shortcuts (e.g. seek, Boost, Shift+S, Picture-in-Picture)..."
          aria-label="Filter keyboard shortcuts"
        />
      </div>
      <div class="cine-count">{{ filtered.length }} of {{ shortcuts.length }} bindings</div>
    </div>

    <div class="cine-filter-tabs" role="tablist" aria-label="Shortcut categories">
      <button
        v-for="cat in categories"
        :key="cat"
        type="button"
        role="tab"
        :aria-selected="activeCategory === cat"
        :class="['cine-tab-btn', { active: activeCategory === cat }]"
        @click="activeCategory = cat"
      >
        {{ cat }}
      </button>
    </div>

    <div v-if="filtered.length === 0" class="cine-empty">
      No shortcuts match "{{ query }}". Try clearing the filter.
    </div>

    <div v-else class="cine-table-wrap">
      <table class="cine-shortcut-table">
        <thead>
          <tr>
            <th>Shortcut</th>
            <th>Action</th>
            <th>Category</th>
            <th>Description</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in filtered" :key="`${item.category}-${item.shortcut}`">
            <td class="col-key">
              <kbd class="cine-kbd">{{ item.shortcut }}</kbd>
            </td>
            <td class="col-action">{{ item.action }}</td>
            <td class="col-cat">{{ item.category }}</td>
            <td class="col-desc">{{ item.description }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
.cine-shortcuts-explorer {
  margin: 20px 0 32px;
}

.cine-controls-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}

.cine-search-wrap {
  flex: 1;
  min-width: 240px;
}

.cine-search-input {
  width: 100%;
  padding: 10px 14px;
  border-radius: 10px;
  border: 1px solid var(--vp-c-border);
  background: var(--vp-c-bg-elv);
  color: var(--vp-c-text-1);
  font-size: 0.9rem;
}

.cine-search-input:focus {
  outline: none;
  border-color: var(--vp-c-brand-1);
}

.cine-count {
  font-size: 0.82rem;
  font-family: var(--vp-font-family-mono);
  font-variant-numeric: tabular-nums;
  color: var(--vp-c-text-3);
}

.cine-filter-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 16px;
}

.cine-tab-btn {
  padding: 7px 12px;
  border-radius: 8px;
  border: 1px solid var(--vp-c-border);
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-2);
  font-size: 0.82rem;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;
}

.cine-tab-btn:hover {
  color: var(--vp-c-text-1);
  border-color: var(--cine-accent-electric);
}

.cine-tab-btn.active {
  background: var(--vp-c-brand-soft);
  border-color: var(--vp-c-brand-1);
  color: var(--vp-c-brand-1);
}

.cine-table-wrap {
  overflow-x: auto;
  border: 1px solid var(--vp-c-border);
  border-radius: 12px;
  background: var(--vp-c-bg-elv);
}

.cine-shortcut-table {
  margin: 0 !important;
  width: 100%;
  border-collapse: collapse;
}

.cine-shortcut-table th,
.cine-shortcut-table td {
  border-left: none !important;
  border-right: none !important;
  padding: 12px 14px;
  text-align: left;
  vertical-align: top;
}

.col-key {
  white-space: nowrap;
}

.col-action {
  font-weight: 600;
  color: var(--vp-c-text-1);
  white-space: nowrap;
}

.col-cat {
  font-size: 0.82rem;
  color: var(--vp-c-text-3);
  white-space: nowrap;
}

.col-desc {
  font-size: 0.88rem;
  color: var(--vp-c-text-2);
  line-height: 1.5;
}

.cine-empty {
  padding: 28px;
  border-radius: 12px;
  border: 1px solid var(--vp-c-border);
  background: var(--vp-c-bg-soft);
  text-align: center;
  color: var(--vp-c-text-2);
}
</style>

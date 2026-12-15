<script setup lang="ts">
import { ref, computed } from 'vue';
import { withBase } from 'vitepress';

interface EcoNode {
  id: string;
  label: string;
  x: number;
  y: number;
  summary: string;
  href: string;
}

const nodes: EcoNode[] = [
  {
    id: 'mkv',
    label: 'MKV & Codecs',
    x: 130,
    y: 78,
    summary: 'EBML container diagnostics (up to 16 MB header) + embedded subtitle extraction (up to 128 MB) + FFmpeg repair commands.',
    href: '/features/mkv-playback'
  },
  {
    id: 'subs',
    label: 'Subtitles',
    x: 470,
    y: 78,
    summary: 'Supports .srt, .vtt, .ass, .ssa, .sub, .sbv plus live ±0.5s syncOffset, font family, size, color, and position.',
    href: '/features/subtitles'
  },
  {
    id: 'audio',
    label: '200% Audio',
    x: 130,
    y: 232,
    summary: 'Web Audio GainNode preamp scaling up to 2.0x beyond native HTML5 limits; 10-band EQ UI presets (DSP planned).',
    href: '/features/audio-boost'
  },
  {
    id: 'history',
    label: 'History & Marks',
    x: 470,
    y: 232,
    summary: 'IndexedDB watch history, Continue Watching popup integration, Resume prompt, and color-coded timeline bookmark pins.',
    href: '/features/history-bookmarks'
  },
  {
    id: 'library',
    label: 'Local Library',
    x: 300,
    y: 295,
    summary: 'Drag-and-drop video loader + File System Access API local folder scanning with zero uploads.',
    href: '/features/local-library'
  }
];

const activeId = ref<string>('mkv');
const current = computed(() => nodes.find((n) => n.id === activeId.value) || nodes[0]);
</script>

<template>
  <div class="cine-eco-box">
    <div class="cine-eco-canvas">
      <svg viewBox="0 0 600 340" class="cine-eco-svg" role="img" aria-label="Interactive feature ecosystem map">
        <line
          v-for="n in nodes"
          :key="`line-${n.id}`"
          x1="300"
          y1="155"
          :x2="n.x"
          :y2="n.y"
          :class="['cine-eco-link', { active: n.id === activeId }]"
        />

        <!-- Center Core -->
        <g>
          <rect x="218" y="122" width="164" height="66" rx="14" class="cine-eco-core" />
          <text x="300" y="151" text-anchor="middle" class="cine-eco-core-title">PLAYER CORE</text>
          <text x="300" y="171" text-anchor="middle" class="cine-eco-core-sub">useVideoPlayer.ts</text>
        </g>

        <!-- Peripheral Nodes -->
        <g
          v-for="n in nodes"
          :key="n.id"
          class="cine-eco-node-group"
          tabindex="0"
          role="button"
          :aria-pressed="n.id === activeId"
          @click="activeId = n.id"
          @keydown.enter.prevent="activeId = n.id"
        >
          <rect
            :x="n.x - 76"
            :y="n.y - 24"
            width="152"
            height="48"
            rx="12"
            :class="['cine-eco-node', { active: n.id === activeId }]"
          />
          <text :x="n.x" :y="n.y + 5" text-anchor="middle" class="cine-eco-label">{{ n.label }}</text>
        </g>
      </svg>
    </div>

    <div class="cine-eco-panel">
      <div>
        <strong>{{ current.label }}</strong>
        <p>{{ current.summary }}</p>
      </div>
      <a :href="withBase(current.href)" class="cine-btn-solid">Open Feature Page</a>
    </div>
  </div>
</template>

<style scoped>
.cine-eco-box {
  margin: 20px 0 28px;
  border-radius: 16px;
  border: 1px solid var(--cine-card-border);
  background: var(--cine-card-bg);
  overflow: hidden;
}

.cine-eco-canvas {
  padding: 16px;
  background: var(--vp-c-bg-elv);
}

.cine-eco-svg {
  width: 100%;
  max-height: 320px;
  display: block;
}

.cine-eco-link {
  stroke: var(--vp-c-border);
  stroke-width: 2;
  transition: stroke 0.2s ease, stroke-width 0.2s ease;
}

.cine-eco-link.active {
  stroke: var(--cine-accent-primary);
  stroke-width: 3;
}

.cine-eco-core {
  fill: var(--vp-c-brand-soft);
  stroke: var(--cine-accent-primary);
  stroke-width: 2;
}

.cine-eco-core-title {
  fill: var(--vp-c-text-1);
  font-family: 'Outfit', sans-serif;
  font-size: 13px;
  font-weight: 700;
}

.cine-eco-core-sub {
  fill: var(--vp-c-brand-1);
  font-family: 'JetBrains Mono', monospace;
  font-size: 11px;
}

.cine-eco-node-group {
  cursor: pointer;
}

.cine-eco-node {
  fill: var(--vp-c-bg-soft);
  stroke: var(--vp-c-border);
  stroke-width: 1.5;
  transition: stroke 0.16s ease, fill 0.16s ease;
}

.cine-eco-node.active {
  fill: var(--vp-c-brand-soft);
  stroke: var(--cine-accent-electric);
  stroke-width: 2;
}

.cine-eco-label {
  fill: var(--vp-c-text-1);
  font-family: 'Plus Jakarta Sans', sans-serif;
  font-size: 12.5px;
  font-weight: 700;
}

.cine-eco-panel {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 14px 18px;
  border-top: 1px solid var(--vp-c-divider);
}

.cine-eco-panel strong {
  color: var(--vp-c-text-1);
  font-size: 0.96rem;
}

.cine-eco-panel p {
  margin: 4px 0 0;
  font-size: 0.85rem;
  color: var(--vp-c-text-2);
  max-width: 68ch;
}
</style>

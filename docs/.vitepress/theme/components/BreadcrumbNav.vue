<script setup lang="ts">
import { computed } from 'vue';
import { useData, withBase } from 'vitepress';

const { page, frontmatter } = useData();

const crumbs = computed(() => {
  const rel = page.value.relativePath || '';
  if (!rel || rel === 'index.md' || frontmatter.value.layout === 'home') {
    return [];
  }

  const parts = rel.replace(/\.md$/, '').split('/').filter(Boolean);
  const cleanParts = parts[parts.length - 1] === 'index' ? parts.slice(0, -1) : parts;

  const labelMap: Record<string, string> = {
    'getting-started': 'Getting Started',
    features: 'Features',
    installation: 'Installation Guide',
    'user-guide': 'User Guide',
    'keyboard-shortcuts': 'Keyboard Shortcuts',
    settings: 'Settings & Configuration',
    architecture: 'Architecture',
    pipelines: 'Media & Audio Pipelines',
    'lifecycle-storage': 'Storage & Lifecycle',
    modules: 'Module Technical Reference',
    'mkv-playback': 'MKV Playback & Diagnostics',
    subtitles: 'Subtitles & Live Sync',
    'audio-boost': '200% Audio Amplification',
    'local-library': 'Local Files & Folder Library',
    'history-bookmarks': 'Watch History & Bookmarks',
    'controls-sniffer': 'Controls, Shots & Web Sniffer',
    compatibility: 'Formats & Compatibility',
    setup: 'First-Time Setup',
    controls: 'Playback Controls & Speed',
    audio: 'Audio Boost & Track Status',
    history: 'Watch History & Resume',
    roadmap: 'Roadmap',
    'known-issues': 'Known Issues',
    support: 'Support',
    faq: 'FAQ',
    troubleshooting: 'Troubleshooting',
    changelog: 'Release History',
    privacy: 'Security & Privacy',
    developers: 'Developer Documentation',
    contributing: 'Contributing',
    license: 'License'
  };

  return cleanParts.map((seg, idx) => {
    const href = `/${cleanParts.slice(0, idx + 1).join('/')}/`;
    const isLast = idx === cleanParts.length - 1;
    const label = (isLast && page.value.title) || labelMap[seg] || seg.replace(/-/g, ' ');
    return {
      label,
      href,
      isLast
    };
  });
});
</script>

<template>
  <nav v-if="crumbs.length > 0" class="cine-breadcrumbs" aria-label="Breadcrumb">
    <a :href="withBase('/')" class="cine-crumb-link">Home</a>
    <template v-for="crumb in crumbs" :key="crumb.href">
      <span class="cine-crumb-sep" aria-hidden="true">/</span>
      <span v-if="crumb.isLast" class="cine-crumb-current">{{ crumb.label }}</span>
      <a v-else :href="withBase(crumb.href)" class="cine-crumb-link">{{ crumb.label }}</a>
    </template>
  </nav>
</template>

<style scoped>
.cine-breadcrumbs {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 18px;
  font-size: 0.82rem;
  color: var(--vp-c-text-3);
}

.cine-crumb-link {
  color: var(--vp-c-text-2);
  text-decoration: none;
  transition: color 0.15s ease;
}

.cine-crumb-link:hover {
  color: var(--vp-c-brand-1);
}

.cine-crumb-sep {
  opacity: 0.5;
}

.cine-crumb-current {
  color: var(--vp-c-text-1);
  font-weight: 600;
}
</style>

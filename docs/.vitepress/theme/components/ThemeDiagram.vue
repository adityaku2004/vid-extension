<script setup lang="ts">
import { ref, onMounted, watch } from 'vue';
import { withBase, useData } from 'vitepress';

const props = defineProps<{
  file: string;
  alt: string;
  caption?: string;
}>();

const { isDark } = useData();
const hostRef = ref<HTMLDivElement | null>(null);
const loadedInline = ref(false);

const loadInlineSvg = async () => {
  if (typeof window === 'undefined' || !hostRef.value) return;
  try {
    const res = await fetch(withBase(`/diagrams/${props.file}`));
    if (!res.ok) return;
    const text = await res.text();
    const parser = new DOMParser();
    const doc = parser.parseFromString(text, 'image/svg+xml');
    const svgEl = doc.documentElement;
    if (!svgEl || svgEl.tagName.toLowerCase() !== 'svg') return;

    // Remove any potential script nodes defensively
    svgEl.querySelectorAll('script').forEach((n) => n.remove());
    svgEl.setAttribute('class', `${svgEl.getAttribute('class') || ''} cine-inline-svg`.trim());
    svgEl.removeAttribute('width');
    svgEl.removeAttribute('height');

    hostRef.value.replaceChildren(document.importNode(svgEl, true));
    loadedInline.value = true;
  } catch {
    loadedInline.value = false;
  }
};

onMounted(() => {
  loadInlineSvg();
});

watch(
  () => props.file,
  () => {
    loadedInline.value = false;
    loadInlineSvg();
  }
);
</script>

<template>
  <figure class="cine-svg-frame" :data-theme="isDark ? 'dark' : 'light'">
    <div ref="hostRef" class="cine-svg-host" :aria-label="props.alt">
      <img
        v-if="!loadedInline"
        :src="withBase(`/diagrams/${props.file}`)"
        :alt="props.alt"
        loading="lazy"
      />
    </div>
    <figcaption v-if="props.caption" class="cine-svg-caption">
      <span>{{ props.caption }}</span>
      <code>diagrams/{{ props.file }}</code>
    </figcaption>
  </figure>
</template>

<style scoped>
.cine-svg-host :deep(svg) {
  width: 100%;
  height: auto;
  display: block;
  border-radius: 10px;
}

/* Light-mode restyling for inlined theme-aware SVGs */
:global(html:not(.dark)) .cine-svg-host :deep(.d-bg) {
  fill: #f8fafc !important;
}
:global(html:not(.dark)) .cine-svg-host :deep(.d-panel) {
  fill: #ffffff !important;
  stroke: rgba(37, 99, 235, 0.25) !important;
}
:global(html:not(.dark)) .cine-svg-host :deep(.d-panel-alt) {
  fill: #eef2f8 !important;
  stroke: rgba(15, 23, 42, 0.14) !important;
}
:global(html:not(.dark)) .cine-svg-host :deep(.d-text) {
  fill: #0b1120 !important;
}
:global(html:not(.dark)) .cine-svg-host :deep(.d-muted) {
  fill: #475569 !important;
}
:global(html:not(.dark)) .cine-svg-host :deep(.d-accent-text) {
  fill: #1d4ed8 !important;
}
:global(html:not(.dark)) .cine-svg-host :deep(.d-accent-stroke) {
  stroke: #2563eb !important;
}
:global(html:not(.dark)) .cine-svg-host :deep(.d-grid) {
  stroke: rgba(15, 23, 42, 0.06) !important;
}
</style>

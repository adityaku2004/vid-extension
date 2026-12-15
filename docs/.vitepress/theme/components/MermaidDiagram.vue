<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch, nextTick } from 'vue';
import { useData } from 'vitepress';

const props = defineProps<{
  code: string;
  caption?: string;
  id?: string;
}>();

const { isDark } = useData();
const containerRef = ref<HTMLDivElement | null>(null);
const renderedSvg = ref('');
const renderError = ref<string | null>(null);
let observer: MutationObserver | null = null;

let renderCounter = 0;

const renderChart = async () => {
  if (typeof window === 'undefined' || !props.code) return;
  try {
    const mermaidMod = await import('mermaid');
    const mermaid = mermaidMod.default;
    const dark = isDark.value || document.documentElement.classList.contains('dark');

    mermaid.initialize({
      startOnLoad: false,
      securityLevel: 'strict',
      theme: dark ? 'dark' : 'default',
      themeVariables: dark
        ? {
            background: '#0b0f17',
            primaryColor: '#131b2b',
            primaryTextColor: '#f8fafc',
            primaryBorderColor: '#38bdf8',
            lineColor: '#3b82f6',
            secondaryColor: '#101622',
            tertiaryColor: '#1e293b',
            fontFamily: 'Plus Jakarta Sans, sans-serif'
          }
        : {
            background: '#ffffff',
            primaryColor: '#eef2f8',
            primaryTextColor: '#0b1120',
            primaryBorderColor: '#2563eb',
            lineColor: '#2563eb',
            secondaryColor: '#f8fafc',
            tertiaryColor: '#e2e8f0',
            fontFamily: 'Plus Jakarta Sans, sans-serif'
          }
    });

    renderCounter += 1;
    const chartId = props.id ? `${props.id}-${renderCounter}` : `cine-mermaid-${renderCounter}`;
    const { svg } = await mermaid.render(chartId, props.code.trim());
    renderedSvg.value = svg;
    renderError.value = null;
  } catch (err: any) {
    renderError.value = err?.message || 'Unable to render Mermaid diagram';
  }
};

onMounted(async () => {
  await nextTick();
  await renderChart();

  if (typeof MutationObserver !== 'undefined') {
    observer = new MutationObserver(() => {
      renderChart();
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class']
    });
  }
});

onUnmounted(() => {
  observer?.disconnect();
});

watch(
  () => [props.code, isDark.value],
  () => {
    renderChart();
  }
);
</script>

<template>
  <figure class="cine-mermaid-card">
    <div
      v-if="renderedSvg && !renderError"
      ref="containerRef"
      class="cine-mermaid-stage"
      v-html="renderedSvg"
    />
    <pre v-else class="cine-mermaid-fallback"><code>{{ props.code.trim() }}</code></pre>
    <figcaption v-if="props.caption" class="cine-mermaid-caption">
      {{ props.caption }}
    </figcaption>
  </figure>
</template>

<style scoped>
.cine-mermaid-card {
  margin: 18px 0 26px;
  border-radius: 16px;
  border: 1px solid var(--cine-card-border);
  background: var(--cine-card-bg);
  overflow: hidden;
}

.cine-mermaid-stage {
  padding: 20px 16px;
  overflow-x: auto;
  display: flex;
  justify-content: center;
}

.cine-mermaid-stage :deep(svg) {
  max-width: 100%;
  height: auto;
}

.cine-mermaid-fallback {
  margin: 0;
  padding: 16px;
  font-size: 0.82rem;
  overflow-x: auto;
  color: var(--vp-c-text-2);
}

.cine-mermaid-caption {
  padding: 10px 16px;
  border-top: 1px solid var(--vp-c-divider);
  font-size: 0.8rem;
  color: var(--vp-c-text-3);
  background: var(--vp-c-bg-elv);
}
</style>

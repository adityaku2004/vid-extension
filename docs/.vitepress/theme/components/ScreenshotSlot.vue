<script setup lang="ts">
import { ref } from 'vue';
import { withBase } from 'vitepress';

const props = defineProps<{
  title: string;
  filename: string;
  description: string;
  captureHint: string;
}>();

const hasError = ref(false);
</script>

<template>
  <figure class="cine-shot-card">
    <div v-if="!hasError" class="cine-shot-media">
      <img
        :src="withBase(`/screenshots/${props.filename}`)"
        :alt="`${props.title} screenshot`"
        loading="lazy"
        @error="hasError = true"
      />
    </div>
    <div v-else class="cine-shot-placeholder">
      <div class="cine-shot-header">
        <span class="cine-shot-kicker">Screenshot Needed</span>
        <span class="cine-shot-file">docs/public/screenshots/{{ props.filename }}</span>
      </div>
      <div class="cine-shot-title">{{ props.title }}</div>
      <p class="cine-shot-desc">{{ props.description }}</p>
      <div class="cine-shot-hint">
        <strong>How to capture:</strong> {{ props.captureHint }}
      </div>
    </div>
    <figcaption class="cine-shot-caption">
      {{ props.title }} — <code>docs/public/screenshots/{{ props.filename }}</code>
    </figcaption>
  </figure>
</template>

<style scoped>
.cine-shot-card {
  margin: 18px 0 24px;
  border-radius: 14px;
  border: 1px solid var(--cine-card-border);
  background: var(--vp-c-bg-elv);
  overflow: hidden;
}

.cine-shot-media img {
  width: 100%;
  height: auto;
  display: block;
}

.cine-shot-placeholder {
  padding: 24px;
  background:
    radial-gradient(circle at top right, rgba(255, 113, 57, 0.08), transparent 45%),
    radial-gradient(circle at bottom left, rgba(56, 189, 248, 0.08), transparent 45%),
    var(--vp-c-bg-soft);
  border-bottom: 1px solid var(--vp-c-divider);
}

.cine-shot-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;
  font-size: 0.78rem;
}

.cine-shot-kicker {
  font-weight: 700;
  color: var(--vp-c-brand-1);
  letter-spacing: 0.02em;
}

.cine-shot-file {
  font-family: var(--vp-font-family-mono);
  color: var(--vp-c-text-3);
}

.cine-shot-title {
  font-family: 'Outfit', sans-serif;
  font-size: 1.05rem;
  font-weight: 700;
  color: var(--vp-c-text-1);
  margin-bottom: 6px;
}

.cine-shot-desc {
  margin: 0 0 10px;
  font-size: 0.88rem;
  color: var(--vp-c-text-2);
  line-height: 1.55;
}

.cine-shot-hint {
  font-size: 0.82rem;
  color: var(--vp-c-text-3);
  line-height: 1.5;
}

.cine-shot-caption {
  padding: 10px 16px;
  font-size: 0.8rem;
  color: var(--vp-c-text-3);
  background: var(--vp-c-bg-elv);
}
</style>

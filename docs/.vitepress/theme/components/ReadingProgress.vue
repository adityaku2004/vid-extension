<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue';
import { useData } from 'vitepress';

const { frontmatter } = useData();
const progress = ref(0);

const updateProgress = () => {
  const docEl = document.documentElement;
  const scrollTop = window.scrollY || docEl.scrollTop;
  const scrollHeight = docEl.scrollHeight - docEl.clientHeight;
  if (scrollHeight <= 0) {
    progress.value = 0;
    return;
  }
  progress.value = Math.min(100, Math.max(0, (scrollTop / scrollHeight) * 100));
};

onMounted(() => {
  window.addEventListener('scroll', updateProgress, { passive: true });
  window.addEventListener('resize', updateProgress, { passive: true });
  updateProgress();
});

onUnmounted(() => {
  window.removeEventListener('scroll', updateProgress);
  window.removeEventListener('resize', updateProgress);
});
</script>

<template>
  <div
    v-if="frontmatter.layout !== 'home'"
    class="cine-reading-progress-track"
    role="progressbar"
    aria-label="Reading progress"
    :aria-valuenow="Math.round(progress)"
    aria-valuemin="0"
    aria-valuemax="100"
  >
    <div class="cine-reading-progress-fill" :style="{ width: `${progress}%` }" />
  </div>
</template>

<style scoped>
.cine-reading-progress-track {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  height: 3px;
  z-index: 60;
  background: transparent;
  pointer-events: none;
}

.cine-reading-progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #2563eb 0%, #38bdf8 55%, #00f0ff 100%);
  transition: width 0.08s linear;
}

@media (prefers-reduced-motion: reduce) {
  .cine-reading-progress-fill {
    transition: none;
  }
}
</style>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue';

const visible = ref(false);

const onScroll = () => {
  visible.value = window.scrollY > 320;
};

const scrollToTop = () => {
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({
    top: 0,
    behavior: prefersReduced ? 'auto' : 'smooth'
  });
};

onMounted(() => {
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
});

onUnmounted(() => {
  window.removeEventListener('scroll', onScroll);
});
</script>

<template>
  <button
    v-if="visible"
    type="button"
    class="cine-back-to-top"
    aria-label="Back to top"
    title="Back to top"
    @click="scrollToTop"
  >
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="m18 15-6-6-6 6" />
    </svg>
    <span>Top</span>
  </button>
</template>

<style scoped>
.cine-back-to-top {
  position: fixed;
  right: 24px;
  bottom: 24px;
  z-index: 40;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 10px 14px;
  min-height: 42px;
  border-radius: 12px;
  border: 1px solid var(--cine-card-border);
  background: var(--cine-glass-bg);
  backdrop-filter: blur(12px);
  color: var(--vp-c-text-1);
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.28);
  transition: transform 0.16s ease, border-color 0.16s ease, color 0.16s ease;
}

.cine-back-to-top:hover {
  transform: translateY(-2px);
  border-color: var(--cine-accent-electric);
  color: var(--vp-c-brand-1);
}

.cine-back-to-top:focus-visible {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 2px;
}

@media (max-width: 640px) {
  .cine-back-to-top {
    right: 16px;
    bottom: 16px;
  }
}
</style>

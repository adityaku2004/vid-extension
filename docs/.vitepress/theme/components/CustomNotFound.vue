<script setup lang="ts">
import { withBase } from 'vitepress';
</script>

<template>
  <section class="cine-404">
    <div class="cine-404-card">
      <div class="cine-404-code">404</div>
      <h1 class="cine-404-title">Documentation Page Not Found</h1>
      <p class="cine-404-desc">
        The requested guide or reference route does not exist or may have moved. Use the links below or press <kbd class="cine-kbd">Ctrl</kbd> + <kbd class="cine-kbd">K</kbd> to search across all pages.
      </p>

      <div class="cine-404-actions">
        <a :href="withBase('/')" class="cine-btn-primary">Back to Home</a>
        <a :href="withBase('/features/')" class="cine-btn-secondary">Explore Features</a>
        <a :href="withBase('/installation/')" class="cine-btn-secondary">Installation Guide</a>
        <a :href="withBase('/keyboard-shortcuts/')" class="cine-btn-secondary">Keyboard Shortcuts</a>
      </div>
    </div>
  </section>
</template>

<style scoped>
.cine-404 {
  min-height: calc(100vh - 200px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 48px 24px;
}

.cine-404-card {
  max-width: 640px;
  width: 100%;
  padding: 40px 32px;
  border-radius: 20px;
  border: 1px solid var(--cine-card-border);
  background: var(--cine-card-bg);
  backdrop-filter: blur(12px);
  text-align: center;
}

.cine-404-code {
  font-family: 'Outfit', sans-serif;
  font-size: clamp(3rem, 7vw, 4.75rem);
  font-weight: 800;
  line-height: 1;
  background: linear-gradient(125deg, #2563eb 10%, #38bdf8 55%, #00f0ff 95%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  margin-bottom: 12px;
}

.cine-404-title {
  font-family: 'Outfit', sans-serif;
  font-size: 1.55rem;
  font-weight: 700;
  color: var(--vp-c-text-1);
  margin: 0 0 12px;
}

.cine-404-desc {
  color: var(--vp-c-text-2);
  font-size: 0.96rem;
  line-height: 1.65;
  margin: 0 0 28px;
}

.cine-404-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
}

.cine-btn-primary,
.cine-btn-secondary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 10px 18px;
  border-radius: 10px;
  font-size: 0.88rem;
  font-weight: 600;
  text-decoration: none;
  white-space: nowrap;
  transition: transform 0.15s ease, border-color 0.15s ease;
}

.cine-btn-primary {
  background: linear-gradient(135deg, #2563eb 0%, #0284c7 100%);
  color: #ffffff;
}

.cine-btn-secondary {
  background: var(--vp-c-bg-soft);
  border: 1px solid var(--cine-card-border);
  color: var(--vp-c-text-1);
}

.cine-btn-primary:hover,
.cine-btn-secondary:hover {
  transform: translateY(-1px);
  border-color: var(--cine-accent-electric);
}
</style>

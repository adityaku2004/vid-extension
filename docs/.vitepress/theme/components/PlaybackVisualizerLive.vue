<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue';

const isPlaying = ref(true);
const currentSec = ref(142);
const totalSec = 420;
const bufferedSec = 285;
let timer: number | null = null;

const format = (sec: number) => {
  const m = Math.floor(sec / 60).toString().padStart(2, '0');
  const s = Math.floor(sec % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
};

const jump = (delta: number) => {
  currentSec.value = Math.min(totalSec, Math.max(0, currentSec.value + delta));
};

onMounted(() => {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) isPlaying.value = false;
  timer = window.setInterval(() => {
    if (isPlaying.value) {
      currentSec.value = currentSec.value >= totalSec ? 0 : currentSec.value + 1;
    }
  }, 1000);
});

onUnmounted(() => {
  if (timer !== null) window.clearInterval(timer);
});

const bookmarks = [
  { label: 'Keyframe Intro', sec: 64, color: '#00f0ff' },
  { label: 'MKV Subtitle Cue', sec: 210, color: '#3b82f6' },
  { label: 'Audio Boost Peak', sec: 335, color: '#60a5fa' }
];
</script>

<template>
  <div class="cine-live-widget">
    <div class="cine-live-head">
      <div>
        <span class="cine-live-kicker">Illustrative Playback &amp; FastSeek Timeline Simulation</span>
        <p class="cine-live-sub">Demonstrates buffered range, optimistic fastSeek() jumps, and bookmark pins (not a real video stream)</p>
      </div>
      <div class="cine-live-actions">
        <button type="button" class="cine-mini-btn" @click="jump(-10)">-10s (J / ←)</button>
        <button type="button" class="cine-mini-btn primary" @click="isPlaying = !isPlaying">
          {{ isPlaying ? 'Pause' : 'Play' }}
        </button>
        <button type="button" class="cine-mini-btn" @click="jump(10)">+10s (L / →)</button>
      </div>
    </div>

    <div class="cine-sim-stage">
      <div class="cine-sim-subtitle">
        [00:{{ format(currentSec) }}] — Sample Subtitle Cue rendered with 0.0s syncOffset
      </div>

      <div class="cine-sim-track-wrap">
        <div class="cine-sim-track">
          <div class="cine-sim-buffer" :style="{ width: `${(bufferedSec / totalSec) * 100}%` }" />
          <div class="cine-sim-progress" :style="{ width: `${(currentSec / totalSec) * 100}%` }" />
          <button
            v-for="bm in bookmarks"
            :key="bm.label"
            type="button"
            class="cine-sim-pin"
            :style="{ left: `${(bm.sec / totalSec) * 100}%`, backgroundColor: bm.color }"
            :title="`Jump to ${bm.label} (${format(bm.sec)})`"
            @click="currentSec = bm.sec"
          />
          <div class="cine-sim-thumb" :style="{ left: `${(currentSec / totalSec) * 100}%` }" />
        </div>
      </div>

      <div class="cine-sim-meta">
        <span>Current: <strong>{{ format(currentSec) }}</strong> / {{ format(totalSec) }}</span>
        <span>Buffered: <strong>{{ Math.round((bufferedSec / totalSec) * 100) }}%</strong></span>
        <span>Coalescing Window: <strong>450ms</strong></span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.cine-live-widget {
  margin: 20px 0 28px;
  border-radius: 16px;
  border: 1px solid var(--cine-card-border);
  background: var(--cine-card-bg);
  padding: 18px 20px;
}

.cine-live-head {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  margin-bottom: 14px;
}

.cine-live-kicker {
  font-family: 'Outfit', sans-serif;
  font-weight: 700;
  font-size: 0.96rem;
  color: var(--vp-c-text-1);
}

.cine-live-sub {
  margin: 2px 0 0;
  font-size: 0.8rem;
  color: var(--vp-c-text-3);
}

.cine-live-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.cine-mini-btn {
  padding: 6px 12px;
  border-radius: 8px;
  border: 1px solid var(--vp-c-border);
  background: var(--vp-c-bg-elv);
  color: var(--vp-c-text-1);
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
}

.cine-mini-btn.primary {
  background: var(--cine-accent-primary);
  border-color: var(--cine-accent-primary);
  color: #ffffff;
}

.cine-sim-stage {
  border-radius: 12px;
  border: 1px solid var(--vp-c-border);
  background: var(--vp-c-bg-elv);
  padding: 16px;
}

.cine-sim-subtitle {
  text-align: center;
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--vp-c-text-1);
  padding: 10px 12px;
  margin-bottom: 16px;
  border-radius: 8px;
  background: var(--vp-c-bg-soft);
}

.cine-sim-track-wrap {
  padding: 10px 0;
}

.cine-sim-track {
  position: relative;
  height: 8px;
  border-radius: 999px;
  background: var(--vp-c-border);
}

.cine-sim-buffer {
  position: absolute;
  inset: 0 auto 0 0;
  border-radius: 999px;
  background: rgba(56, 189, 248, 0.25);
}

.cine-sim-progress {
  position: absolute;
  inset: 0 auto 0 0;
  border-radius: 999px;
  background: linear-gradient(90deg, #2563eb 0%, #00f0ff 100%);
  transition: width 0.2s ease;
}

.cine-sim-pin {
  position: absolute;
  top: 50%;
  transform: translate(-50%, -50%);
  width: 11px;
  height: 11px;
  border-radius: 999px;
  border: 2px solid var(--vp-c-bg-elv);
  cursor: pointer;
}

.cine-sim-thumb {
  position: absolute;
  top: 50%;
  transform: translate(-50%, -50%);
  width: 15px;
  height: 15px;
  border-radius: 999px;
  background: #ffffff;
  border: 3px solid var(--cine-accent-primary);
  box-shadow: 0 0 10px var(--cine-accent-glow);
}

.cine-sim-meta {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 10px;
  margin-top: 12px;
  font-family: var(--vp-font-family-mono);
  font-size: 0.78rem;
  font-variant-numeric: tabular-nums;
  color: var(--vp-c-text-2);
}
</style>

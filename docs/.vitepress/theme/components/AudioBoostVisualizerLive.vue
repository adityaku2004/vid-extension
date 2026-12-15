<script setup lang="ts">
import { ref, computed } from 'vue';

const volumePercent = ref(150);
const boostEnabled = ref(true);

const maxPercent = computed(() => (boostEnabled.value ? 200 : 100));

const clampedPercent = computed(() => Math.min(maxPercent.value, volumePercent.value));
const nativeVolume = computed(() => Math.min(1.0, clampedPercent.value / 100).toFixed(2));
const gainValue = computed(() => (clampedPercent.value > 100 ? (clampedPercent.value / 100).toFixed(2) : '1.00'));

const barWeights = [0.42, 0.74, 0.58, 0.92, 0.68, 1.0, 0.81, 0.49, 0.88, 0.64, 0.79, 0.54];
</script>

<template>
  <div class="cine-audio-widget">
    <div class="cine-audio-top">
      <div>
        <span class="cine-audio-title">Illustrative 0%–200% Web Audio GainNode Preview</span>
        <p class="cine-audio-sub">Drag the slider to observe how HTML5 native volume caps at 1.00 while GainNode scales to 2.00x</p>
      </div>
      <label class="cine-boost-toggle">
        <input v-model="boostEnabled" type="checkbox" />
        <span>Enable 200% Boost (Shift+B)</span>
      </label>
    </div>

    <div class="cine-audio-controls">
      <input
        v-model.number="volumePercent"
        type="range"
        min="0"
        :max="maxPercent"
        step="5"
        aria-label="Simulated volume percent"
        class="cine-audio-slider"
      />
      <div class="cine-audio-readout">
        <span>Volume: <strong>{{ clampedPercent }}%</strong></span>
        <span>&lt;video&gt;.volume: <code>{{ nativeVolume }}</code></span>
        <span>GainNode.gain: <code>{{ gainValue }}x</code></span>
      </div>
    </div>

    <div class="cine-audio-bars" aria-hidden="true">
      <div
        v-for="(w, idx) in barWeights"
        :key="idx"
        class="cine-bar"
        :class="{ boosted: clampedPercent > 100 }"
        :style="{ height: `${Math.max(10, Math.round(w * (clampedPercent / 200) * 100))}%` }"
      />
    </div>

    <p class="cine-audio-note">
      Implementation note: <code>GainNode</code> amplification up to <code>2.0x</code> is active in <code>useVideoPlayer.ts</code>. The 10-band equalizer UI in <code>AudioEqualizerModal.tsx</code> currently has <code>BiquadFilterNode</code> DSP chaining marked as <strong>Planned</strong>.
    </p>
  </div>
</template>

<style scoped>
.cine-audio-widget {
  margin: 20px 0 28px;
  border-radius: 16px;
  border: 1px solid var(--cine-card-border);
  background: var(--cine-card-bg);
  padding: 18px 20px;
}

.cine-audio-top {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  margin-bottom: 14px;
}

.cine-audio-title {
  font-family: 'Outfit', sans-serif;
  font-weight: 700;
  font-size: 0.96rem;
  color: var(--vp-c-text-1);
}

.cine-audio-sub {
  margin: 2px 0 0;
  font-size: 0.8rem;
  color: var(--vp-c-text-3);
}

.cine-boost-toggle {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--vp-c-text-1);
  cursor: pointer;
}

.cine-audio-slider {
  width: 100%;
  accent-color: var(--cine-accent-primary);
  cursor: pointer;
}

.cine-audio-readout {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin-top: 8px;
  font-size: 0.82rem;
  font-variant-numeric: tabular-nums;
  color: var(--vp-c-text-2);
}

.cine-audio-bars {
  height: 76px;
  margin-top: 14px;
  padding: 10px 14px;
  border-radius: 12px;
  border: 1px solid var(--vp-c-border);
  background: var(--vp-c-bg-elv);
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 6px;
}

.cine-bar {
  flex: 1;
  border-radius: 4px 4px 2px 2px;
  background: #2563eb;
  transition: height 0.16s ease, background-color 0.16s ease;
}

.cine-bar.boosted {
  background: linear-gradient(180deg, #00f0ff 0%, #2563eb 100%);
}

.cine-audio-note {
  margin: 12px 0 0;
  font-size: 0.8rem;
  color: var(--vp-c-text-3);
  line-height: 1.5;
}
</style>

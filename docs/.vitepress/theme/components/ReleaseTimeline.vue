<script setup lang="ts">
import { withBase } from 'vitepress';
</script>

<template>
  <div class="cine-timeline-list">
    <div class="cine-timeline-item">
      <div class="cine-tl-badge live">v1.2.0 · Current Release</div>
      <h4>Universal MKV Playback Engine &amp; Codec Compatibility</h4>
      <p>
        Declared in <code>package.json</code>, <code>manifest.firefox.json</code>, and <code>manifest.chrome.json</code>. Ships standalone Web SPA (<code>dist/</code>), Chromium MV3 (<code>dist-chrome/</code>), Firefox MV2 (<code>dist-firefox/</code>), and automated PKZip packaging (<code>release/cine-media-player-v1.2.0.xpi</code>).
      </p>
      <ul>
        <li>Multi-tier MKV playback engine (native, remux, WebCodecs probe, local FFmpeg companion, and optional Firefox Native Messaging host)</li>
        <li>Stream Manager popover with live Web Audio sync delay (<code>0–3.0s</code>) and Matroska Default/Forced flags</li>
        <li>Safe structured ASS/SSA/SRT/WebVTT subtitle styling, extraction, and HEVC Main/Main 10 conversion caching (IndexedDB v4)</li>
      </ul>
    </div>

    <div class="cine-timeline-item">
      <div class="cine-tl-badge">v1.1.0 · Previous Release</div>
      <h4>Smart Media Library, Timeline Preview &amp; Seeking Fixes</h4>
      <p>
        Ships standalone Web SPA (<code>dist/</code>), Chromium MV3 (<code>dist-chrome/</code>), Firefox MV2 (<code>dist-firefox/</code>), and automated PKZip packaging (<code>release/cine-media-player-v1.1.0.xpi</code>).
      </p>
      <ul>
        <li>Plex-inspired Media Library (IndexedDB v3) with Featured Hero, TV Shows, Playlists, Collections, and Library Settings</li>
        <li>VLC-style floating timeline hover preview without interrupting active playback</li>
        <li>Accurate step-back seeking matching the user's configured skip interval</li>
      </ul>
    </div>

    <div class="cine-timeline-item">
      <div class="cine-tl-badge">v1.0.0 · Previous Release</div>
      <h4>Cine Media Player Cross-Browser &amp; AMO-Compliant Release</h4>
      <p>
        Initial cross-browser release shipping standalone Web SPA (<code>dist/</code>), Chromium MV3 (<code>dist-chrome/</code>), Firefox MV2 (<code>dist-firefox/</code>), and PKZip packaging (<code>release/cine-media-player-v1.0.0.xpi</code>).
      </p>
      <ul>
        <li>Mozilla AMO compliance: <code>data_collection_permissions: { required: ["none"] }</code>, safe DOM construction in <code>content.ts</code>, valid 16/48/128 PNG icons</li>
        <li>Fast keyframe seeking via <code>fastSeek()</code> + 450ms coalescing + optimistic timeline state</li>
        <li>MKV EBML embedded subtitle extraction + codec diagnostic modal + Web Audio 200% boost</li>
      </ul>
    </div>

    <div class="cine-timeline-item">
      <div class="cine-tl-badge planned">Planned · Upcoming</div>
      <h4>Interactive Audio Track Switching &amp; Web Audio 10-Band EQ DSP</h4>
      <p>
        Tracked openly as planned enhancements rather than silently stubbed features. See the full <a :href="withBase('/roadmap/')">Roadmap</a> for architecture notes.
      </p>
    </div>
  </div>
</template>

<style scoped>
.cine-timeline-list {
  margin: 20px 0 28px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.cine-timeline-item {
  border-radius: 14px;
  border: 1px solid var(--cine-card-border);
  background: var(--cine-card-bg);
  padding: 18px 20px;
}

.cine-tl-badge {
  display: inline-block;
  font-family: var(--vp-font-family-mono);
  font-size: 0.74rem;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 6px;
  margin-bottom: 8px;
}

.cine-tl-badge.live {
  background: rgba(16, 185, 129, 0.14);
  color: #10b981;
  border: 1px solid rgba(16, 185, 129, 0.28);
}

.cine-tl-badge.planned {
  background: rgba(245, 158, 11, 0.14);
  color: #d97706;
  border: 1px solid rgba(245, 158, 11, 0.28);
}

.dark .cine-tl-badge.planned {
  color: #fbbf24;
}

.cine-timeline-item h4 {
  margin: 0 0 8px;
  font-size: 1.02rem;
  color: var(--vp-c-text-1);
}

.cine-timeline-item p {
  margin: 0 0 8px;
  font-size: 0.9rem;
  color: var(--vp-c-text-2);
}

.cine-timeline-item ul {
  margin: 0;
  padding-left: 18px;
  font-size: 0.86rem;
  color: var(--vp-c-text-2);
}
</style>

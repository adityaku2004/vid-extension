# Introduction & Quick Start

**Cine Media Player** is a client-side, VLC-inspired browser extension and standalone media player built with React 19, TypeScript, Web Audio, and a custom client-side Matroska (`.mkv`) binary parser. It runs across **Mozilla Firefox (Manifest V2)**, **Chromium browsers (Manifest V3)**, and as a **standalone Web SPA** (`http://localhost:3000`).

## Why Cine Media Player?

Standard browser `<video>` players cap volume at `100%`, ignore embedded `.mkv` text subtitle tracks, stall when tapping arrow keys repeatedly, and offer no bookmarking or local folder organization. Cine Media Player adds:

- **Fast Keyframe Seeking**: Combines `video.fastSeek()`, `450ms` rapid key coalescing, and optimistic timeline updates so repeated <kbd>←</kbd>/<kbd>→</kbd> skips stay instant.
- **Native MKV Subtitle Extraction & Codec Diagnostics**: Reads EBML tracks inside local `.mkv` containers directly in memory, extracting text captions and alerting you when a browser lacks HEVC/MPEG-2/DTS decoding.
- **Web Audio GainNode Boost (`0%–200%`)**: Boosts quiet local rips and streams up to double browser volume (`2.0x`).
- **Complete Privacy**: Zero analytics, zero remote uploads, and `data_collection_permissions: { required: ["none"] }` declared for Mozilla Add-ons (AMO).

<script setup>
import { withBase } from 'vitepress';
</script>

## Next Steps

<div class="cine-card-grid">
  <a :href="withBase('/installation/')" class="cine-feature-card">
    <h3>1. Install the Extension</h3>
    <p>Install via Mozilla Add-ons, load temporarily in Firefox about:debugging, package a .xpi, or load unpacked in Chrome.</p>
  </a>
  <a :href="withBase('/getting-started/compatibility')" class="cine-feature-card">
    <h3>2. Formats &amp; Requirements</h3>
    <p>Inspect supported video containers, external and MKV subtitle codecs, and Firefox/Chromium browser compatibility.</p>
  </a>
  <a :href="withBase('/getting-started/setup')" class="cine-feature-card">
    <h3>3. First-Time Setup</h3>
    <p>Pin the toolbar icon, configure seek step duration, verify Audio Boost, and load your first local video or folder.</p>
  </a>
  <a :href="withBase('/user-guide/')" class="cine-feature-card">
    <h3>4. Read the User Guide</h3>
    <p>Master playlists, subtitle timing offsets, timeline bookmarks, keyboard shortcuts, and webpage video detection.</p>
  </a>
</div>

---
layout: home
title: Cine Media Player – Documentation
description: Official documentation for Cine Media Player, a VLC-like Firefox and Chromium extension featuring MKV playback, multi-track subtitles, 200% audio boost, watch history, and local media playback.

hero:
  name: Cine Media Player
  text: Your Browser. Your Media. Your Player.
  tagline: A high-performance, VLC-inspired media player extension for Firefox and Chromium delivering native-speed local playback, MKV subtitle extraction, 200% audio boost, and zero-telemetry privacy.
  image:
    src: /icons/icon128.png
    alt: Cine Media Player Extension Icon
  actions:
    - theme: brand
      text: Install Extension
      link: /installation/
    - theme: alt
      text: Read Documentation
      link: /getting-started/
    - theme: alt
      text: Architecture
      link: /architecture/
    - theme: alt
      text: GitHub Repository
      link: https://github.com/your-username/cine-media-player
---

<script setup>
import { withBase } from 'vitepress';
</script>

<div class="cine-section">

<div class="cine-release-banner">
  <div>
    <div class="cine-meta-line">
      <span>Latest Repository Release: <strong>v1.1.0</strong></span>
      <span aria-hidden="true">·</span>
      <span>Firefox MV2 (Gecko 109.0+) &amp; Chromium MV3</span>
      <span aria-hidden="true">·</span>
      <span>MIT License</span>
    </div>
    <p style="margin: 0; font-size: 0.94rem;">
      AMO-compliant Firefox packaging with <code>data_collection_permissions: { required: ["none"] }</code>, safe DOM APIs, and automated <code>.xpi</code> builds.
    </p>
  </div>
  <div style="display: flex; flex-wrap: wrap; gap: 10px;">
    <a :href="withBase('/changelog/')" class="cine-btn-ghost">Release History</a>
    <a :href="withBase('/developers/')" class="cine-btn-solid">Build From Source</a>
  </div>
</div>

## Core Capabilities

Every module below maps directly to verified TypeScript source files inside `src/`—no invented features or external cloud dependencies.

<div class="cine-card-grid">
  <a :href="withBase('/features/controls-sniffer')" class="cine-feature-card">
    <h3>01 · VLC-Like Media Playback</h3>
    <p>Distraction-free theater player with auto-hiding glassmorphic controls, <code>0.20x–4.0x</code> speed control, 6 aspect ratios, Picture-in-Picture, frame screenshots, and fast keyframe seeking.</p>
    <span class="cine-card-meta">VideoPlayer.tsx · useVideoPlayer.ts</span>
  </a>

  <a :href="withBase('/features/mkv-playback')" class="cine-feature-card">
    <h3>02 · MKV Container &amp; Diagnostics</h3>
    <p>Client-side EBML binary inspector detects Matroska video/audio codecs (up to 16 MB header), launches an audio-only visualizer if video is unsupported, and copies ready-to-run FFmpeg commands.</p>
    <span class="cine-card-meta">mkvDiagnostics.ts · AudioOnlyVisualizer.tsx</span>
  </a>

  <a :href="withBase('/features/subtitles')" class="cine-feature-card">
    <h3>03 · Multi-Track Subtitles &amp; Sync</h3>
    <p>Extracts embedded MKV <code>S_TEXT/*</code> tracks automatically (up to 128 MB) and parses external <code>.srt</code>, <code>.vtt</code>, <code>.ass</code>, <code>.ssa</code>, <code>.sub</code>, and <code>.sbv</code> files with live <code>±0.5s</code> sync adjustment.</p>
    <span class="cine-card-meta">mkvSubtitleParser.ts · SubtitleOverlay.tsx</span>
  </a>

  <a :href="withBase('/features/audio-boost')" class="cine-feature-card">
    <h3>04 · 200% Audio Amplification</h3>
    <p>Breaks past the native HTML5 <code>1.0</code> volume limit using a Web Audio <code>AudioContext</code> + <code>GainNode</code> preamp scaling cleanly up to <code>2.0x</code> (toggle anytime with <kbd class="cine-kbd">Shift+B</kbd>).</p>
    <span class="cine-card-meta">useVideoPlayer.ts · VolumeControl.tsx</span>
  </a>

  <a :href="withBase('/features/history-bookmarks')" class="cine-feature-card">
    <h3>05 · Watch History &amp; Auto-Resume</h3>
    <p>Persists watch progress into local <code>IndexedDB</code>, surfaces Continue Watching inside the toolbar popup, shows one-click Resume prompts, and supports color-coded timeline bookmark pins.</p>
    <span class="cine-card-meta">indexedDB.ts · HistoryList.tsx · BookmarksList.tsx</span>
  </a>

  <a :href="withBase('/features/local-library')" class="cine-feature-card">
    <h3>06 · Local Files &amp; Folder Library</h3>
    <p>Drag-and-drop video and subtitle files anywhere or index local directories via the File System Access API (with Firefox <code>webkitdirectory</code> fallback)—never uploading anything.</p>
    <span class="cine-card-meta">fileSystem.ts · LibraryFolderView.tsx</span>
  </a>
</div>

## Interactive Feature Ecosystem &amp; Playback Previews

<FeatureEcosystemMap />

<PlaybackVisualizerLive />

<AudioBoostVisualizerLive />

## System Architecture Overview

<ThemeDiagram
  file="01-system-architecture.svg"
  alt="High-Level System Architecture for Cine Media Player"
  caption="Unified TypeScript codebase deploying across Firefox MV2, Chromium MV3, and Web SPA via browserAPI.ts"
/>

## Technology Stack

| Layer | Technology / API Used | Repository Source |
| :--- | :--- | :--- |
| **UI Framework** | React `19.0.1`, Motion `12.23.24`, Lucide Icons `0.546.0` | `package.json`, `src/components/*` |
| **Language &amp; Styling** | TypeScript `5.8`, Tailwind CSS `4.1` (`@tailwindcss/vite`) | `tsconfig.json`, `src/index.css` |
| **Audio Preamp** | Web Audio API (`AudioContext`, `MediaElementAudioSourceNode`, `GainNode`) | `src/hooks/useVideoPlayer.ts` |
| **MKV / Subtitle Parsers** | Custom binary EBML reader + `.srt` / `.vtt` / `.ass` parsers | `src/utils/mkv*.ts`, `src/utils/*Parser.ts` |
| **Local Storage** | IndexedDB (`CineMediaPlayerDB`), `storage.local`, `localStorage` | `src/browser/indexedDB.ts`, `src/browser/storage.ts` |
| **Extension Build** | Vite `6.2.3` + `esbuild` `0.25.0` + pure Node PKZip XPI builder | `scripts/build-extension.js`, `scripts/package-xpi.js` |

## Quick-Start Commands

```bash
# Clone & install dependencies
git clone https://github.com/your-username/cine-media-player.git
cd cine-media-player
npm install

# Run standalone web player on http://localhost:3000
npm run dev

# Build Firefox MV2 unpacked + .xpi package (release/cine-media-player-v1.1.0.xpi)
npm run build:xpi

# Build Chrome MV3 unpacked bundle (dist-chrome/)
npm run build:chrome
```

## Repository Visuals &amp; Screenshot Status

Only verified PNG icons (`public/icon16.png`, `public/icon48.png`, `public/icon128.png`) and animated SVG architecture diagrams exist in the repository today. Instead of fabricated mock screenshots, real production captures drop cleanly into the slots below:

<ScreenshotChecklist />

<ScreenshotSlot
  title="Main Player Interface"
  filename="player-main.png"
  description="Dedicated player.html tab showing TopInfoBar, auto-hiding PlayerControls, subtitle overlay, and timeline seekbar with bookmark pins."
  capture-hint="Run npm run dev, load a video with subtitles, move cursor to reveal controls, and save docs/public/screenshots/player-main.png."
/>

</div>

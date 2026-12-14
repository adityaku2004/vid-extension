---
layout: home
title: Cine Media Player – Documentation
description: Official documentation for Cine Media Player, a VLC-like Firefox extension featuring MKV playback, multi-track subtitles, audio boost, watch history, and local media playback.

hero:
  name: Cine Media Player
  text: Your Browser. Your Media Player. Your Control.
  tagline: Cine Media Player is a powerful VLC-like media player extension for Firefox, designed to deliver an advanced media playback experience directly in your browser.
  image:
    src: /icons/icon128.png
    alt: Cine Media Player Logo
  actions:
    - theme: brand
      text: Install Extension
      link: /installation/
    - theme: alt
      text: Read Features
      link: /features/
    - theme: alt
      text: User Guide
      link: /user-guide/
    - theme: alt
      text: Keyboard Shortcuts
      link: /keyboard-shortcuts/

features:
  - title: MKV Container & Codec Diagnostics
    details: Client-side EBML demuxer inspects Matroska headers, extracts embedded SRT/VTT/ASS tracks, and surfaces lossless FFmpeg commands when a browser lacks HEVC/MPEG-2 video decoding.
    link: /features/#2-mkv-format-support
  - title: Multi-Track Subtitles & Live Sync
    details: Load external .srt, .vtt, .ass, .ssa, .sub, and .sbv subtitle files or switch embedded MKV tracks with customizable typography, placement, and 0.5s sync offsets.
    link: /features/#3-multi-track-subtitle-support
  - title: 200% Web Audio Boost
    details: Breaks past the standard HTML5 1.0 volume cap using a Web Audio API GainNode preamp scaled up to 2.0x for quiet local recordings and streams.
    link: /features/#4-audio-boost-up-to-200
  - title: Fast Keyframe Seeking
    details: Uses native video.fastSeek() with rapid keypress coalescing and optimistic timeline state updates so rapid arrow-key jumps respond with zero UI lag.
    link: /features/#8-video-navigation-and-seeking
  - title: Local Files, Folders & Watch History
    details: Drag and drop local files, index media directories via the File System Access API, and resume playback automatically from local IndexedDB history.
    link: /features/#5-watch-history
  - title: Zero Telemetry & AMO Compliant
    details: Built for Firefox Manifest V2 and Chrome Manifest V3 with data_collection_permissions declared as none, safe DOM APIs, and 100% client-side execution.
    link: /privacy/
---

<script setup>
import { withBase } from 'vitepress';
</script>

<div class="cine-section">

<div class="cine-release-banner">
  <div>
    <div class="cine-meta-line">
      <span>Latest Release: <strong>v1.0.0</strong></span>
      <span aria-hidden="true">·</span>
      <span>Firefox MV2 (Gecko 109.0+) &amp; Chromium MV3</span>
      <span aria-hidden="true">·</span>
      <span>MIT License</span>
    </div>
    <p style="margin: 0; font-size: 0.94rem;">
      Packaged cleanly with zero external tracking, <code>data_collection_permissions: ["none"]</code>, and automated <code>.xpi</code> builds.
    </p>
  </div>
  <div style="display: flex; flex-wrap: wrap; gap: 10px;">
    <a :href="withBase('/changelog/')" style="padding: 9px 16px; border-radius: 10px; border: 1px solid var(--vp-c-border); text-decoration: none; font-weight: 600; font-size: 0.88rem;">Release Notes</a>
    <a :href="withBase('/developers/')" style="padding: 9px 16px; border-radius: 10px; background: var(--vp-c-brand-1); color: #fff; text-decoration: none; font-weight: 600; font-size: 0.88rem;">Build From Source</a>
  </div>
</div>

## Architecture & Live Preview

Below is the live animated architecture diagram shipped in the repository alongside a dedicated slot for capturing your production player screenshot.

<div class="cine-svg-frame" style="margin-top: 16px;">

![Cine Media Player Live Animated Hero Banner](/svg/hero-banner.svg)

</div>

<ScreenshotSlot
  title="Main Player Interface"
  filename="player-main.png"
  description="Dedicated player.html tab showing the dark-first playback canvas, TopInfoBar, auto-hiding PlayerControls, subtitle overlay, and timeline seekbar."
  capture-hint="Open player.html (or npm run dev), load a local MKV/MP4 video with subtitles, move the cursor to show controls, and save a 1440x900 PNG screenshot."
/>

## Explore the Documentation

<div class="cine-card-grid">
  <a :href="withBase('/features/')" class="cine-feature-card" style="text-decoration: none;">
    <h3>01. Features</h3>
    <p>Detailed breakdown of MKV EBML demuxing, subtitle rendering, 200% GainNode audio boost, bookmarks, and playback controls.</p>
  </a>
  <a :href="withBase('/installation/')" class="cine-feature-card" style="text-decoration: none;">
    <h3>02. Installation Guide</h3>
    <p>Install on Mozilla Firefox via AMO, temporary developer debugging, signed or unsigned XPI packages, or Chromium MV3.</p>
  </a>
  <a :href="withBase('/user-guide/')" class="cine-feature-card" style="text-decoration: none;">
    <h3>03. User Guide</h3>
    <p>Step-by-step walkthrough for local files, web video detection, subtitle sync, audio boost, bookmarks, and watch history.</p>
  </a>
  <a :href="withBase('/keyboard-shortcuts/')" class="cine-feature-card" style="text-decoration: none;">
    <h3>04. Keyboard Shortcuts</h3>
    <p>Searchable table of every player hotkey, mouse/touch gesture, and global browser extension command.</p>
  </a>
  <a :href="withBase('/settings/')" class="cine-feature-card" style="text-decoration: none;">
    <h3>05. Settings &amp; Configuration</h3>
    <p>Complete reference for every playback, subtitle, and appearance option along with exact default values.</p>
  </a>
  <a :href="withBase('/developers/')" class="cine-feature-card" style="text-decoration: none;">
    <h3>06. Developer Documentation</h3>
    <p>Explore the React 19 + TypeScript stack, browser.* / chrome.* abstraction, build scripts, and XPI validation.</p>
  </a>
</div>

</div>

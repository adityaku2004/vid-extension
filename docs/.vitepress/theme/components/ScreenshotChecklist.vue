<script setup lang="ts">
const checklist = [
  {
    file: 'docs/public/screenshots/player-main.png',
    area: 'Main Player Interface',
    steps: 'Run npm run dev, open a local MP4/MKV video with subtitles, move pointer to reveal controls, capture at 1440×900.'
  },
  {
    file: 'docs/public/screenshots/subtitle-menu.png',
    area: 'Subtitle Track & Sync Menu',
    steps: 'Open the CC Subtitle menu showing loaded tracks, font controls, and ±0.5s syncOffset controls.'
  },
  {
    file: 'docs/public/screenshots/mkv-diagnostic.png',
    area: 'MKV Codec Diagnostic & FFmpeg Fix',
    steps: 'Trigger the Wrench diagnostic icon on an MKV file to capture parsed video/audio track inspection and FFmpeg commands.'
  },
  {
    file: 'docs/public/screenshots/popup-extension.png',
    area: 'Firefox / Chrome Toolbar Popup',
    steps: 'Load dist-firefox/ in about:debugging, click the toolbar icon with Continue Watching items populated.'
  },
  {
    file: 'docs/public/screenshots/library-history.png',
    area: 'Playlist, History & Folder Library Drawer',
    steps: 'Open the right-hand slide drawer showing Queue, Bookmarks, History, or Local Folder Library.'
  }
];
</script>

<template>
  <div class="cine-shot-checklist">
    <div class="cine-checklist-head">
      <strong>Repository Screenshot Checklist</strong>
      <span>No fake screenshots or placeholder photos are bundled. Capture real PNGs into the paths below and VitePress displays them automatically.</span>
    </div>
    <table>
      <thead>
        <tr>
          <th>Target Path</th>
          <th>UI Surface</th>
          <th>Capture Instructions</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in checklist" :key="row.file">
          <td><code>{{ row.file }}</code></td>
          <td>{{ row.area }}</td>
          <td>{{ row.steps }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
.cine-shot-checklist {
  margin: 20px 0 28px;
  border-radius: 14px;
  border: 1px solid var(--cine-card-border);
  background: var(--cine-card-bg);
  padding: 16px 18px;
  overflow-x: auto;
}

.cine-checklist-head {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-bottom: 12px;
}

.cine-checklist-head strong {
  color: var(--vp-c-text-1);
  font-size: 0.96rem;
}

.cine-checklist-head span {
  font-size: 0.84rem;
  color: var(--vp-c-text-2);
}

.cine-shot-checklist table {
  margin: 0 !important;
  font-size: 0.84rem;
}
</style>

import { h } from 'vue';
import DefaultTheme from 'vitepress/theme';
import type { Theme } from 'vitepress';
import './custom.css';
import BreadcrumbNav from './components/BreadcrumbNav.vue';
import BackToTop from './components/BackToTop.vue';
import ReadingProgress from './components/ReadingProgress.vue';
import CustomNotFound from './components/CustomNotFound.vue';
import ShortcutsExplorer from './components/ShortcutsExplorer.vue';
import ScreenshotSlot from './components/ScreenshotSlot.vue';
import MermaidDiagram from './components/MermaidDiagram.vue';
import ThemeDiagram from './components/ThemeDiagram.vue';
import ArchitectureExplorer from './components/ArchitectureExplorer.vue';
import RepoTreeExplorer from './components/RepoTreeExplorer.vue';
import PlaybackVisualizerLive from './components/PlaybackVisualizerLive.vue';
import AudioBoostVisualizerLive from './components/AudioBoostVisualizerLive.vue';
import FeatureEcosystemMap from './components/FeatureEcosystemMap.vue';
import ReleaseTimeline from './components/ReleaseTimeline.vue';
import ScreenshotChecklist from './components/ScreenshotChecklist.vue';

export default {
  extends: DefaultTheme,
  Layout() {
    return h(DefaultTheme.Layout, null, {
      'layout-top': () => h(ReadingProgress),
      'doc-before': () => h(BreadcrumbNav),
      'layout-bottom': () => h(BackToTop),
      'not-found': () => h(CustomNotFound)
    });
  },
  enhanceApp({ app }) {
    app.component('ShortcutsExplorer', ShortcutsExplorer);
    app.component('ScreenshotSlot', ScreenshotSlot);
    app.component('MermaidDiagram', MermaidDiagram);
    app.component('ThemeDiagram', ThemeDiagram);
    app.component('ArchitectureExplorer', ArchitectureExplorer);
    app.component('RepoTreeExplorer', RepoTreeExplorer);
    app.component('PlaybackVisualizerLive', PlaybackVisualizerLive);
    app.component('AudioBoostVisualizerLive', AudioBoostVisualizerLive);
    app.component('FeatureEcosystemMap', FeatureEcosystemMap);
    app.component('ReleaseTimeline', ReleaseTimeline);
    app.component('ScreenshotChecklist', ScreenshotChecklist);
  }
} satisfies Theme;

import { h } from 'vue';
import DefaultTheme from 'vitepress/theme';
import type { Theme } from 'vitepress';
import './custom.css';
import BreadcrumbNav from './components/BreadcrumbNav.vue';
import BackToTop from './components/BackToTop.vue';
import CustomNotFound from './components/CustomNotFound.vue';
import ShortcutsExplorer from './components/ShortcutsExplorer.vue';
import ScreenshotSlot from './components/ScreenshotSlot.vue';

export default {
  extends: DefaultTheme,
  Layout() {
    return h(DefaultTheme.Layout, null, {
      'doc-before': () => h(BreadcrumbNav),
      'layout-bottom': () => h(BackToTop),
      'not-found': () => h(CustomNotFound)
    });
  },
  enhanceApp({ app }) {
    app.component('ShortcutsExplorer', ShortcutsExplorer);
    app.component('ScreenshotSlot', ScreenshotSlot);
  }
} satisfies Theme;

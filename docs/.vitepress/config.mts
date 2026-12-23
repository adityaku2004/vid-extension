import { defineConfig } from 'vitepress';

const rawBase = process.env.DOCS_BASE || '/';
const base = rawBase === '/' ? '/' : `/${rawBase.replace(/^\/|\/$/g, '')}/`;
const siteUrl = (process.env.DOCS_SITE_URL || 'https://your-username.github.io/cine-media-player').replace(/\/$/, '');
const repoUrl = (process.env.DOCS_REPO_URL || 'https://github.com/your-username/cine-media-player').replace(/\/$/, '');

const siteTitle = 'Cine Media Player – Documentation';
const siteDescription =
  'Official documentation for Cine Media Player, a VLC-like Firefox and Chromium browser extension featuring MKV playback, multi-track subtitles, 200% audio boost, watch history, and local media playback.';

export default defineConfig({
  title: siteTitle,
  description: siteDescription,
  lang: 'en-US',
  base,
  cleanUrls: true,
  appearance: 'dark',
  lastUpdated: true,

  sitemap: {
    hostname: new URL(siteUrl).origin,
    transformItems(items) {
      const prefix = base === '/' ? '' : base.replace(/\/$/, '');
      return items.map((item) => {
        const cleanUrl = item.url.startsWith('/') ? item.url : `/${item.url}`;
        const joined = prefix && !cleanUrl.startsWith(prefix) ? `${prefix}${cleanUrl}` : cleanUrl;
        return {
          ...item,
          url: joined
        };
      });
    }
  },

  head: [
    ['link', { rel: 'icon', type: 'image/png', href: `${base}favicon.png` }],
    ['link', { rel: 'apple-touch-icon', href: `${base}icons/icon128.png` }],
    ['meta', { name: 'theme-color', content: '#2563eb' }],
    ['meta', { property: 'og:type', content: 'website' }],
    ['meta', { property: 'og:site_name', content: 'Cine Media Player' }],
    ['meta', { property: 'og:title', content: siteTitle }],
    ['meta', { property: 'og:description', content: siteDescription }],
    ['meta', { property: 'og:image', content: `${siteUrl}/icons/icon128.png` }],
    ['meta', { name: 'twitter:card', content: 'summary_large_image' }],
    ['meta', { name: 'twitter:title', content: siteTitle }],
    ['meta', { name: 'twitter:description', content: siteDescription }],
    ['meta', { name: 'twitter:image', content: `${siteUrl}/icons/icon128.png` }],
    ['link', { rel: 'preconnect', href: 'https://fonts.googleapis.com' }],
    ['link', { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' }],
    [
      'link',
      {
        rel: 'stylesheet',
        href: 'https://fonts.googleapis.com/css2?family=Outfit:wght@500;600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap'
      }
    ],
    [
      'script',
      { type: 'application/ld+json' },
      JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'SoftwareApplication',
        name: 'Cine Media Player',
        applicationCategory: 'MultimediaApplication',
        operatingSystem: 'Firefox, Chrome, Chromium',
        softwareVersion: '1.1.0',
        license: 'https://opensource.org/licenses/MIT',
        description: siteDescription,
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD'
        }
      })
    ]
  ],

  themeConfig: {
    logo: '/icons/icon48.png',
    siteTitle: 'Cine Media Player',

    nav: [
      { text: 'Getting Started', link: '/getting-started/' },
      { text: 'User Guide', link: '/user-guide/' },
      { text: 'Features', link: '/features/' },
      { text: 'Architecture', link: '/architecture/' },
      { text: 'Developers', link: '/developers/' }
    ],

    sidebar: [
      {
        text: 'Getting Started',
        collapsed: false,
        items: [
          { text: 'Introduction & Quick Start', link: '/getting-started/' },
          { text: 'Installation Guide', link: '/installation/' },
          { text: 'Formats & Compatibility', link: '/getting-started/compatibility' },
          { text: 'First-Time Setup', link: '/getting-started/setup' }
        ]
      },
      {
        text: 'User Guide',
        collapsed: false,
        items: [
          { text: 'User Guide Overview', link: '/user-guide/' },
          { text: 'Playback Controls & Speed', link: '/user-guide/controls' },
          { text: 'Subtitles & Live Sync', link: '/user-guide/subtitles' },
          { text: 'Audio Boost & Track Status', link: '/user-guide/audio' },
          { text: 'Watch History & Resume', link: '/user-guide/history' },
          { text: 'Keyboard Shortcuts', link: '/keyboard-shortcuts/' },
          { text: 'Settings & Configuration', link: '/settings/' }
        ]
      },
      {
        text: 'Features Deep-Dive',
        collapsed: false,
        items: [
          { text: 'All Features Overview', link: '/features/' },
          { text: 'MKV Playback & Diagnostics', link: '/features/mkv-playback' },
          { text: 'Multi-Track Subtitles', link: '/features/subtitles' },
          { text: '200% Audio Amplification', link: '/features/audio-boost' },
          { text: 'Local Files & Folder Library', link: '/features/local-library' },
          { text: 'Watch History & Bookmarks', link: '/features/history-bookmarks' },
          { text: 'Controls, Shots & Web Sniffer', link: '/features/controls-sniffer' }
        ]
      },
      {
        text: 'Architecture & Technical Docs',
        collapsed: false,
        items: [
          { text: 'System & Component Architecture', link: '/architecture/' },
          { text: 'Media, Audio & Subtitle Pipelines', link: '/architecture/pipelines' },
          { text: 'Storage, State & Lifecycle', link: '/architecture/lifecycle-storage' },
          { text: 'Module Technical Reference', link: '/architecture/modules' }
        ]
      },
      {
        text: 'Developer Documentation',
        collapsed: false,
        items: [
          { text: 'Build, Package & Debug', link: '/developers/' },
          { text: 'Contributing Guidelines', link: '/contributing/' }
        ]
      },
      {
        text: 'Project Info',
        collapsed: false,
        items: [
          { text: 'Roadmap', link: '/roadmap/' },
          { text: 'Release History / Changelog', link: '/changelog/' },
          { text: 'Known Issues', link: '/known-issues/' },
          { text: 'Troubleshooting', link: '/troubleshooting/' },
          { text: 'FAQ', link: '/faq/' },
          { text: 'Security & Privacy', link: '/privacy/' },
          { text: 'License (MIT)', link: '/license/' },
          { text: 'Support', link: '/support/' }
        ]
      }
    ],

    search: {
      provider: 'local',
      options: {
        detailedView: true
      }
    },

    outline: {
      level: [2, 3],
      label: 'On this page'
    },

    docFooter: {
      prev: 'Previous Page',
      next: 'Next Page'
    },

    editLink: {
      pattern: `${repoUrl}/edit/main/docs/:path`,
      text: 'Edit this page on GitHub'
    },

    socialLinks: [
      { icon: 'github', link: repoUrl }
    ],

    footer: {
      message: 'Released under the MIT License. Zero telemetry, 100% client-side media playback.',
      copyright: 'Copyright © 2026 Cine Media Player Contributors'
    }
  }
});

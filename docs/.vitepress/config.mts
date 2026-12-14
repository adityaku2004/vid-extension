import { defineConfig } from 'vitepress';

const rawBase = process.env.DOCS_BASE || '/';
const base = rawBase === '/' ? '/' : `/${rawBase.replace(/^\/|\/$/g, '')}/`;
const siteUrl = (process.env.DOCS_SITE_URL || 'https://your-username.github.io/cine-media-player').replace(/\/$/, '');
const repoUrl = (process.env.DOCS_REPO_URL || 'https://github.com/your-username/cine-media-player').replace(/\/$/, '');

const siteTitle = 'Cine Media Player – Documentation';
const siteDescription =
  'Official documentation for Cine Media Player, a VLC-like Firefox extension featuring MKV playback, multi-track subtitles, audio boost, watch history, and local media playback.';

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
    ['meta', { name: 'theme-color', content: '#ff7139' }],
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
        softwareVersion: '1.0.0',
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
      { text: 'Features', link: '/features/' },
      { text: 'Install', link: '/installation/' },
      { text: 'User Guide', link: '/user-guide/' },
      { text: 'Shortcuts', link: '/keyboard-shortcuts/' },
      { text: 'Changelog', link: '/changelog/' }
    ],

    sidebar: [
      {
        text: 'Getting Started',
        collapsed: false,
        items: [
          { text: 'Introduction', link: '/' },
          { text: 'Features', link: '/features/' },
          { text: 'Installation Guide', link: '/installation/' },
          { text: 'User Guide', link: '/user-guide/' }
        ]
      },
      {
        text: 'Reference',
        collapsed: false,
        items: [
          { text: 'Keyboard Shortcuts', link: '/keyboard-shortcuts/' },
          { text: 'Settings & Configuration', link: '/settings/' },
          { text: 'FAQ', link: '/faq/' },
          { text: 'Troubleshooting', link: '/troubleshooting/' }
        ]
      },
      {
        text: 'Privacy & Releases',
        collapsed: false,
        items: [
          { text: 'Privacy & Permissions', link: '/privacy/' },
          { text: 'Release Notes / Changelog', link: '/changelog/' }
        ]
      },
      {
        text: 'Developers',
        collapsed: false,
        items: [
          { text: 'Developer Documentation', link: '/developers/' },
          { text: 'Contributing', link: '/contributing/' },
          { text: 'License', link: '/license/' }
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

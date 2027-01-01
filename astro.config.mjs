// @ts-check
import { defineConfig, fontProviders } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import mdx from '@astrojs/mdx';

// https://astro.build/config
export default defineConfig({
  site: 'https://www.leonard-lemke.com',
  integrations: [
    mdx(),
    sitemap({
      i18n: {
        defaultLocale: 'en',
        locales: { en: 'en', de: 'de' },
      },
    }),
  ],
  i18n: {
    defaultLocale: 'en',
    locales: ['en', 'de'],
    routing: {
      prefixDefaultLocale: false,
    },
  },
  // Redirects, not plain renames: old paths are already live/indexed.
  redirects: {
    '/impressum': '/imprint/',
    '/de/impressum': '/de/imprint/',
    '/apps/wsa': '/apps/',
    '/de/apps/wsa': '/de/apps/',
    '/apps/studiportal': 'https://github.com/Lemkinator/Studiportal',
    '/apps/studiportal/privacy-policy': 'https://github.com/Lemkinator/Studiportal',
    '/de/apps/studiportal': 'https://github.com/Lemkinator/Studiportal',
    '/de/apps/studiportal/privacy-policy': 'https://github.com/Lemkinator/Studiportal',
    '/rr': 'https://www.youtube.com/watch?v=oHg5SJYRHA0',
  },
  // Every page's CSS is a few KiB; a separate file costs a render-blocking
  // round trip that outweighs caching it.
  build: { inlineStylesheets: 'always' },
  fonts: [
    {
      provider: fontProviders.google(),
      name: 'Kumbh Sans',
      cssVariable: '--font-kumbh',
      weights: [400, 700],
    },
  ],
});

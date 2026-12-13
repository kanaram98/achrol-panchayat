import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import pkg from './package.json' with { type: 'json' };

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'ई-पंचायत अचरोल',
        short_name: 'ई-पंचायत',
        description: 'ग्राम पंचायत अचरोल का डिजिटल सेवा ऐप — सूचनाएं, योजनाएं, शिकायत और संपर्क',
        lang: 'hi',
        dir: 'ltr',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#faf7f2',
        theme_color: '#12613f',
        categories: ['government', 'utilities'],
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // App shell + fonts are precached; Firestore keeps its own offline cache (IndexedDB).
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallback: '/index.html',
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.hostname.endsWith('tile.openstreetmap.org'),
            handler: 'CacheFirst',
            options: { cacheName: 'map-tiles', expiration: { maxEntries: 200, maxAgeSeconds: 30 * 24 * 3600 } },
          },
          {
            // Public photos in Storage (team profiles, works, gallery). Every upload gets a new
            // file name, so a cached copy is never stale. Seen once = available offline.
            urlPattern: ({ url }) => /\/v0\/b\/[^/]+\/o\/public%2F.+\.(webp|jpe?g|png|svg)$/i.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: 'public-photos',
              expiration: { maxEntries: 150, maxAgeSeconds: 60 * 24 * 3600 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
  // Main chunk is ~320 KB gzip, almost all Firestore (realtime + offline cache) and React; pages load lazily.
  build: { chunkSizeWarningLimit: 1100 },
  // 5180, not Vite's default 5173, so it doesn't clash with other local Vite projects.
  server: { port: 5180, strictPort: true },
});

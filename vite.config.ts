import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url))

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      // Off in `npm run dev:local` so local iteration never meets a stale service worker.
      devOptions: { enabled: false },
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'Golden Bowl',
        short_name: 'Golden Bowl',
        description: 'Recipes, pantry, and cooking.',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        background_color: '#F7F4EF',
        theme_color: '#F7F4EF',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//, /^\/mcp/],
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            // Only the reads the app can show offline: the recipe and pantry lists and one item
            // each. Never plans, gaps, history, markdown, or the session check.
            urlPattern: ({ url, request }) =>
              request.method === 'GET' && /^\/api\/(recipes|pantry)(\/[^/]+)?$/.test(url.pathname),
            method: 'GET',
            handler: 'NetworkFirst',
            options: {
              cacheName: 'gb-api',
              networkTimeoutSeconds: 5,
              expiration: { maxEntries: 100, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [200] },
            },
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: {
      '@core': here('./src/core'),
      '@server': here('./src/server'),
      '@ui': here('./src/ui'),
    },
  },
  server: {
    proxy: {
      '/api': 'http://localhost:8788',
      '/mcp': 'http://localhost:8788',
    },
  },
})

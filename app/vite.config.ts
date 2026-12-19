/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const here = path.dirname(fileURLToPath(import.meta.url))

// GitHub Pages: https://<user>.github.io/Revision-CIMA/
export default defineConfig(({ command }) => {
  const base = command === 'build' ? '/Revision-CIMA/' : '/'
  return {
    base,
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        // SW custom (precache + rappels push) : src/sw.ts
        strategies: 'injectManifest',
        srcDir: 'src',
        filename: 'sw.ts',
        includeAssets: ['icon.svg', 'favicon.ico', 'favicon-32.png', 'favicon-48.png', 'apple-touch-icon.png', 'robots.txt'],
        manifest: {
          name: 'Révision CIMA',
          short_name: 'Révi CIMA',
          description: 'Révision CIMA niveau Management : cartes, fiches et examens blancs pour E2, P2 et F2, entraînement à l’étude de cas MCS',
          lang: 'fr',
          start_url: base,
          scope: base,
          display: 'standalone',
          orientation: 'portrait',
          background_color: '#fff9f2',
          theme_color: '#fff9f2',
          icons: [
            { src: 'pwa-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: 'pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
            { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        // même précache qu'avec generateSW ; le fallback de navigation
        // vers index.html est déclaré dans src/sw.ts
        injectManifest: {
          globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
          globIgnores: ['**/splash-*.png', '**/og-image.png'],
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        },
      }),
    ],
    build: { chunkSizeWarningLimit: 1200 },
    server: { fs: { allow: [path.resolve(here, '..')] } },
    test: { environment: 'node', include: ['src/**/*.test.ts'] },
  }
})

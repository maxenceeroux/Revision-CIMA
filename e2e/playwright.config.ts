import { defineConfig, devices } from '@playwright/test'

/**
 * Suite E2E de l'app de révision CIMA.
 * - E2E_BASE_URL : URL testée (défaut : production GitHub Pages).
 * - E2E_CLASS_CODE : code de classe valide (obligatoire pour les tests de compte, jamais écrit dans les fichiers).
 */
export default defineConfig({
  testDir: './tests',
  timeout: 180_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  // Une seule exécution à la fois : comptes partagés dans un parcours sériel et limites de débit Supabase Auth.
  workers: 1,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  globalTeardown: './global-teardown.ts',
  use: {
    baseURL: process.env.E2E_BASE_URL || 'https://maxenceeroux.github.io/Revision-CIMA/',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'off',
    locale: 'fr-FR',
    timezoneId: 'Europe/Paris',
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
  },
  projects: [
    // iPhone 13 (viewport, UA, tactile, DPR) rendu par Chromium : le WebKit de Playwright 1.66 ne tourne pas sous macOS 14.
    { name: 'mobile', use: { ...devices['iPhone 13'], browserName: process.env.E2E_MOBILE_BROWSER === 'webkit' ? 'webkit' : 'chromium' } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
  ],
})

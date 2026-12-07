import { defineConfig, devices } from '@playwright/test'

const PORT = 4173

// `npm run e2e` builds first (see package.json), then this serves dist/ with
// `vite preview` at /monthly-ledger/ and runs the offline test.
export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${PORT}`,
    ...devices['Desktop Chrome'],
    viewport: { width: 390, height: 844 },
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
  webServer: {
    command: `npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/monthly-ledger/`,
    reuseExistingServer: false,
    timeout: 30_000,
  },
})

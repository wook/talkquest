import { defineConfig, devices } from '@playwright/test';

// Runs against the production build served by server.js (the same server Heroku runs), memory store.
export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  retries: 0,
  reporter: [['list']],
  use: { baseURL: 'http://127.0.0.1:4173', trace: 'off' },
  webServer: {
    command: 'node server.js',
    url: 'http://127.0.0.1:4173/healthz',
    env: { PORT: '4173' },
    reuseExistingServer: false,
    timeout: 30_000,
  },
  projects: [
    { name: 'mobile-360', use: { ...devices['Pixel 5'], viewport: { width: 360, height: 740 }, browserName: 'chromium' } },
    { name: 'desktop', use: { viewport: { width: 1280, height: 800 }, browserName: 'chromium' }, testMatch: /keyboard/ },
  ],
});

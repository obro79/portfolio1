import { defineConfig, devices } from '@playwright/test';

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:3472';

export default defineConfig({
  testDir: './tests',
  workers: 1,
  use: {
    baseURL,
    reducedMotion: 'reduce',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        browserName: 'chromium',
        launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH },
      },
    },
    {
      name: 'mobile-webkit',
      grep: /@mobile\b/,
      use: { ...devices['iPhone SE'], browserName: 'webkit' },
    },
  ],
  webServer: process.env.PLAYWRIGHT_BASE_URL ? undefined : {
    command: 'npm run build && npm run start -- --hostname 127.0.0.1 --port 3472',
    url: baseURL,
    timeout: 120_000,
  },
});

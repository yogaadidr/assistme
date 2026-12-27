import { defineConfig, devices } from '@playwright/test';

const baseURL = 'http://localhost:5174';

export default defineConfig({
  testDir: 'tests/e2e',
  forbidOnly: true,
  fullyParallel: true,
  timeout: 20_000,
  reporter: 'list',
  use: { baseURL, trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: devices['Desktop Chrome'] }],
  webServer: {
    // The separate cache in "e2e" mode makes it safe to run beside another dev server.
    command: 'npm run dev -- --mode e2e --port 5174 --strictPort --bypass-lock',
    url: baseURL,
  },
});

import { defineConfig, devices } from '@playwright/test';

const baseURL = 'http://localhost:5174';

export default defineConfig({
  testDir: 'tests/e2e',
  forbidOnly: true,
  fullyParallel: true,
  timeout: 20_000,
  reporter: 'list',
  use: { baseURL, trace: 'retain-on-failure' },
  // Every test runs in Chromium. The other browsers run the main steps of each user story (AC-NFR3).
  projects: [
    { name: 'chromium', use: devices['Desktop Chrome'] },
    { name: 'firefox', use: devices['Desktop Firefox'], testMatch: 'main-steps.spec.ts' },
    { name: 'webkit', use: devices['Desktop Safari'], testMatch: 'main-steps.spec.ts' },
    { name: 'edge', use: { ...devices['Desktop Edge'], channel: 'msedge' }, testMatch: 'main-steps.spec.ts' },
  ],
  webServer: {
    // The separate cache in "e2e" mode makes it safe to run beside another dev server.
    command: 'npm run dev -- --mode e2e --port 5174 --strictPort --bypass-lock',
    url: baseURL,
  },
});

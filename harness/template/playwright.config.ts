// Screen tests in a browser. The harness starts the app server itself and passes its address as MDE_URL.
import { defineConfig } from '@playwright/test';

const out = process.env.MDE_OUT ?? '.out/tests';

export default defineConfig({
  testDir: './tests',
  testMatch: ['**/*.spec.ts', '**/*.screen.test.ts'],
  workers: 1,
  fullyParallel: false,
  retries: 0,
  forbidOnly: true,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  outputDir: `${out}/files`,
  reporter: [['json', { outputFile: `${out}/report.json` }], ['line']],
  use: {
    baseURL: process.env.MDE_URL,
    testIdAttribute: 'data-testid',
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    deviceScaleFactor: 2,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    // another Chromium than Playwright's own download
    launchOptions: process.env.MDE_CHROMIUM ? { executablePath: process.env.MDE_CHROMIUM } : {},
  },
});

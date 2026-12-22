import { defineConfig } from "@playwright/test";

// End-to-end checks run against the built static site (scripts/serve-build.mjs), in the
// installed Google Chrome. Build first: pnpm build && pnpm e2e
const PORT = Number(process.env.E2E_PORT ?? 5199);

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 30_000,
  // the demo waits on purpose ("Writing your Brief..."), which can take longer under load
  expect: { timeout: 10_000 },
  fullyParallel: true,
  workers: 2,
  reporter: [["list"]],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    channel: "chrome",
    headless: true,
    launchOptions: { args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] },
  },
  webServer: {
    command: `node scripts/serve-build.mjs ${PORT}`,
    url: `http://127.0.0.1:${PORT}/`,
    reuseExistingServer: false,
    timeout: 15_000,
  },
});

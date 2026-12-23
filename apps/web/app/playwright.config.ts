import { defineConfig } from "@playwright/test";

// End-to-end checks run against the built static site (scripts/serve-build.mjs), in a browser that
// is already installed: Edge on Windows, Google Chrome elsewhere (E2E_CHANNEL picks another one).
// Build first: pnpm build && pnpm e2e
const PORT = Number(process.env.E2E_PORT ?? 5199);
const CHANNEL = process.env.E2E_CHANNEL ?? (process.platform === "win32" ? "msedge" : "chrome");
// The meadow is drawn on the graphics card; each system has its own way to it.
const ANGLE = process.platform === "darwin" ? "metal" : process.platform === "win32" ? "d3d11" : "gl";

export default defineConfig({
  testDir: "tests/e2e",
  // works out the example projects the tests start from
  globalSetup: "./tests/e2e/setup.ts",
  timeout: 30_000,
  // the demo waits on purpose ("Writing your Brief..."), which can take longer under load
  expect: { timeout: 10_000 },
  fullyParallel: true,
  workers: Number(process.env.E2E_WORKERS ?? 2),
  reporter: [["list"]],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    channel: CHANNEL,
    headless: true,
    launchOptions: { args: [`--use-angle=${ANGLE}`, "--enable-gpu", "--ignore-gpu-blocklist"] },
  },
  webServer: {
    command: `node scripts/serve-build.mjs ${PORT}`,
    url: `http://127.0.0.1:${PORT}/`,
    reuseExistingServer: false,
    timeout: 15_000,
  },
});

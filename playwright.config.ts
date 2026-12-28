import { defineConfig, devices } from "@playwright/test";

const channel = process.env.CI ? undefined : "chrome";

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  workers: 3,
  // A test that waits for every animation takes about 16 seconds, and longer on a busy computer.
  timeout: 60_000,
  // The board takes about 4.5 seconds to print, and longer on a busy computer.
  expect: { timeout: 12_000 },
  use: { baseURL: "http://localhost:3100", trace: process.env.CI ? "on-first-retry" : "off" },
  webServer: { command: "npm run start -- -p 3100", url: "http://localhost:3100", reuseExistingServer: !process.env.CI },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], channel, viewport: { width: 1440, height: 900 }, permissions: ["clipboard-read", "clipboard-write"] } },
    { name: "phone", use: { ...devices["Pixel 7"], channel, viewport: { width: 375, height: 812 }, permissions: ["clipboard-read", "clipboard-write"] } },
  ],
});

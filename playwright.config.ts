import { defineConfig, devices } from "@playwright/test";

const channel = process.env.CI ? undefined : "chrome";

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  workers: 3,
  timeout: 30_000,
  use: { baseURL: "http://localhost:3100", trace: process.env.CI ? "on-first-retry" : "off" },
  webServer: { command: "npm run start -- -p 3100", url: "http://localhost:3100", reuseExistingServer: !process.env.CI },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], channel, viewport: { width: 1440, height: 900 }, permissions: ["clipboard-read", "clipboard-write"] } },
    { name: "phone", use: { ...devices["Pixel 7"], channel, viewport: { width: 375, height: 812 }, permissions: ["clipboard-read", "clipboard-write"] } },
  ],
});

import fs from "node:fs";
import { defineConfig, devices, chromium } from "@playwright/test";

const baseURL = process.env.PLAYWRIGHT_BASE_URL || "http://127.0.0.1:3100";
const useSystemChrome =
  !process.env.CI && !fs.existsSync(chromium.executablePath());

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL,
    trace: "on-first-retry",
    ...(useSystemChrome ? { channel: "chrome" } : {}),
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: "npm run start -- -p 3100",
    url: `${baseURL}/api/health`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
    env: {
      // Keep E2E smoke test deterministic even when local .env holds real SMTP credentials.
      GMAIL_USER: " ",
      GMAIL_APP_PASSWORD: " ",
    },
  },
});

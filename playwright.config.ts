// Browser tests against the live site. For a local server: E2E_URL=http://localhost:3000
import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  testMatch: "*.e2e.ts", // not *.spec.ts, which the unit test runner would pick up
  timeout: 60_000,
  use: {
    baseURL: process.env.E2E_URL ?? "https://brief-ready-flax-kappa.vercel.app",
    channel: process.env.E2E_BROWSER ?? "msedge", // an installed browser, so nothing to download
    permissions: ["clipboard-read", "clipboard-write"],
  },
  projects: [
    { name: "desktop", use: { viewport: { width: 1280, height: 800 } } },
    { name: "phone", use: { viewport: { width: 375, height: 812 }, hasTouch: true } },
  ],
});

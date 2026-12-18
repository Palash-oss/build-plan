import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
const MOCKUP_PORT = 3200;
process.env.MOCKUP_PORT = String(MOCKUP_PORT);

const desktop = { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } };
const phone = {
  ...devices["Desktop Chrome"],
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
};
const noGL = { launchOptions: { args: ["--disable-webgl", "--disable-3d-apis"] } };

export default defineConfig({
  testDir: "tests",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  projects: [
    { name: "desktop", testMatch: "e2e/**/*.spec.ts", use: desktop },
    { name: "phone", testMatch: "e2e/**/*.spec.ts", use: phone },
    // Screenshot comparison with the mockup. WebGL is off: the 3D areas are masked anyway, and
    // rendering them in software in every worker starves the CPU.
    {
      name: "visual-desktop",
      testMatch: "visual/**/*.spec.ts",
      timeout: 90_000,
      use: { ...desktop, ...noGL },
    },
    {
      name: "visual-phone",
      testMatch: "visual/**/*.spec.ts",
      timeout: 90_000,
      use: { ...phone, ...noGL },
    },
  ],
  webServer: [
    {
      command: "npm run build && npm run start",
      url: `http://localhost:${PORT}`,
      // Never reuse: a stale server would test an old build.
      reuseExistingServer: false,
      timeout: 240_000,
    },
    {
      command: "node tests/support/static-server.mjs",
      url: `http://localhost:${MOCKUP_PORT}`,
      reuseExistingServer: false,
    },
  ],
});

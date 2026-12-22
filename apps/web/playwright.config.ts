import { randomBytes } from "node:crypto";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
const MOCKUP_PORT = 3200;
/** Same build, started with DEMO=0 (no demo controls). */
const DEMO_OFF_PORT = 3101;
process.env.MOCKUP_PORT = String(MOCKUP_PORT);
process.env.DEMO_OFF_PORT = String(DEMO_OFF_PORT);
// A new database for every run, one per server: two processes can't open the same one.
// (Workers load this file too, and inherit the folder.)
const DATA = (process.env.E2E_DATA ??= mkdtempSync(path.join(tmpdir(), "livehome-e2e-")));

/** What a stand-in render worker signs in with (tests/support/worker.ts). */
const RENDER_SECRET = (process.env.RENDER_SECRET ??= randomBytes(24).toString("hex"));

const desktop = { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } };
const phone = {
  ...devices["Desktop Chrome"],
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
};
const noGL = { launchOptions: { args: ["--disable-webgl", "--disable-3d-apis"] } };
// WebGL in headless Chrome on machines without a GPU (CI) needs the software fallback switched on.
const softGL = { launchOptions: { args: ["--enable-unsafe-swiftshader"] } };
/** Tests that render live WebGL. */
const WEBGL = ["e2e/live3d.spec.ts", "e2e/tour.spec.ts", "e2e/newproj3d.spec.ts"];

export default defineConfig({
  testDir: "tests",
  fullyParallel: true,
  // Every worker hits one `next start` server. The default (half the cores: 12 here) slowed its
  // responses past the 5 s expect timeout as the suite grew; 6 runs clean in the same time. CI keeps its default.
  workers: process.env.CI ? undefined : 6,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  projects: [
    { name: "desktop", testMatch: "e2e/**/*.spec.ts", testIgnore: WEBGL, use: desktop },
    { name: "phone", testMatch: "e2e/**/*.spec.ts", testIgnore: WEBGL, use: phone },
    // Live WebGL renders in software in headless Chrome, so these run last, with the CPU to themselves.
    {
      name: "desktop-3d",
      testMatch: WEBGL,
      dependencies: ["desktop", "phone", "visual-desktop", "visual-phone"],
      timeout: 90_000,
      use: { ...desktop, ...softGL },
    },
    {
      name: "phone-3d",
      testMatch: WEBGL,
      dependencies: ["desktop", "phone", "visual-desktop", "visual-phone"],
      timeout: 90_000,
      use: { ...phone, ...softGL },
    },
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
      env: { DATA_DIR: path.join(DATA, "main"), RENDER_SECRET },
    },
    {
      command: "node tests/support/start-demo-off.mjs",
      url: `http://localhost:${DEMO_OFF_PORT}`,
      reuseExistingServer: false,
      timeout: 300_000,
      env: { DATA_DIR: path.join(DATA, "demo-off") },
    },
    {
      command: "node tests/support/static-server.mjs",
      url: `http://localhost:${MOCKUP_PORT}`,
      reuseExistingServer: false,
    },
  ],
});

import { expect, test } from "@playwright/test";
import { compareSection, LIMIT, type Pair } from "./compare";
import { mock } from "./sections";

test.use({ reducedMotion: "reduce" });

const hero: Pair = {
  name: "harness-hero",
  mockup: { url: mock(), selector: "#nowl" },
  app: { url: mock(), selector: "#nowl" },
};

test("the comparison passes on an identical page", async ({ browser }, info) => {
  const a = await browser.newPage();
  const b = await browser.newPage();
  const ratio = await compareSection(a, b, hero, info);
  expect(ratio).toBeLessThan(LIMIT);
});

test("the comparison fails on a deliberately altered page", async ({ browser }, info) => {
  const a = await browser.newPage();
  const b = await browser.newPage();
  // Alter the second page only: a red wash over the hero, as a visibly wrong build would look.
  await b.addInitScript(() => {
    addEventListener("DOMContentLoaded", () => {
      const s = document.createElement("style");
      s.textContent = "#nowl .shade{background:rgba(255,0,0,.5)!important}";
      document.head.append(s);
    });
  });
  const ratio = await compareSection(a, b, hero, info);
  expect(ratio).toBeGreaterThan(LIMIT);
});

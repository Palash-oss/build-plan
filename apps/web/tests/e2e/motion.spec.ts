import { expect, test } from "@playwright/test";

test.describe("with motion", () => {
  test.use({ reducedMotion: "no-preference" });

  test("sections rise in once when scrolled to, and numbers count up", async ({ page }) => {
    await page.goto("/styleguide");
    const box = page.getByTestId("reveal");
    await expect(box).not.toHaveClass(/rv-in/);
    await box.scrollIntoViewIfNeeded();
    await expect(box).toHaveClass(/rv-in/);
    await expect(box).toHaveCSS("opacity", "1");
    await expect(page.getByTestId("count")).toHaveText("48,800", { timeout: 4000 });
  });

  test("buttons ripple on press", async ({ page }) => {
    await page.goto("/styleguide");
    // Record ripples as they're added: under load one can come and go before a poll sees it.
    await page.evaluate(() => {
      const w = window as unknown as { ripples: number };
      w.ripples = 0;
      new MutationObserver((ms) =>
        ms.forEach((m) =>
          m.addedNodes.forEach((n) => (n as Element).classList?.contains("rip") && w.ripples++),
        ),
      ).observe(document.body, { subtree: true, childList: true });
    });
    const b = page.locator("[data-testid=buttons] .btn").first();
    await b.dispatchEvent("pointerdown", { clientX: 40, clientY: 300, bubbles: true });
    await expect.poll(() => page.evaluate(() => (window as unknown as { ripples: number }).ripples)).toBe(1);
    await expect(b.locator(".rip")).toHaveCount(0, { timeout: 2000 });
  });

  test("primary buttons lean toward the pointer", async ({ page, isMobile }) => {
    test.skip(isMobile, "magnetic buttons need a fine pointer");
    await page.goto("/styleguide");
    const b = page.getByTestId("mag");
    const r = (await b.boundingBox())!;
    await page.mouse.move(r.x + r.width - 2, r.y + r.height / 2);
    await expect(b).toHaveClass(/pull/);
    expect(await b.evaluate((el) => el.style.transform)).toMatch(/translate\(\d/);
    await page.mouse.move(5, 5);
    await expect(b).not.toHaveClass(/pull/);
  });
});

test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("everything settles instantly", async ({ page }) => {
    await page.goto("/styleguide");
    const box = page.getByTestId("reveal");
    await expect(box).toHaveCSS("opacity", "1");
    await box.scrollIntoViewIfNeeded();
    await expect(page.getByTestId("count")).toHaveText("48,800");
    const b = page.locator("[data-testid=buttons] .btn").first();
    await b.dispatchEvent("pointerdown", { clientX: 40, clientY: 300, bubbles: true });
    await expect(b.locator(".rip")).toHaveCount(0);
  });
});

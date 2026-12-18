import { expect, test, type Page } from "@playwright/test";

/** Collects page errors and console errors for the whole test. */
function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  return errors;
}

test("counters settle on their final values", async ({ page }) => {
  await page.goto("/");
  const stats = page.locator("#live3d .hstats dt");
  await stats.first().scrollIntoViewIfNeeded();
  // The 3D model next to the stats mounts at the same moment. Headless Chrome renders it in software,
  // which can hold the main thread for several seconds, so allow time; on a real GPU this takes 1.4 s.
  await expect(stats).toHaveText(["5", "38 wk", "₹48,800"], { timeout: 30_000 });
  // Settled: still the same a moment later.
  await page.waitForTimeout(800);
  await expect(stats).toHaveText(["5", "38 wk", "₹48,800"]);
});

test("dollhouse: the on-site view is labelled with the week and as a render", async ({ page }) => {
  await page.goto("/");
  const doll = page.locator("#ldoll");
  await doll.scrollIntoViewIfNeeded();
  const img = doll.locator("img[data-dimg]");
  await expect(img).toHaveAttribute("src", "/img/doll_finished.webp");
  await expect(doll.locator(".rlab")).toHaveCount(0);

  await doll.getByRole("button", { name: "On site today" }).click();
  await expect(doll.getByRole("button", { name: "On site today" })).toHaveAttribute("aria-pressed", "true");
  await expect(img).toHaveAttribute("src", "/img/doll_today.webp");
  await expect(img).toHaveAttribute("alt", /^Render of the flat as it stands on site in week 14/);
  await expect(doll.locator(".rlab")).toHaveText("On site, week 14 · render");

  await doll.getByRole("button", { name: "Finished" }).click();
  await expect(img).toHaveAttribute("src", "/img/doll_finished.webp");
  await expect(doll.locator(".rlab")).toHaveCount(0);
});

test("dollhouse pins show every room with its area; only rooms with a 360° view open the tour", async ({
  page,
  isMobile,
}) => {
  await page.goto("/");
  const pins = page.locator("#ldoll .pin");
  await expect(pins).toHaveCount(9);
  await expect(page.locator("#ldoll button.pin")).toHaveCount(6);
  await expect(pins.filter({ hasText: "Kitchen" })).toHaveText("Kitchen12.3 m²");
  const plain = page.locator("#ldoll span.pin", { hasText: "Bathroom 2" });
  // Phones hide the pins (too small to tap) and show room chips under the render instead.
  if (isMobile) await expect(plain).toBeHidden();
  else await expect(plain).toBeVisible();
});

test("a room in the dollhouse opens the tour at that room", async ({ page, isMobile }) => {
  const errors = watchErrors(page);
  await page.goto("/");
  const doll = page.locator("#ldoll");
  await doll.scrollIntoViewIfNeeded();
  if (isMobile) {
    // Phones get chips under the render instead of tapping small pins.
    await expect(doll.locator(".dchips")).toBeVisible();
    await doll.locator(".dchips").getByRole("link", { name: "Kitchen" }).click();
  } else {
    await expect(doll.locator(".dchips")).toBeHidden();
    await doll.getByRole("button", { name: "Open Kitchen in the virtual tour" }).click();
  }
  await expect(page).toHaveURL(/\/tour\?room=kitchen$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Virtual tour");
  expect(errors).toEqual([]);
});

test("the developer section's on-site image is labelled as a render", async ({ page }) => {
  await page.goto("/");
  const b = page.locator("#builders");
  await expect(b.locator(".rlab")).toHaveText("On site, week 14 · render");
  await expect(b.locator("img")).toHaveAttribute("alt", /^Render of the same flat as it stands on site/);
  await expect(b.locator("ol.steps li")).toHaveCount(3);
});

test("closing band is solid blue with white text and a white button", async ({ page }) => {
  await page.goto("/");
  const cta = page.locator("section.cta");
  const css = (sel: string, prop: string) =>
    cta
      .locator(sel)
      .first()
      .evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop);
  expect(await cta.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(31, 59, 232)");
  expect(await css("h2", "color")).toBe("rgb(255, 255, 255)");
  expect(await css(".btn.pri", "background-color")).toBe("rgb(255, 255, 255)");
  await expect(cta.getByRole("link", { name: "Open the demo" })).toHaveAttribute("href", "/overview");
  await expect(cta.getByRole("link", { name: "Draw a plan" })).toHaveAttribute("href", "/newproj");
});

test("footer names the app as a working name and says the content is sample", async ({ page }) => {
  await page.goto("/");
  const foot = page.locator("footer.lfoot");
  await expect(foot).toContainText("Live home. Working name.");
  await expect(foot).toContainText("are samples");
});

test("every link on the landing page opens a page without errors", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/");
  const hrefs = await page
    .locator("#site a[href^='/']")
    .evaluateAll((as) => [...new Set(as.map((a) => a.getAttribute("href")!))]);
  expect(hrefs).toEqual(
    expect.arrayContaining(["/overview", "/newproj", "/site-week", "/signin", "/tour?room=living"]),
  );
  for (const href of hrefs) {
    const res = await page.goto(href);
    expect(res?.status(), href).toBe(200);
  }
  expect(errors).toEqual([]);
});

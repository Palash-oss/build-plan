import { expect, test } from "@playwright/test";

for (const scheme of ["light", "dark"] as const) {
  test(`stays light with the device in ${scheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto("/styleguide");
    const s = await page.evaluate(() => {
      const cs = (el: Element) => getComputedStyle(el);
      return {
        bg: cs(document.body).backgroundColor,
        ink: cs(document.body).color,
        card: cs(document.querySelector(".card")!).backgroundColor,
        input: cs(document.querySelector(".in")!).backgroundColor,
        scheme: cs(document.documentElement).colorScheme,
      };
    });
    expect(s).toEqual({
      bg: "rgb(255, 255, 255)",
      ink: "rgb(10, 11, 14)",
      card: "rgb(255, 255, 255)",
      input: "rgb(255, 255, 255)",
      scheme: "light only",
    });
  });
}

test("Unbounded for h1 and h2, Manrope for h3 and text, JetBrains Mono for numbers", async ({ page }) => {
  await page.goto("/styleguide");
  await page.evaluate(() => document.fonts.ready);
  const ff = (sel: string) =>
    page
      .locator(sel)
      .first()
      .evaluate((el) => getComputedStyle(el).fontFamily);
  expect(await ff("h1")).toMatch(/Unbounded/);
  expect(await ff("h2")).toMatch(/Unbounded/);
  expect(await ff("h3")).toMatch(/Manrope/);
  expect(await ff("p.ink2")).toMatch(/Manrope/);
  expect(await ff("[data-testid=num]")).toMatch(/JetBrains/);
  // The files themselves load (not a silent fallback), from our own server.
  const loaded = await page.evaluate(() =>
    [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family.replace(/"/g, "")),
  );
  expect(new Set(loaded)).toEqual(new Set(["Unbounded", "Manrope", "JetBrains Mono"]));
});

test("buttons are pill-shaped and the primary is accent blue", async ({ page }) => {
  await page.goto("/styleguide");
  const pri = page.locator("[data-testid=buttons] .btn.pri").first();
  await expect(pri).toHaveCSS("background-color", "rgb(31, 59, 232)");
  await expect(pri).toHaveCSS("border-radius", "999px");
  await expect(page.locator(".card").first()).toHaveCSS("border-radius", "14px");
});

test("segmented toggle selects one option", async ({ page }) => {
  await page.goto("/styleguide");
  const b = page.getByRole("group", { name: "Show" }).getByRole("button", { name: "On site" });
  await b.click();
  await expect(b).toHaveAttribute("aria-pressed", "true");
  await expect(b).toHaveCSS("background-color", "rgb(31, 59, 232)");
});

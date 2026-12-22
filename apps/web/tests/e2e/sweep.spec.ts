import { expect, test } from "@playwright/test";
import { VIEWS } from "@/lib/nav";

/** Every route, on each screen size, with the device in light and in dark mode, showing the server's data. */
const ROUTES = ["/", "/signin", ...VIEWS.map((v) => `/${v}`)];

for (const route of ROUTES) {
  const isView = VIEWS.some((v) => route === `/${v}`);
  test(`sweep ${route}: loads cleanly and stays light in both device modes`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme });
      // App screens are looked at once the flat has come from the server, not on the data they start with.
      const served = isView && page.waitForResponse((r) => /\/api\/flats\/[^/]+\/records$/.test(r.url()));
      const res = await page.goto(route);
      if (served) expect((await served).status()).toBe(200);
      expect(res?.status()).toBe(200);
      await expect(page.locator("h1")).toHaveCount(1);
      await expect(page.locator("h1")).not.toBeEmpty();
      const look = await page.evaluate(() => {
        const s = getComputedStyle(document.body);
        const root = document.documentElement;
        return {
          bg: s.backgroundColor,
          ink: s.color,
          scheme: getComputedStyle(root).colorScheme,
          wider: root.scrollWidth - root.clientWidth,
          // Content sticking out of its card, unless something scrolls or clips it on purpose.
          spills: [...document.querySelectorAll<HTMLElement>("#view .card")].flatMap((card) => {
            const edge = card.getBoundingClientRect().right + 1;
            const clipped = (e: Element | null): boolean =>
              !!e && e !== card && (getComputedStyle(e).overflowX !== "visible" || clipped(e.parentElement));
            return [...card.querySelectorAll("*")]
              .filter((e) => e.getBoundingClientRect().right > edge && !clipped(e.parentElement))
              .map((e) => `${e.tagName} ${e.textContent?.slice(0, 30)}`);
          }),
        };
      });
      expect(look, colorScheme).toMatchObject({ bg: "rgb(255, 255, 255)", ink: "rgb(10, 11, 14)" });
      expect(look.scheme).toMatch(/light/);
      expect(look.wider, "no sideways scroll").toBeLessThanOrEqual(0);
      expect(look.spills, "nothing sticks out of a card").toEqual([]);
    }
    // No screen is still the empty placeholder, and each one says what is sample data.
    if (isView) {
      await expect(page.locator("#view")).not.toContainText("This screen arrives in");
      await expect(page.locator("#view .sample").first()).toBeVisible();
    }
    expect(errors).toEqual([]);
  });
}

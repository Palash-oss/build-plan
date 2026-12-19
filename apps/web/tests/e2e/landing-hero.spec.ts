import { expect, test, type Page } from "@playwright/test";

const wipe = (page: Page) => page.locator("#nowl [data-wipe]");
const barLeft = (page: Page) =>
  wipe(page)
    .locator(".bar")
    .evaluate((el) => (el as HTMLElement).style.left);
const clip = (page: Page) =>
  wipe(page)
    .locator("img.raw")
    .evaluate((el) => (el as HTMLElement).style.clipPath);

test("hero shows the headline, both renders and the calls to action", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "See your flat before it exists. And every week while it’s built.",
  );
  await expect(page.getByAltText(/finished living and dining room/)).toBeVisible();
  await expect(page.getByAltText(/^Render of the same room as it stands on site in week 14/)).toBeVisible();
  await expect(page.locator("#nowl").getByRole("link", { name: "Open the demo" })).toHaveAttribute(
    "href",
    "/overview",
  );
  expect(await barLeft(page)).toBe("38%");
  expect(await clip(page)).toBe("inset(0px 62% 0px 0px)");
});

test("the on-site image is labelled with the week and as a render (never passed off as a photo)", async ({
  page,
}) => {
  await page.goto("/");
  const label = page.locator("#nowl .wlab.l");
  await expect(label).toHaveText("On site, week 14 · render");
  // Visible at every width (phones too), clear of the site nav and inside the window.
  await expect(label).toBeInViewport({ ratio: 1 });
  const [l, nav] = [(await label.boundingBox())!, (await page.locator(".lnav").boundingBox())!];
  expect(l.y).toBeGreaterThanOrEqual(nav.y + nav.height);
});

test("arrow keys move the wipe", async ({ page }) => {
  await page.goto("/");
  const range = page.getByRole("slider", { name: "Drag between the site today and the finished flat" });
  await range.focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowRight");
  expect(await barLeft(page)).toBe("43%");
  expect(await clip(page)).toBe("inset(0px 57% 0px 0px)");
  await page.keyboard.press("Home");
  expect(await barLeft(page)).toBe("0%");
});

test("dragging or tapping moves the wipe to the pointer", async ({ page, isMobile }) => {
  await page.goto("/");
  const box = (await wipe(page).boundingBox())!;
  const y = box.y + box.height * 0.4;
  if (isMobile) {
    await page.touchscreen.tap(box.x + box.width * 0.8, y);
  } else {
    await page.mouse.move(box.x + box.width * 0.38, y);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.8, y, { steps: 8 });
    await page.mouse.up();
  }
  const left = parseFloat(await barLeft(page));
  expect(left).toBeGreaterThan(75);
  expect(left).toBeLessThan(85);
});

test("site nav links go to the landing sections, sign-in and the demo", async ({ page, isMobile }) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Site" });
  await expect(nav.getByRole("link", { name: "Open the demo" })).toHaveAttribute("href", "/overview");
  await expect(nav.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/signin");
  // Hidden links aren't in the accessibility tree, so select by href.
  const tour = nav.locator('a[href="#tourl"]');
  await expect(tour).toHaveAttribute("href", "#tourl");
  // On phones the section links hide, as in the mockup.
  if (isMobile) await expect(tour).toBeHidden();
  else await expect(tour).toBeVisible();
});

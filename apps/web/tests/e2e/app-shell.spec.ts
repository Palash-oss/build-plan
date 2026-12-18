import { expect, test, type Page } from "@playwright/test";

const DEMO_OFF = `http://localhost:${process.env.DEMO_OFF_PORT ?? 3101}`;

const OWNER = [
  "Overview",
  "Design studio",
  "Virtual tour",
  "Decisions",
  "Schedule",
  "Payments",
  "Home loan",
  "Snag list",
  "Documents",
  "Signed records",
  "WhatsApp",
  "Material list",
  "Interiors",
  "Specifications",
  "New project",
];
const BUILDER = [
  "All flats",
  "This week",
  "Post from phone",
  "Design studio",
  "Raise a decision",
  "Demands",
  "Snag list",
  "Documents",
  "Signed records",
  "WhatsApp",
  "Material list",
  "New project",
];

const nav = (page: Page) => page.getByRole("navigation", { name: "App" });
const menu = (page: Page) => nav(page).getByRole("link");

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  return errors;
}

test("owner menu, with groups, and the sample project card", async ({ page, isMobile }) => {
  await page.goto("/overview");
  await expect(menu(page)).toHaveText(OWNER);
  await expect(nav(page).getByRole("link", { name: "Overview" })).toHaveAttribute("aria-current", "page");
  // Group labels show in the sidebar; the phone top bar drops them.
  const groups = nav(page).locator(".ngrp");
  await expect(groups).toHaveText(["Money", "Handover", "More"]);
  if (isMobile) await expect(groups.first()).toBeHidden();
  else await expect(groups.first()).toBeVisible();
  if (!isMobile) await expect(page.locator(".proj")).toContainText("Flat 1204, Tower B");
  await expect(page.locator("#view .sample")).toHaveText(/^Sample project/);
});

test("switching role changes the menu", async ({ page }) => {
  await page.goto("/overview");
  const role = page.getByLabel("Viewing as");
  await expect(role).toHaveValue("owner");

  // Overview is owner-only, so the builder lands on the first item of the site engineer's menu.
  await role.selectOption({ label: "Vikram, site engineer" });
  await expect(page).toHaveURL(/\/portfolio$/);
  await expect(menu(page)).toHaveText(BUILDER);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("All flats");

  // A page in both menus stays put.
  await nav(page).getByRole("link", { name: "Design studio" }).click();
  await expect(page).toHaveURL(/\/studio$/);
  await role.selectOption("owner");
  await expect(page).toHaveURL(/\/studio$/);
  await expect(menu(page)).toHaveText(OWNER);
});

test("the role is kept between visits, and a page from the other menu switches to it", async ({ page }) => {
  await page.goto("/overview");
  await page.getByLabel("Viewing as").selectOption("builder");
  await expect(page).toHaveURL(/\/portfolio$/);
  await page.reload();
  await expect(menu(page)).toHaveText(BUILDER);

  // Opening an owner-only page as the builder shows it as the owner, as the mockup does.
  await page.goto("/payments");
  await expect(menu(page)).toHaveText(OWNER);
  await expect(page.getByLabel("Viewing as")).toHaveValue("owner");
});

test("Back to home page goes to the landing page", async ({ page }) => {
  await page.goto("/decisions");
  const home = page.getByRole("link", { name: "Back to home page" });
  await expect(home).toBeVisible();
  await expect(home).toHaveCSS("background-color", "rgb(31, 59, 232)");
  await home.click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("See your flat before it exists");
});

for (const [who, items] of [
  ["owner", OWNER],
  ["builder", BUILDER],
] as const) {
  test(`every ${who} menu link loads with no console errors`, async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto(who === "owner" ? "/overview" : "/portfolio");
    for (const label of items) {
      await nav(page).getByRole("link", { name: label, exact: true }).click();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(label);
      await expect(nav(page).getByRole("link", { name: label, exact: true })).toHaveAttribute(
        "aria-current",
        "page",
      );
      await expect(menu(page)).toHaveText(items);
    }
    expect(errors).toEqual([]);
  });
}

test("bell opens an empty notifications panel and closes on a click outside", async ({ page }) => {
  await page.goto("/overview");
  const bell = page.getByRole("button", { name: "Notifications, 0 unread" });
  await bell.click();
  const panel = page.getByRole("dialog", { name: "Notifications" });
  await expect(panel).toContainText("Nothing yet.");
  await expect(panel).toContainText("Demo: nothing is actually sent.");
  await expect(panel.getByRole("checkbox", { name: "WhatsApp" })).toBeChecked();
  await expect(panel.getByRole("checkbox", { name: "Email" })).not.toBeChecked();
  await expect(bell).toHaveAttribute("aria-expanded", "true");
  // Click outside: near the bottom of the window, clear of the panel on both sizes.
  const vp = page.viewportSize()!;
  await page.mouse.click(vp.width / 2, vp.height - 20);
  await expect(panel).toBeHidden();
});

test("an unknown app page is a 404", async ({ page }) => {
  const res = await page.goto("/not-a-screen");
  expect(res?.status()).toBe(404);
});

test("with DEMO off the role switch is hidden", async ({ page }) => {
  await page.goto(`${DEMO_OFF}/overview`);
  await expect(menu(page)).toHaveText(OWNER);
  await expect(page.getByRole("link", { name: "Back to home page" })).toBeVisible();
  await expect(page.getByLabel("Viewing as")).toHaveCount(0);
  await expect(page.locator("#roleSel")).toHaveCount(0);
});

test("the role switch stays on screen in a short window, and the bell panel isn't clipped", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "desktop sidebar");
  await page.setViewportSize({ width: 1440, height: 700 });
  await page.goto("/overview");
  const role = page.getByLabel("Viewing as");
  await expect(role).toBeInViewport();
  await expect(page.getByRole("link", { name: "Back to home page" })).toBeInViewport();
  // The menu scrolls inside the sidebar to reach its last item.
  await nav(page).getByRole("link", { name: "New project" }).click();
  await expect(page).toHaveURL(/\/newproj$/);
  await page.getByRole("button", { name: /^Notifications/ }).click();
  const panel = page.getByRole("dialog", { name: "Notifications" });
  expect((await panel.boundingBox())!.width).toBeGreaterThan(300);
  await expect(panel.getByRole("checkbox", { name: "Email" })).toBeInViewport();
});

test("phone: the menu highlight sits on the current item only, which is scrolled into view", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "phone top bar");
  await page.goto("/specs");
  const cur = nav(page).getByRole("link", { name: "Specifications" });
  await expect(cur).toBeInViewport();
  const ind = nav(page).locator(".nind");
  await expect
    .poll(async () => {
      const [a, b] = [await ind.boundingBox(), await cur.boundingBox()];
      return a && b ? Math.round(Math.abs(a.x - b.x) + Math.abs(a.width - b.width)) : -1;
    })
    .toBeLessThanOrEqual(1);
});

test("the notifications panel opens fully on screen", async ({ page }) => {
  await page.goto("/overview");
  await page.getByRole("button", { name: /^Notifications/ }).click();
  const box = (await page.getByRole("dialog", { name: "Notifications" }).boundingBox())!;
  const vw = page.viewportSize()!.width;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(vw);
});

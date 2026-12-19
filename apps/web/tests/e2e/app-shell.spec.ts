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
/** A menu link by its label; its accessible name may end with a count badge ("Decisions 4"). */
const item = (page: Page, label: string) =>
  page.getByRole("navigation", { name: "App" }).getByRole("link", { name: new RegExp(`^${label}( \\d+)?$`) });
/** Menu labels, without their count badges. */
const menu = (page: Page) => nav(page).locator("a > span:first-child");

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
    // One test, a whole menu: ~16 navigations that each render on the server (the layout reads the
    // role cookie). That takes 1–2 s apiece when the full suite runs in parallel, past the 30 s default.
    test.setTimeout(90_000);
    const errors = watchErrors(page);
    await page.goto(who === "owner" ? "/overview" : "/portfolio");
    for (const label of items) {
      const href = (await item(page, label).getAttribute("href"))!;
      await item(page, label).click();
      await expect(page).toHaveURL(new RegExp(`${href}$`));
      await expect(item(page, label)).toHaveAttribute("aria-current", "page");
      // Built screens have their own headings ("Week 14: …"); empty ones are titled with the label.
      await expect(page.locator("#view h1")).toHaveCount(1);
      await expect(page.locator("#view h1")).not.toBeEmpty();
      await expect(menu(page)).toHaveText(items);
    }
    expect(errors).toEqual([]);
  });
}

const bellBtn = (page: Page) => page.getByRole("button", { name: /^Notifications, \d+ unread$/ });
const panel = (page: Page) => page.getByRole("dialog", { name: "Notifications" });

test("bell lists the owner's notifications with the unread count, and closes on a click outside", async ({
  page,
}) => {
  await page.goto("/overview");
  await expect(bellBtn(page)).toHaveAccessibleName("Notifications, 2 unread");
  await expect(page.locator("#bell .c")).toHaveText("2");
  await bellBtn(page).click();
  await expect(panel(page).locator("a.it")).toHaveCount(3);
  await expect(panel(page).locator("a.it.un")).toHaveCount(2);
  await expect(panel(page).locator("a.it").first()).toContainText("Vikram proposed version 3");
  await expect(panel(page)).toContainText("Demo: nothing is actually sent.");
  await expect(panel(page).getByRole("checkbox", { name: "WhatsApp" })).toBeChecked();
  await expect(panel(page).getByRole("checkbox", { name: "Email" })).not.toBeChecked();
  await expect(bellBtn(page)).toHaveAttribute("aria-expanded", "true");
  // Click outside: near the bottom of the window, clear of the panel on both sizes.
  const vp = page.viewportSize()!;
  await page.mouse.click(vp.width / 2, vp.height - 20);
  await expect(panel(page)).toBeHidden();
});

test("opening a notification goes to its screen and marks it read; mark all read clears the count", async ({
  page,
}) => {
  await page.goto("/overview");
  await bellBtn(page).click();
  await panel(page)
    .getByRole("link", { name: /Decision raised: add two power points/ })
    .click();
  await expect(page).toHaveURL(/\/decisions$/);
  await expect(panel(page)).toBeHidden();
  await expect(bellBtn(page)).toHaveAccessibleName("Notifications, 1 unread");
  await bellBtn(page).click();
  await panel(page).getByRole("button", { name: "Mark all read" }).click();
  await expect(bellBtn(page)).toHaveAccessibleName("Notifications, 0 unread");
  await expect(page.locator("#bell .c")).toHaveCount(0);
  await expect(panel(page).getByRole("button", { name: "Mark all read" })).toBeDisabled();
});

test("the site engineer sees their own notifications and channel choices", async ({ page }) => {
  await page.goto("/portfolio");
  await expect(bellBtn(page)).toHaveAccessibleName("Notifications, 1 unread");
  await bellBtn(page).click();
  await expect(panel(page).locator("a.it")).toHaveCount(2);
  await expect(panel(page).locator("a.it.un")).toContainText("S. Kale asked a question");
  await expect(panel(page).getByRole("checkbox", { name: "Email" })).toBeChecked();
});

test("menu badges count seed data: owner decisions and snags, builder snags", async ({ page }) => {
  await page.goto("/overview");
  const badge = (label: string) =>
    nav(page)
      .getByRole("link", { name: new RegExp(`^${label}`) })
      .locator(".n");
  await expect(badge("Decisions")).toHaveText("4");
  await expect(badge("Snag list")).toHaveText("1");
  await expect(badge("Payments")).toHaveCount(0);
  await page.getByLabel("Viewing as").selectOption("builder");
  await expect(page).toHaveURL(/\/portfolio$/);
  await expect(badge("Snag list")).toHaveText("2");
});

test("demo changes are kept in this tab: across pages and after a reload", async ({ page }) => {
  await page.goto("/overview");
  await bellBtn(page).click();
  await panel(page).getByRole("checkbox", { name: "Email" }).check();
  await panel(page).getByRole("button", { name: "Mark all read" }).click();
  await page.keyboard.press("Escape");
  await expect(panel(page)).toBeHidden();
  await item(page, "Payments").click();
  await expect(bellBtn(page)).toHaveAccessibleName("Notifications, 0 unread");
  await page.reload();
  await expect(bellBtn(page)).toHaveAccessibleName("Notifications, 0 unread");
  await bellBtn(page).click();
  await expect(panel(page).getByRole("checkbox", { name: "Email" })).toBeChecked();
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
  expect((await panel(page).boundingBox())!.width).toBeGreaterThan(300);
  await expect(panel(page).getByRole("checkbox", { name: "Email" })).toBeInViewport();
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

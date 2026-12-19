import { expect, test, type Page } from "@playwright/test";
import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";

const stage = (page: Page) => page.locator("#stage");
const total = (page: Page) => page.locator("#sTotal");
const opt = (page: Page, name: string) =>
  page.locator(".opts").getByRole("button", { name: new RegExp(`^${name}`) });
const tab = (page: Page, name: string) => page.getByRole("tab", { name, exact: true });
const versions = (page: Page) => page.locator(".vh button");

async function open(page: Page) {
  await page.goto("/studio");
  await expect(stage(page)).toHaveAttribute("data-ready", "", { timeout: 20_000 });
}
const shot = async (page: Page) => PNG.sync.read(await stage(page).screenshot());
const changed = (a: PNG, b: PNG) =>
  pixelmatch(a.data, b.data, null, a.width, a.height, { threshold: 0.1 }) / (a.width * a.height);

test("choosing an option repaints the view and changes the total", async ({ page }) => {
  await open(page);
  await expect(total(page)).toHaveText("+₹2,70,800");
  await page.waitForTimeout(500); // cross-fade
  const before = await shot(page);
  await tab(page, "Floor").click();
  await expect(page.locator(".dock > p")).toHaveText("Living and dining, 42.6 m²");
  await expect(opt(page, "Kota stone")).toContainText("−₹74,500");
  await opt(page, "Kota stone").click();
  await expect(opt(page, "Kota stone")).toHaveAttribute("aria-pressed", "true");
  await expect(total(page)).toHaveText("+₹1,66,500");
  await expect.poll(async () => changed(before, await shot(page)), { timeout: 10_000 }).toBeGreaterThan(0.05);
  // A choice that needs site work is flagged, and its costs now and later are listed once chosen.
  await tab(page, "Fridge").click();
  await expect(stage(page)).toHaveAttribute("data-view", "kitchen");
  await expect(opt(page, "Side-by-side").locator(".flag")).toHaveCount(1);
  await opt(page, "Side-by-side").click();
  await expect(page.locator(".warnl")).toContainText(
    "Side-by-side fridge needs a 0.9 m niche; the plan has 0.8 m. Widen it before plaster. ₹6,500 now, ₹22,000 later.",
  );
});

test("saving and sending a version notifies the other side, who sees it waiting", async ({ page }) => {
  await open(page);
  await tab(page, "Floor").click();
  await opt(page, "Kota stone").click();
  const draft = page.locator(".side2 .card", { has: page.getByRole("heading", { name: "Unsaved changes" }) });
  await expect(draft.locator(".chg")).toHaveText("FloorWalnut → Kota stone");
  await draft.getByRole("button", { name: "Save as version 4" }).click();
  await expect(draft.getByLabel("Note for Vikram")).toHaveValue("Floor: Kota stone.");
  await draft.getByRole("button", { name: "Save and send as version 4" }).click();
  await expect(page.locator(".toast")).toHaveText("Version 4 saved and sent to Vikram.");
  await expect(versions(page)).toHaveCount(4);
  await expect(versions(page).first()).toContainText("v4S. Kale, Today, ");
  await expect(page.getByRole("heading", { name: "Version 4" })).toBeVisible();

  await page.getByLabel("Viewing as").selectOption({ label: "Vikram, site engineer" });
  await page.getByRole("button", { name: /^Notifications, \d+ unread$/ }).click();
  await expect(page.getByRole("dialog", { name: "Notifications" }).locator("a.it").first()).toContainText(
    "S. Kale sent version 4 of the design: Floor: Kota stone.",
  );
  await page.keyboard.press("Escape");
  await page.goto("/studio");
  await expect(page.getByRole("heading", { name: "S. Kale sent version 4" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Accept version 4" })).toBeVisible();
});

test("compare shows a saved version against the draft", async ({ page }) => {
  await open(page);
  await versions(page).filter({ hasText: "v1" }).click();
  await expect(stage(page).locator(".clab")).toHaveText(["Version 1", "Your draft"]);
  await expect(stage(page).locator("canvas.cmp")).toHaveCount(1);
  const range = stage(page).getByRole("slider", { name: "Drag to compare version 1 with your draft" });
  await range.fill("80");
  await expect(stage(page).locator(".cbar")).toHaveAttribute("style", /left: 80%/);
  await expect(stage(page).locator("canvas.cmp")).toHaveAttribute(
    "style",
    /inset\(0px 20% 0px 0px\)|inset\(0 20% 0 0\)/,
  );
  await page.getByRole("button", { name: "Stop comparing" }).click();
  await expect(stage(page).locator(".clab")).toHaveCount(0);
});

test("accepting the site engineer's version adds its site work to Decisions", async ({ page }) => {
  await open(page);
  await expect(page.getByRole("heading", { name: "Vikram sent version 3" })).toBeVisible();
  await page.getByRole("button", { name: "Compare with v2" }).click();
  await expect(stage(page).locator(".clab").first()).toHaveText("Version 2");
  await page.getByRole("button", { name: "Accept version 3" }).click();
  await expect(page.locator(".toast")).toHaveText("Version 3 agreed. 4 site-work items added to Decisions.");
  await expect(versions(page).first().locator(".tag")).toHaveText("Agreed");
  await expect(page.getByRole("heading", { name: "Vikram sent version 3" })).toHaveCount(0);
  await expect(
    page
      .getByRole("navigation", { name: "App" })
      .getByRole("link", { name: /^Decisions/ })
      .locator(".n"),
  ).toHaveText("8");
});

import { expect, test, type Page } from "@playwright/test";

const cell = (page: Page, id: string) =>
  page.getByRole("button", { name: new RegExp(`^Flat ${id}( unsold)?$`) });
const lit = (page: Page) => page.locator(".heat .hc.on");
const kv = (page: Page, label: string) =>
  page.locator(".kv > div", { has: page.locator("small", { hasText: label }) }).locator("b");

test("KPIs, and a highlight changes which flats light up", async ({ page }) => {
  await page.goto("/portfolio");
  await expect(page.getByLabel("Viewing as")).toHaveValue("builder");
  await expect(kv(page, "Sold")).toHaveText("148");
  await expect(kv(page, "Decisions waiting")).toHaveText("196");
  await expect(kv(page, "Payments overdue")).toHaveText("15");
  await expect(kv(page, "Open snags")).toHaveText("152");
  await expect(page.locator(".heat .hr")).toHaveCount(16);
  await expect(lit(page)).toHaveCount(60);
  await page.getByRole("group", { name: "Highlight" }).getByRole("button", { name: "Overdue" }).click();
  const overdue = await lit(page).count();
  expect(overdue).toBeLessThan(60);
  await expect(page.locator(".bd > p.sm")).toHaveText(
    "Blue: flats with an overdue payment. Grey outline: unsold.",
  );
  await page.getByRole("group", { name: "Tower" }).getByRole("button", { name: "Tower A" }).click();
  await expect(page.locator(".heat .hr")).toHaveCount(12);
  await expect(page.getByRole("group", { name: "Tower A flats by floor" })).toBeVisible();
});

test("selecting a flat opens its panel", async ({ page }) => {
  await page.goto("/portfolio");
  const panel = page.locator("#flatPanel");
  await expect(panel.getByRole("heading")).toHaveText("Flat B 1204");
  await expect(panel).toContainText("BuyerS. Kale");
  await expect(panel).toContainText("Decisions waiting4");
  await expect(panel.getByRole("link", { name: "Open flat 1204" })).toHaveAttribute("href", "/site-week");
  await cell(page, "B-1202").click();
  await expect(cell(page, "B-1202")).toHaveAttribute("aria-pressed", "true");
  await expect(panel.getByRole("heading")).toHaveText("Flat B 1202");
  await expect(panel).toContainText("BuyerR. Iyer");
  await panel.getByRole("button", { name: "Remind R. Iyer" }).click();
  await expect(page.locator(".toast")).toHaveText("Reminder sent to flat B-1202 in the app and on WhatsApp.");
  await cell(page, "B-101").click();
  await expect(panel).toContainText(/No buyer yet\.|Buyer/);
});

test("a notice confirms how many buyers get it, and reaches the demo owner only when included", async ({
  page,
}) => {
  await page.goto("/portfolio");
  await page.getByRole("button", { name: "Send a notice" }).click();
  const dlg = page.getByRole("dialog", { name: "Send a notice" });
  await expect(dlg.getByRole("status")).toHaveText("60 buyers will get it.");
  await dlg.getByRole("combobox").selectOption({ label: "All buyers, all towers" });
  await expect(dlg.getByRole("status")).toHaveText("148 buyers will get it.");
  await dlg.getByRole("button", { name: "Send by app and WhatsApp" }).click();
  await expect(page.locator(".toast")).toHaveText("Sent to 148 buyers.");

  // Tower A doesn't include flat B-1204.
  await page.getByRole("group", { name: "Tower" }).getByRole("button", { name: "Tower A" }).click();
  await page.getByRole("button", { name: "Send a notice" }).click();
  await expect(dlg.getByRole("status")).toHaveText("38 buyers will get it.");
  await dlg.getByLabel("Message").fill("Lift testing in Tower A on Monday.");
  await dlg.getByRole("button", { name: "Send by app and WhatsApp" }).click();
  await expect(page.locator(".toast")).toHaveText("Sent to 38 buyers.");

  await page.getByLabel("Viewing as").selectOption("owner");
  await page.getByRole("button", { name: /^Notifications, 3 unread$/ }).click();
  const items = page.getByRole("dialog", { name: "Notifications" }).locator("a.it");
  await expect(items.first()).toContainText(
    "Notice from Orbit Developers: Water supply will be off on Sunday, 10 am to 2 pm, for the overhead tank connection.",
  );
  await expect(items.filter({ hasText: "Lift testing" })).toHaveCount(0);
});

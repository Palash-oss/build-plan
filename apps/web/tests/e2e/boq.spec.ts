import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

const total = (page: Page) => page.locator("tr.tot td").last();
const nav = (page: Page, name: RegExp) =>
  page.getByRole("navigation", { name: "App" }).getByRole("link", { name });

test("the material list follows the studio design: a changed choice changes it", async ({ page }) => {
  await page.goto("/boq");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Material list");
  await expect(page.locator("tbody tr")).toHaveCount(16);
  await expect(total(page)).toHaveText("₹5,76,880");
  const counter = page.locator("tbody tr", {
    has: page.getByRole("cell", { name: "Countertop", exact: true }),
  });
  await expect(counter).toContainText("Black granite2.2 m²₹5,200₹11,440");

  await page.getByRole("link", { name: "Change choices" }).click();
  await expect(page).toHaveURL(/\/studio$/);
  await page.getByRole("tab", { name: "Countertop", exact: true }).click();
  await page
    .locator(".opts")
    .getByRole("button", { name: /^Beige quartz/ })
    .click();

  await nav(page, /^Material list/).click();
  await expect(counter).toContainText("Beige quartz2.2 m²₹14,000₹30,800");
  await expect(total(page)).toHaveText("₹5,96,240");
});

test("Download CSV saves the list with its total", async ({ page }) => {
  await page.goto("/boq");
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download CSV" }).click(),
  ]);
  expect(file.suggestedFilename()).toBe("flat-1204-material-list.csv");
  const csv = readFileSync((await file.path())!, "utf8");
  const lines = csv.replace(/^\uFEFF/, "").split("\r\n");
  expect(lines[0]).toBe("Item,Specification,Quantity,Unit,Rate,Amount");
  expect(lines).toHaveLength(17);
  expect(lines.at(-1)).toBe('"Total","","","","",576880');
  await expect(page.locator(".toast")).toHaveText("Material list downloaded.");
});

test("sharing tells the other side", async ({ page }) => {
  await page.goto("/boq");
  await page.getByRole("button", { name: "Send to the site team" }).click();
  await expect(page.locator(".toast")).toHaveText("Shared. They’ll confirm quantities before ordering.");
  await page.getByLabel("Viewing as").selectOption("builder");
  await expect(page.getByRole("button", { name: "Send to the contractor" })).toBeVisible();
  await page.getByRole("button", { name: /^Notifications, \d+ unread$/ }).click();
  await expect(page.getByText("Material list for flat 1204 shared: 15 items.")).toBeVisible();
});

test("interiors: partner studios in a fixed order, estimates from the design, no ratings", async ({
  page,
}) => {
  await page.goto("/interiors");
  const cards = page.locator(".icard");
  await expect(cards.locator("h3")).toHaveText([
    "Grain and Grid Interiors",
    "Northlight Modular",
    "Casa Baner Studio",
  ]);
  await expect(cards.locator(".tag")).toHaveText(["Sample partner", "Sample partner", "Sample partner"]);
  // Material list ₹5,76,880 + ₹4,80,000, rounded to ₹10,000.
  await expect(cards.first().locator("b.num")).toHaveText("₹10.6 L");
  await expect(page.locator(".sample")).toContainText("it never changes the order they’re shown in");
  await expect(page.getByText(/rating|review|★/i)).toHaveCount(0);
  await cards.nth(1).getByRole("button", { name: "Ask for a detailed quote" }).click();
  await expect(page.locator(".toast")).toHaveText(
    "Northlight Modular will call you within a day with a detailed quote.",
  );
  await expect(cards.nth(1).getByRole("button", { name: "Quote requested" })).toBeDisabled();
});

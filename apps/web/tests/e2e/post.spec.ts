import { expect, test, type Page } from "@playwright/test";

const phone = (page: Page) => page.locator(".phone");
const photo = (name: string) => ({
  name,
  mimeType: "image/png",
  buffer: Buffer.from("89504e470d0a1a0a", "hex"),
});
const role = (page: Page) => page.getByLabel("Viewing as");

test("posting to the whole floor reaches every buyer on it, stamped on site", async ({ page }) => {
  await page.goto("/post");
  await expect(role(page)).toHaveValue("builder");
  await expect(phone(page).locator(".pbar2 span").first()).toHaveText(/^\d\d:\d\d$/);
  await phone(page).getByLabel("Flat").selectOption({ label: "Tower B, floor 12, all 4 flats" });
  await phone(page)
    .getByLabel("Take or add photos")
    .setInputFiles([photo("a.png"), photo("b.png")]);
  await expect(phone(page).locator(".thumbs2 img")).toHaveCount(2);
  await expect(phone(page).locator(".stamp b")).toHaveText("Stamped on site");
  await expect(phone(page).locator(".stamp span")).toHaveText(
    /^16 Dec, \d\d:\d\d · location matches Skyline Residences, Baner Try off site$/,
  );
  await phone(page).getByRole("button", { name: "Post update" }).click();
  await expect(page.locator(".toast")).toHaveText("Posted to every buyer selected.");
  const reach = page.locator("#reach");
  await expect(reach.getByRole("heading")).toHaveText("Last update reached 4 buyers");
  await expect(reach.locator("li")).toHaveText([
    "Flat 1201A. Joshi",
    "Flat 1202R. Iyer",
    "Flat 1203P. Shah",
    "Flat 1204S. Kale",
  ]);
  await expect(phone(page).locator(".thumbs2 img")).toHaveCount(0);

  // The owner gets it on Overview, stamped.
  await role(page).selectOption("owner");
  await page
    .getByRole("navigation", { name: "App" })
    .getByRole("link", { name: /^Overview/ })
    .click();
  const upd = page.locator(".upd").first();
  await expect(upd).toContainText("Conduits for the second TV-wall socket are in.");
  await expect(upd).toContainText("2 site photos");
  await expect(upd).toContainText("✓ Taken on site");
});

test("common areas reach every buyer in the tower", async ({ page }) => {
  await page.goto("/post");
  await phone(page).getByLabel("Flat").selectOption({ label: "Tower B, all floors (common areas)" });
  await phone(page).getByRole("button", { name: "Post update" }).click();
  await expect(page.locator("#reach").getByRole("heading")).toHaveText(/^Last update reached \d+ buyers$/);
  await expect(page.locator("#reach")).toContainText("Every buyer in Tower B");
});

test("with no signal, updates queue on the phone and send when it returns", async ({ page }) => {
  await page.goto("/post");
  await phone(page).getByLabel("Simulate no signal on site").check();
  await expect(phone(page).locator(".pbar2")).toContainText("No signal");
  const save = phone(page).getByRole("button", { name: "Save on phone" });
  await save.click();
  await expect(page.locator(".toast")).toHaveText("Saved on the phone. It sends when there’s signal.");
  await phone(page).getByLabel("Note for the owner").fill("Second update while offline.");
  await save.click();
  await expect(phone(page).getByRole("status").filter({ hasText: "saved" })).toHaveText(
    "2 updates saved on the phone. Sends when signal returns.",
  );
  await expect(page.locator("#reach")).toHaveCount(0);

  await phone(page).getByLabel("Simulate no signal on site").uncheck();
  await expect(page.locator(".toast")).toHaveText("Signal back. 2 saved updates sent.");
  await expect(phone(page).getByRole("status").filter({ hasText: "saved" })).toHaveCount(0);
  await expect(page.locator("#reach").getByRole("heading")).toHaveText("Last update reached 1 buyer");

  await role(page).selectOption("owner");
  await page.getByRole("button", { name: /^Notifications, 4 unread$/ }).click();
  await expect(page.getByRole("dialog", { name: "Notifications" }).locator("a.it").nth(0)).toContainText(
    "Week 14 site update: Electrical and plumbing, 35% with no photos.",
  );
  await page.keyboard.press("Escape");
  await page
    .getByRole("navigation", { name: "App" })
    .getByRole("link", { name: /^Overview/ })
    .click();
  await expect(page.locator(".upd").first()).toContainText("Second update while offline.");
});

test("photos taken away from the site are marked not verified", async ({ page }) => {
  await page.goto("/post");
  await phone(page).getByRole("button", { name: "Try off site" }).click();
  await expect(phone(page).locator(".stamp")).toHaveClass(/bad/);
  await expect(phone(page).locator(".stamp b")).toHaveText("Not verified");
  await expect(phone(page).locator(".stamp span")).toContainText(
    "location doesn’t match Skyline Residences, Baner",
  );
  await phone(page).getByRole("button", { name: "Post update" }).click();
  await role(page).selectOption("owner");
  await page
    .getByRole("navigation", { name: "App" })
    .getByRole("link", { name: /^Overview/ })
    .click();
  const upd = page.locator(".upd").first();
  await expect(upd.locator(".tag.warn")).toHaveText("Not verified");
  await expect(upd).not.toContainText("Taken on site");
});

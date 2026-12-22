import { expect, test, type Page } from "@playwright/test";

const kv = (page: Page, label: string) =>
  page.locator(".kv > div", { has: page.locator("small", { hasText: label }) }).locator("b");
const row = (page: Page, id: number) => page.locator(`#sn-${id}`);
const asRole = async (page: Page, role: "owner" | "builder") => {
  await page.getByLabel("Viewing as").selectOption(role);
  await expect(page.getByLabel("Viewing as")).toHaveValue(role);
};

test("owner reports by tapping the cutaway → builder assigns → marks fixed → owner closes", async ({
  page,
}) => {
  await page.goto("/snags");
  await expect(page.getByLabel("Viewing as")).toHaveValue("owner");
  await expect(kv(page, "Open")).toHaveText("1");
  await expect(kv(page, "Handover ready")).toHaveText("25%");

  await page.getByRole("button", { name: "Report a snag" }).click();
  await expect(page.locator("#snMap")).toHaveClass(/adding/);
  const box = (await page.locator("#snMap img").boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.64, box.y + box.height * 0.6);
  const form = page.getByRole("dialog", { name: "Report a snag" });
  // The spot tapped picks the nearest room.
  await expect(form.getByLabel("Room")).toHaveValue("kitchen");
  await form.getByRole("button", { name: "Report" }).click();
  await expect(page.locator(".toast")).toHaveText("Say what’s wrong.");
  await form.getByLabel("What’s wrong").fill("Tile cracked by the door");
  await form.getByLabel("How serious").selectOption("Major");
  await form.getByRole("button", { name: "Report" }).click();
  await expect(page.locator(".toast")).toHaveText("Reported. The site team has been notified.");
  await expect(row(page, 5)).toHaveClass(/sel/);
  await expect(row(page, 5)).toContainText("Kitchen, reported 16 Dec");
  await expect(row(page, 5)).toContainText("Major");
  await expect(page.getByRole("button", { name: /^Snag 5: Tile cracked by the door, Open$/ })).toBeVisible();
  await expect(kv(page, "Open")).toHaveText("2");
  // The owner can't assign their own snag.
  await expect(row(page, 5).getByRole("button")).toHaveCount(0);

  await asRole(page, "builder");
  await expect(page).toHaveURL(/\/snags$/);
  await expect(page.getByRole("button", { name: "Report a snag" })).toHaveCount(0);
  await row(page, 5).getByRole("button", { name: "Assign and start" }).click();
  const assign = page.getByRole("dialog", { name: "Assign snag" });
  await assign.getByLabel("Who fixes it").fill("Ravi, tiler");
  await assign.getByRole("button", { name: "Start fixing" }).click();
  await expect(row(page, 5)).toContainText("Being fixed");
  await expect(row(page, 5)).toContainText("Ravi, tiler, due 22 Dec");

  await row(page, 5).getByRole("button", { name: "Mark fixed" }).click();
  await page
    .getByRole("dialog", { name: "Mark fixed" })
    .getByRole("button", { name: "Send to owner to check" })
    .click();
  await expect(row(page, 5)).toContainText("Fixed, check it");
  // Role gate: the builder has no close button, on this snag or any other.
  await expect(page.getByRole("button", { name: "Confirm it’s fixed" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Still not right" })).toHaveCount(0);

  await asRole(page, "owner");
  await row(page, 5).getByRole("button", { name: "Confirm it’s fixed" }).click();
  await expect(page.locator(".toast")).toHaveText("Closed. Thanks for checking.");
  await expect(row(page, 5)).toContainText("Closed");
  await expect(kv(page, "Handover ready")).toHaveText("40%");
});

test("owner sends a fixed snag back; the builder sees why and assigns it again", async ({ page }) => {
  await page.goto("/snags");
  await row(page, 3).getByRole("button", { name: "Still not right" }).click();
  await page.getByRole("dialog", { name: "Reopen snag" }).getByRole("button", { name: "Send back" }).click();
  await expect(page.locator(".toast")).toHaveText("Sent back to the site team.");
  await expect(row(page, 3)).toContainText("Open");
  await expect(row(page, 3)).toContainText("Sent back: Still a hairline gap at the corner.");
  await expect(row(page, 3)).not.toContainText("Fix:");
  await asRole(page, "builder");
  await expect(row(page, 3).getByRole("button", { name: "Assign and start" })).toBeVisible();
});

test("filters, and a pin selects its snag", async ({ page }) => {
  await page.goto("/snags");
  const show = page.getByRole("group", { name: "Show" });
  await show.getByRole("button", { name: "Closed" }).click();
  await expect(page.locator(".snrow")).toHaveCount(1);
  await expect(row(page, 4)).toBeVisible();
  // A pin for a snag the filter hides switches the list back to All.
  await page.getByRole("button", { name: /^Snag 1: / }).click();
  await expect(show.getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "true");
  await expect(row(page, 1)).toHaveClass(/sel/);
  await show.getByRole("button", { name: "To check" }).click();
  await expect(page.locator(".snrow")).toHaveCount(1);
  await expect(row(page, 3)).toBeVisible();
});

test("without tapping: the room can be picked from the form", async ({ page }) => {
  await page.goto("/snags");
  await page.getByRole("button", { name: "Report a snag" }).click();
  await page.getByRole("button", { name: "Or pick the room" }).click();
  const form = page.getByRole("dialog", { name: "Report a snag" });
  await form.getByLabel("Room").selectOption({ label: "Bedroom 2" });
  await form.getByLabel("What’s wrong").fill("Switch plate loose");
  await form.getByRole("button", { name: "Report" }).click();
  await expect(row(page, 5)).toContainText("Bedroom 2, reported 16 Dec");
  await form.waitFor({ state: "detached" });
  await expect(page.getByRole("button", { name: "Report a snag" })).toBeVisible();
});

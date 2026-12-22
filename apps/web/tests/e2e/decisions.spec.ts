import { expect, test, type Page } from "@playwright/test";

const row = (page: Page, title: string) =>
  page.locator(".dec", { has: page.getByRole("heading", { name: title }) });
const waiting = (page: Page) =>
  page.locator(".card", { has: page.getByRole("heading", { name: "Waiting for you" }) });
const decided = (page: Page) =>
  page.locator(".card", { has: page.getByRole("heading", { name: "Decided" }) });
const badge = (page: Page) =>
  page
    .getByRole("navigation", { name: "App" })
    .getByRole("link", { name: /^Decisions/ })
    .locator(".n");

test("lists what's waiting with cost now and later, and what's been decided", async ({ page }) => {
  await page.goto("/decisions");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Decisions");
  await expect(page.locator(".ph p")).toHaveText(
    "Deciding the 4 open items now costs ₹48,800 less than deciding after their dates.",
  );
  await expect(waiting(page).locator(".dec")).toHaveCount(4);
  await expect(waiting(page).locator(".hd .tag")).toHaveText("4");
  await expect(decided(page).locator(".dec")).toHaveCount(2);
  const tv = row(page, "Add two power points on the TV wall");
  await expect(tv.locator(".cost")).toContainText("₹2,400");
  await expect(tv.locator(".cost .later")).toHaveText("₹9,500");
  await expect(tv.locator(".tag.warn")).toHaveText("Monday, 21 Dec");
  await expect(tv.getByRole("link", { name: "See in 3D" })).toHaveAttribute("href", "/tour?room=living");
  await expect(
    row(page, "Move the hob 30 cm to the left").getByRole("button", { name: "Approve, no cost" }),
  ).toBeVisible();
  // Decided items offer no actions.
  await expect(decided(page).getByRole("button")).toHaveCount(0);
});

test("approving goes through the sign step: wrong code refused, demo code signs it", async ({ page }) => {
  await page.goto("/decisions");
  await row(page, "Add two power points on the TV wall")
    .getByRole("button", { name: "Approve ₹2,400" })
    .click();
  const dlg = page.getByRole("dialog", { name: "Approve and sign" });
  await expect(dlg.locator(".sbox")).toContainText("Cost now₹2,400");
  await expect(dlg.locator(".sbox")).toContainText("Cost if decided later₹9,500");
  await expect(dlg.locator(".sbox")).toContainText("Signed byS. Kale");
  await expect(dlg.getByLabel(/Code sent to/)).toBeFocused();
  await dlg.getByLabel(/Code sent to/).fill("111111");
  await dlg.getByRole("button", { name: "Approve and sign" }).click();
  await expect(dlg.getByRole("alert")).toHaveText(/doesn’t match/);
  await dlg.getByRole("button", { name: "Fill it in" }).click();
  await dlg.getByRole("button", { name: "Approve and sign" }).click();
  await expect(dlg).toBeHidden();
  await expect(page.getByRole("status")).toContainText("Approved and signed.");
  await expect(decided(page).locator(".dec")).toHaveCount(3);
  await expect(row(page, "Add two power points on the TV wall").locator(".tag.ok")).toHaveText("Approved");
  await expect(row(page, "Add two power points on the TV wall")).toContainText("Approved by you, 16 Dec");
  await expect(badge(page)).toHaveText("3");
  await expect(page.locator(".ph p")).toContainText("3 open items now costs ₹41,700 less");

  // The site engineer is told, with a link to the signed records.
  await page.getByLabel("Viewing as").selectOption("builder");
  await page.getByRole("button", { name: "Notifications, 2 unread" }).click();
  await expect(page.getByRole("dialog", { name: "Notifications" }).locator("a.it").first()).toContainText(
    "S. Kale approved “Add two power points on the TV wall”. Signed with a demo code.",
  );
});

test("cancelling the sign step changes nothing", async ({ page }) => {
  await page.goto("/decisions");
  await row(page, "Move the AC point to the east wall").getByRole("button", { name: "Decline" }).click();
  const dlg = page.getByRole("dialog", { name: "Decline and sign" });
  await expect(dlg.locator(".sbox")).not.toContainText("Cost if decided later");
  await dlg.getByRole("button", { name: "Cancel" }).click();
  await expect(dlg).toBeHidden();
  await expect(waiting(page).locator(".dec")).toHaveCount(4);
  await row(page, "Move the AC point to the east wall").getByRole("button", { name: "Decline" }).click();
  await page.keyboard.press("Escape");
  await expect(waiting(page).locator(".dec")).toHaveCount(4);
  await expect(badge(page)).toHaveText("4");
});

test("declining with the code moves it to decided as declined", async ({ page }) => {
  await page.goto("/decisions");
  await row(page, "Move the AC point to the east wall").getByRole("button", { name: "Decline" }).click();
  const dlg = page.getByRole("dialog", { name: "Decline and sign" });
  await dlg.getByLabel(/Code sent to/).fill("482913");
  await dlg.getByLabel(/Code sent to/).press("Enter");
  await expect(dlg).toBeHidden();
  await expect(page.getByRole("status")).toContainText("Declined.");
  await expect(row(page, "Move the AC point to the east wall").locator(".tag.neg")).toHaveText("Declined");
});

test("asking a question shows it on the decision and tells whoever raised it", async ({ page }) => {
  await page.goto("/decisions");
  const hob = row(page, "Move the hob 30 cm to the left");
  await hob.getByRole("button", { name: "Ask a question" }).click();
  await hob.getByRole("button", { name: "Send question" }).click();
  await expect(page.getByRole("status")).toContainText("Write your question first.");
  await hob.getByLabel("Your question").fill("Will the chimney still fit?");
  await hob.getByRole("button", { name: "Send question" }).click();
  await expect(page.getByRole("status")).toContainText("Question sent to Ananya Rao.");
  await expect(hob).toContainText("Your question: Will the chimney still fit?");
});

test("role gate: decisions are the owner's; the site engineer opening them is shown as the owner", async ({
  page,
}) => {
  await page.goto("/portfolio");
  await page.getByLabel("Viewing as").selectOption("builder");
  await page.goto("/decisions");
  await expect(page.getByLabel("Viewing as")).toHaveValue("owner");
  await expect(waiting(page).getByRole("button", { name: /^Approve/ })).toHaveCount(4);
});

import { expect, test, type Page } from "@playwright/test";

const rows = (page: Page) => page.locator(".rrec");
const checkBtn = (page: Page) => page.getByRole("button", { name: "Check the records" });

test("lists signed records newest first, with who, how, when, amount and fingerprint", async ({ page }) => {
  await page.goto("/records");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Signed records");
  await expect(rows(page)).toHaveCount(5);
  const first = rows(page).first();
  await expect(first.locator(".rn")).toHaveText("5");
  await expect(first.locator("b")).toHaveText("Released: blockwork instalment, 5%");
  await expect(first.locator(".sm")).toHaveText("S. Kale · OTP to +91 98200 •••45 · 12 Dec 2026, 16:05");
  await expect(first.locator(".r .num")).toHaveText("₹7.4 L");
  await expect(first.locator("code")).toHaveText("79b1ca2547…");
  await expect(first.locator("code")).toHaveAttribute("title", "Record fingerprint");
  const oldest = rows(page).last();
  await expect(oldest.locator(".sm")).toContainText("Aadhaar e-sign");
  await expect(oldest.locator(".r .num")).toHaveText("₹148 L");
  await expect(rows(page).nth(2).locator(".r .num")).toHaveText("₹86,000");
  await expect(page.locator(".sample")).toHaveCount(1);
});

test("checking an untouched chain reports every record intact", async ({ page }) => {
  await page.goto("/records");
  await checkBtn(page).click();
  await expect(page.locator(".okbar")).toHaveText(/^All 5 records are intact\. Checked \d\d:\d\d\.$/);
  await expect(page.locator(".okbar")).not.toHaveClass(/bad/);
  await expect(page.locator(".toast")).toHaveText("All records intact.");
});

test("a record signed in Decisions is added, sealed and still checks intact", async ({ page }) => {
  await page.goto("/decisions");
  await page.getByRole("button", { name: "Approve ₹2,400" }).click();
  const dlg = page.getByRole("dialog", { name: "Approve and sign" });
  await dlg.getByRole("button", { name: "Fill it in" }).click();
  await dlg.getByRole("button", { name: "Approve and sign" }).click();
  await expect(dlg).toBeHidden();
  await page
    .getByRole("navigation", { name: "App" })
    .getByRole("link", { name: /^Signed records/ })
    .click();
  await expect(rows(page)).toHaveCount(6);
  const top = rows(page).first();
  await expect(top.locator(".rn")).toHaveText("6");
  await expect(top.locator("b")).toHaveText("Approved: Add two power points on the TV wall");
  await expect(top.locator(".sm")).toHaveText(
    /^S\. Kale · OTP to \+91 98200 •••45 · 16 Dec 2026, \d\d:\d\d$/,
  );
  await expect(top.locator(".r .num")).toHaveText("₹2,400");
  await expect(top.locator("code")).toHaveText(/^[0-9a-f]{10}…$/);
  await checkBtn(page).click();
  await expect(page.locator(".okbar")).toContainText("All 6 records are intact.");
});

test("a record changed after signing is caught at that record", async ({ page }) => {
  await page.goto("/records");
  await checkBtn(page).click(); // the store saves this tab's state once it's loaded
  await expect(page.locator(".okbar")).toBeVisible();
  // Change record 2 the way someone with access to the stored data might: a lower amount.
  await page.evaluate(() => {
    const s = JSON.parse(sessionStorage.getItem("lh-demo-v1")!);
    s.records[1].amount = 1800000;
    sessionStorage.setItem("lh-demo-v1", JSON.stringify(s));
  });
  await page.reload();
  await expect(rows(page).nth(3).locator(".r .num")).toHaveText("₹18,000");
  await checkBtn(page).click();
  await expect(page.locator(".okbar.bad")).toHaveText(
    "Record 2, “Approved: teak main door instead of the flush door”, has been changed, or the record before it was removed. Contact support.",
  );
  await expect(page.locator(".toast")).toHaveText("A record was changed.");
});

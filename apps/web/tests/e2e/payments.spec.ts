import { expect, test, type Page } from "@playwright/test";
import { initialState, reduce } from "@/lib/demo/state";

const rowOf = (page: Page, stage: string) =>
  page.locator("tbody tr", { has: page.getByRole("cell", { name: stage, exact: true }) });
const kv = (page: Page, label: string) =>
  page.locator(".kv > div", { has: page.locator("small", { hasText: label }) }).locator("b");
const nav = (page: Page, name: RegExp) =>
  page.getByRole("navigation", { name: "App" }).getByRole("link", { name });

/**
 * Start the tab with the plaster demand raised, made by the store's own reducer. The developer's
 * Demands form arrives in ticket #28; until then this is how a demand gets into the demo.
 */
async function withDemand(page: Page) {
  const s = reduce(initialState(), { type: "demand", photos: 3, time: "10:00", id: "p1" });
  await page.addInitScript((json) => {
    if (!sessionStorage.getItem("lh-demo-v1")) sessionStorage.setItem("lh-demo-v1", json);
  }, JSON.stringify(s));
}

test("payments: the construction-linked plan with each instalment's share, amount and status", async ({
  page,
}) => {
  await page.goto("/payments");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Payments");
  await expect(page.locator(".ph p")).toHaveText(
    "Construction-linked plan, ₹148 L in 10 instalments. Each is due only after the stage is complete and shown to you.",
  );
  await expect(kv(page, "Paid")).toHaveText("₹81.4 L");
  await expect(kv(page, "Remaining")).toHaveText("₹66.6 L");
  await expect(kv(page, "Approved changes")).toHaveText("₹38,000");
  await expect(page.locator("tbody tr")).toHaveCount(10);
  await expect(rowOf(page, "Slab of floor 12")).toContainText("15%₹22.2 LPaid 24 Nov");
  await expect(rowOf(page, "Plaster").locator(".tag.warn")).toHaveText("Next");
  await expect(rowOf(page, "Possession")).toContainText("Later");
  await expect(page.locator(".empty")).toHaveText(
    "No demand is waiting. The next one comes when plaster is complete.",
  );
});

test("a raised demand shows its photo proof; releasing it with the demo code marks it paid", async ({
  page,
}) => {
  await withDemand(page);
  await page.goto("/payments");
  await expect(rowOf(page, "Plaster").locator(".tag")).toHaveText("Demand raised");
  const demand = page.locator(".dec", { has: page.getByRole("heading", { name: "Plaster instalment, 5%" }) });
  await expect(demand.locator(".cost")).toContainText("Instalment₹7.4 L");
  await expect(demand.locator(".cost")).toContainText("3 site photos");
  await demand.getByRole("button", { name: "Release ₹7.4 L" }).click();
  const dlg = page.getByRole("dialog", { name: "Release and sign" });
  await dlg.getByLabel(/Code sent to/).fill("000000");
  await dlg.getByRole("button", { name: "Release and sign" }).click();
  await expect(dlg.getByRole("alert")).toBeVisible();
  await dlg.getByRole("button", { name: "Fill it in" }).click();
  await dlg.getByRole("button", { name: "Release and sign" }).click();
  await expect(dlg).toBeHidden();
  await expect(rowOf(page, "Plaster").locator(".tag.ok")).toHaveText("Paid 16 Dec");
  await expect(rowOf(page, "Flooring").locator(".tag.warn")).toHaveText("Next");
  await expect(kv(page, "Paid")).toHaveText("₹88.8 L");
  await expect(page.locator(".empty")).toContainText("when flooring is complete");
  // The release is a signed record.
  await nav(page, /^Signed records/).click();
  await expect(page.locator(".rrec").first().locator("b")).toHaveText("Released: Plaster instalment, 5%");
});

test("home loan: own money first, then the bank, stage by stage", async ({ page }) => {
  await page.goto("/loan");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Home loan");
  await expect(kv(page, "Loan sanctioned")).toHaveText("₹110 L");
  await expect(kv(page, "Your contribution")).toHaveText("₹38 L");
  await expect(kv(page, "Bank has paid")).toHaveText("₹43.4 L");
  await expect(kv(page, "Still to come from the bank")).toHaveText("₹66.6 L");
  await expect(rowOf(page, "On booking")).toContainText("₹14.8 L–Paid 12 Sep");
  await expect(rowOf(page, "Plinth")).toContainText("₹8.4 L₹13.8 L");
  await expect(rowOf(page, "Plaster")).toContainText("–₹7.4 LNext");
});

test("the bank letter opens as a printable page and can be sent", async ({ page }) => {
  await page.addInitScript(() => {
    window.print = () => {
      (window as unknown as { printed: number }).printed = 1;
    };
  });
  await page.goto("/loan");
  await page.getByRole("button", { name: "Prepare the letter for plaster" }).click();
  const dlg = page.getByRole("dialog", { name: "Bank demand letter" });
  const doc = dlg.locator(".docpg");
  await expect(doc).toContainText(
    "Request for disbursement: Plaster stage, Skyline Residences Tower B, flat 1204",
  );
  await expect(doc).toContainText(
    "5% of the agreement value, ₹7.4 L, is now due, of which ₹7.4 L is payable from the sanctioned loan.",
  );
  await expect(doc).toContainText("16 Dec 2026");
  // The photos are renders, and say so.
  await expect(doc.getByRole("img")).toHaveCount(3);
  await expect(doc.getByRole("img").first()).toHaveAttribute("alt", "Render standing in for a site photo");
  await expect(doc).toContainText("these are renders");

  await dlg.getByRole("button", { name: "Print or save as PDF" }).click();
  expect(await page.evaluate(() => (window as unknown as { printed?: number }).printed)).toBe(1);
  // Print view: only the letter is printed.
  await page.emulateMedia({ media: "print" });
  // (The dialog around it is hidden in print, so it's found by class here, not by role.)
  await expect(page.locator(".mbox .docpg")).toBeVisible();
  await expect(page.locator(".mbox .docpg")).toHaveCSS("position", "fixed");
  await expect(page.locator(".side")).toHaveCSS("visibility", "hidden");
  await expect(page.locator(".mbox .row .btn.pri")).toHaveCSS("visibility", "hidden");
  await page.emulateMedia({ media: "screen" });

  await dlg.getByRole("button", { name: "Send to the bank" }).click();
  await expect(dlg).toBeHidden();
  await expect(page.locator(".toast")).toHaveText("Sent to the bank. You’ll be told when it pays.");
  await expect(rowOf(page, "Plaster").locator(".tag")).toHaveText("Letter sent to bank");
  await expect(page.getByRole("button", { name: /^Notifications, 3 unread$/ })).toBeVisible();
});

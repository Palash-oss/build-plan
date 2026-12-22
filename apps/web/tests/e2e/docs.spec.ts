import { expect, test, type Page } from "@playwright/test";
import { initialState, reduce } from "@/lib/demo/state";

const group = (page: Page, name: string) =>
  page.locator(".dgrp", { has: page.getByRole("heading", { name, exact: true }) });
const nav = (page: Page, name: RegExp) =>
  page.getByRole("navigation", { name: "App" }).getByRole("link", { name });
const asRole = async (page: Page, role: "owner" | "builder") => {
  await page.getByLabel("Viewing as").selectOption(role);
  await expect(page.getByLabel("Viewing as")).toHaveValue(role);
};

test("documents are grouped, and search filters them", async ({ page }) => {
  await page.goto("/docs");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Documents");
  for (const g of ["Legal", "Approvals", "Loan", "Handover", "Receipts", "Design", "Signed records"])
    await expect(group(page, g)).toBeVisible();
  await expect(group(page, "Legal").locator(".drow").first()).toContainText(
    "Agreement for saleSigned 3 Oct 2026",
  );
  await expect(group(page, "Legal").locator(".tag.ok").first()).toHaveText("Signed");
  // Tags are hidden on phones (as in the mockup), so check they are there rather than shown.
  await expect(group(page, "Approvals").locator(".tag.warn")).toHaveText(["Not yet issued"]);

  const search = page.getByRole("searchbox", { name: "Search documents" });
  await search.fill("rera");
  await expect(page.locator(".drow")).toHaveCount(1);
  await expect(page.locator(".drow b")).toHaveText("RERA registration, Skyline Residences Tower B");
  await expect(page.getByRole("status").filter({ hasText: "document" })).toHaveText("1 document");
  await search.fill("receipt");
  await expect(page.locator(".dgrp h4")).toHaveText(["Receipts"]);
  await search.fill("nothing like this");
  await expect(page.locator(".empty")).toHaveText("No document matches.");
  await search.fill("");
  await page.getByRole("button", { name: "View: Agreement for sale", exact: true }).click();
  const dlg = page.getByRole("dialog", { name: "Agreement for sale" });
  await expect(dlg).toContainText("Allottee: S. Kale.");
  await expect(dlg.locator(".sig")).toHaveText("Signed electronically. Record kept in Signed records.");
  await dlg.getByRole("button", { name: "Done" }).click();
  await expect(dlg).toBeHidden();
});

test("releasing an instalment in Payments files its receipt and signed record in Documents", async ({
  page,
}) => {
  const s = reduce(initialState(), { type: "demand", photos: 3, time: "10:00", id: "p1" });
  await page.addInitScript((json) => {
    if (!sessionStorage.getItem("lh-demo-v1")) sessionStorage.setItem("lh-demo-v1", json);
  }, JSON.stringify(s));
  await page.goto("/docs");
  await expect(page.getByText("Receipt: Plaster")).toHaveCount(0);

  await nav(page, /^Payments/).click();
  await page.getByRole("button", { name: "Release ₹7.4 L" }).click();
  const dlg = page.getByRole("dialog", { name: "Release and sign" });
  await dlg.getByRole("button", { name: "Fill it in" }).click();
  await dlg.getByRole("button", { name: "Release and sign" }).click();
  await expect(dlg).toBeHidden();

  await nav(page, /^Documents/).click();
  const receipt = group(page, "Receipts").locator(".drow", { hasText: "Receipt: Plaster" });
  await expect(receipt).toContainText("₹7.4 L, paid 16 Dec");
  await expect(group(page, "Signed records")).toContainText("Released: Plaster instalment, 5%");
});

test("an upload is listed for both sides and tells the other side", async ({ page }) => {
  await page.goto("/docs");
  await page.locator('input[type="file"]').setInputFiles({
    name: "Bank NOC.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.alloc(40 * 1024),
  });
  await expect(page.locator(".toast")).toHaveText("Uploaded. Both sides can see it.");
  await expect(group(page, "Uploaded by you")).toContainText("Bank NOC.pdf16 Dec, 40 KB");

  await asRole(page, "builder");
  await nav(page, /^Documents/).click();
  await expect(group(page, "Uploaded by S. Kale")).toContainText("Bank NOC.pdf");
  await page.getByRole("button", { name: /Notifications/ }).click();
  await expect(page.getByText("S. Kale added 1 document to flat 1204.")).toBeVisible();
});

test("WhatsApp: each role sees its own messages; switching alerts off empties the chat", async ({ page }) => {
  await page.goto("/messages");
  const chat = page.getByRole("log", { name: /^Messages from / });
  await expect(page.locator(".ph p")).toHaveText(
    "Most buyers never open email. Every decision, update and demand also arrives on WhatsApp, with a link back here.",
  );
  const owner = await chat.locator(".wab p").allTextContents();
  expect(owner.length).toBeGreaterThan(0);
  await expect(chat.locator(".wab").first().getByRole("link")).toHaveAttribute("href", /^\/[a-z-]+$/);
  await expect(page.getByText(/nothing is signed from a chat/)).toBeVisible();

  await asRole(page, "builder");
  await expect(page).toHaveURL(/\/messages$/);
  await expect(page.locator(".ph p")).toHaveText(
    "Owners’ questions, approvals and snags arrive on WhatsApp too.",
  );
  const builder = await chat.locator(".wab p").allTextContents();
  expect(builder.length).toBeGreaterThan(0);
  expect(builder).not.toEqual(owner);

  const opt = page.getByRole("checkbox", { name: "Send me WhatsApp alerts" });
  await expect(opt).toBeChecked();
  await opt.uncheck();
  await expect(chat).toContainText("WhatsApp alerts are off.");
  await expect(chat.locator(".wab")).toHaveCount(0);
});

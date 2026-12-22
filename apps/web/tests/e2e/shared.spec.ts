import { expect, test, type Browser, type Page } from "@playwright/test";
import { photo } from "../support/photos";

/** Two people on two devices, in the same demo copy: nothing is shared between them but the server. */
async function twoPeople(browser: Browser, page: Page) {
  const signIn = async (p: Page, data: { role: string; copy?: string }) => {
    const res = await p.context().request.post("/api/demo/session", { data });
    expect(res.status()).toBe(200);
    return ((await res.json()) as { copy: string }).copy;
  };
  const copy = await signIn(page, { role: "engineer" });
  const { viewport, isMobile, hasTouch } = test.info().project.use;
  const other = await browser.newContext({ viewport, isMobile, hasTouch });
  const owner = await other.newPage();
  await signIn(owner, { role: "owner", copy });
  return { engineer: page, owner, done: () => other.close() };
}
const sign = async (page: Page, name: string) => {
  const dlg = page.getByRole("dialog", { name });
  await dlg.getByRole("button", { name: "Fill it in" }).click();
  await dlg.getByRole("button", { name }).click();
  await expect(dlg).toBeHidden();
};
const TITLE = "Add a USB socket by the bed in bedroom 3";

test("a decision raised on one device is approved on another, and the first sees the answer", async ({
  browser,
  page,
}) => {
  const { engineer, owner, done } = await twoPeople(browser, page);
  await engineer.goto("/site-req");
  const form = engineer.locator("form.card");
  await form.getByLabel("What needs deciding").fill(TITLE);
  await form.getByLabel("Cost now (₹)").fill("900");
  await form.getByLabel("Cost later (₹)").fill("4200");
  await form.getByLabel("Decide by").fill("Before plaster, 11 Jan");
  await form.getByRole("button", { name: "Send to owner" }).click();
  await expect(engineer.locator(".toast")).toHaveText("Sent to the owner.");

  await owner.goto("/decisions");
  const row = owner.locator(".dec", { has: owner.getByRole("heading", { name: TITLE }) });
  await expect(row.locator(".cost .later")).toHaveText("₹4,200");
  await row.getByRole("button", { name: "Approve ₹900" }).click();
  await sign(owner, "Approve and sign");
  await expect(row.locator(".tag.ok")).toHaveText("Approved");

  // Coming back to the page is enough; no reload.
  await engineer.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(engineer.locator(".card .dec", { hasText: TITLE })).toContainText("Approved");
  await engineer.getByRole("button", { name: "Notifications, 2 unread" }).click();
  await expect(engineer.getByRole("dialog", { name: "Notifications" }).locator("a.it").first()).toContainText(
    `S. Kale approved “${TITLE}”`,
  );
  await done();
});

test("a demand raised with photos on one device is seen, with the photos, and released on another", async ({
  browser,
  page,
}) => {
  const { engineer, owner, done } = await twoPeople(browser, page);
  await engineer.goto("/site-pay");
  const form = engineer.locator("form.card");
  await form.getByLabel("Proof photos").setInputFiles([photo("a.png"), photo("b.png")]);
  await form.getByLabel("Plaster is complete on flat 1204").check();
  await form.getByRole("button", { name: "Raise demand" }).click();
  await expect(engineer.locator(".toast")).toHaveText("Demand raised. The owner has been notified.");

  await owner.goto("/payments");
  const demand = owner.locator(".dec", { hasText: "Plaster instalment, 5%" });
  await expect(demand.getByRole("img")).toHaveCount(2);
  for (const img of await demand.getByRole("img").all())
    await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(8);
  await demand.getByRole("button", { name: "Release ₹7.4 L" }).click();
  await sign(owner, "Release and sign");

  await engineer.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(engineer.locator("tbody tr", { hasText: "Plaster" }).locator(".tag")).toContainText("Paid");
  await done();
});

test("another visitor's copy never shows any of it", async ({ browser, page }) => {
  const { engineer, done } = await twoPeople(browser, page);
  const flats = (await (await engineer.context().request.get("/api/flats")).json()) as {
    flats: { id: string }[];
  };
  const visitor = await browser.newContext();
  expect((await visitor.request.post("/api/demo/session", { data: { role: "owner" } })).status()).toBe(200);
  const res = await visitor.request.get(`/api/flats/${flats.flats[0]!.id}`);
  expect(res.status()).toBe(404);
  await visitor.close();
  await done();
});

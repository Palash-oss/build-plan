import { expect, test, type Page } from "@playwright/test";

const card = (page: Page, title: string) =>
  page.locator(".card", { has: page.getByRole("heading", { name: title, exact: true }) });

test("headline figures come from the sample project", async ({ page }) => {
  await page.goto("/overview");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Week 14: electrical and plumbing");
  await expect(page.locator(".ph p")).toHaveText("Plaster starts 11 Jan. Possession planned for June 2027.");
  const kv = page.locator(".kv > div");
  await expect(kv.nth(0)).toContainText("Build progress37%Week 14 of 38");
  await expect(kv.nth(1)).toContainText("Paid₹81.4 Lof ₹148 L, 55%");
  await expect(kv.nth(2)).toContainText("Waiting for you4₹48,800 less if decided now");
  await expect(kv.nth(3)).toContainText("Next instalment₹7.4 LPlaster, after site photos");
});

test("possession tracker shows promised and forecast dates and how late", async ({ page }) => {
  await page.goto("/overview");
  const p = card(page, "Possession");
  await expect(p.locator(".tag.warn")).toHaveText("2 weeks late");
  await expect(p).toContainText("Promised30 Jun 2027");
  await expect(p).toContainText("Forecast14 Jul 2027");
  await expect(p.getByRole("link", { name: "See the registration and agreement" })).toHaveAttribute(
    "href",
    "/docs",
  );
});

test("links go to the tour, schedule and decisions", async ({ page }) => {
  await page.goto("/overview");
  await expect(page.locator(".ph").getByRole("link", { name: "Open the virtual tour" })).toHaveAttribute(
    "href",
    "/tour",
  );
  await expect(card(page, "Schedule").getByRole("link", { name: "Full schedule" })).toHaveAttribute(
    "href",
    "/schedule",
  );
  await expect(
    card(page, "Waiting for your decision").getByRole("link", { name: "All decisions" }),
  ).toHaveAttribute("href", "/decisions");
});

test("the first three waiting decisions can be approved from here", async ({ page }) => {
  await page.goto("/overview");
  const c = card(page, "Waiting for your decision");
  await expect(c.locator(".dec")).toHaveCount(3);
  // Short rows: no reason or extra actions.
  await expect(c.getByRole("button", { name: "Ask a question" })).toHaveCount(0);
  await c.getByRole("button", { name: "Approve, no cost" }).click();
  const dlg = page.getByRole("dialog", { name: "Approve and sign" });
  await dlg.getByRole("button", { name: "Fill it in" }).click();
  await dlg.getByRole("button", { name: "Approve and sign" }).click();
  await expect(page.locator(".kv > div").nth(2)).toContainText("Waiting for you3₹34,800 less if decided now");
  await expect(c.locator(".dec")).toHaveCount(3);
  await expect(c).not.toContainText("Move the hob 30 cm to the left");
});

test("on-site views are labelled with the week and as renders", async ({ page }) => {
  await page.goto("/overview");
  const doll = page.locator("#doll");
  await expect(doll.locator(".pin")).toHaveCount(6);
  await expect(doll.locator("button.pin")).toHaveCount(6);
  await expect(doll.locator(".rlab")).toHaveCount(0);
  await doll.getByRole("button", { name: "On site, week 14" }).click();
  await expect(doll.locator("img[data-dimg]")).toHaveAttribute(
    "alt",
    /^Render of your flat as it stands on site in week 14/,
  );
  await expect(doll.locator(".rlab")).toHaveText("On site, week 14 · render");

  const week = card(page, "This week on site");
  await expect(week.locator(".rlab")).toHaveText("On site, week 14 · render");
  await expect(
    week.getByAltText(/^Render of the living room as it stands on site in week 14/),
  ).toBeAttached();
  await expect(week.locator(".upd")).toContainText("Week 14");
  await expect(week.locator(".upd")).toContainText("Electrical and plumbing, 20%");
  await expect(week.locator(".upd")).toContainText("2 site photos");
  await expect(week.locator(".upd .tag.ok")).toHaveText("✓ Taken on site");
});

test("a dollhouse room opens the tour there", async ({ page, isMobile }) => {
  await page.goto("/overview");
  const doll = page.locator("#doll");
  if (isMobile) await doll.locator(".dchips").getByRole("link", { name: "Main bathroom" }).click();
  else await doll.getByRole("button", { name: "Open Main bathroom in the virtual tour" }).click();
  await expect(page).toHaveURL(/\/tour\?room=mbath$/);
});

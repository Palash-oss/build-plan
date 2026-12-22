import { expect, test, type Page } from "@playwright/test";

const role = (page: Page) => page.getByLabel("Viewing as");
const menuLink = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "App" }).getByRole("link", { name: new RegExp(`^${name}`) });
const bell = (page: Page) => page.getByRole("button", { name: /^Notifications, \d+ unread$/ });
const photo = (name: string) => ({
  name,
  mimeType: "image/png",
  buffer: Buffer.from("89504e470d0a1a0a", "hex"),
});

test("journey: the engineer raises a decision; the owner sees it in Decisions and the bell", async ({
  page,
}) => {
  await page.goto("/site-req");
  await expect(role(page)).toHaveValue("builder");
  const form = page.locator("form.card");
  await form.getByLabel("What needs deciding").fill("Add a USB socket by the bed in bedroom 3");
  await form.getByLabel("Cost now (₹)").fill("900");
  await form.getByLabel("Cost later (₹)").fill("4,200");
  await form.getByLabel("Decide by").fill("Before plaster, 11 Jan");
  await form.getByLabel("Room").selectOption({ label: "Bedroom 3" });
  await form.getByRole("button", { name: "Send to owner" }).click();
  await expect(page.locator(".toast")).toHaveText("Sent to the owner.");
  await expect(page.locator(".card .dec").first()).toContainText(
    "Add a USB socket by the bed in bedroom 3Waiting",
  );

  await role(page).selectOption("owner");
  await expect(bell(page)).toHaveAccessibleName("Notifications, 3 unread");
  await bell(page).click();
  const first = page.getByRole("dialog", { name: "Notifications" }).locator("a.it").first();
  await expect(first).toContainText(
    "Decision raised: Add a USB socket by the bed in bedroom 3. Decide by 11 Jan.",
  );
  await first.click();
  await expect(page).toHaveURL(/\/decisions$/);
  const row = page.locator(".dec", {
    has: page.getByRole("heading", { name: "Add a USB socket by the bed in bedroom 3" }),
  });
  await expect(row).toContainText("Vikram, site engineer, Bedroom 3");
  await expect(row.locator(".cost")).toContainText("₹900");
  await expect(row.locator(".cost .later")).toHaveText("₹4,200");
  await expect(row.getByRole("button", { name: "Approve ₹900" })).toBeVisible();
  await expect(menuLink(page, "Decisions").locator(".n")).toHaveText("5");
});

test("a decision needs both costs and a lock date ahead of today on the build", async ({ page }) => {
  await page.goto("/site-req");
  const form = page.locator("form.card");
  await form.getByLabel("Cost now (₹)").fill("");
  await form.getByLabel("Cost later (₹)").fill("a lot");
  await form.getByLabel("Decide by").fill("Before blockwork, 12 Dec");
  await form.getByRole("button", { name: "Send to owner" }).click();
  await expect(form.getByRole("alert")).toHaveText([
    "Give the cost now in rupees (0 if there's none).",
    "Give the cost later in rupees.",
    "That date has passed on the build. Give a date after 16 Dec.",
  ]);
  await form.getByLabel("Decide by").fill("whenever");
  await form.getByLabel("Cost now (₹)").fill("0");
  await form.getByLabel("Cost later (₹)").fill("3000");
  await form.getByRole("button", { name: "Send to owner" }).click();
  await expect(form.getByRole("alert")).toHaveText(
    "Give the lock date, for example “Before plaster, 11 Jan”.",
  );
  await expect(page.locator(".toast")).toBeHidden();
});

test("journey: the engineer raises the demand with photos; the owner sees it in Payments", async ({
  page,
}) => {
  await page.goto("/site-pay");
  const form = page.locator("form.card");
  await expect(form.getByRole("heading")).toHaveText("Raise ₹7.4 L for plaster");
  await form.getByRole("button", { name: "Raise demand" }).click();
  await expect(form.getByRole("alert")).toHaveText("Add at least one photo of the finished stage.");
  await form.getByLabel("Plaster is complete on flat 1204").check();
  await form.getByRole("button", { name: "Raise demand" }).click();
  await expect(form.getByRole("alert")).toHaveText("Add at least one photo of the finished stage.");
  await form.getByLabel("Plaster is complete on flat 1204").uncheck();
  await form.getByLabel("Proof photos").setInputFiles([photo("a.png"), photo("b.png")]);
  await form.getByRole("button", { name: "Raise demand" }).click();
  await expect(form.getByRole("alert")).toHaveText("Confirm the stage is complete first.");
  await form.getByLabel("Plaster is complete on flat 1204").check();
  await form.getByRole("button", { name: "Raise demand" }).click();
  await expect(page.locator(".toast")).toHaveText("Demand raised. The owner has been notified.");
  await expect(page.locator("tbody tr", { hasText: "Plaster" }).locator(".tag")).toHaveText("Raised");
  await expect(page.locator(".empty")).toHaveText("The last demand is with the owner.");

  await role(page).selectOption("owner");
  await menuLink(page, "Payments").click();
  await expect(page.locator("tbody tr", { hasText: "Plaster" }).locator(".tag")).toHaveText("Demand raised");
  const demand = page.locator(".dec", { has: page.getByRole("heading", { name: "Plaster instalment, 5%" }) });
  await expect(demand.locator(".cost")).toContainText("2 site photos");
  await expect(demand.getByRole("button", { name: "Release ₹7.4 L" })).toBeVisible();
  await bell(page).click();
  await expect(page.getByRole("dialog", { name: "Notifications" }).locator("a.it").first()).toContainText(
    "Orbit Developers raised the plaster instalment, ₹7.4 L, with 2 site photos.",
  );
});

test("posting this week's update reaches the owner's Overview", async ({ page }) => {
  await page.goto("/site-week");
  const form = page.locator("form.card");
  await form.getByRole("slider").fill("55");
  await expect(form).toContainText("Progress: 55%");
  await form.getByLabel("What happened").fill("Wall chases closed in both bedrooms.");
  await form.getByLabel("Site photos").setInputFiles([photo("a.png")]);
  await form.getByRole("button", { name: "Post update" }).click();
  await expect(page.locator(".toast")).toHaveText("Update posted. The owner can see it now.");
  await expect(page.locator(".upd").first()).toContainText("Wall chases closed in both bedrooms.");

  await role(page).selectOption("owner");
  await menuLink(page, "Overview").click();
  await expect(page.locator(".upd").first()).toContainText("Wall chases closed in both bedrooms.");
  await expect(page.locator(".upd").first()).toContainText("Electrical and plumbing, 55%");
  await expect(page.locator(".upd").first()).toContainText("1 site photo");
});

test("role gate: the owner isn't offered the site engineer's actions", async ({ page }) => {
  // On the owner's screens there's nothing to post, raise or demand.
  for (const v of ["/overview", "/decisions", "/payments"]) {
    await page.goto(v);
    await expect(role(page)).toHaveValue("owner");
    await expect(
      page.getByRole("button", { name: /^(Post update|Send to owner|Raise demand)$/ }),
    ).toHaveCount(0);
  }
  // Opening a site engineer's screen switches to that role; the owner's menu and actions go with it.
  await page.goto("/site-req");
  await expect(role(page)).toHaveValue("builder");
  await expect(menuLink(page, "Decisions")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Approve/ })).toHaveCount(0);
});

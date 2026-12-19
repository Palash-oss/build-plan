import { expect, test } from "@playwright/test";
import { LOCKS, STAGES } from "@/lib/demo/seed";
import { wk } from "@/lib/demo/timeline";

test("schedule: stages over 38 weeks, the one in progress, and what locks when, from the seed", async ({
  page,
}) => {
  await page.goto("/schedule");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Schedule");
  await expect(page.locator(".ph p")).toHaveText(
    "38 weeks from structure to possession. Choices lock as the build passes them.",
  );
  const items = page.locator(".tl li");
  await expect(items).toHaveCount(STAGES.length);
  for (const [i, s] of STAGES.entries()) {
    const li = items.nth(i);
    await expect(li.locator("h4")).toHaveText(s.name);
    await expect(li.locator("span.d")).toHaveText(wk(s.from));
    await expect(li.locator(".num")).toHaveText(s.to > s.from ? `Wk ${s.from}–${s.to}` : `Wk ${s.from}`);
    if (LOCKS[i]) await expect(li.locator("p")).toHaveText(LOCKS[i]);
    else await expect(li.locator("p")).toHaveCount(0);
  }
  await expect(page.locator(".tl li.c h4")).toHaveText("Electrical and plumbing");
  await expect(page.locator(".tl li.c .tag")).toHaveText("In progress");
  await expect(page.locator(".tl li.d")).toHaveCount(2);
  // The lock that's next for the owner: plaster starts week 18.
  await expect(items.nth(3)).toContainText("Plaster");
  await expect(items.nth(3)).toContainText("Socket, switch and pipe positions lock");
  await expect(page.locator(".upd")).toHaveCount(3);
});

test("specifications: each room's spec, See in 3D opens the tour there", async ({ page }) => {
  await page.goto("/specs");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Specifications");
  const kitchen = page.locator(".card", { has: page.getByRole("heading", { name: "Kitchen" }) });
  await expect(kitchen.locator("tr").first()).toHaveText(/^Walls/);
  await expect(kitchen).toContainText("Engineered stone, 20 mm");
  await kitchen.getByRole("link", { name: "See in 3D" }).click();
  await expect(page).toHaveURL(/\/tour\?room=kitchen$/);
});

test("Ask for a change sends a request to the builder", async ({ page }) => {
  await page.goto("/specs");
  const bath = page.locator(".card", { has: page.getByRole("heading", { name: "Main bathroom" }) });
  await bath.getByRole("button", { name: "Ask for a change" }).click();
  await expect(page.locator(".toast")).toHaveText(
    "Change request for the main bathroom sent to Vikram, your site engineer. You’ll get the cost now and later.",
  );
  // The site engineer sees it in their bell.
  await page.getByLabel("Viewing as").selectOption({ label: "Vikram, site engineer" });
  await page.getByRole("button", { name: /^Notifications, \d+ unread$/ }).click();
  const first = page.getByRole("dialog", { name: "Notifications" }).locator("a.it").first();
  await expect(first).toContainText("S. Kale asked for a change to the main bathroom specification.");
  await expect(first).toHaveAttribute("href", "/site-req");
});

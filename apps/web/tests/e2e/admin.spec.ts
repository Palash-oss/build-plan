import { expect, test, type Page } from "@playwright/test";
import { renderOne } from "../support/worker";

const open = async (page: Page) => {
  await page.goto("/admin");
  await page.getByRole("button", { name: "Open as the developer’s admin" }).click();
  await expect(page.getByRole("group", { name: "Layouts" })).toBeVisible();
};

test("renders: the admin starts them, a worker hands them in, and the images appear", async ({ page }) => {
  test.setTimeout(60_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await open(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Layouts and renders");
  await expect(page.getByRole("button", { name: "3 BHK" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("No images yet.")).toBeVisible();
  await page.getByRole("button", { name: "Start the renders" }).click();
  await expect(page.locator(".toast")).toHaveText("Renders queued.");
  await expect(page.locator(".jobs li")).toHaveCount(17);
  await expect(page.locator(".jobs li").first()).toContainText("Cutaway finishedWaiting");

  // The page looks again by itself while there is something to wait for.
  const image = page.getByRole("img", { name: "Cutaway, finished" });
  await expect(async () => {
    await renderOne(page.context().request);
    await expect(image).toBeVisible({ timeout: 100 });
  }).toPass({ timeout: 40_000, intervals: [200] });
  await expect.poll(() => image.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(8);
  await expect(page.locator("figcaption").first()).toHaveText("Cutaway finished · render");
  await expect(page.locator(".jobs li").first().locator(".tag")).toHaveText("Done");
  await expect(page.locator(".sample")).toHaveText(
    "Sample layouts. Every image here is a render, not a photo.",
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});

test("a failed render says why and can be tried again", async ({ page }) => {
  await page.route(/\/api\/layouts\/[^/]+$/, async (route) => {
    const res = await route.fetch();
    const body = (await res.json()) as { jobs: object[] };
    body.jobs = [
      {
        id: "j1",
        kind: "pano",
        room: "living",
        state: "site",
        status: "failed",
        tries: 3,
        error: "Out of memory",
      },
    ];
    await route.fulfill({ response: res, json: body });
  });
  await open(page);
  const row = page.locator(".jobs li");
  await expect(row).toContainText("360° view of Living and dining on site");
  await expect(row.locator(".err")).toHaveText("Out of memory");
  await expect(row.locator(".tag.neg")).toHaveText("Failed");
  const asked = page.waitForRequest(
    (r) => r.method() === "POST" && r.url().endsWith("/render-jobs/j1/retry"),
  );
  await row.getByRole("button", { name: "Try again" }).click();
  await asked;
});

test("the owner is not let in, and going back to the app works as before", async ({ page }) => {
  await page.goto("/overview");
  await expect(page.getByRole("button", { name: /^Notifications, 2 unread$/ })).toBeVisible();
  await page.goto("/admin");
  await expect(page.getByText("Only the developer’s admin can open this page.")).toBeVisible();
  await page.getByRole("button", { name: "Open as the developer’s admin" }).click();
  await expect(page.getByRole("group", { name: "Layouts" })).toBeVisible();
  await page.goto("/decisions");
  await page.getByRole("button", { name: "Approve ₹2,400" }).click();
  const dlg = page.getByRole("dialog", { name: "Approve and sign" });
  await dlg.getByRole("button", { name: "Fill it in" }).click();
  await dlg.getByRole("button", { name: "Approve and sign" }).click();
  await expect(dlg).toBeHidden();
});

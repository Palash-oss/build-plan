import { expect, test } from "@playwright/test";

test("home page loads with the app name and no console errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(page).toHaveTitle("Live home");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("See your flat before it exists");
  expect(errors).toEqual([]);
});

test("stays light when the device is in dark mode", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).toBe("rgb(255, 255, 255)");
  await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute("content", "light");
});

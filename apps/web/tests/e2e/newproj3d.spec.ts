import { expect, test, type Page } from "@playwright/test";

// WebGL renders in software in headless Chrome: run these one at a time per project.
test.describe.configure({ mode: "serial" });

const model = (page: Page) => page.locator("#p3d");

test("a room clicked in the 3D model is selected in the plan", async ({ page }) => {
  await page.goto("/newproj");
  await expect(model(page)).toHaveAttribute("data-gl", "on", { timeout: 30_000 });
  await expect(page.locator(".rr.on")).toHaveCount(0);
  const canvas = model(page).locator("canvas");
  await canvas.scrollIntoViewIfNeeded();
  const box = (await canvas.boundingBox())!;
  await canvas.click({ position: { x: box.width / 2, y: box.height / 2 } });
  await expect(page.locator(".rr.on")).toHaveCount(1);
  await expect(page.locator("#ped .dims")).toHaveCount(1);
});

test("Walk it freely in 3D, from the tour,  opens the flat at eye height, in a named room", async ({
  page,
}) => {
  await page.goto("/tour");
  await page.getByRole("link", { name: "Walk it freely in 3D" }).click();
  await expect(page).toHaveURL(/\/newproj\?walk=1$/);
  await expect(model(page)).toHaveAttribute("data-gl", "on", { timeout: 30_000 });
  await expect(model(page).getByRole("button", { name: "Walk inside" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator(".rr")).toHaveCount(11);
  await expect(model(page).locator(".p3room")).toHaveText(/\w+/, { timeout: 20_000 });
});

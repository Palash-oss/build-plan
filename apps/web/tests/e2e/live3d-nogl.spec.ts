import { expect, test } from "@playwright/test";

// A browser with WebGL switched off gets a plain message instead of the 3D model.
test.use({ launchOptions: { args: ["--disable-webgl", "--disable-3d-apis"] } });

test("without WebGL the live 3D section says so, and the page still works", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  const box = page.locator("#hp3d");
  await box.scrollIntoViewIfNeeded();
  await expect(box.getByText("3D needs WebGL, which is off in this browser.")).toBeVisible();
  await expect(box.locator("canvas")).toHaveCount(0);
  await page.getByRole("button", { name: "Office" }).click();
  await expect(page.locator("#live3d [data-rotw]")).toHaveText("office");
  expect(errors).toEqual([]);
});

import { expect, test } from "@playwright/test";

// A browser with WebGL off gets the still render of each room, and the controls still work.
test.use({ launchOptions: { args: ["--disable-webgl", "--disable-3d-apis"] } });

test("without WebGL the tour shows the still renders, and rooms and views still switch", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/tour?room=master");
  const tour = page.locator("#tour");
  await expect(tour.locator(".tnote")).toHaveText(
    "The 3D tour needs WebGL, which is off in this browser. This is the still render of the room.",
  );
  await expect(tour.locator("canvas")).toHaveCount(0);
  const img = tour.getByRole("img", { name: /^Still render of the Main bedroom/ });
  await expect(img).toHaveAttribute("src", "/img/pano_master_finished.webp");
  await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);

  await tour.getByRole("button", { name: "On site, week 14" }).click();
  await expect(tour.getByRole("img", { name: /^Still render of the Main bedroom/ })).toHaveAttribute(
    "src",
    "/img/pano_master_today.webp",
  );
  await expect(tour.locator(".rlab")).toHaveText("On site, week 14 · render");

  await tour.getByRole("group", { name: "Rooms" }).getByRole("button", { name: "Kitchen" }).click();
  await expect(tour.locator(".troom b")).toHaveText("Kitchen");
  await expect(tour.locator(".troom .num")).toHaveText("12.3 m²");
  await expect(page).toHaveURL(/\/tour\?room=kitchen$/);
  await expect(tour.getByRole("img", { name: /^Still render of the Kitchen/ })).toHaveAttribute(
    "src",
    "/img/pano_kitchen_today.webp",
  );

  // A room with no on-site view says so and can't switch to it.
  await tour.getByRole("group", { name: "Rooms" }).getByRole("button", { name: "Main bathroom" }).click();
  await expect(tour.getByRole("button", { name: "On site, week 14" })).toBeDisabled();
  await expect(tour.locator(".rlab")).toHaveText("No on-site view of this room yet");
  await expect(tour.getByRole("button", { name: "Finished" })).toHaveClass("on");
  await expect(tour.getByRole("img", { name: /^Still render of the Main bathroom/ })).toHaveAttribute(
    "src",
    "/img/pano_mbath_finished.webp",
  );
  expect(errors).toEqual([]);
});

test("an unknown ?room opens the living room", async ({ page }) => {
  await page.goto("/tour?room=garage");
  await expect(page.locator("#tour .troom b")).toHaveText("Living and dining");
  await expect(page.locator("#tour .rlab")).toBeHidden();
});

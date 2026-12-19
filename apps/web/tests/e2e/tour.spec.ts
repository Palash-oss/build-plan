import { expect, test, type Page } from "@playwright/test";
import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";

// WebGL renders in software in headless Chrome: run these one at a time per project.
test.describe.configure({ mode: "serial" });

const tour = (page: Page) => page.locator("#tour");

async function open(page: Page, room?: string) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(room ? `/tour?room=${room}` : "/tour");
  await expect(tour(page).locator("canvas")).toHaveCount(1, { timeout: 20_000 });
  return errors;
}
const shown = (page: Page, v: string) =>
  expect(tour(page)).toHaveAttribute("data-shown", v, { timeout: 20_000 });
const canvasShot = async (page: Page) => PNG.sync.read(await tour(page).locator("canvas").screenshot());

test("?room opens the tour in that room", async ({ page }) => {
  const errors = await open(page, "kitchen");
  await expect(tour(page).locator(".troom b")).toHaveText("Kitchen");
  await shown(page, "kitchen_finished");
  await expect(
    tour(page).getByRole("group", { name: "Rooms" }).getByRole("button", { name: "Kitchen" }),
  ).toHaveClass("on");
  expect(errors).toEqual([]);
});

test("a hotspot walks to the room it links to", async ({ page }) => {
  const errors = await open(page);
  await shown(page, "living_finished");
  const hs = tour(page).locator("button.hs:visible").first();
  await expect(hs).toBeVisible();
  const to = (await hs.getAttribute("aria-label"))!.replace(/^Go to /, "");
  await hs.click();
  await expect(tour(page).locator(".troom b")).toHaveText(to);
  await expect(page).toHaveURL(/\/tour\?room=\w+$/);
  // From there, a hotspot leads back to the living room (it may be behind you, so hidden from view).
  await expect(tour(page).locator('button.hs[aria-label="Go to Living and dining"]')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test("On site shows this week's render, labelled as a render", async ({ page }) => {
  await open(page, "living");
  await shown(page, "living_finished");
  const before = await canvasShot(page);
  await tour(page).getByRole("button", { name: "On site, week 14" }).click();
  await shown(page, "living_today");
  await expect(tour(page).locator(".rlab")).toHaveText("On site, week 14 · render");
  await expect(tour(page).locator(".rlab")).toBeVisible();
  await page.waitForTimeout(300);
  const after = await canvasShot(page);
  const changed = pixelmatch(before.data, after.data, null, before.width, before.height, { threshold: 0.1 });
  expect(changed / (before.width * before.height)).toBeGreaterThan(0.2);
});

test("dragging looks around", async ({ page }) => {
  await open(page, "bed2");
  await shown(page, "bed2_finished");
  await page.waitForTimeout(300);
  const before = await canvasShot(page);
  const box = (await tour(page).locator("canvas").boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 - 200, box.y + box.height / 2, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  const after = await canvasShot(page);
  const changed = pixelmatch(before.data, after.data, null, before.width, before.height, { threshold: 0.1 });
  expect(changed / (before.width * before.height)).toBeGreaterThan(0.2);
});

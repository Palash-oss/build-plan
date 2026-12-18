import { expect, test, type Page } from "@playwright/test";
import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";

test.use({ reducedMotion: "no-preference" });
// WebGL renders in software in headless Chrome: run these one at a time per project.
test.describe.configure({ mode: "serial" });

const word = (page: Page) => page.locator("#live3d [data-rotw]");
const model = (page: Page) => page.locator("#hp3d");

async function open(page: Page) {
  await page.goto("/");
  await page.locator("#live3d").scrollIntoViewIfNeeded();
  await expect(model(page).locator("canvas")).toHaveCount(1, { timeout: 20_000 });
  await expect(model(page)).toHaveAttribute("data-type", /\w+/);
}

/** Share of differing pixels between two shots of the 3D canvas. */
async function canvasChange(page: Page, waitMs: number) {
  const shot = async () => PNG.sync.read(await model(page).locator("canvas").screenshot());
  const a = await shot();
  await page.waitForTimeout(waitMs);
  const b = await shot();
  return pixelmatch(a.data, b.data, null, a.width, a.height, { threshold: 0.05 }) / (a.width * a.height);
}

test("the rotating word matches the 3D model's building type", async ({ page }) => {
  await open(page);
  const chips = page.getByRole("group", { name: "Building type in the 3D preview" });
  for (const [chip, w, type] of [
    ["Office", "office", "office"],
    ["Flat", "flat", "flat"],
    ["Bungalow", "bungalow", "house"],
  ] as const) {
    await chips.getByRole("button", { name: chip }).click();
    await expect(chips.getByRole("button", { name: chip })).toHaveAttribute("aria-pressed", "true");
    await expect(word(page)).toHaveText(w);
    await expect(model(page)).toHaveAttribute("data-type", type);
  }
});

const ORDER = ["house", "flat", "office", "shop", "clinic"] as const;
const WORD = { house: "bungalow", flat: "flat", office: "office", shop: "shop", clinic: "clinic" };

test("the word and model rotate by themselves, until someone takes over", async ({ page }) => {
  test.slow();
  await open(page);
  // The timer runs from page load, so start from whatever type is showing now.
  const cur = (await model(page).getAttribute("data-type")) as (typeof ORDER)[number];
  const next = ORDER[(ORDER.indexOf(cur) + 1) % ORDER.length];
  await expect(word(page)).toHaveText(WORD[next], { timeout: 10_000 });
  await expect(model(page)).toHaveAttribute("data-type", next);
  await page.getByRole("button", { name: "Office" }).click();
  await page.waitForTimeout(8000);
  await expect(word(page)).toHaveText("office");
});

test("the model turns slowly when idle and stops while someone touches it", async ({ page }) => {
  test.slow();
  await open(page);
  await page.waitForTimeout(3500); // idle turning starts 2.5 s after the last touch
  expect(await canvasChange(page, 1200)).toBeGreaterThan(0.01);
  const box = (await model(page).boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.6);
  await page.mouse.down();
  await page.waitForTimeout(1500); // let the camera settle
  expect(await canvasChange(page, 1200)).toBeLessThan(0.002);
  await page.mouse.up();
});

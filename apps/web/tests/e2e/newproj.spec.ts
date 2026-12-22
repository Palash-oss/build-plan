import { expect, test, type Page } from "@playwright/test";

// The 2D editor. WebGL is off: without a GPU (CI) the model is drawn in software on the page's own
// thread and starves the mouse events. newproj3d.spec.ts tests the model and the plan together.
test.use({ launchOptions: { args: ["--disable-webgl", "--disable-3d-apis"] } });

const plan = (page: Page) => page.locator("#ped");
const rooms = (page: Page) => plan(page).locator("[data-ri]");
const rows = (page: Page) => page.locator(".rr");
const dims = (page: Page) => plan(page).locator(".dims text");
const btn = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true });

/** A point on the plan, in metres, as page pixels. */
async function px(page: Page, x: number, y: number) {
  return plan(page).evaluate(
    (el, [mx, my]) => {
      const svg = el as unknown as SVGSVGElement;
      const pad = 20;
      const p = new DOMPoint(pad + mx! * 40, svg.viewBox.baseVal.height - pad - my! * 40);
      const q = p.matrixTransform(svg.getScreenCTM()!);
      return { x: q.x, y: q.y };
    },
    [x, y],
  );
}
async function drag(page: Page, from: [number, number], to: [number, number]) {
  await plan(page).evaluate((el) => el.scrollIntoView({ block: "center" }));
  const a = await px(page, ...from);
  const b = await px(page, ...to);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2);
  await page.mouse.move(b.x, b.y);
  await page.mouse.up();
}

test("resize a room from its corner, undo, and the original size is back", async ({ page }) => {
  await page.goto("/newproj");
  await expect(rooms(page)).toHaveCount(8);
  // The guest bedroom, 4.5 × 4.5 m from (0, 5): select it, then pull its top right corner.
  await drag(page, [2, 8.5], [2, 8.5]);
  await expect(rows(page).nth(3)).toHaveClass(/on/);
  await expect(dims(page)).toHaveText(["4.5 m", "4.5 m"]);
  await expect(btn(page, "Undo")).toBeDisabled();
  await drag(page, [4.5, 9.5], [4, 12]);
  await expect(dims(page)).toHaveText(["4 m", "7 m"]);
  await expect(rows(page).nth(3)).toContainText("28.0 m²");
  await btn(page, "Undo").click();
  await expect(dims(page)).toHaveText(["4.5 m", "4.5 m"]);
  await expect(rows(page).nth(3)).toContainText("20.3 m²");
  await btn(page, "Redo").click();
  await expect(dims(page)).toHaveText(["4 m", "7 m"]);
  await page.keyboard.press("Control+z");
  await expect(dims(page)).toHaveText(["4.5 m", "4.5 m"]);
});

test("draw a room, name it straight away, move it, nudge it and delete it", async ({ page }) => {
  await page.goto("/newproj");
  await drag(page, [0.5, 10.5], [3.5, 13.5]);
  await expect(rooms(page)).toHaveCount(9);
  const name = rows(page).nth(8).getByLabel("Room name");
  await expect(name).toBeFocused();
  await expect(name).toHaveValue("Room 9");
  // The name is selected, so typing replaces it.
  await page.keyboard.type("Study");
  await expect(rooms(page).nth(8)).toContainText("Study9.0 m²");
  // Past the plot's left edge it stops at the edge.
  await drag(page, [2, 12.5], [0, 11.5]);
  await expect(rooms(page).nth(8).locator("rect")).toHaveAttribute("x", "20");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowRight");
  await expect(rooms(page).nth(8).locator("rect")).toHaveAttribute("x", "80");
  await page.keyboard.press("Delete");
  await expect(rooms(page)).toHaveCount(8);
  await expect(dims(page)).toHaveCount(0);
});

test("building types, and a house gets up to three floors", async ({ page }) => {
  await page.goto("/newproj");
  const types = page.getByRole("group", { name: "Building type" });
  await expect(types.getByRole("button", { name: /^Independent house/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator(".ped")).toContainText("Plot 12 × 14 m");
  await btn(page, "Add floor").click();
  await expect(btn(page, "Second floor")).toHaveAttribute("aria-pressed", "true");
  await expect(btn(page, "Add floor")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Rooms, second floor" })).toBeVisible();
  for (const [type, plot, n] of [
    [/^Apartment or flat/, "14 × 10 m", 11],
    [/^Shop or showroom/, "10 × 16 m", 5],
    [/^Office/, "16 × 10 m", 7],
    [/^Clinic or restaurant/, "12 × 10 m", 8],
  ] as const) {
    await types.getByRole("button", { name: type }).click();
    await expect(page.locator(".ped")).toContainText(`Plot ${plot}`);
    await expect(rows(page)).toHaveCount(n);
    await expect(btn(page, "Add floor")).toHaveCount(0);
  }
});

test("creating a project tells the other side, and says that nothing is saved", async ({ page }) => {
  await page.goto("/newproj");
  await expect(page.getByText("Demo: the project isn’t saved and no renders are queued.")).toBeVisible();
  await btn(page, "Create independent house project").click();
  await expect(page.locator(".toast")).toContainText("Project created.");
  await page.getByLabel("Viewing as").selectOption("builder");
  await page.getByRole("button", { name: /^Notifications, \d+ unread$/ }).click();
  await expect(
    page.getByText("S. Kale started a new independent house project with 15 rooms."),
  ).toBeVisible();
});

test("an uploaded plan is read into rooms, and says it's the sample flat", async ({ page }) => {
  await page.goto("/newproj");
  await page
    .getByLabel("Architect’s plan")
    .setInputFiles({ name: "Kale villa.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-") });
  await expect(page.getByRole("status").filter({ hasText: "Reading the plan" })).toBeVisible();
  await expect(page.locator(".warnl")).toContainText("Kale villa.pdf read automatically: 11 rooms found");
  await expect(page.locator(".warnl")).toContainText("Demo: the sample flat’s rooms are used for any file.");
  await expect(rows(page)).toHaveCount(11);
});

import { expect, test, type Page } from "@playwright/test";
import { menuHas, ROLE_COOKIE, VIEWS, type Role, type View } from "@/lib/nav";

/**
 * Each role is offered only its own actions. (The demo lets anyone switch role. The server enforces the
 * same rules for every route and role: tests/server/api.test.ts.)
 */
const as = (page: Page, role: Role) =>
  page.context().addCookies([{ name: ROLE_COOKIE, value: role, url: "http://localhost:3100" }]);

/** Actions on the screens both roles share: who gets the button. */
const SHARED: [View, RegExp, Role][] = [
  ["snags", /^Report a snag$/, "owner"],
  ["snags", /^Confirm it’s fixed$/, "owner"],
  ["snags", /^Still not right$/, "owner"],
  ["snags", /^Assign and start$/, "builder"],
  ["snags", /^Mark fixed$/, "builder"],
  ["studio", /^Accept version 3$/, "owner"],
  ["boq", /^Send to the site team$/, "owner"],
  ["boq", /^Send to the contractor$/, "builder"],
];
const OTHER: Record<Role, Role> = { owner: "builder", builder: "owner" };

for (const view of ["snags", "studio", "boq"] as const) {
  test(`${view}: each role is offered its own actions, and not the other's`, async ({ page }) => {
    for (const role of ["owner", "builder"] as const) {
      await as(page, role);
      await page.goto(`/${view}`);
      await expect(page.getByLabel("Viewing as")).toHaveValue(role);
      for (const [, name, who] of SHARED.filter(([v]) => v === view))
        await expect(page.getByRole("button", { name }), `${name} as ${role}`).toHaveCount(
          who === role ? 1 : 0,
        );
    }
  });
}

test("a screen in one role's menu is never shown as the other role", async ({ page }) => {
  test.setTimeout(90_000);
  for (const role of ["owner", "builder"] as const) {
    const only = VIEWS.filter((v) => menuHas(role, v) && !menuHas(OTHER[role], v));
    expect(only.length).toBeGreaterThan(0);
    for (const view of only) {
      await as(page, OTHER[role]);
      await page.goto(`/${view}`);
      await expect(page.getByLabel("Viewing as"), view).toHaveValue(role);
      await expect(page.getByRole("navigation", { name: "App" }).locator("a[aria-current=page]")).toHaveCount(
        1,
      );
    }
  }
});

test("only the owner can approve, decline or release, and only the builder can raise or demand", async ({
  page,
}) => {
  const buttons = (name: RegExp) => page.getByRole("button", { name });
  await page.goto("/decisions");
  await expect(buttons(/^Approve/).first()).toBeVisible();
  await expect(buttons(/^Decline/).first()).toBeVisible();
  const owner = /^(Approve|Decline|Release)/;
  const builder = /^(Post update|Send to owner|Raise demand)/;
  for (const role of ["owner", "builder"] as const)
    for (const view of VIEWS.filter((v) => menuHas(role, v))) {
      await as(page, role);
      await page.goto(`/${view}`);
      await expect(page.locator("#view h1")).toHaveCount(1);
      await expect(buttons(role === "owner" ? builder : owner), `${view} as ${role}`).toHaveCount(0);
    }
});

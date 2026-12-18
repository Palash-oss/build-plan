import type { Page, TestInfo } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";

export const MOCKUP = `http://localhost:${process.env.MOCKUP_PORT || 3200}`;
/** Fail above this share of differing pixels per section. */
export const LIMIT = 0.02;
/** Always masked: WebGL output varies between machines. */
export const ALWAYS_MASK = ["canvas", ".p3d", ".tour"];

export type Side = { url: string; selector: string };
export type Pair = { name: string; mockup: Side; app: Side; mask?: string[] };

/** The app's @font-face rules, pointed at the mockup server's copy of the same files. */
const FONT_CSS = readFileSync(join(process.cwd(), "styles/fonts.css"), "utf8").replaceAll(
  'url("/fonts/',
  `url("${MOCKUP}/__fonts/`,
);

/**
 * Take the network out of the comparison: the mockup's Google Fonts request gets the app's own font
 * files, and its three.js CDN import is blocked (WebGL is off and 3D areas are masked anyway).
 */
export async function offline(page: Page) {
  await page.route(/fonts\.googleapis\.com/, (r) =>
    r.fulfill({ status: 200, contentType: "text/css", body: FONT_CSS }),
  );
  await page.route(/fonts\.gstatic\.com/, (r) => r.abort());
  await page.route(/cdn\.jsdelivr\.net/, (r) => r.abort());
}

/** Wait until fonts and the images inside `scope` have loaded (capped, so lazy images can't hang). */
export async function settle(page: Page, scope = "body") {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => null);
  await page.evaluate(
    (sel) =>
      Promise.race([
        Promise.all(
          [...document.querySelectorAll<HTMLImageElement>(`${sel} img`)].map((i) =>
            i.complete ? null : i.decode().catch(() => null),
          ),
        ),
        new Promise((r) => setTimeout(r, 8000)),
      ]),
    scope,
  );
}

async function shoot(page: Page, side: Side, mask: string[]) {
  await offline(page);
  await page.goto(side.url);
  const el = page.locator(side.selector).first();
  await el.scrollIntoViewIfNeeded();
  await settle(page, side.selector);
  return PNG.sync.read(
    await el.screenshot({
      animations: "disabled",
      caret: "hide",
      mask: mask.map((m) => page.locator(m)),
      maskColor: "#FF00FF",
    }),
  );
}

/** Copy into a canvas of the given size; uncovered pixels are transparent and count as different. */
function pad(img: PNG, w: number, h: number) {
  if (img.width === w && img.height === h) return img.data;
  const out = new PNG({ width: w, height: h });
  PNG.bitblt(img, out, 0, 0, Math.min(img.width, w), Math.min(img.height, h), 0, 0);
  return out.data;
}

/** Share of pixels that differ between two section screenshots (0–1), plus a diff image. */
export function diff(a: PNG, b: PNG) {
  const w = Math.max(a.width, b.width);
  const h = Math.max(a.height, b.height);
  const out = new PNG({ width: w, height: h });
  const n = pixelmatch(pad(a, w, h), pad(b, w, h), out.data, w, h, { threshold: 0.1 });
  return {
    ratio: n / (w * h),
    image: PNG.sync.write(out),
    size: { a: [a.width, a.height], b: [b.width, b.height] },
  };
}

/** Screenshot the same section in the mockup and the app and compare them. */
export async function compareSection(
  mockPage: Page,
  appPage: Page,
  pair: Pair,
  info: TestInfo,
): Promise<number> {
  const mask = [...ALWAYS_MASK, ...(pair.mask ?? [])];
  const a = await shoot(mockPage, pair.mockup, mask);
  const b = await shoot(appPage, pair.app, mask);
  // Guard against comparing a page with itself: the two shots must come from different servers.
  const origins = [new URL(mockPage.url()).origin, new URL(appPage.url()).origin];
  if (pair.mockup.url !== pair.app.url && origins[0] === origins[1])
    throw new Error(`Both screenshots came from ${origins[0]}`);
  if (pair.mockup.url !== pair.app.url && origins[0] !== MOCKUP)
    throw new Error(`Mockup shot came from ${origins[0]}, not ${MOCKUP}`);
  const d = diff(a, b);
  await info.attach(`${pair.name}-mockup.png`, { body: PNG.sync.write(a), contentType: "image/png" });
  await info.attach(`${pair.name}-app.png`, { body: PNG.sync.write(b), contentType: "image/png" });
  await info.attach(`${pair.name}-diff.png`, { body: d.image, contentType: "image/png" });
  info.annotations.push({
    type: "visual",
    description: `${pair.name}: ${(d.ratio * 100).toFixed(2)}% differ (mockup ${d.size.a.join("×")} from ${origins[0]}, app ${d.size.b.join("×")} from ${origins[1]})`,
  });
  return d.ratio;
}

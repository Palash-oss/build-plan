import { expect, test } from "@playwright/test";
import { compareSection, LIMIT } from "./compare";
import { PAIRS } from "./sections";

test.use({ reducedMotion: "reduce" });

// Device in light and dark mode: the app must stay light, so both must match the (light) mockup.
for (const scheme of ["light", "dark"] as const) {
  for (const pair of PAIRS) {
    test(`${pair.name} matches the mockup, device ${scheme}`, async ({ browser }, info) => {
      test.skip(!!pair.only && info.project.name !== pair.only, `${pair.name} runs in ${pair.only} only`);
      const ctx = await browser.newContext({
        ...info.project.use,
        ...(pair.viewport && { viewport: pair.viewport }),
        colorScheme: scheme,
        reducedMotion: "reduce",
      });
      const ratio = await compareSection(await ctx.newPage(), await ctx.newPage(), pair, info);
      await ctx.close();
      expect(ratio, `${pair.name}: ${(ratio * 100).toFixed(2)}% of pixels differ`).toBeLessThan(LIMIT);
    });
  }
}

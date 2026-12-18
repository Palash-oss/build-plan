import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = (p: string) => fileURLToPath(new URL(`../../../../${p}`, import.meta.url));
const vars = (css: string) =>
  Object.fromEntries(
    [...css.matchAll(/--([a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{3,8})/g)].map(([, k, v]) => [k, v.toLowerCase()]),
  );

const mockupCss = readFileSync(root("mockup/index.html"), "utf8").match(/:root\{--bg[^}]*\}/)![0];
const ours = readFileSync(root("apps/web/styles/tokens.css"), "utf8");

describe("design tokens", () => {
  const want = vars(mockupCss);
  const got = vars(ours);
  it("finds the mockup's colour tokens", () => {
    expect(Object.keys(want).length).toBeGreaterThan(15);
  });
  it.each(Object.entries(want))("--%s matches the mockup (%s)", (k, v) => {
    expect(got[k]).toBe(v);
  });
  it("never uses light-dark()", () => {
    expect(ours.replace(/\/\*[\s\S]*?\*\//g, "")).not.toMatch(/light-dark\(/);
  });
  it("forces a light colour scheme", () => {
    expect(ours).toMatch(/color-scheme:\s*light only/);
  });
});

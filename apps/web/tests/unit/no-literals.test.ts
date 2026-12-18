import { describe, expect, it } from "vitest";
import { ESLint } from "eslint";
import { fileURLToPath } from "node:url";

const cwd = fileURLToPath(new URL("../..", import.meta.url));

describe("no text written straight into components", () => {
  it("lint fails on a component with a literal string", async () => {
    const eslint = new ESLint({ cwd, ignore: false });
    const [res] = await eslint.lintFiles(["tests/fixtures/HardCoded.tsx"]);
    const ids = res.messages.map((m) => m.ruleId);
    expect(ids).toContain("react/jsx-no-literals");
  });
  it("lint passes on the real app files", async () => {
    const eslint = new ESLint({ cwd });
    const results = await eslint.lintFiles(["app/**/*.tsx"]);
    expect(results.flatMap((r) => r.messages)).toEqual([]);
  });
});

import { describe, expect, it } from "vitest";
import { APP, demoMode } from "@/config/app";
import en from "@/messages/en.json";

describe("app config", () => {
  it("keeps the product name in one constant", () => {
    expect(APP.name).toBe("Live home");
  });
  it("leaves metadata URLs unset until there is a domain", () => {
    expect(APP.url).toBeUndefined();
  });
  it("never hard-codes the product name in messages", () => {
    expect(JSON.stringify(en)).not.toContain(APP.name);
  });
  it("shows demo controls unless DEMO=0", () => {
    expect(demoMode({})).toBe(true);
    expect(demoMode({ DEMO: "1" })).toBe(true);
    expect(demoMode({ DEMO: "0" })).toBe(false);
  });
});

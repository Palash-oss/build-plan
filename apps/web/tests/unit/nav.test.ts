import { describe, expect, it } from "vitest";
import { homeOf, menuHas, NAV, parseRole, roleFor, VIEWS, type Role } from "@/lib/nav";

const views = (r: Role) => NAV[r].flatMap((e) => ("view" in e ? [e.view] : []));
const groups = (r: Role) => NAV[r].flatMap((e) => ("group" in e ? [e.group] : []));

describe("app menus", () => {
  it("owner menu follows section 5c, in order", () => {
    expect(views("owner")).toEqual([
      "overview",
      "studio",
      "tour",
      "decisions",
      "schedule",
      "payments",
      "loan",
      "snags",
      "docs",
      "records",
      "messages",
      "boq",
      "interiors",
      "specs",
      "newproj",
    ]);
    expect(groups("owner")).toEqual(["money", "handover", "more"]);
  });

  it("builder (site engineer) menu follows section 5c, in order", () => {
    expect(views("builder")).toEqual([
      "portfolio",
      "site-week",
      "post",
      "studio",
      "site-req",
      "site-pay",
      "snags",
      "docs",
      "records",
      "messages",
      "boq",
      "newproj",
    ]);
    expect(groups("builder")).toEqual(["handover", "more"]);
  });

  it("every view is in at least one menu, and no menu repeats a view", () => {
    for (const view of VIEWS) expect(menuHas("owner", view) || menuHas("builder", view), view).toBe(true);
    for (const r of ["owner", "builder"] as const) expect(new Set(views(r)).size).toBe(views(r).length);
  });

  it("a page outside the current role's menu switches role; shared pages keep it", () => {
    expect(roleFor("builder", "overview")).toBe("owner");
    expect(roleFor("owner", "site-week")).toBe("builder");
    expect(roleFor("builder", "studio")).toBe("builder");
    expect(roleFor("owner", "studio")).toBe("owner");
    expect(roleFor("builder", undefined)).toBe("builder");
  });

  it("home of each role is its first item; unknown cookie values mean owner", () => {
    expect(homeOf("owner")).toBe("overview");
    expect(homeOf("builder")).toBe("portfolio");
    expect(parseRole("builder")).toBe("builder");
    expect(parseRole("admin")).toBe("owner");
    expect(parseRole(undefined)).toBe("owner");
  });
});

import { describe, expect, it } from "vitest";
import { raiseProblems, type RaiseInput } from "@/lib/demo/state";
import { lockDate, TODAY_T } from "@/lib/demo/timeline";
import { rs } from "@/lib/money";

const ok: RaiseInput = {
  title: "Move the geyser point in bathroom 2 by 50 cm",
  why: "Side inlet.",
  now: rs(1200),
  later: rs(7500),
  by: "Before plaster, 11 Jan",
  room: "bath2",
};

describe("lock dates on the sample calendar", () => {
  it("reads the day and month, Sept to Dec in 2026 and Jan on in 2027", () => {
    expect(lockDate("Before plaster, 11 Jan")).toBe(Date.UTC(2027, 0, 11));
    expect(lockDate("Monday, 21 Dec")).toBe(Date.UTC(2026, 11, 21));
    expect(lockDate("14 Sept")).toBe(Date.UTC(2026, 8, 14));
    expect(lockDate("14 sep")).toBe(Date.UTC(2026, 8, 14));
    expect(lockDate("Soon")).toBeNull();
    expect(lockDate("31 Feb")).toBeNull();
    expect(Date.UTC(2026, 11, 16)).toBe(TODAY_T);
  });
});

describe("raising a decision", () => {
  it("needs a title, a reason, both costs and a lock date still ahead", () => {
    expect(raiseProblems(ok)).toEqual([]);
    expect(raiseProblems({ ...ok, now: 0 })).toEqual([]);
    expect(raiseProblems({ ...ok, title: " " })).toEqual(["title"]);
    expect(raiseProblems({ ...ok, why: " " })).toEqual(["why"]);
    expect(raiseProblems({ ...ok, now: NaN, later: NaN })).toEqual(["now", "later"]);
    expect(raiseProblems({ ...ok, later: -1 })).toEqual(["later"]);
    expect(raiseProblems({ ...ok, by: "Soon" })).toEqual(["by"]);
    expect(raiseProblems({ ...ok, by: "Before blockwork, 12 Dec" })).toEqual(["past"]);
    expect(raiseProblems({ ...ok, by: "16 Dec" })).toEqual(["past"]);
    expect(raiseProblems({ ...ok, by: "17 Dec" })).toEqual([]);
  });
});

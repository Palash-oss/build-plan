import { describe, expect, it } from "vitest";
import {
  initialState,
  notificationsFor,
  openDecisions,
  raiseProblems,
  reduce,
  type RaiseInput,
} from "@/lib/demo/state";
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
  it("needs a title, both costs and a lock date still ahead", () => {
    expect(raiseProblems(ok)).toEqual([]);
    expect(raiseProblems({ ...ok, now: 0 })).toEqual([]);
    expect(raiseProblems({ ...ok, title: " " })).toEqual(["title"]);
    expect(raiseProblems({ ...ok, now: NaN, later: NaN })).toEqual(["now", "later"]);
    expect(raiseProblems({ ...ok, later: -1 })).toEqual(["later"]);
    expect(raiseProblems({ ...ok, by: "Soon" })).toEqual(["by"]);
    expect(raiseProblems({ ...ok, by: "Before blockwork, 12 Dec" })).toEqual(["past"]);
    expect(raiseProblems({ ...ok, by: "16 Dec" })).toEqual(["past"]);
    expect(raiseProblems({ ...ok, by: "17 Dec" })).toEqual([]);
  });

  it("goes to the owner's Decisions and bell", () => {
    const s0 = initialState();
    const s = reduce(s0, { type: "raise", d: ok, id: "n1", time: "09:30" });
    expect(openDecisions(s)[0]).toMatchObject({
      id: "n1",
      from: "Vikram, site engineer",
      title: ok.title,
      now: rs(1200),
      later: rs(7500),
      by: "Before plaster, 11 Jan",
      room: "bath2",
      st: "open",
      sample: true,
    });
    expect(openDecisions(s).length).toBe(openDecisions(s0).length + 1);
    expect(notificationsFor(s, "owner")[0]).toMatchObject({
      t: "Decision raised: Move the geyser point in bathroom 2 by 50 cm. Decide by 11 Jan.",
      link: "decisions",
    });
  });

  it("an invalid decision changes nothing", () => {
    const s0 = initialState();
    expect(reduce(s0, { type: "raise", d: { ...ok, by: "1 Dec" }, id: "n1", time: "09:30" })).toBe(s0);
  });
});

describe("posting this week's update", () => {
  it("adds it first and tells the owner", () => {
    const s = reduce(initialState(), {
      type: "post",
      stage: "Electrical and plumbing",
      pct: 45,
      text: " Conduits closed. ",
      photos: 3,
      time: "17:00",
    });
    expect(s.updates[0]).toEqual({
      sample: true,
      w: 14,
      t: "Conduits closed.",
      st: "Electrical and plumbing",
      pct: 45,
      ph: 3,
    });
    expect(notificationsFor(s, "owner")[0]).toMatchObject({
      t: "Week 14 site update: Electrical and plumbing, 45% with 3 photos.",
      link: "overview",
    });
    const none = reduce(initialState(), {
      type: "post",
      stage: "Plaster",
      pct: 0,
      text: "",
      photos: 0,
      time: "17:00",
    });
    expect(none.updates[0]!.t).toBe("Work continued on site.");
    expect(notificationsFor(none, "owner")[0]!.t).toBe("Week 14 site update: Plaster, 0% with no photos.");
  });
});

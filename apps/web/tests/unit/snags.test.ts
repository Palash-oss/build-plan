import { describe, expect, it } from "vitest";
import { initialState, navCount, notificationsFor, reduce, snagActions, type Action } from "@/lib/demo/state";

const time = "10:00";
const run = (...as: Action[]) => as.reduce(reduce, initialState());
const snag = (s: ReturnType<typeof initialState>, id: number) => s.snags.find((x) => x.id === id)!;

describe("snag list", () => {
  it("who may do what: the builder assigns and marks fixed; only the owner closes or sends back", () => {
    expect(snagActions("builder", "open")).toEqual(["assign"]);
    expect(snagActions("builder", "fixing")).toEqual(["fixed"]);
    expect(snagActions("builder", "fixed")).toEqual([]);
    expect(snagActions("owner", "open")).toEqual([]);
    expect(snagActions("owner", "fixed")).toEqual(["close", "back"]);
    expect(snagActions("owner", "closed")).toEqual([]);
  });

  it("owner reports → builder assigns → marks fixed → owner closes, each side told", () => {
    const add: Action = {
      type: "snagAdd",
      role: "owner",
      s: { room: "kitchen", t: " Tile cracked by the door ", sev: "Major", x: 0.6, y: 0.6, ph: 0 },
      time,
    };
    let s = run(add);
    expect(s.snags[0]).toMatchObject({
      id: 5,
      t: "Tile cracked by the door",
      st: "open",
      ph: 1,
      sample: true,
    });
    expect(notificationsFor(s, "builder")[0]!.t).toBe("S. Kale reported snag 5: Tile cracked by the door.");
    s = reduce(s, { type: "snagAssign", role: "builder", id: 5, who: "Ravi", due: "22 Dec", time });
    expect(snag(s, 5)).toMatchObject({ st: "fixing", who: "Ravi", due: "22 Dec" });
    s = reduce(s, { type: "snagFixed", role: "builder", id: 5, fix: "Replaced.", time });
    expect(snag(s, 5)).toMatchObject({ st: "fixed", fix: "Replaced." });
    expect(notificationsFor(s, "owner")[0]!.t).toBe(
      "Snag 5 marked fixed: Tile cracked by the door. Please check it.",
    );
    s = reduce(s, { type: "snagClose", role: "owner", id: 5, time });
    expect(snag(s, 5).st).toBe("closed");
    expect(notificationsFor(s, "builder")[0]!.t).toBe("S. Kale confirmed snag 5 is fixed.");
  });

  it("the reducer refuses a step from the wrong side, or out of order", () => {
    const s = initialState();
    expect(reduce(s, { type: "snagClose", role: "builder", id: 3, time })).toBe(s);
    expect(reduce(s, { type: "snagBack", role: "builder", id: 3, why: "x", time })).toBe(s);
    expect(reduce(s, { type: "snagAssign", role: "owner", id: 1, who: "", due: "", time })).toBe(s);
    expect(reduce(s, { type: "snagClose", role: "owner", id: 1, time })).toBe(s);
    expect(
      reduce(s, {
        type: "snagAdd",
        role: "builder",
        s: { room: "living", t: "x", sev: "Minor", x: 0, y: 0, ph: 0 },
        time,
      }),
    ).toBe(s);
    expect(
      reduce(s, {
        type: "snagAdd",
        role: "owner",
        s: { room: "living", t: "  ", sev: "Minor", x: 0, y: 0, ph: 0 },
        time,
      }),
    ).toBe(s);
  });

  it("sent back: open again, the old fix and who had it cleared, the reason kept", () => {
    const s = run({ type: "snagBack", role: "owner", id: 3, why: "Patch still shows.", time });
    const x = snag(s, 3);
    expect(x.st).toBe("open");
    expect(x.back).toBe("Patch still shows.");
    expect(x.fix).toBeUndefined();
    expect(notificationsFor(s, "builder")[0]!.t).toBe("S. Kale reopened snag 3: Patch still shows.");
    const again = reduce(s, { type: "snagAssign", role: "builder", id: 3, who: "Ravi", due: "23 Dec", time });
    expect(snag(again, 3).back).toBeUndefined();
  });

  it("menu counts follow the state", () => {
    const s = initialState();
    expect(navCount(s, "owner", "snags")).toBe(1);
    expect(navCount(s, "builder", "snags")).toBe(2);
    const closed = reduce(s, { type: "snagClose", role: "owner", id: 3, time });
    expect(navCount(closed, "owner", "snags")).toBe(0);
  });
});

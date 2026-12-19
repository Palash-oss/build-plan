import { describe, expect, it } from "vitest";
import { initialState, incomingVersion, notificationsFor, openDecisions, reduce } from "@/lib/demo/state";
import { BASE, checks, diff, itemOn, pick, price, signed, VERSIONS } from "@/lib/studio/catalogue";
import { rs } from "@/lib/money";

describe("studio prices and site work", () => {
  it("the standard specification costs nothing extra and needs no site work", () => {
    expect(price(BASE)).toEqual({ fin: 0, app: 0 });
    expect(checks(BASE)).toEqual([]);
  });

  it("prices finishes and appliances apart, including savings", () => {
    const c = pick(pick(pick(BASE, "floor", "Kota stone"), "tv", "65-inch"), "kapp", "Microwave");
    expect(price(c)).toEqual({ fin: rs(-74500), app: rs(98000 + 14000) });
    expect(signed(price(c).fin)).toBe("−₹74,500");
    expect(signed(rs(29800))).toBe("+₹29,800");
  });

  it("site work comes with its cost now and after plaster", () => {
    const c = pick(pick(BASE, "tv", "75-inch"), "fridge", "Side-by-side");
    expect(checks(c)).toEqual([
      [
        "Side-by-side fridge needs a 0.9 m niche; the plan has 0.8 m. Widen it before plaster.",
        rs(6500),
        rs(22000),
      ],
      ["A 75-inch TV with soundbar needs 4 sockets on the TV wall; the plan has 2.", rs(2400), rs(9500)],
    ]);
  });

  it("toggles items on and off, and shows one-of-a-set items", () => {
    const on = pick(BASE, "air", "Split AC, 1.5 t");
    expect(on.items).toEqual(["ac"]);
    expect(pick(on, "air", "Split AC, 1.5 t").items).toEqual([]);
    expect(itemOn(pick(BASE, "tv", "65-inch"), "tv65")).toBe(true);
    expect(itemOn(pick(BASE, "tv", "65-inch"), "tv55")).toBe(false);
  });

  it("lists what changed between versions", () => {
    expect(diff(VERSIONS[1]!.cfg, VERSIONS[2]!.cfg)).toEqual([
      ["Countertop", "White marble → Black granite"],
      ["Kitchen appliances", "Add built-in dishwasher"],
    ]);
  });
});

describe("studio versions", () => {
  it("the owner has the site engineer's version 3 waiting; the site engineer doesn't", () => {
    const s = initialState();
    expect(incomingVersion(s, "owner")!.n).toBe(3);
    expect(incomingVersion(s, "builder")).toBeNull();
  });

  it("saving and sending a version tells the other side", () => {
    let s = reduce(initialState(), { type: "studioPick", k: "wall", name: "Deep teal" });
    s = reduce(s, { type: "studioSend", role: "owner", note: "  Walls: Deep teal. ", time: "11:05" });
    const v = s.studio.versions.at(-1)!;
    expect(v).toMatchObject({
      n: 4,
      by: "S. Kale",
      role: "owner",
      at: "Today, 11:05",
      note: "Walls: Deep teal.",
      st: "sent",
    });
    expect(v.cfg.wall).toBe("Deep teal");
    expect(s.studio.from).toBe(4);
    expect(notificationsFor(s, "builder")[0]).toMatchObject({
      t: "S. Kale sent version 4 of the design: Walls: Deep teal.",
      link: "studio",
    });
    // Now it's the site engineer's turn.
    expect(incomingVersion(s, "builder")!.n).toBe(4);
    expect(incomingVersion(s, "owner")).toBeNull();
  });

  it("discarding returns the draft to the version it started from", () => {
    let s = reduce(initialState(), { type: "studioPick", k: "sofa", name: "Rust" });
    s = reduce(s, { type: "studioReset" });
    expect(s.studio.draft).toEqual(VERSIONS[2]!.cfg);
  });

  it("accepting agrees the version, adds its site work to Decisions once, and tells the sender", () => {
    const s0 = initialState();
    const open0 = openDecisions(s0).length;
    const s = reduce(s0, { type: "studioAccept", role: "owner", time: "11:10" });
    expect(s.studio.versions.map((v) => v.st)).toEqual(["agreed", "saved", "agreed"]);
    const added = s.decisions.filter((d) => d.from === "Design studio, version 3");
    expect(added.map((d) => d.title)).toEqual([
      "Dishwasher needs a water inlet and drain under the counter",
      "Split AC needs a 16 A point and a drain pipe in the wall",
      "Ceiling fan needs a hook box cast into the slab",
      "Dining pendants need two ceiling points over the table",
    ]);
    expect(added[0]).toMatchObject({
      room: "kitchen",
      now: rs(3800),
      later: rs(15000),
      by: "Before plaster, 11 Jan",
      st: "open",
    });
    expect(openDecisions(s).length).toBe(open0 + 4);
    expect(notificationsFor(s, "builder")[0]!.t).toBe("S. Kale accepted version 3.");
    // Nothing is waiting any more, so accepting again changes nothing.
    expect(reduce(s, { type: "studioAccept", role: "owner", time: "11:11" })).toBe(s);
  });
});

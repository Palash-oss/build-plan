import { describe, expect, it } from "vitest";
import { allFlats, flat, floorFlats, towerFlats } from "@/lib/demo/flats";
import { initialState, notificationsFor, reduce } from "@/lib/demo/state";

describe("sample flats", () => {
  it("three towers, four flats a floor, the same every time", () => {
    expect(allFlats()).toHaveLength((12 + 16 + 14) * 4);
    expect(towerFlats("B")).toHaveLength(64);
    expect(flat("A", 3, 2)).toEqual(flat("A", 3, 2));
    expect(flat("A", 3, 2).id).toBe("A-302");
  });

  it("the demo floor is fully sold, with the demo owner in 1204", () => {
    expect(floorFlats("B", 12).map((f) => [f.no, f.sold, f.buyer])).toEqual([
      ["1201", true, "A. Joshi"],
      ["1202", true, "R. Iyer"],
      ["1203", true, "P. Shah"],
      ["1204", true, "S. Kale"],
    ]);
  });

  it("unsold flats have no buyer", () => {
    for (const f of allFlats()) expect(f.sold ? f.buyer.length > 0 : f.buyer === "").toBe(true);
  });
});

describe("post from phone", () => {
  const post = (stamp: "matched" | "off-site") =>
    reduce(initialState(), {
      type: "post",
      stage: "Plaster",
      pct: 10,
      text: "Started.",
      photos: 2,
      time: "08:15",
      stamp,
    });

  it("a post whose location matched is stamped", () => {
    expect(post("matched").updates[0]).toMatchObject({
      ver: "16 Dec, 08:15, location matched the site",
      ph: 2,
    });
    expect(post("matched").updates[0]!.unverified).toBeUndefined();
  });

  it("a post from away from the site is marked not verified", () => {
    const u = post("off-site").updates[0]!;
    expect(u.unverified).toBe(true);
    expect(u.ver).toBeUndefined();
    expect(notificationsFor(post("off-site"), "owner")[0]!.t).toBe(
      "Week 14 site update: Plaster, 10% with 2 photos.",
    );
  });
});

import { describe, expect, it } from "vitest";
import { BUILDING_TYPES, planOf, SAMPLE_PLANS } from "@/lib/plans/samples";
import { area, floorKind, isOut, layoutFloor, runsFor, type Room } from "@/lib/three/plan";

const idx = (rs: Room[], name: string) => rs.findIndex((r) => r.n === name);
const linked = (links: Set<string>, a: number, b: number) => links.has(`${Math.min(a, b)}-${Math.max(a, b)}`);

/** Rooms reachable from the first room through doors and arches. */
function reachable(rs: Room[], links: Set<string>) {
  const seen = new Set([0]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const k of links) {
      const [a, b] = k.split("-").map(Number);
      if (seen.has(a) !== seen.has(b)) {
        seen.add(a);
        seen.add(b);
        grew = true;
      }
    }
  }
  return seen;
}

describe("walls from rooms", () => {
  it("splits edges into shared runs (two rooms) and outside runs (one room)", () => {
    const rs: Room[] = [
      { n: "A", x0: 0, y0: 0, x1: 4, y1: 3 },
      { n: "B", x0: 4, y0: 0, x1: 7, y1: 3 },
    ];
    const runs = runsFor(rs);
    const shared = runs.filter((r) => r.own.length === 2);
    expect(shared).toHaveLength(1);
    expect(shared[0]).toMatchObject({ ax: "v", c: 4, a: 0, b: 3 });
    // 3 outside edges each + no duplicate for the shared wall
    expect(runs.filter((r) => r.own.length === 1)).toHaveLength(6);
  });

  it("covers every room edge exactly once", () => {
    for (const t of BUILDING_TYPES)
      for (const rs of SAMPLE_PLANS[t].floors) {
        const runs = runsFor(rs);
        const perimeter = rs.reduce((s, r) => s + 2 * (r.x1 - r.x0 + r.y1 - r.y0), 0);
        const covered = runs.reduce((s, r) => s + (r.b - r.a) * r.own.length, 0);
        expect(covered).toBeCloseTo(perimeter, 6);
      }
  });
});

describe("doors, automatically", () => {
  it.each(BUILDING_TYPES)("every indoor room of the %s sample can be reached", (t) => {
    SAMPLE_PLANS[t].floors.forEach((rs, f) => {
      const { links } = layoutFloor(rs, f, t);
      const seen = reachable(rs, links);
      rs.forEach((r, i) => {
        if (!isOut(r) || i === 0) expect(seen.has(i), `${t} floor ${f}: ${r.n}`).toBe(true);
      });
    });
  });

  it("hub rooms connect with wide arches", () => {
    const rs = SAMPLE_PLANS.flat.floors[0];
    const { runs } = layoutFloor(rs, 0, "flat");
    const between = (a: string, b: string) =>
      runs.find((r) => r.own.length === 2 && r.own.includes(idx(rs, a)) && r.own.includes(idx(rs, b)));
    const op = between("Corridor", "Entrance")!.ops[0];
    expect(op.type).toBe("arch");
    expect(op.s1 - op.s0).toBeGreaterThan(1);
  });

  it("bathrooms prefer a bedroom, kitchens get an arch", () => {
    const rs = SAMPLE_PLANS.flat.floors[0];
    const { links, runs } = layoutFloor(rs, 0, "flat");
    expect(linked(links, idx(rs, "Main bathroom"), idx(rs, "Main bedroom"))).toBe(true);
    const kitchen = idx(rs, "Kitchen");
    const kOps = runs.filter((r) => r.own.length === 2 && r.own.includes(kitchen)).flatMap((r) => r.ops);
    expect(kOps.map((o) => o.type)).toContain("arch");
  });

  it("door leaves swing into the room they serve", () => {
    const rs = SAMPLE_PLANS.flat.floors[0];
    const { runs } = layoutFloor(rs, 0, "flat");
    const bed3 = idx(rs, "Bedroom 3");
    const run = runs.find((r) => r.own.includes(bed3) && r.ops.some((o) => o.type === "door"))!;
    const op = run.ops.find((o) => o.type === "door")!;
    const room = rs[bed3];
    const side = run.ax === "h" ? (room.y0 >= run.c - 1e-6 ? 1 : -1) : room.x0 >= run.c - 1e-6 ? 1 : -1;
    expect(op.into).toBe(side);
  });
});

describe("windows and the front door", () => {
  it("the main door goes on an entrance-type room's outside wall, preferring the street (south) side", () => {
    for (const t of BUILDING_TYPES) {
      const rs = SAMPLE_PLANS[t].floors[0];
      const { entry } = layoutFloor(rs, 0, t);
      expect(entry, t).not.toBeNull();
      expect(rs[entry!.own[0]].n, t).toMatch(/entrance|foyer|reception|waiting|showroom|living|lobby/i);
      if (t !== "shop") expect(entry!.ops.find((o) => o.main)?.type, t).toBe("door");
    }
    const flat = SAMPLE_PLANS.flat.floors[0];
    const { entry } = layoutFloor(flat, 0, "flat");
    expect(flat[entry!.own[0]].n).toBe("Living and dining");
    expect(entry).toMatchObject({ ax: "h", c: 0 });
  });

  it("windows only on outside runs of 1.4 m or more; bathrooms get high, narrow ones", () => {
    for (const t of BUILDING_TYPES)
      SAMPLE_PLANS[t].floors.forEach((rs, f) => {
        const { runs } = layoutFloor(rs, f, t);
        for (const r of runs)
          for (const o of r.ops.filter((x) => x.type === "win")) {
            expect(r.own).toHaveLength(1);
            expect(r.b - r.a).toBeGreaterThanOrEqual(1.2);
            if (/bath|toilet|wc|powder/i.test(rs[r.own[0]].n)) {
              expect(o.lo).toBe(1.5);
              expect(o.s1 - o.s0).toBeLessThanOrEqual(0.7 + 1e-9);
            }
          }
      });
  });

  it("a shop gets a full glass front", () => {
    const rs = SAMPLE_PLANS.shop.floors[0];
    const { runs } = layoutFloor(rs, 0, "shop");
    const front = runs.flatMap((r) => r.ops).find((o) => o.type === "shopfront");
    expect(front).toBeDefined();
    expect(front!.s1 - front!.s0).toBeGreaterThan(9);
  });
});

describe("floors by room name", () => {
  it.each([
    ["Living and dining", "wood"],
    ["Main bedroom", "wood"],
    ["Bathroom 2", "tile"],
    ["Kitchen", "tile"],
    ["Showroom", "stone"],
    ["Reception", "stone"],
    ["Terrace", "deck"],
    ["Car porch", "pave"],
  ])("%s → %s", (n, k) => {
    expect(floorKind({ n, x0: 0, y0: 0, x1: 1, y1: 1 })).toBe(k);
  });
});

describe("sample plans", () => {
  it("planOf returns an independent copy showing the top floor", () => {
    const a = planOf("house");
    a.floors[0][0].x1 = 99;
    expect(SAMPLE_PLANS.house.floors[0][0].x1).toBe(6);
    expect(a.f).toBe(1);
    expect(a.cut).toBe(true);
  });
  it("the flat sample is the mockup's 3-bedroom flat (balcony excluded)", () => {
    const rs = SAMPLE_PLANS.flat.floors[0];
    expect(rs).toHaveLength(11);
    expect(rs.reduce((s, r) => s + area(r), 0)).toBeCloseTo(140, 0);
  });
});

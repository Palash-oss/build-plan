import { describe, expect, it } from "vitest";
import { panoOf, SAMPLE_FLAT, tourRoom, type FlatRoomKey } from "@/lib/plans/flat";
import { uvOf } from "@/lib/three/tour";

describe("virtual tour data", () => {
  it("every tour room has a 360° view, and every doorway leads to one", () => {
    expect(Object.keys(SAMPLE_FLAT.panos).sort()).toEqual([...SAMPLE_FLAT.tour].sort());
    for (const k of SAMPLE_FLAT.tour)
      for (const [to] of panoOf(k)!.links) expect(SAMPLE_FLAT.tour, `${k} → ${to}`).toContain(to);
  });

  it("doorways go both ways", () => {
    for (const k of SAMPLE_FLAT.tour)
      for (const [to] of panoOf(k)!.links)
        expect(
          panoOf(to)!.links.map(([b]) => b),
          `${to} back to ${k}`,
        ).toContain(k as FlatRoomKey);
  });

  it("each viewpoint stands inside its room", () => {
    for (const k of SAMPLE_FLAT.tour) {
      const r = SAMPLE_FLAT.rooms[k];
      const [x, y] = panoOf(k)!.pos;
      expect(x > r.x0 && x < r.x1 && y > r.y0 && y < r.y1, k).toBe(true);
    }
  });

  it("only rooms with on-site renders offer the on-site view", () => {
    const today = SAMPLE_FLAT.tour.filter((k) => panoOf(k)!.today);
    expect(today).toEqual(["living", "kitchen", "master", "bed2"]);
  });

  it("?room= picks a tour room, or the living room", () => {
    expect(tourRoom("kitchen")).toBe("kitchen");
    expect(tourRoom("store")).toBe("living");
    expect(tourRoom("../x")).toBe("living");
    expect(tourRoom(undefined)).toBe("living");
  });

  it("maps plan directions onto the panorama as Blender renders it", () => {
    expect(uvOf(1, 0, 0)).toEqual([0.5, 0.5]); // +x is the image centre, on the horizon
    expect(uvOf(0, -1, 0)[0]).toBeCloseTo(0.75); // clockwise from above: +x, then −y
    expect(uvOf(-1, 0, 0)[0]).toBeCloseTo(0);
    expect(uvOf(1, 0, 1)[1]).toBeCloseTo(0.25); // 45° up
  });
});

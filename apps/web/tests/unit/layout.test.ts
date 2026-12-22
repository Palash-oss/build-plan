import { describe, expect, it } from "vitest";
import { layoutProblems, type Layout } from "@/lib/plans/layout";
import two from "@/lib/plans/layouts/2bhk.json";
import three from "@/lib/plans/layouts/3bhk.json";
import { roomArea, SAMPLE_FLAT } from "@/lib/plans/flat";

const copy = () => structuredClone(three) as unknown as Layout;
/** The problems of the 3-bedroom plan after one change. */
const after = (change: (l: Layout) => void) => {
  const l = copy();
  change(l);
  return layoutProblems(l);
};

describe("layouts", () => {
  it("both sample plans can be stored and rendered", () => {
    expect(layoutProblems(three)).toEqual([]);
    expect(layoutProblems(two)).toEqual([]);
  });

  it("the 3-bedroom plan is the flat the app shows", () => {
    expect(Object.keys(SAMPLE_FLAT.rooms)).toHaveLength(12);
    expect([roomArea("living"), roomArea("kitchen"), roomArea("mbath")]).toEqual(["42.6", "12.3", "5.8"]);
    expect(SAMPLE_FLAT.tour).toEqual(["living", "kitchen", "master", "bed2", "mbath", "balcony"]);
    expect(SAMPLE_FLAT.panos.living).toMatchObject({ pos: [5, 4.4], look: [2.2, 0.3], today: true });
    expect(SAMPLE_FLAT.panos.mbath!.today).toBe(false);
  });

  it.each<[string, (l: Layout) => void, string]>([
    ["rooms overlap", (l) => (l.rooms.kitchen!.x0 = 7), "Living and dining and Kitchen overlap."],
    ["a room is a sliver", (l) => (l.rooms.store!.y1 = 8.5), "Store is less than 0.6 m across."],
    ["the floor is unknown", (l) => (l.rooms.store!.floor = "lava" as never), 'Store: unknown floor "lava".'],
    ["an opening is off the wall", (l) => (l.openings[1]!.at = 0.5), "Opening 2 (win) isn't on a wall."],
    [
      "an opening runs past the wall's end",
      (l) => (l.openings[2]!.to = 14.6),
      "Opening 3 (win) isn't on a wall.",
    ],
    [
      "a window is between two rooms",
      (l) => (l.openings[9]!.kind = "win"),
      "Opening 10 (win) must be on an outside wall.",
    ],
    [
      "a door leads outside",
      (l) => (l.openings[2]!.kind = "door"),
      "Opening 3 (door) must have a room on both sides.",
    ],
    ["openings overlap", (l) => (l.openings[1]!.from = 5.2), "Opening 1 (slide) overlaps another opening."],
    [
      "the sill is above the head",
      (l) => (l.openings[1]!.sill = 2.4),
      "Opening 2 (win): the sill must be below the head.",
    ],
    [
      "it is taller than the room",
      (l) => (l.openings[1]!.head = 3),
      "Opening 2 (win) is higher than the ceiling.",
    ],
    ["there is no main door", (l) => l.openings.pop(), "There is no main door."],
    [
      "a room has no way in",
      (l) => (l.openings = l.openings.filter((o) => !(o.axis === "x" && o.at === 9))),
      "Store can't be reached from the main door.",
    ],
    [
      "furniture sticks out",
      (l) => (l.furniture[2]!.x = 7.3),
      "Item 3 (sofa) sticks out of Living and dining.",
    ],
    ["furniture is unknown", (l) => (l.furniture[0]!.item = "piano" as never), "Item 1: a known item"],
    [
      "a camera is outside its room",
      (l) => (l.panos.kitchen!.pos = [5, 2, 1.5]),
      "The 360° view in Kitchen is outside the room.",
    ],
    [
      "a camera is inside furniture",
      (l) => (l.stills.living!.from = [5, 2, 1.4]),
      "The still in Living and dining is inside the sofa.",
    ],
    [
      "a doorway leads nowhere",
      (l) => (l.panos.kitchen!.links[0]![0] = "store"),
      'The 360° view in kitchen leads to "store", which has none.',
    ],
  ])("refused, with the reason, when %s", (_, change, problem) => {
    expect(after(change)).toEqual(expect.arrayContaining([expect.stringContaining(problem)]));
  });

  it("anything that isn't a plan is refused, not a crash", () => {
    for (const v of [null, 1, "x", [], {}, { ceiling: 2.9 }, { ...copy(), rooms: { a: null } }])
      expect(layoutProblems(v)).not.toEqual([]);
    expect(after((l) => (l.openings = [null, 5] as never))).not.toEqual([]);
    expect(after((l) => (l.furniture = [null] as never))).toContain(
      "Item 1: a known item, its place, size and turn are needed.",
    );
    expect(after((l) => (l.panos = { living: null } as never))).not.toEqual([]);
  });
});

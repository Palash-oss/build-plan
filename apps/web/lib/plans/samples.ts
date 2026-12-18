import type { BuildingType, Plan, Room } from "@/lib/three/plan";

/**
 * Sample plans per building type, from mockup/newproj.js (the flat is mockup/app.js ROOMS without the
 * balcony). Seed data: replaced by real project plans in Phase 3 and the plan editor in Phase 4c.
 * Room names are plan content, not UI text: they belong to the project.
 */
const R = (n: string, x0: number, y0: number, x1: number, y1: number): Room => ({ n, x0, y0, x1, y1 });

type Sample = { sample: true; plot: [number, number]; floors: Room[][] };

export const SAMPLE_PLANS: Record<BuildingType, Sample> = {
  flat: {
    sample: true,
    plot: [14, 10],
    floors: [
      [
        R("Living and dining", 0, 0, 7.6, 5.6),
        R("Kitchen", 7.6, 0, 10.4, 4.4),
        R("Bedroom 2", 10.4, 0, 14, 4.4),
        R("Corridor", 7.6, 4.4, 14, 5.6),
        R("Entrance", 7.0, 5.6, 9.0, 10),
        R("Bathroom 2", 9.0, 5.6, 11.0, 8.4),
        R("Store", 9.0, 8.4, 11.0, 10),
        R("Bedroom 3", 11.0, 5.6, 14, 10),
        R("Main bedroom", 0, 5.6, 4.6, 10),
        R("Dressing", 4.6, 5.6, 7.0, 7.6),
        R("Main bathroom", 4.6, 7.6, 7.0, 10),
      ],
    ],
  },
  house: {
    sample: true,
    plot: [12, 14],
    floors: [
      [
        R("Living", 0, 0, 6, 5),
        R("Dining", 6, 0, 12, 5),
        R("Kitchen", 8, 5, 12, 9),
        R("Guest bedroom", 0, 5, 4.5, 9.5),
        R("Bathroom", 4.5, 5, 6.5, 7.5),
        R("Stair", 4.5, 7.5, 6.5, 10),
        R("Puja room", 6.5, 5, 8, 7),
        R("Car porch", 7, 9, 12, 14),
      ],
      [
        R("Main bedroom", 0, 0, 6, 5),
        R("Bedroom", 6, 0, 12, 5),
        R("Family lounge", 0, 5, 4.5, 9.5),
        R("Bathroom", 4.5, 5, 6.5, 7.5),
        R("Stair", 4.5, 7.5, 6.5, 10),
        R("Bathroom", 6.5, 5, 8.5, 7.5),
        R("Terrace", 8.5, 5, 12, 9),
      ],
    ],
  },
  shop: {
    sample: true,
    plot: [10, 16],
    floors: [
      [
        R("Showroom", 0, 0, 10, 10),
        R("Billing", 0, 10, 4, 12),
        R("Store room", 4, 10, 10, 14),
        R("Staff toilet", 0, 12, 4, 14),
        R("Loading bay", 0, 14, 10, 16),
      ],
    ],
  },
  office: {
    sample: true,
    plot: [16, 10],
    floors: [
      [
        R("Open workspace", 0, 0, 10, 7),
        R("Meeting room", 10, 0, 16, 4),
        R("Cabin", 10, 4, 13, 7),
        R("Cabin", 13, 4, 16, 7),
        R("Reception", 0, 7, 6, 10),
        R("Pantry", 6, 7, 10, 10),
        R("Toilets", 10, 7, 16, 10),
      ],
    ],
  },
  clinic: {
    sample: true,
    plot: [12, 10],
    floors: [
      [
        R("Waiting area", 0, 0, 6, 5),
        R("Reception", 6, 0, 12, 2.5),
        R("Consultation 1", 6, 2.5, 9, 5),
        R("Consultation 2", 9, 2.5, 12, 5),
        R("Procedure room", 0, 5, 5, 10),
        R("Pharmacy", 5, 5, 8.5, 10),
        R("Toilet", 8.5, 5, 12, 7.5),
        R("Store", 8.5, 7.5, 12, 10),
      ],
    ],
  },
};

export const BUILDING_TYPES = Object.keys(SAMPLE_PLANS) as BuildingType[];

/** A fresh, editable copy of a type's sample plan, showing its top floor cut open. */
export function planOf(t: BuildingType): Plan {
  const s = SAMPLE_PLANS[t];
  return {
    t,
    f: s.floors.length - 1,
    sel: null,
    floors: s.floors.map((fl) => fl.map((r) => ({ ...r }))),
    plot: [...s.plot],
    cut: true,
  };
}

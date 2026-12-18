/**
 * The sample 3-bedroom flat, keyed as in mockup/app.js (ROOMS, PANOS, DOLL). Seed data (sample: true),
 * replaced by the buyer's own flat in Phase 3. Room names are plan content, not UI text.
 */
export type FlatRoomKey =
  | "living"
  | "kitchen"
  | "bed2"
  | "corridor"
  | "foyer"
  | "bath2"
  | "store"
  | "bed3"
  | "master"
  | "dress"
  | "mbath"
  | "balcony";

type FlatRoom = { name: string; x0: number; y0: number; x1: number; y1: number };

const room = (name: string, x0: number, y0: number, x1: number, y1: number): FlatRoom => ({
  name,
  x0,
  y0,
  x1,
  y1,
});

export const SAMPLE_FLAT = {
  sample: true,
  /** Metres, x across, y down the plan. Same order as the mockup. */
  rooms: {
    living: room("Living and dining", 0, 0, 7.6, 5.6),
    kitchen: room("Kitchen", 7.6, 0, 10.4, 4.4),
    bed2: room("Bedroom 2", 10.4, 0, 14, 4.4),
    corridor: room("Corridor", 7.6, 4.4, 14, 5.6),
    foyer: room("Entrance", 7.0, 5.6, 9.0, 10),
    bath2: room("Bathroom 2", 9.0, 5.6, 11.0, 8.4),
    store: room("Store", 9.0, 8.4, 11.0, 10),
    bed3: room("Bedroom 3", 11.0, 5.6, 14, 10),
    master: room("Main bedroom", 0, 5.6, 4.6, 10),
    dress: room("Dressing", 4.6, 5.6, 7.0, 7.6),
    mbath: room("Main bathroom", 4.6, 7.6, 7.0, 10),
    balcony: room("Balcony", 0.5, -1.6, 5.5, 0),
  } satisfies Record<FlatRoomKey, FlatRoom>,
  /** Rooms with a 360° view in the virtual tour. */
  tour: ["living", "kitchen", "master", "bed2", "mbath", "balcony"] as FlatRoomKey[],
  /** Pin positions on the dollhouse render, as fractions of its width and height. */
  pins: [
    ["living", 0.438, 0.71],
    ["kitchen", 0.639, 0.588],
    ["bed2", 0.752, 0.501],
    ["bath2", 0.537, 0.4],
    ["bed3", 0.602, 0.305],
    ["master", 0.242, 0.582],
    ["mbath", 0.337, 0.454],
    ["foyer", 0.443, 0.427],
    ["balcony", 0.5, 0.845],
  ] as [FlatRoomKey, number, number][],
} as const;

/** Floor area in m², one decimal, as the mockup shows it. */
export function roomArea(k: FlatRoomKey): string {
  const r = SAMPLE_FLAT.rooms[k];
  return ((r.x1 - r.x0) * (r.y1 - r.y0)).toFixed(1);
}

export const roomName = (k: FlatRoomKey) => SAMPLE_FLAT.rooms[k].name;
export const hasTour = (k: FlatRoomKey) => SAMPLE_FLAT.tour.includes(k);

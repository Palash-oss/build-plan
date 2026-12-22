import plan from "./layouts/3bhk.json";
import type { Layout } from "./layout";

/**
 * The sample 3-bedroom flat (sample: true), read from its layout: rooms, 360° positions and doorways.
 * Room names are plan content, not UI text.
 */
export type FlatRoomKey = keyof typeof plan.rooms;

type FlatRoom = { name: string; x0: number; y0: number; x1: number; y1: number };
export type Pano = {
  pos: [number, number];
  /** An on-site view of this room exists for the current week. */
  today: boolean;
  look: [number, number];
  links: [FlatRoomKey, number, number][];
};

const layout = plan as unknown as Layout;
const TODAY: FlatRoomKey[] = ["living", "kitchen", "master", "bed2"];

export const SAMPLE_FLAT = {
  sample: true,
  /** Metres, x across, y up the plan. */
  rooms: plan.rooms as Record<FlatRoomKey, FlatRoom>,
  /** Rooms with a 360° view in the virtual tour. */
  tour: Object.keys(plan.panos) as FlatRoomKey[],
  panos: Object.fromEntries(
    Object.entries(layout.panos).map(([k, p]) => [
      k,
      { ...p, pos: [p.pos[0], p.pos[1]], today: TODAY.includes(k as FlatRoomKey) },
    ]),
  ) as Partial<Record<FlatRoomKey, Pano>>,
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
export const panoOf = (k: FlatRoomKey) => SAMPLE_FLAT.panos[k];
/** A tour room from a URL parameter, or the living room. */
export const tourRoom = (k: string | undefined): FlatRoomKey =>
  k && (SAMPLE_FLAT.tour as string[]).includes(k) ? (k as FlatRoomKey) : "living";

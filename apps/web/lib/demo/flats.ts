/**
 * Every flat in the sample project (mockup features.js: TOW, PERF, flat()): three towers, four flats
 * a floor, sold or not and to whom, generated the same way every time from the flat's id. Flat
 * B-1204 is the demo owner's. Sample data (sample: true); Phase 3 reads the developer's real list.
 */
import { PEOPLE } from "./seed";

export const TOWERS = { A: 12, B: 16, C: 14 } as const;
export type Tower = keyof typeof TOWERS;
export const PER_FLOOR = 4;
export const OWN_FLAT = "B-1204";
const DEMO_FLOOR: Record<string, string> = { "B-1201": "A. Joshi", "B-1202": "R. Iyer", "B-1203": "P. Shah" };
const NAMES = ["A. Joshi", "R. Iyer", "P. Shah", "M. Khan", "N. Rao", "S. Patil", "K. Menon", "D. Gupta"];

/** FNV-1a of the id, as 0..1. */
export function rnd(s: string) {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0) / 4294967295;
}

export type Flat = {
  sample: true;
  id: string;
  tower: Tower;
  floor: number;
  /** Flat number as buyers write it: 1204. */
  no: string;
  sold: boolean;
  buyer: string;
  /** Seed counts for flats other than the demo owner's (#30 shows them). */
  dec: number;
  pay: number;
  sn: number;
};

export function flat(tower: Tower, floor: number, n: number): Flat {
  const no = `${floor}${String(n).padStart(2, "0")}`;
  const id = `${tower}-${no}`;
  const r = rnd(id);
  if (id === OWN_FLAT)
    return { sample: true, id, tower, floor, no, sold: true, buyer: PEOPLE.owner, dec: 0, pay: 0, sn: 0 };
  // The hash gives neighbouring ids nearly the same value, so whole floors come out sold or unsold
  // together; the demo floor (B-12xx) came out unsold apart from 1204, which made "post to every
  // buyer on the floor" pointless. The demo floor is fully sold, to its own sample buyers.
  const demoFloor = DEMO_FLOOR[id];
  const sold = !!demoFloor || r > 0.12;
  return {
    sample: true,
    id,
    tower,
    floor,
    no,
    sold,
    buyer: demoFloor ?? (sold ? NAMES[Math.floor(rnd(id + "b") * 8)]! : ""),
    dec: sold && r > 0.55 ? 1 + Math.floor(r * 3) : 0,
    pay: sold && rnd(id + "p") > 0.86 ? 1 : 0,
    sn: sold && rnd(id + "s") > 0.7 ? 1 + Math.floor(rnd(id + "q") * 4) : 0,
  };
}

export const floorFlats = (tower: Tower, floor: number) =>
  Array.from({ length: PER_FLOOR }, (_, i) => flat(tower, floor, i + 1));
export const towerFlats = (tower: Tower) =>
  Array.from({ length: TOWERS[tower] }, (_, f) => floorFlats(tower, f + 1)).flat();
export const allFlats = () => (Object.keys(TOWERS) as Tower[]).flatMap(towerFlats);

/* ---------- All flats (developer) ---------- */

/** What the developer sees for every flat; the demo flat's counts come from the live demo state. */
export function portfolio(live: { decisions: number; snags: number }): Flat[] {
  return allFlats().map((f) => (f.id === OWN_FLAT ? { ...f, dec: live.decisions, sn: live.snags } : f));
}

export function kpis(flats: Flat[]) {
  const sold = flats.filter((f) => f.sold);
  return {
    flats: flats.length,
    sold: sold.length,
    decisions: sold.reduce((t, f) => t + f.dec, 0),
    decisionFlats: sold.filter((f) => f.dec).length,
    overdue: sold.filter((f) => f.pay).length,
    snags: sold.reduce((t, f) => t + f.sn, 0),
  };
}

export type Highlight = "sold" | "dec" | "pay" | "sn";
export const lit = (f: Flat, h: Highlight) =>
  h === "dec" ? f.dec > 0 : h === "pay" ? f.pay > 0 : h === "sn" ? f.sn > 0 : f.sold;

export type NoticeTo = "tower" | "dec" | "pay" | "all";
/** The sold flats a notice goes to. */
export const recipients = (flats: Flat[], to: NoticeTo, tower: Tower) =>
  flats.filter(
    (f) =>
      f.sold && (to === "all" || (to === "tower" ? f.tower === tower : to === "dec" ? f.dec > 0 : f.pay > 0)),
  );

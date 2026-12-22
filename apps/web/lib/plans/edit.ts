/**
 * Plan editor rules (port of mockup/newproj.js): rooms on a 0.5 m grid inside the plot, with undo and
 * redo. Pure, so the limits can be tested without a browser. y runs up the plan, as in lib/three/plan.
 */
import type { BuildingType, Plan, Room } from "@/lib/three/plan";
import { planOf } from "./samples";

export const STEP = 0.5;
/** Smallest room side, in metres. */
export const MIN = 1;
export const MAX_FLOORS = 3;
const HISTORY = 60;

export type Corner = "nw" | "ne" | "sw" | "se";
type Point = [number, number];
type Plot = Plan["plot"];
type Snap = Pick<Plan, "floors" | "sel" | "f">;
export type Editor = { plan: Plan; undo: Snap[]; redo: Snap[] };

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export const snap = (v: number) => Math.round(v / STEP) * STEP;

/** Move a room, kept inside the plot. */
export function moveRoom(r: Room, dx: number, dy: number, [pw, pd]: Plot): Room {
  const w = r.x1 - r.x0;
  const h = r.y1 - r.y0;
  const x0 = clamp(r.x0 + dx, 0, pw - w);
  const y0 = clamp(r.y0 + dy, 0, pd - h);
  return { ...r, x0, y0, x1: x0 + w, y1: y0 + h };
}

/** Drag one corner to a point: the opposite corner stays, and no side gets shorter than 1 m. */
export function resizeRoom(r: Room, c: Corner, [x, y]: Point, [pw, pd]: Plot): Room {
  const px = clamp(x, 0, pw);
  const py = clamp(y, 0, pd);
  return {
    ...r,
    ...(c.includes("w") ? { x0: Math.min(px, r.x1 - MIN) } : { x1: Math.max(px, r.x0 + MIN) }),
    ...(c.includes("n") ? { y1: Math.max(py, r.y0 + MIN) } : { y0: Math.min(py, r.y1 - MIN) }),
  };
}

/** The rectangle between two points, inside the plot. */
export function rectOf(a: Point, b: Point, [pw, pd]: Plot): Omit<Room, "n"> {
  const x = [clamp(a[0], 0, pw), clamp(b[0], 0, pw)];
  const y = [clamp(a[1], 0, pd), clamp(b[1], 0, pd)];
  return { x0: Math.min(...x), y0: Math.min(...y), x1: Math.max(...x), y1: Math.max(...y) };
}

export type EditAction =
  | { type: "load"; t: BuildingType }
  | { type: "floor"; f: number }
  | { type: "addFloor" }
  | { type: "select"; i: number | null; f?: number }
  | { type: "cut"; cut: boolean }
  | { type: "rename"; i: number; n: string }
  /** The finished size and place of a room after a drag. */
  | { type: "place"; i: number; r: Room }
  | { type: "draw"; r: Room }
  | { type: "nudge"; dx: number; dy: number }
  | { type: "remove"; i: number }
  | { type: "undo" }
  | { type: "redo" };

export const newEditor = (t: BuildingType): Editor => ({ plan: { ...planOf(t), f: 0 }, undo: [], redo: [] });

const same = (a: Room, b: Room) => a.x0 === b.x0 && a.y0 === b.y0 && a.x1 === b.x1 && a.y1 === b.y1;
const shot = ({ floors, sel, f }: Plan): Snap => ({ floors, sel, f });

export function edit(e: Editor, a: EditAction): Editor {
  const p = e.plan;
  const rooms = p.floors[p.f]!;
  const look = (patch: Partial<Plan>): Editor => ({ ...e, plan: { ...p, ...patch } });
  /** A change that Undo takes back. */
  const change = (patch: Partial<Plan>): Editor => ({
    plan: { ...p, ...patch },
    undo: [...e.undo, shot(p)].slice(-HISTORY),
    redo: [],
  });
  const withRooms = (rs: Room[]) => p.floors.map((fl, i) => (i === p.f ? rs : fl));

  switch (a.type) {
    case "load":
      // History belongs to the plan: the mockup kept it, so Undo could bring back another building's rooms.
      return newEditor(a.t);
    case "floor":
      return a.f in p.floors ? look({ f: a.f, sel: null }) : e;
    case "addFloor":
      if (p.t !== "house" || p.floors.length >= MAX_FLOORS) return e;
      return change({ floors: [...p.floors, p.floors.at(-1)!], f: p.floors.length, sel: null });
    case "select":
      return look({ f: a.f ?? p.f, sel: a.i });
    case "cut":
      return look({ cut: a.cut });
    case "rename":
      return look({ floors: withRooms(rooms.map((r, i) => (i === a.i ? { ...r, n: a.n } : r))) });
    case "place":
      if (!rooms[a.i] || same(rooms[a.i]!, a.r)) return e;
      return change({ floors: withRooms(rooms.map((r, i) => (i === a.i ? a.r : r))), sel: a.i });
    case "draw":
      if (a.r.x1 - a.r.x0 < MIN || a.r.y1 - a.r.y0 < MIN) return e;
      return change({ floors: withRooms([...rooms, a.r]), sel: rooms.length });
    case "nudge": {
      const r = p.sel === null ? undefined : rooms[p.sel];
      return r ? edit(e, { type: "place", i: p.sel!, r: moveRoom(r, a.dx, a.dy, p.plot) }) : e;
    }
    case "remove":
      return rooms[a.i] ? change({ floors: withRooms(rooms.filter((_, i) => i !== a.i)), sel: null }) : e;
    case "undo": {
      const s = e.undo.at(-1);
      return s ? { plan: { ...p, ...s }, undo: e.undo.slice(0, -1), redo: [...e.redo, shot(p)] } : e;
    }
    case "redo": {
      const s = e.redo.at(-1);
      return s ? { plan: { ...p, ...s }, undo: [...e.undo, shot(p)], redo: e.redo.slice(0, -1) } : e;
    }
  }
}

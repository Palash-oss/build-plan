/**
 * A layout as data (`plan_json`, sections 4 and 5): everything the app and the renderer need to know about
 * a flat. Metres; x to the right, y up the plan, z up. Walls aren't listed: they follow from the rooms.
 */
export type LayoutRoom = {
  name: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  floor: (typeof FLOORS)[number];
  /** Tiled walls. */
  wet?: boolean;
  /** A balcony or terrace: no walls or roof of its own. */
  outdoor?: boolean;
};
export type Opening = {
  /** "y": on the wall along y = `at`, from x = `from` to `to`. "x": the other way round. */
  axis: "x" | "y";
  at: number;
  from: number;
  to: number;
  kind: (typeof KINDS)[number];
  /** Bottom and top above the floor. An "open" side has no wall at all, so neither. */
  sill?: number;
  head?: number;
};
/**
 * `x`, `y` is the middle of the footprint; `w` runs along the item's back, `d` from back to front. At `rot` 0
 * the back is towards +y; `rot` turns it anticlockwise, in degrees. Other keys are the item's own options.
 */
export type Furniture = {
  item: (typeof ITEMS)[number];
  room: string;
  x: number;
  y: number;
  w: number;
  d: number;
  rot: number;
} & Record<string, unknown>;
type P3 = [number, number, number];
export type Layout = {
  ceiling: number;
  rooms: Record<string, LayoutRoom>;
  openings: Opening[];
  furniture: Furniture[];
  /** 360° views: where the camera stands, what to face on arrival, and the doorways (room, x, y). */
  panos: Record<string, { pos: P3; look: [number, number]; links: [string, number, number][] }>;
  stills: Record<string, { from: P3; to: P3; lens: number }>;
};

const FLOORS = ["wood", "tile", "deck"] as const;
const KINDS = ["win", "slide", "door", "main", "arch", "open"] as const;
/** What the renderer can build (worker/livehome/furniture.py). */
export const ITEMS = [
  "armchair",
  "art",
  "bed",
  "bench",
  "bookshelf",
  "coffee_table",
  "counter",
  "desk",
  "dining",
  "floor_lamp",
  "fridge",
  "outdoor_chair",
  "plant",
  "rug",
  "shoe_cabinet",
  "shower",
  "side_table",
  "sideboard",
  "sofa",
  "tv_wall",
  "vanity",
  "wardrobe",
  "wc",
] as const;
/** Flat on the floor or the wall, so a camera may be above or in front of it. */
const FLAT: string[] = ["rug", "art"];

const EPS = 1e-6;
const num = (...v: unknown[]) => v.every((n) => typeof n === "number" && Number.isFinite(n));
const isObject = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);

/** The part of a wall line that a room's edge covers, if any. */
const edge = (r: LayoutRoom, axis: "x" | "y", at: number): [number, number] | null => {
  const on = axis === "y" ? [r.y0, r.y1] : [r.x0, r.x1];
  if (!on.some((c) => Math.abs(c - at) < EPS)) return null;
  return axis === "y" ? [r.x0, r.x1] : [r.y0, r.y1];
};

/** The rooms on each side of an opening, or null where the wall isn't there for its whole width. */
function sides(l: Layout, o: Opening): [string[] | null, string[] | null] {
  const side = (below: boolean) => {
    const here = Object.entries(l.rooms).filter(([, r]) => {
      const e = edge(r, o.axis, o.at);
      const far = o.axis === "y" ? r.y1 : r.x1;
      return e && e[0] < o.to - EPS && e[1] > o.from + EPS && Math.abs(far - o.at) < EPS === below;
    });
    const wide = here.reduce((t, [, r]) => {
      const e = edge(r, o.axis, o.at)!;
      return t + Math.min(e[1], o.to) - Math.max(e[0], o.from);
    }, 0);
    return wide > o.to - o.from - 1e-3 ? here.map(([k]) => k) : null;
  };
  return [side(true), side(false)];
}

/** What is wrong with a plan, in words an admin can act on. Empty when it can be stored and rendered. */
export function layoutProblems(v: unknown): string[] {
  if (!isObject(v)) return ["The plan is not an object."];
  const l = v as unknown as Layout;
  if (!num(l.ceiling) || l.ceiling < 2.2 || l.ceiling > 6)
    return ["The ceiling height must be 2.2 to 6 metres."];
  if (!isObject(l.rooms) || !isObject(l.panos) || !isObject(l.stills))
    return ["Rooms, panos and stills are needed."];
  if (!Array.isArray(l.openings) || !Array.isArray(l.furniture))
    return ["Openings and furniture must be lists."];
  const out: string[] = [];
  const rooms = Object.entries(l.rooms);
  if (!rooms.length || rooms.length > 60) return ["A plan has 1 to 60 rooms."];

  for (const [k, r] of rooms) {
    if (!/^[a-z][a-z0-9_]{0,29}$/.test(k)) out.push(`Room key "${k}" isn't valid.`);
    if (!isObject(r) || !num(r.x0, r.y0, r.x1, r.y1) || typeof r.name !== "string" || !r.name.trim())
      return [...out, `${k}: a name and four corners are needed.`];
    if (r.x1 - r.x0 < 0.6 || r.y1 - r.y0 < 0.6) out.push(`${r.name} is less than 0.6 m across.`);
    if ([r.x0, r.y0, r.x1, r.y1].some((n) => Math.abs(n) > 200)) out.push(`${r.name} is over 200 m away.`);
    if (!FLOORS.includes(r.floor)) out.push(`${r.name}: unknown floor "${String(r.floor)}".`);
  }
  rooms.forEach(([, a], i) => {
    for (const [, b] of rooms.slice(i + 1))
      if (a.x0 < b.x1 - EPS && b.x0 < a.x1 - EPS && a.y0 < b.y1 - EPS && b.y0 < a.y1 - EPS)
        out.push(`${a.name} and ${b.name} overlap.`);
  });

  const next = new Map<string, Set<string>>(rooms.map(([k]) => [k, new Set()]));
  let entrance: string | undefined;
  for (const [i, o] of l.openings.entries()) {
    const at = isObject(o) ? `Opening ${i + 1} (${String(o.kind)})` : `Opening ${i + 1}`;
    if (!isObject(o) || !["x", "y"].includes(o.axis) || !KINDS.includes(o.kind) || !num(o.at, o.from, o.to)) {
      out.push(`${at}: axis, kind, at, from and to are needed.`);
      continue;
    }
    if (o.to - o.from < 0.3) out.push(`${at} is less than 0.3 m wide.`);
    if (o.kind !== "open" && !(num(o.sill, o.head) && o.sill! >= 0 && o.head! > o.sill! + 0.2))
      out.push(`${at}: the sill must be below the head.`);
    else if (o.kind !== "open" && o.head! > l.ceiling) out.push(`${at} is higher than the ceiling.`);
    if (
      l.openings.some(
        (p, j) =>
          j > i &&
          p.axis === o.axis &&
          Math.abs(p.at - o.at) < EPS &&
          p.from < o.to - EPS &&
          o.from < p.to - EPS,
      )
    )
      out.push(`${at} overlaps another opening.`);
    const [a, b] = sides(l, o);
    const inside = (s: string[] | null) => !!s && s.some((k) => !l.rooms[k]!.outdoor);
    if (!a && !b) out.push(`${at} isn't on a wall.`);
    else if ((o.kind === "win" || o.kind === "main") && inside(a) && inside(b))
      out.push(`${at} must be on an outside wall.`);
    else if (["door", "arch", "open"].includes(o.kind) && !(a && b))
      out.push(`${at} must have a room on both sides.`);
    if (o.kind === "main") entrance = (a ?? b)?.[0];
    if (o.kind !== "win")
      for (const p of a ?? [])
        for (const q of b ?? []) {
          next.get(p)!.add(q);
          next.get(q)!.add(p);
        }
  }
  if (!entrance) out.push("There is no main door.");
  else {
    const seen = new Set([entrance]);
    for (const k of seen) next.get(k)!.forEach((n) => seen.add(n));
    for (const [k, r] of rooms) if (!seen.has(k)) out.push(`${r.name} can't be reached from the main door.`);
  }

  /** Half-sizes of the straight box around a turned footprint. */
  const reach = (f: Furniture) => {
    const [c, s] = [Math.abs(Math.cos((f.rot * Math.PI) / 180)), Math.abs(Math.sin((f.rot * Math.PI) / 180))];
    return [(f.w * c + f.d * s) / 2, (f.w * s + f.d * c) / 2] as const;
  };
  const items = l.furniture.filter((f, i) => {
    const at = `Item ${i + 1}`;
    if (!isObject(f) || !ITEMS.includes(f.item) || !num(f.x, f.y, f.w, f.d, f.rot) || f.w <= 0 || f.d <= 0) {
      out.push(`${at}: a known item, its place, size and turn are needed.`);
      return false;
    }
    const r = l.rooms[f.room];
    if (!r) {
      out.push(`${at} (${f.item}) is in an unknown room.`);
      return false;
    }
    const [hx, hy] = reach(f);
    const over = 0.03;
    if (f.x - hx < r.x0 - over || f.x + hx > r.x1 + over || f.y - hy < r.y0 - over || f.y + hy > r.y1 + over)
      out.push(`${at} (${f.item}) sticks out of ${r.name}.`);
    return true;
  });

  const camera = (what: string, room: string, p: unknown) => {
    const r = l.rooms[room];
    if (!r) return out.push(`${what}: unknown room "${room}".`);
    if (!Array.isArray(p) || p.length !== 3 || !num(...p))
      return out.push(`${what} in ${r.name} needs a position.`);
    const [x, y, z] = p as P3;
    if (!(x > r.x0 && x < r.x1 && y > r.y0 && y < r.y1 && z > 0.3 && z < l.ceiling))
      return out.push(`${what} in ${r.name} is outside the room.`);
    const hit = items.find((f) => {
      const [hx, hy] = reach(f);
      return f.room === room && !FLAT.includes(f.item) && Math.abs(x - f.x) < hx && Math.abs(y - f.y) < hy;
    });
    if (hit) out.push(`${what} in ${r.name} is inside the ${hit.item.replace("_", " ")}.`);
  };
  for (const [k, p] of Object.entries(l.panos)) {
    camera("The 360° view", k, p?.pos);
    if (!isObject(p) || !Array.isArray(p.look) || !num(...p.look) || !Array.isArray(p.links))
      out.push(`The 360° view in ${k} needs a direction and doorways.`);
    else
      for (const [to, x, y] of p.links)
        if (!l.panos[to] || !num(x, y)) out.push(`The 360° view in ${k} leads to "${to}", which has none.`);
  }
  for (const [k, s] of Object.entries(l.stills)) {
    camera("The still", k, s?.from);
    if (!isObject(s) || !Array.isArray(s.to) || s.to.length !== 3 || !num(...s.to, s.lens) || s.lens < 8)
      out.push(`The still in ${k} needs a target and a lens.`);
  }
  return out;
}

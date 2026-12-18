/**
 * Plan logic for the instant 3D model, ported from mockup/plan3d.js. Pure: no three.js, no DOM.
 * Plan coordinates are metres; x grows east, y grows north. Rooms are axis-aligned rectangles.
 */

export type BuildingType = "flat" | "house" | "shop" | "office" | "clinic";
export type Room = { n: string; x0: number; y0: number; x1: number; y1: number };
export type Plan = {
  t: BuildingType;
  /** Floor shown (and the top floor cut open in "Look around"). */
  f: number;
  /** Selected room index on floor `f`. */
  sel: number | null;
  floors: Room[][];
  /** Plot width and depth in metres. */
  plot: [number, number];
  /** Cut the top floor's walls so you can see in. */
  cut: boolean;
};

export type OpType = "door" | "arch" | "glassdoor" | "win" | "shopfront";
/** An opening along a wall run, from s0 to s1 along the run, lo to hi above the floor. */
export type Op = {
  s0: number;
  s1: number;
  lo: number;
  hi: number;
  type: OpType;
  into?: 1 | -1;
  main?: boolean;
};
/** A straight piece of wall owned by one room (outside wall) or two rooms (shared wall). */
export type Run = { ax: "h" | "v"; c: number; a: number; b: number; own: number[]; key: string; ops: Op[] };
export type Side = "N" | "S" | "W" | "E";

const OUT = /porch|terrace|balcony|loading|parking|garden|sit-?out|courtyard/i;
const HUB =
  /living|lounge|hall|corridor|passage|lobby|foyer|entrance|dining|workspace|showroom|waiting|reception/i;
export const WET = /bath|toilet|wc|powder|dress/i;

export const isOut = (r: Room) => OUT.test(r.n);
export const isHub = (r: Room) => HUB.test(r.n);
export const area = (r: Room) => (r.x1 - r.x0) * (r.y1 - r.y0);

export type FloorKind = "wood" | "tile" | "stone" | "deck" | "pave";
/** Floor finish by room name: wood for living and bedrooms, tile for wet rooms and kitchens… */
export function floorKind(r: Room): FloorKind {
  const n = r.n;
  if (isOut(r)) return /porch|parking|loading|garden|courtyard/i.test(n) ? "pave" : "deck";
  if (/bath|toilet|wc|powder|kitchen|pantry|store|utility/i.test(n)) return "tile";
  if (
    /showroom|shop|reception|waiting|clinic|pharmacy|procedure|consult|lobby|billing|entrance|foyer/i.test(n)
  )
    return "stone";
  return "wood";
}

/** Split every room edge into runs owned by one room (outside) or two rooms (shared). */
export function runsFor(rs: Room[]): Run[] {
  type Iv = { a: number; b: number; i: number; side: Side };
  const lines = new Map<string, { ax: "h" | "v"; c: number; iv: Iv[] }>();
  rs.forEach((r, i) => {
    const edges: Array<["h" | "v", number, number, number, Side]> = [
      ["h", r.y0, r.x0, r.x1, "S"],
      ["h", r.y1, r.x0, r.x1, "N"],
      ["v", r.x0, r.y0, r.y1, "W"],
      ["v", r.x1, r.y0, r.y1, "E"],
    ];
    for (const [ax, c, a, b, side] of edges) {
      const k = ax + (+c).toFixed(2);
      if (!lines.has(k)) lines.set(k, { ax, c, iv: [] });
      lines.get(k)!.iv.push({ a, b, i, side });
    }
  });
  const runs: Run[] = [];
  for (const L of lines.values()) {
    const pts = [...new Set(L.iv.flatMap((v) => [v.a, v.b]))].sort((p, q) => p - q);
    let cur: Run | null = null;
    for (let j = 0; j < pts.length - 1; j++) {
      const a = pts[j];
      const b = pts[j + 1];
      const m = (a + b) / 2;
      const own = L.iv
        .filter((v) => v.a <= m && v.b >= m)
        .map((v) => v.i)
        .sort((p, q) => p - q);
      const key = own.join(",");
      if (!own.length) {
        cur = null;
        continue;
      }
      if (cur && cur.key === key && Math.abs(cur.b - a) < 1e-6) cur.b = b;
      else {
        cur = { ax: L.ax, c: L.c, a, b, own, key, ops: [] };
        runs.push(cur);
      }
    }
  }
  return runs;
}

const len = (r: Run) => r.b - r.a;
/** Which way a leaf swings: +1 if room `into` lies on the positive side of the run. */
const intoSide = (r: Run, into: Room): 1 | -1 =>
  r.ax === "h" ? (into.y0 >= r.c - 1e-6 ? 1 : -1) : into.x0 >= r.c - 1e-6 ? 1 : -1;

/**
 * Doors between rooms. Hubs connect to each other with wide arches; every other room gets one door to
 * a hub (bathrooms and dressing rooms prefer a bedroom; kitchens and dining get an arch); outdoor
 * rooms get a glass door; any group still cut off gets a door on its longest shared wall.
 * Adds ops to `runs` and returns the links made ("p-q").
 */
export function planDoors(rs: Room[], runs: Run[]): Set<string> {
  const shared = runs.filter((r) => r.own.length === 2);
  const adj: Record<number, Record<number, Run>> = {};
  for (const r of shared) {
    const [p, q] = r.own;
    adj[p] ??= {};
    adj[q] ??= {};
    if (!adj[p][q] || len(adj[p][q]) < len(r)) {
      adj[p][q] = r;
      adj[q][p] = r;
    }
  }
  const link = new Set<string>();
  const add = (p: number, q: number, type: OpType) => {
    const k = `${Math.min(p, q)}-${Math.max(p, q)}`;
    if (link.has(k)) return;
    const r = adj[p]?.[q];
    if (!r || len(r) < 1) return;
    link.add(k);
    const w = type === "arch" ? Math.min(1.6, len(r) - 0.3) : Math.min(0.9, len(r) - 0.25);
    const m = (r.a + r.b) / 2;
    r.ops.push({ s0: m - w / 2, s1: m + w / 2, lo: 0, hi: 2.1, type, into: intoSide(r, rs[q]) });
  };
  const hub = (i: number) => isHub(rs[i]) || isOut(rs[i]);
  const nbOf = (i: number) => Object.keys(adj[i] || {}).map(Number);

  rs.forEach((r, i) => {
    const nb = nbOf(i);
    if (!nb.length) return;
    const best = (a: number[]) => a.sort((p, q) => len(adj[i][q]) - len(adj[i][p]))[0];
    if (hub(i)) {
      nb.filter((j) => hub(j) && !isOut(rs[j]) && !isOut(r)).forEach((j) => add(i, j, "arch"));
      return;
    }
    let j: number | undefined;
    if (WET.test(r.n))
      j = best(nb.filter((k) => /bed|master|guest|dress/i.test(rs[k].n) && !WET.test(rs[k].n)));
    if (j == null) j = best(nb.filter(hub));
    if (j == null) j = best(nb);
    if (j == null) return;
    add(j, i, /kitchen|dining|pantry/i.test(r.n) ? "arch" : "door");
  });

  rs.forEach((r, i) => {
    if (!isOut(r)) return;
    const nb = nbOf(i).filter((j) => !isOut(rs[j]));
    if (nb.length) add(nb.sort((p, q) => len(adj[i][q]) - len(adj[i][p]))[0], i, "glassdoor");
  });

  // connect leftover groups
  const par = rs.map((_, i) => i);
  const fd = (i: number): number => (par[i] === i ? i : (par[i] = fd(par[i])));
  link.forEach((k) => {
    const [p, q] = k.split("-").map(Number);
    par[fd(p)] = fd(q);
  });
  [...shared]
    .sort((p, q) => len(q) - len(p))
    .forEach((r) => {
      const [p, q] = r.own;
      if (fd(p) !== fd(q)) {
        add(p, q, "door");
        par[fd(p)] = fd(q);
      }
    });
  return link;
}

/**
 * Windows on outside walls of 1.4 m or more (bathrooms get high, narrow ones), the main door on the
 * entrance room's outside wall (ground floor), and a full glass front for a shop. Returns the entry run.
 */
export function exteriorOps(rs: Room[], runs: Run[], fi: number, type: BuildingType): Run | null {
  const ext = runs.filter((r) => r.own.length === 1);
  const minY = Math.min(...rs.map((q) => q.y0));
  let entry: Run | null = null;
  if (fi === 0) {
    const cand = ext
      .filter((r) => !isOut(rs[r.own[0]]) && len(r) >= 1.2)
      .map((r) => ({
        r,
        s:
          (/entrance|foyer|reception|waiting|showroom|living|lobby/i.test(rs[r.own[0]].n) ? 10 : 0) +
          (r.ax === "h" && r.c === minY ? 3 : 0) +
          len(r) * 0.1,
      }));
    cand.sort((p, q) => q.s - p.s);
    entry = cand[0]?.r ?? null;
  }
  for (const r of ext) {
    const room = rs[r.own[0]];
    const L = len(r);
    const m = (r.a + r.b) / 2;
    if (isOut(room)) continue;
    const front = type === "shop" && fi === 0 && r.ax === "h" && Math.abs(r.c - minY) < 1e-6;
    if (front) {
      r.ops.push({ s0: r.a + 0.15, s1: r.b - 0.15, lo: 0.1, hi: 2.85, type: "shopfront" });
      continue;
    }
    if (r === entry) {
      r.ops.push({
        s0: m - 0.5,
        s1: m + 0.5,
        lo: 0,
        hi: 2.2,
        type: "door",
        into: intoSide(r, room),
        main: true,
      });
      if (L > 3.6)
        r.ops.push({ s0: m + 0.9, s1: Math.min(r.b - 0.5, m + 2.4), lo: 0.9, hi: 2.2, type: "win" });
      continue;
    }
    if (L < 1.4 || (/stair|store|toilet|wc/i.test(room.n) && L < 2)) continue;
    const wet = /bath|toilet|wc|powder/i.test(room.n);
    const n = Math.max(1, Math.floor(L / 3.2));
    for (let k = 0; k < n; k++) {
      const c = r.a + (L * (k + 0.5)) / n;
      const w = Math.min(wet ? 0.7 : 1.8, L / n - 0.8);
      if (w < 0.5) continue;
      const s0 = c - w / 2;
      const s1 = c + w / 2;
      if (r.ops.some((o) => o.s1 > s0 - 0.2 && o.s0 < s1 + 0.2)) continue;
      r.ops.push(
        wet
          ? { s0, s1, lo: 1.5, hi: 2.1, type: "win" }
          : {
              s0,
              s1,
              lo: /bed|living|lounge|dining/i.test(room.n) && w > 1.5 ? 0.45 : 0.9,
              hi: 2.2,
              type: "win",
            },
      );
    }
  }
  return entry;
}

/** For each room, the sides with a door, arch or glass door, where furniture must not go. */
export function blockedSides(rs: Room[], runs: Run[]): Set<Side>[] {
  const blocked = rs.map(() => new Set<Side>());
  for (const r of runs)
    for (const o of r.ops) {
      if (o.type !== "door" && o.type !== "arch" && o.type !== "glassdoor") continue;
      for (const i of r.own) {
        const q = rs[i];
        blocked[i].add(
          r.ax === "h" ? (Math.abs(r.c - q.y0) < 1e-6 ? "S" : "N") : Math.abs(r.c - q.x0) < 1e-6 ? "W" : "E",
        );
      }
    }
  return blocked;
}

/** Walls and openings for one floor. */
export function layoutFloor(rs: Room[], fi: number, type: BuildingType) {
  const runs = runsFor(rs);
  const links = planDoors(rs, runs);
  const entry = exteriorOps(rs, runs, fi, type);
  return { runs, links, entry, blocked: blockedSides(rs, runs) };
}

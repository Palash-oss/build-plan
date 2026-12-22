"""Where the walls are. A plan lists rooms and openings only; this works out the rest (no Blender here).

A wall line is split where the rooms on either side of it change between "a room" and "nothing", so every
run is either inside (rooms on both sides) or outside (one side), and knows which side is outdoors.
"""

from dataclasses import dataclass
from itertools import pairwise

INSIDE, OUTSIDE = 0.12, 0.23  # thickness, metres
OVERLAP = 0.006  # wall ends stop this far short of the far face of the wall they meet
RAISE = 0.002  # walls along y are this much taller, so tops never share a plane where walls cross
EPS = 1e-6


@dataclass(frozen=True)
class Run:
    """One straight wall. Axis "y" runs along x at y = at; axis "x" runs along y at x = at."""

    axis: str
    at: float
    a: float
    b: float
    out: int  # 0 inside; +1 or -1: the side of `at` that is outdoors

    @property
    def across(self):
        """The two faces: outside walls stand wholly outdoors, so rooms keep their size."""
        if self.out:
            return tuple(sorted((self.at, self.at + self.out * OUTSIDE)))
        return self.at - INSIDE / 2, self.at + INSIDE / 2


@dataclass(frozen=True)
class Box:
    x0: float
    y0: float
    z0: float
    x1: float
    y1: float
    z1: float


def indoor(plan):
    return {k: r for k, r in plan["rooms"].items() if not r.get("outdoor")}


def _merge(spans):
    out = []
    for a, b in sorted(spans):
        if out and a <= out[-1][1] + EPS:
            out[-1][1] = max(out[-1][1], b)
        else:
            out.append([a, b])
    return out


def _covered(spans, a, b):
    return any(s <= a + EPS and e >= b - EPS for s, e in spans)


def runs(plan):
    """Every wall, before openings are cut."""
    lines = {}  # (axis, at) -> (spans of rooms below/left, spans of rooms above/right)
    for r in indoor(plan).values():
        for axis, lo, hi, a, b in (
            ("y", r["y0"], r["y1"], r["x0"], r["x1"]),
            ("x", r["x0"], r["x1"], r["y0"], r["y1"]),
        ):
            lines.setdefault((axis, round(hi, 4)), ([], []))[0].append((a, b))
            lines.setdefault((axis, round(lo, 4)), ([], []))[1].append((a, b))
    out = []
    for (axis, at), (below, above) in sorted(lines.items()):
        below, above = _merge(below), _merge(above)
        cuts = sorted({c for s in below + above for c in s})
        pieces = []
        for a, b in pairwise(cuts):
            lo, hi = _covered(below, a, b), _covered(above, a, b)
            if not (lo or hi):
                continue
            side = 0 if lo and hi else (1 if lo else -1)
            if pieces and pieces[-1][2] == side and abs(pieces[-1][1] - a) < EPS:
                pieces[-1][1] = b
            else:
                pieces.append([a, b, side])
        out += [Run(axis, at, a, b, side) for a, b, side in pieces]
    return out


def _on(o, run):
    return o["axis"] == run.axis and abs(o["at"] - run.at) < 1e-3 and o["from"] < run.b - EPS and o["to"] > run.a + EPS


def openings_on(plan, run):
    """Openings in this run, clipped to it, in order."""
    found = [{**o, "from": max(o["from"], run.a), "to": min(o["to"], run.b)} for o in plan["openings"] if _on(o, run)]
    return sorted(found, key=lambda o: o["from"])


def solid(openings, a, b):
    """The parts of a to b where wall stands on the floor. A window with a sill has wall under it."""
    spans, cur = [], a
    for o in openings:
        if o.get("sill", 0) > 0 or o["to"] < a or o["from"] > b:
            continue
        if o["from"] > cur + EPS:
            spans.append((cur, o["from"]))
        cur = max(cur, o["to"])
    if cur < b - EPS:
        spans.append((cur, b))
    return spans


def panels(openings, a, b, top):
    """What is left of the wall from a to b, floor to `top`, around its openings: (a, b, z0, z1)."""
    out, cur = [], a
    for o in openings:
        lo, hi = max(o["from"], a), min(o["to"], b)
        if hi <= lo:
            continue
        out.append((cur, lo, 0, top))
        if o["kind"] != "open":
            out += [(lo, hi, 0, min(o["sill"], top)), (lo, hi, min(o["head"], top), top)]
        cur = hi
    out.append((cur, b, 0, top))
    return [p for p in out if p[1] - p[0] > EPS and p[3] - p[2] > 1e-4]


def faces(plan):
    """Each wall face seen from inside a room: (room, run, side, a, b, offset of the face from run.at)."""
    out = []
    for run in runs(plan):
        for side in (1, -1):
            if side == run.out:
                continue
            for k, r in indoor(plan).items():
                lo, hi = (r["y0"], r["y1"]) if run.axis == "y" else (r["x0"], r["x1"])
                if abs((lo if side > 0 else hi) - run.at) > 1e-3:
                    continue
                a, b = (r["x0"], r["x1"]) if run.axis == "y" else (r["y0"], r["y1"])
                a, b = max(a, run.a), min(b, run.b)
                if b - a > EPS:
                    out.append((k, run, side, a, b, 0 if run.out else side * INSIDE / 2))
    return out


def swing(plan, o):
    """Which side a door opens to: the main door inwards, others into the room with fewer ways in."""
    ways = {k: 0 for k in plan["rooms"]}
    here = {1: set(), -1: set()}
    for k, r in plan["rooms"].items():
        for p in plan["openings"]:
            lo, hi, a, b = (
                (r["y0"], r["y1"], r["x0"], r["x1"]) if p["axis"] == "y" else (r["x0"], r["x1"], r["y0"], r["y1"])
            )
            for side, edge in ((1, lo), (-1, hi)):
                if abs(edge - p["at"]) < 1e-3 and p["from"] < b - EPS and p["to"] > a + EPS and p["kind"] != "win":
                    ways[k] += 1
                    if p == o:
                        here[side].add(k)
    if not here[1] or not here[-1]:
        return 1 if here[1] else -1
    return 1 if min(ways[k] for k in here[1]) <= min(ways[k] for k in here[-1]) else -1


def _box(run, a, b, z0, z1):
    lo, hi = run.across
    return Box(a, lo, z0, b, hi, z1) if run.axis == "y" else Box(lo, a, z0, hi, b, z1)


def boxes(plan, height):
    """The wall pieces up to `height`, with openings cut out.

    An inside wall's ends reach into the wall it meets but stop just short of its far face, so no two faces
    lie in the same plane (which renders as flicker). Outside walls get a corner block instead.
    """
    out = []
    top = height
    for run in runs(plan):
        height = top + (RAISE if run.axis == "x" else 0)
        reach = 0 if run.out else INSIDE / 2 - OVERLAP
        cur = run.a

        def wall(a, b, z0, z1):
            if b - a < EPS or z1 - z0 < 1e-4:
                return
            a = a - reach if abs(a - run.a) < EPS else a
            b = b + reach if abs(b - run.b) < EPS else b
            out.append(_box(run, a, b, z0, z1))

        for o in openings_on(plan, run):
            wall(cur, o["from"], 0, height)
            if o["kind"] != "open":
                wall(o["from"], o["to"], 0, min(o["sill"], height))
                wall(o["from"], o["to"], min(o["head"], height), height)
            cur = o["to"]
        wall(cur, run.b, 0, height)
    return out + corners(plan, top)


def corners(plan, z1, z0=0, size=OUTSIDE):
    """A block where two outside walls meet at an outer corner."""
    ends = {}
    for run in runs(plan):
        if run.out:
            for end, away in ((run.a, 1), (run.b, -1)):
                x, y = (end, run.at) if run.axis == "y" else (run.at, end)
                ends.setdefault((round(x, 4), round(y, 4)), {})[run.axis] = (run.out, away)
    out = []
    for (x, y), e in sorted(ends.items()):
        # Outer: each wall leads away from the side the other one faces.
        if len(e) == 2 and e["y"][1] == -e["x"][0] and e["x"][1] == -e["y"][0]:
            x0, x1 = sorted((x, x + e["x"][0] * size))
            y0, y1 = sorted((y, y + e["y"][0] * size))
            out.append(Box(x0, y0, z0, x1, y1, z1))
    return out


def slab(plan):
    """The concrete under the flat: a plate per room and a 0.3 m lip outside, meeting without overlaps."""
    lip, z0, z1 = 0.3, -0.35, -0.051
    out = [Box(r["x0"], r["y0"], z0, r["x1"], r["y1"], z1) for r in indoor(plan).values()]
    for run in runs(plan):
        if run.out:
            lo, hi = sorted((run.at, run.at + run.out * lip))
            out.append(Box(run.a, lo, z0, run.b, hi, z1) if run.axis == "y" else Box(lo, run.a, z0, hi, run.b, z1))
    # A balcony's own slab is a touch thinner, so it can pass under the lip.
    for r in plan["rooms"].values():
        if r.get("outdoor"):
            out.append(Box(r["x0"] - 0.1, r["y0"] - 0.1, z0 + 0.01, r["x1"] + 0.1, r["y1"] + 0.1, z1 - 0.001))
    return out + corners(plan, z1, z0, lip)


def clear(plan, axis, at, a, b):
    """Shorten a railing from a to b so it stops at the outer face of any wall it runs into."""
    for run in runs(plan):
        if run.axis != axis and run.out and run.a < at < run.b:
            lo, hi = run.across
            if lo < b <= hi + EPS:
                b = lo
            if lo - EPS <= a < hi:
                a = hi
    return a, b


def bounds(plan, outdoor=False):
    rooms = plan["rooms"].values() if outdoor else indoor(plan).values()
    return (
        min(r["x0"] for r in rooms),
        min(r["y0"] for r in rooms),
        max(r["x1"] for r in rooms),
        max(r["y1"] for r in rooms),
    )

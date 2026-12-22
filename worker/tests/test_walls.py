"""Wall geometry, in plain Python: needs neither Blender nor Docker."""

import json
from pathlib import Path

import pytest

from livehome import walls

LAYOUTS = Path(__file__).parents[2] / "apps/web/lib/plans/layouts"
PLANS = {p.stem: json.loads(p.read_text(encoding="utf-8")) for p in sorted(LAYOUTS.glob("*.json"))}
each_plan = pytest.mark.parametrize("plan", PLANS.values(), ids=PLANS.keys())


def room(x0, y0, x1, y1, **more):
    return {"name": "Room", "x0": x0, "y0": y0, "x1": x1, "y1": y1, "floor": "wood", **more}


def plan_of(rooms, *openings):
    return {"ceiling": 2.9, "rooms": rooms, "openings": list(openings)}


def inside(b, x, y, z):
    return b.x0 < x < b.x1 and b.y0 < y < b.y1 and b.z0 < z < b.z1


def overlap(a, b):
    return all(
        min(getattr(a, f"{k}1"), getattr(b, f"{k}1")) - max(getattr(a, f"{k}0"), getattr(b, f"{k}0")) > 1e-6
        for k in "xy"
    )


def test_finds_the_layouts():
    assert set(PLANS) >= {"2bhk", "3bhk"}


def test_one_room_has_four_outside_walls_and_corners():
    p = plan_of({"a": room(0, 0, 4, 3)})
    assert {(r.axis, r.at, r.out) for r in walls.runs(p)} == {("x", 0, -1), ("x", 4, 1), ("y", 0, -1), ("y", 3, 1)}
    assert len(walls.corners(p, 2.9)) == 4


def test_a_shared_edge_is_one_thin_wall():
    p = plan_of({"a": room(0, 0, 4, 3), "b": room(4, 0, 7, 3)})
    shared = [r for r in walls.runs(p) if r.axis == "x" and r.at == 4]
    assert len(shared) == 1 and shared[0].out == 0
    lo, hi = shared[0].across
    assert hi - lo == pytest.approx(walls.INSIDE)


def test_a_wall_that_turns_from_inside_to_outside_is_split():
    p = plan_of({"a": room(0, 0, 4, 3), "b": room(4, 0, 7, 2)})
    assert [(r.a, r.b, r.out) for r in walls.runs(p) if r.axis == "x" and r.at == 4] == [(0, 2, 0), (2, 3, 1)]
    # Five outer corners; the sixth points into the building and gets no block.
    assert len(walls.corners(p, 2.9)) == 5


@each_plan
def test_openings_are_cut_where_the_plan_says(plan):
    built = walls.boxes(plan, plan["ceiling"])
    for o in plan["openings"]:
        run = next(r for r in walls.runs(plan) if walls._on(o, r))
        v = sum(run.across) / 2
        # Not right at the ends: an open side starts on the middle line of the wall it meets.
        for share in (0.1, 0.5, 0.9):
            u = o["from"] + (o["to"] - o["from"]) * share
            x, y = (u, v) if o["axis"] == "y" else (v, u)
            sill, head = o.get("sill", 0), o.get("head", plan["ceiling"])
            assert not any(inside(b, x, y, (sill + head) / 2) for b in built), o
            if sill:
                assert any(inside(b, x, y, sill / 2) for b in built), o
            if o["kind"] != "open":
                assert any(inside(b, x, y, (head + plan["ceiling"]) / 2) for b in built), o


@each_plan
def test_no_two_overlapping_walls_share_a_top_or_side(plan):
    built = walls.boxes(plan, 2.45)
    for i, a in enumerate(built):
        for b in built[i + 1 :]:
            if not overlap(a, b) or min(a.z1, b.z1) <= max(a.z0, b.z0):
                continue
            assert abs(a.z1 - b.z1) > 1e-4, ("top", a, b)
            for k in ("x0", "x1", "y0", "y1"):
                assert abs(getattr(a, k) - getattr(b, k)) > 1e-4, (k, a, b)


@each_plan
def test_slab_pieces_meet_without_overlapping(plan):
    level = [b for b in walls.slab(plan) if b.z1 == -0.051]
    for i, a in enumerate(level):
        assert not any(overlap(a, b) for b in level[i + 1 :]), a


@each_plan
def test_no_wall_stands_in_a_room(plan):
    for b in walls.boxes(plan, 2.45):
        x, y = (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2
        for r in walls.indoor(plan).values():  # an outside wall may stand on a balcony's edge
            deep = min(x - r["x0"], r["x1"] - x, y - r["y0"], r["y1"] - y)
            assert deep < walls.INSIDE / 2 + 1e-6, (r["name"], b)


def test_panels_leave_the_openings_free():
    window = {"kind": "win", "from": 1, "to": 2, "sill": 0.9, "head": 1.8}
    assert walls.panels([window], 0, 3, 2.1) == [(0, 1, 0, 2.1), (1, 2, 0, 0.9), (1, 2, 1.8, 2.1), (2, 3, 0, 2.1)]
    assert walls.solid([window], 0, 3) == [(0, 3)]
    assert walls.solid([{"kind": "open", "from": 1, "to": 2}], 0, 3) == [(0, 1), (2, 3)]


def test_doors_open_into_the_room_they_serve():
    p = PLANS["3bhk"]
    doors = {(o["axis"], o["at"], o["from"]): walls.swing(p, o) for o in p["openings"] if o["kind"] == "door"}
    assert doors[("y", 4.4, 11.0)] == -1  # bedroom 2 is below the corridor
    assert doors[("y", 5.6, 12.0)] == 1  # bedroom 3 is above it


def test_a_balcony_railing_stops_at_the_wall():
    p = PLANS["2bhk"]
    r = p["rooms"]["balcony"]
    a, b = walls.clear(p, "x", r["x1"], r["y0"], r["y1"])
    assert (a, b) == (r["y0"], -walls.OUTSIDE)


def test_the_renderer_builds_every_item_a_plan_can_name():
    from livehome import furniture

    source = (LAYOUTS.parent / "layout.ts").read_text(encoding="utf-8")
    listed = source.split("export const ITEMS = [")[1].split("]")[0]
    items = [s.strip().strip('"') for s in listed.split(",") if s.strip()]
    assert len(items) > 20
    assert [i for i in items if not callable(getattr(furniture, i, None))] == []

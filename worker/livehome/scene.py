"""A plan as a Blender scene. Ported from render/build.py, with every size and place read from the plan."""

import math
import random

import bpy
from mathutils import Vector

from . import furniture, site, walls
from .kit import Kit
from .materials import Materials

CUT = 2.45  # wall height in the cutaway
SUN_TURN = math.radians(200)


class Scene:
    def __init__(self, plan, cutaway=False, state="finished", stage="electrical"):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        self.plan, self.cutaway, self.stage = plan, cutaway, stage
        self.finished = state == "finished"
        self.s = bpy.context.scene
        self.col = bpy.data.collections.new("flat")
        self.s.collection.children.link(self.col)
        self.m = Materials()
        self.kit = Kit(self.col, self.m)
        self.x0, self.y0, self.x1, self.y1 = walls.bounds(plan)
        self.height = min(CUT, plan["ceiling"]) if cutaway else plan["ceiling"]
        # Finished surfaces appear on site from the stage that puts them there.
        self.floors_done = self.finished or site.done(stage, "paint")
        self.shell()
        self.outside()
        if self.finished:
            furniture.draw(self.kit, plan, furniture.Look(self.m), self.height)
            self.fittings()
        else:
            site.draw(self.kit, plan, self.m, stage, self.height, lights=not cutaway)
        self.light()

    # ------------------------------------------------------------------ building

    def wall_material(self):
        if self.finished or site.done(self.stage, "paint"):
            return self.m.plain("paint", "#EFEDE9", 0.92)
        if site.done(self.stage, "plaster"):
            return self.m.rough("plaster", "#B9B4AB", "#C9C5BC", 2.5, 0.95, 0.15)
        return self.m.brick()

    def floor_material(self, room):
        kind = room["floor"]
        if self.finished or (site.done(self.stage, "flooring") and not room.get("outdoor")):
            if kind == "wood":
                return self.m.planks("oak", "#B48A62", "#9E7550")
            if kind == "deck":
                return self.m.planks("deck", "#7E5A3E", "#6E4E35")
            return self.m.tiles("floor_tile", "#D9D6D0", "#D2CFC8", 0.6)
        return self.m.rough("screed", "#8C877F", "#A39E95", 2.5, 0.95, 0.6)

    def shell(self):
        k, wall = self.kit, self.wall_material()
        for b in walls.boxes(self.plan, self.height):
            k.box("wall", b.x0, b.y0, b.z0, b.x1, b.y1, b.z1, wall)
        edge = self.m.plain("slab_edge", "#CFCAC0", 0.9)
        ceiling = (
            self.m.plain("ceiling", "#F7F6F3", 0.95)
            if self.floors_done
            else self.m.rough("concrete", "#8F8B84", "#A6A29A", 3, 0.95)
        )
        for b in walls.slab(self.plan):
            k.box("slab", b.x0, b.y0, b.z0, b.x1, b.y1, b.z1, edge)
        top = self.plan["ceiling"]
        for name, r in self.plan["rooms"].items():
            x0, y0, x1, y1 = r["x0"], r["y0"], r["x1"], r["y1"]
            k.box(f"floor_{name}", x0, y0, -0.05, x1, y1, 0, self.floor_material(r))
            if r.get("outdoor"):
                self.railing(r)
            elif not self.cutaway:
                k.box("ceiling", x0, y0, top, x1, y1, top + 0.1, ceiling)
        if self.finished:
            for run in walls.runs(self.plan):
                for o in walls.openings_on(self.plan, run):
                    if o["kind"] in ("win", "slide"):
                        self.window(run, o)
                    elif o["kind"] in ("door", "main"):
                        self.door(run, o)
            self.skirting()

    def along(self, run, name, u0, v0, z0, u1, v1, z1, mat, bevel=0.0):
        """A box on a wall: u along it, v across it."""
        v0, v1 = sorted((v0, v1))
        spot = (u0, v0, z0, u1, v1, z1) if run.axis == "y" else (v0, u0, z0, v1, u1, z1)
        return self.kit.box(name, *spot, mat, bevel)

    def window(self, run, o):
        frame = self.m.plain("frame", "#2B2C2E", 0.4, 0.6)
        a, b, sill, head = o["from"], o["to"], o["sill"], o["head"]
        mid, half = sum(run.across) / 2, 0.05
        n = max(1, round((b - a) / 1.3))
        bars = [a, *(a + (b - a) * i / n - 0.025 for i in range(1, n)), b - 0.05]
        for u in bars:
            self.along(run, "frame", u, mid - half, sill, u + 0.05, mid + half, head, frame)
        for z in (sill, head - 0.05):
            self.along(run, "frame", a, mid - half, z, b, mid + half, z + 0.05, frame)
        glass = self.m.plain("glass", "#FFFFFF", 0.0, trans=1.0, ior=1.45)
        self.along(run, "glass", a, mid - 0.006, sill, b, mid + 0.006, head, glass)
        if sill > 0.3:
            inward = -run.out
            white = self.m.plain("trim", "#F4F2EE", 0.5)
            ledge = (mid + inward * half, mid + inward * (half + 0.18))
            self.along(run, "ledge", a - 0.05, ledge[0], sill - 0.02, b + 0.05, ledge[1], sill + 0.01, white)

    def door(self, run, o):
        a, b, head = o["from"], o["to"], o["head"]
        main = o["kind"] == "main"
        trim = self.m.plain("frame", "#2B2C2E", 0.4, 0.6) if main else self.m.plain("trim", "#F4F2EE", 0.5)
        lo, hi = run.across
        # The frame stands 4 mm proud of the cut in the wall, so the two never share a plane.
        for u in (a - 0.04, b - 0.004):
            self.along(run, "door_frame", u, lo - 0.01, 0, u + 0.044, hi + 0.01, head + 0.04, trim)
        self.along(run, "door_frame", a - 0.04, lo - 0.012, head - 0.004, b + 0.04, hi + 0.012, head + 0.042, trim)
        # The leaf stands open by 70 degrees, hinged at the start of the opening.
        side = -run.out if main else walls.swing(self.plan, o)
        mid = (lo + hi) / 2
        hinge = (a, mid) if run.axis == "y" else (mid, a)
        turn = 70 * side if run.axis == "y" else 90 - 70 * side
        leaf = self.kit.at(*hinge, turn)
        leaf.box(
            "door", 0.005, -0.02, 0.01, b - a - 0.01, 0.02, head - 0.01, self.m.plain("door", "#8E6A4C", 0.45), 0.004
        )
        steel = self.m.plain("steel_brushed", "#B9BCBF", 0.3, 1.0)
        for v in (-0.06, 0.02):
            leaf.box("handle", b - a - 0.16, v, 1.0, b - a - 0.05, v + 0.04, 1.02, steel)

    def skirting(self):
        white = self.m.plain("trim", "#F4F2EE", 0.5)
        tile = self.m.tiles("wall_tile", "#EEECE8", "#E9E6E1", 0.3, 2.0, "#c9c4bb", 0.12, 0.002, wall=True)
        for name, run, side, a, b, off in walls.faces(self.plan):
            openings, face = walls.openings_on(self.plan, run), run.at + off
            if self.plan["rooms"][name].get("wet"):
                for u0, u1, z0, z1 in walls.panels(openings, a, b, 2.1):
                    self.along(run, "wall_tile", u0, face, z0, u1, face + side * 0.01, z1, tile)
            else:
                for u0, u1 in walls.solid(openings, a, b):
                    self.along(run, "skirting", u0, face, 0, u1, face + side * 0.012, 0.08, white)

    def railing(self, r):
        """Glass railing on the sides of a balcony that don't touch the building."""
        rail = self.m.plain("frame", "#2B2C2E", 0.4, 0.6)
        glass = self.m.plain("glass", "#FFFFFF", 0.0, trans=1.0, ior=1.45)
        rope = self.m.plain("rope", "#E8742C", 0.7)
        for axis, at, a, b, side in (
            ("y", r["y0"], r["x0"], r["x1"], 1),
            ("y", r["y1"], r["x0"], r["x1"], -1),
            ("x", r["x0"], r["y0"], r["y1"], 1),
            ("x", r["x1"], r["y0"], r["y1"], -1),
        ):
            a, b = walls.clear(self.plan, axis, at, a, b)
            edge = walls.Run(axis, at, a, b, 0)
            built = [w for w in walls.runs(self.plan) if w.axis == axis and abs(w.at - at) < 1e-3]
            if any(w.a < b - 0.1 and w.b > a + 0.1 for w in built):
                continue
            inner = at + side * 0.04
            if not self.finished:
                for z in (0.5, 1.0):
                    self.along(edge, "rope", a, at, z, b, at + side * 0.02, z + 0.02, rope)
                continue
            self.along(edge, "rail_glass", a, at + side * 0.015, 0, b, at + side * 0.025, 1.05, glass)
            self.along(edge, "rail", a, at, 1.05, b, inner, 1.09, rail)
            for u in (a, b - 0.04):
                self.along(edge, "rail_post", u, at, 0, u + 0.04, inner, 1.05, rail)

    def outside(self):
        """Ground far below, towers and trees: only seen through the windows."""
        if self.cutaway:
            return
        k, rnd = self.kit, random.Random(9)
        cx, cy = (self.x0 + self.x1) / 2, (self.y0 + self.y1) / 2
        ground = self.m.rough("ground", "#5E6B52", "#7D8A6E", 0.05, 1)
        k.box("ground", cx - 210, cy - 210, -26, cx + 210, cy + 210, -25.5, ground)
        for i in range(26):
            a = rnd.uniform(math.pi * 0.9, math.pi * 2.1) if i < 20 else rnd.uniform(0, math.pi)
            far, half, h = rnd.uniform(45, 140), rnd.uniform(7, 13), rnd.uniform(20, 75)
            x, y = cx + math.cos(a) * far, cy + math.sin(a) * far
            k.box("tower", x - half, y - half, -25.5, x + half, y + half, -25.5 + h, self.m.facade())
        leaves = self.m.rough("tree", "#3f5a32", "#5b7a45", 1.5, 0.9)
        for _ in range(60):
            size = rnd.uniform(2, 4)
            x, y = cx + rnd.uniform(-67, 73), cy + rnd.uniform(-95, -30)
            k.ball("tree", x, y, -24 + size * 0.4, size, leaves, (1, 1, 0.85))

    # ------------------------------------------------------------------ light

    def fittings(self):
        """Ceiling lights, and a lamp in each bathroom."""
        top = self.plan["ceiling"]
        glow = self.m.plain("downlight", "#FFD9A8", 0.5, emit=6)
        for r in walls.indoor(self.plan).values():
            w, d = r["x1"] - r["x0"], r["y1"] - r["y0"]
            if r.get("wet"):
                self.kit.lamp(r["x0"] + w / 2, r["y0"] + d / 2, top - 0.2, 35, (1, 0.9, 0.78))
            if self.cutaway:
                continue
            nx, ny = max(1, round(w / 2.2)), max(1, round(d / 2.2))
            for i in range(nx):
                for j in range(ny):
                    x, y = r["x0"] + (i + 0.5) * w / nx, r["y0"] + (j + 0.5) * d / ny
                    self.kit.rod("downlight", x, y, top - 0.01, top - 0.001, 0.05, glow, 24)
                    self.kit.lamp(x, y, top - 0.02, 7, (1, 0.93, 0.84), size=0.12)

    def light(self):
        up = math.radians(38 if self.cutaway else 24)
        w = bpy.data.worlds.new("sky")
        self.s.world = w
        w.use_nodes = True
        nodes, bg = w.node_tree.nodes, w.node_tree.nodes["Background"]
        sky = nodes.new("ShaderNodeTexSky")
        sky.sky_type = "MULTIPLE_SCATTERING"
        sky.sun_elevation, sky.sun_rotation, sky.sun_disc, sky.altitude = up, SUN_TURN, False, 60
        w.node_tree.links.new(sky.outputs["Color"], bg.inputs["Color"])
        bg.inputs["Strength"].default_value = 0.9
        d = bpy.data.lights.new("sun", "SUN")
        d.energy, d.angle, d.color = 5.5, math.radians(0.8), (1, 0.93, 0.84)
        sun = bpy.data.objects.new("sun", d)
        self.col.objects.link(sun)
        to = Vector((math.cos(up) * math.sin(SUN_TURN), -math.cos(up) * math.cos(SUN_TURN), math.sin(up)))
        sun.rotation_euler = (-to).to_track_quat("-Z", "Y").to_euler()
        if not self.cutaway:
            self.portals()

    def portals(self):
        """Tell Cycles where daylight comes in, which cuts noise indoors."""
        for run in walls.runs(self.plan):
            for o in walls.openings_on(self.plan, run):
                if o["kind"] not in ("win", "slide") or not run.out:
                    continue
                d = bpy.data.lights.new("portal", "AREA")
                d.cycles.is_portal = True
                d.shape = "RECTANGLE"
                d.size, d.size_y = o["to"] - o["from"], o["head"] - o["sill"]
                u, v, z = (o["from"] + o["to"]) / 2, run.at + run.out * 0.3, (o["sill"] + o["head"]) / 2
                p = bpy.data.objects.new("portal", d)
                self.col.objects.link(p)
                p.location = (u, v, z) if run.axis == "y" else (v, u, z)
                facing = Vector((0, -run.out, 0) if run.axis == "y" else (-run.out, 0, 0))
                # Z up keeps the panel's width along the wall.
                p.rotation_euler = facing.to_track_quat("-Z", "Y").to_euler()

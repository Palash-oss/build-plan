"""The furniture a plan can name (ITEMS in apps/web/lib/plans/layout.ts).

Each function draws one item around its own middle: x from -w/2 to w/2, the back at y = d/2, the front at
-d/2. `f` holds the item's options from the plan and `ceiling` its room's height.
"""

import math


class Look:
    """The materials furniture shares."""

    def __init__(self, m):
        self.m = m
        self.walnut = m.plain("walnut", "#5C4130", 0.45)
        self.oak = m.plain("oak_furniture", "#B08A63", 0.5)
        self.black = m.plain("black", "#1E1F21", 0.5)
        self.brass = m.plain("brass", "#C8A165", 0.25, 1.0)
        self.white = m.plain("lacquer", "#F1EFEA", 0.35)
        self.stone = m.marble("stone", "#ECE9E3", "#A9A39A", 0.12)
        self.steel = m.plain("steel_brushed", "#B9BCBF", 0.3, 1.0)
        self.sofa = self.cloth("#8F8A82")
        self.cushions = [self.cloth(c) for c in ("#2F4A56", "#D9CDB8", "#A9673F")]
        self.linen = self.cloth("#EEEBE5")
        self.shade = m.plain("lampshade", "#F5EBDC", 0.9, emit=2.2)
        self.mirror = m.plain("mirror", "#F2F2F2", 0.02, 1.0)
        self.glass = m.plain("glass", "#FFFFFF", 0.0, trans=1.0, ior=1.45)

    def cloth(self, colour, scale=180):
        return self.m.fabric(f"cloth{colour}{scale}", colour, scale=scale)


def tv_wall(k, f, s, ceiling):
    w, back = f["w"], f["d"] / 2
    k.box("panel", -w / 2, back - 0.05, 0, w / 2, back, ceiling, s.walnut)
    slat = s.m.plain("slat", "#7A5638", 0.5)
    for i in range(int(w / 0.1)):
        x = -w / 2 + 0.02 + i * 0.1
        k.box("slat", x, back - 0.09, 0, x + 0.06, back - 0.05, ceiling, slat)
    k.box("unit", -w / 2 + 0.3, back - 0.55, 0.25, w / 2 - 0.3, back - 0.1, 0.65, s.walnut, 0.01)
    k.box("unit_top", -w / 2 + 0.3, back - 0.56, 0.65, w / 2 - 0.3, back - 0.1, 0.68, s.stone)
    k.box("tv", -0.7, back - 0.17, 1.0, 0.7, back - 0.12, 1.8, s.m.plain("screen", "#0D0E10", 0.08), 0.005)


def plant(k, f, s, ceiling):
    h, z = f.get("h", 1.2), f.get("scale", 0.8)
    leaf = s.m.plain("leaf", "#3E6B37", 0.6, sss=0.15)
    k.rod("pot", 0, 0, 0, 0.42 * z, 0.2 * z, s.m.plain("pot", "#BFB8AC", 0.8), 32, 0.16 * z)
    for _ in range(26):
        a, r = k.rnd.uniform(0, 2 * math.pi), k.rnd.uniform(0.05, 0.32) * z
        turn = (k.rnd.uniform(-0.6, 0.6), k.rnd.uniform(-0.5, 0.5), a)
        up = (0.5 + k.rnd.uniform(0, h - 0.5)) * z
        k.ball("leaf", math.cos(a) * r, math.sin(a) * r, up, 0.14 * z, leaf, (1, 0.32, 0.06), turn)
    k.rod("stem", 0, 0, 0.4 * z, (h - 0.1) * z, 0.012, s.walnut, 8)


def sofa(k, f, s, ceiling):
    x0, y0, w, d, c = -f["w"] / 2, -f["d"] / 2, f["w"], f["d"], s.sofa
    k.box("base", x0, y0, 0.12, x0 + w, y0 + d, 0.42, c, 0.03, 3)
    k.box("back", x0, y0 + d - 0.22, 0.4, x0 + w, y0 + d, 0.82, c, 0.06, 4)
    # Arms stand a little proud of the base and back, so no two faces share a plane.
    for x in (x0 - 0.005, x0 + w - 0.195):
        k.box("arm", x, y0 - 0.005, 0.4, x + 0.2, y0 + d - 0.05, 0.62, c, 0.06, 4)
    n = max(2, round((w - 0.4) / 0.8))
    cw = (w - 0.4) / n
    for i in range(n):
        x = x0 + 0.2 + i * cw
        k.box("seat", x + 0.01, y0 + 0.03, 0.42, x + cw - 0.01, y0 + d - 0.2, 0.58, c, 0.06, 5)
        k.box("rest", x + 0.02, y0 + d - 0.38, 0.56, x + cw - 0.02, y0 + d - 0.2, 0.98, c, 0.08, 5)
    for i, m in enumerate(s.cushions):
        x = x0 + 0.35 + i * (w - 0.7) / 2
        tilt = (-14, 0, k.rnd.uniform(-8, 8))
        k.box("cushion", x - 0.21, y0 + d - 0.48, 0.6, x + 0.21, y0 + d - 0.34, 1.0, m, 0.06, 5, tilt)
    legs(k, w, d, 0.04, 0.12, s.black, 0.08)


def legs(k, w, d, size, top, mat, inset):
    for x in (-w / 2 + inset, w / 2 - inset - size):
        for y in (-d / 2 + inset, d / 2 - inset - size):
            k.box("leg", x, y, 0, x + size, y + size, top, mat)


def rug(k, f, s, ceiling):
    m = s.cloth(f.get("colour", "#CFC6B6"), 90)
    k.box("rug", -f["w"] / 2, -f["d"] / 2, 0, f["w"] / 2, f["d"] / 2, 0.012, m)


def coffee_table(k, f, s, ceiling):
    r = f["w"] / 2
    k.rod("top", 0, 0, 0.38, 0.42, r, s.stone, 64)
    k.rod("base", 0, 0, 0, 0.38, r * 0.7, s.walnut, 64)
    k.box("book", -0.15, -0.2, 0.42, 0.15, 0.02, 0.46, s.cushions[1])
    k.box("book", -0.13, -0.18, 0.46, 0.12, 0, 0.48, s.cushions[0])
    k.rod("vase", 0.2, 0.2, 0.42, 0.62, 0.07, s.m.plain("ceramic", "#E7E2D8", 0.3), 32, 0.05)


def armchair(k, f, s, ceiling):
    x, y, c = f["w"] / 2, f["d"] / 2, s.cloth(f.get("colour", "#2F4A56"))
    k.box("seat", -x, -y, 0.12, x, y, 0.42, c, 0.05, 4)
    k.box("back", -x, y - 0.2, 0.4, x, y, 0.85, c, 0.06, 4)
    if f.get("arms", True):
        for a in (-x - 0.005, x - 0.145):
            k.box("arm", a, -y - 0.005, 0.4, a + 0.15, y - 0.05, 0.62, c, 0.05, 4)


def floor_lamp(k, f, s, ceiling):
    k.rod("foot", 0, 0, 0, 0.02, 0.16, s.black)
    k.rod("pole", 0, 0, 0.02, 1.55, 0.012, s.brass, 12)
    k.rod("shade", 0, 0, 1.4, 1.75, 0.22, s.shade, 48, 0.17)
    k.lamp(0, 0, 1.5, 60, (1, 0.82, 0.6), 0.15)


def dining(k, f, s, ceiling):
    w, d = f["w"], f["d"]
    k.box("top", -w / 2, -d / 2, 0.72, w / 2, d / 2, 0.76, s.walnut, 0.01)
    legs(k, w, d, 0.06, 0.72, s.walnut, 0.1)
    per = max(1, f.get("seats", 4) // 2)
    for i in range(per):
        x = (i - (per - 1) / 2) * 0.6
        for side in (1, -1):
            chair(k.at(x, side * (d / 2 + 0.3), 0 if side > 0 else 180), s)
    for x in (-w / 4, w / 4) if w > 1.6 else (0,):
        k.rod("cord", x, 0, 1.95, ceiling, 0.004, s.black, 6)
        k.rod("pendant", x, 0, 1.75, 1.95, 0.22, s.brass, 48, 0.04)
        k.lamp(x, 0, 1.7, 45, (1, 0.8, 0.55), 0.08)


def chair(k, s):
    k.box("seat", -0.22, -0.22, 0.44, 0.22, 0.22, 0.48, s.oak, 0.02)
    k.box("back", -0.2, 0.2, 0.48, 0.2, 0.24, 0.9, s.oak, 0.015)
    legs(k, 0.44, 0.44, 0.03, 0.44, s.oak, 0.02)


def sideboard(k, f, s, ceiling):
    k.box("sideboard", -f["w"] / 2, -f["d"] / 2, 0.1, f["w"] / 2, f["d"] / 2, 0.85, s.walnut, 0.01)


def art(k, f, s, ceiling):
    w, d, h, z = f["w"], f["d"] / 2, f.get("h", 1.0), f.get("z", 1.3)
    colour, vein = f.get("colour", "#C9B79C"), f.get("vein", "#3E4C57")
    k.box("frame", -w / 2, -d + 0.01, z, w / 2, d, z + h, s.black)
    picture = s.m.marble(f"art{colour}{vein}", colour, vein, 0.8, 0.7)
    k.box("art", -w / 2 + 0.05, -d, z + 0.05, w / 2 - 0.05, -d + 0.01, z + h - 0.05, picture)


def bookshelf(k, f, s, ceiling):
    x, y, h = f["w"] / 2, f["d"] / 2, 2.2
    k.box("back", -x, y - 0.04, 0, x, y, h, s.oak)
    for a in (-x, x - 0.04):
        k.box("side", a, -y, 0, a + 0.04, y, h, s.oak)
    k.box("top", -x, -y, h - 0.02, x, y, h + 0.02, s.oak)
    covers = [*s.cushions, s.linen, s.walnut]
    for i in range(5):
        z, a = 0.35 + i * 0.42, -x + 0.1
        k.box("shelf", -x + 0.05, -y + 0.02, z, x - 0.05, y - 0.04, z + 0.02, s.walnut)
        while i < 4 and a < x - 0.2:
            w, up = k.rnd.uniform(0.03, 0.06), k.rnd.uniform(0.22, 0.33)
            k.box("book", a, -y + 0.08, z + 0.02, a + w, y - 0.06, z + 0.02 + up, k.rnd.choice(covers))
            a += w + 0.005 + (0.2 if k.rnd.random() < 0.08 else 0)


def outdoor_chair(k, f, s, ceiling):
    x, y, c = f["w"] / 2, f["d"] / 2, s.cloth("#B9AE9B")
    k.box("seat", -x, -y, 0.2, x, y, 0.45, c, 0.05, 3)
    k.box("back", -x, y - 0.1, 0.45, x, y, 0.8, c, 0.04, 3)


def side_table(k, f, s, ceiling):
    k.rod("table", 0, 0, 0, 0.45, f["w"] / 2, s.black, 32)


def counter(k, f, s, ceiling):
    """A kitchen run. `fit`: "sink" or "hob", `at` metres along from the middle."""
    x, y, at = f["w"] / 2, f["d"] / 2, f.get("at", 0)
    k.box("plinth", -x, -y + 0.05, 0, x, y - 0.05, 0.1, s.black)
    k.box("units", -x, -y, 0.1, x, y, 0.86, s.white, 0.005)
    k.box("top", -x - 0.02, -y - 0.02, 0.86, x + 0.02, y + 0.02, 0.9, s.stone)
    n = max(1, round(f["w"] / 0.6))
    for i in range(n):
        c = -x + (i + 0.5) * f["w"] / n
        k.box("handle", c - 0.15, -y - 0.015, 0.75, c + 0.15, -y, 0.77, s.brass)
    splash = s.m.tiles("splashback", "#E9E4DA", "#E3DED3", 0.075, 2.0, "#cfc8bb", 0.1, 0.0015, wall=True)
    if f.get("fit") == "sink":
        k.box("splash", -x, y + 0.02, 0.9, x, y + 0.035, 1.05, splash)
        k.box("sink", at - 0.35, -0.2, 0.82, at + 0.35, 0.2, 0.903, s.steel)
        k.rod("tap", at, y - 0.07, 0.9, 1.2, 0.015, s.steel, 12)
    if f.get("fit") == "hob":
        k.box("splash", -x, y + 0.02, 0.9, x, y + 0.035, 1.45, splash)
        k.box("hob", at - 0.4, -0.2, 0.9, at + 0.4, 0.25, 0.905, s.black)
        k.box("hood", at - 0.35, -0.15, 1.6, at + 0.35, y, 1.75, s.steel)
        k.box("duct", at - 0.1, 0.1, 1.75, at + 0.1, y, ceiling, s.steel)
        for a, b in ((-x, at - 0.45), (at + 0.45, x)):
            if b - a > 0.2:
                k.box("cabinet", a, y - 0.38, 1.45, b, y, 2.25, s.white, 0.005)
    k.lamp(0, -y - 0.6, ceiling - 0.15, 40, (1, 0.88, 0.72))


def fridge(k, f, s, ceiling):
    k.box("fridge", -f["w"] / 2, -f["d"] / 2, 0, f["w"] / 2, f["d"] / 2, 1.85, s.steel, 0.01)
    for z in (0.75, 1.0):
        k.box("handle", f["w"] / 2 - 0.09, -f["d"] / 2 - 0.03, z, f["w"] / 2 - 0.06, -f["d"] / 2, z + 0.2, s.black)


def bed(k, f, s, ceiling):
    w, l = f["w"], f["d"]
    k.box("frame", -w / 2 - 0.05, -l / 2, 0, w / 2 + 0.05, l / 2, 0.3, s.oak, 0.01)
    k.box("mattress", -w / 2, -l / 2 + 0.05, 0.3, w / 2, l / 2, 0.52, s.linen, 0.05, 4)
    k.box("duvet", -w / 2 - 0.03, -l / 2 + 0.1, 0.5, w / 2 + 0.03, l / 2 - 0.55, 0.6, s.linen, 0.06, 5)
    k.box("headboard", -w / 2 - 0.1, l / 2, 0, w / 2 + 0.1, l / 2 + 0.1, 1.15, s.cloth("#6E665C"), 0.03, 3)
    for x in (-w / 4, w / 4):
        k.box("pillow", x - 0.33, l / 2 - 0.52, 0.52, x + 0.33, l / 2 - 0.12, 0.68, s.linen, 0.07, 5, (-12, 0, 0))
    if f.get("throw"):
        y = -l / 2 + 0.35
        k.box("throw", -w / 2 - 0.04, y, 0.58, w / 2 + 0.04, y + 0.5, 0.63, s.cloth("#7D8B72"), 0.02, 3)
    for side in (-1, 1):
        x, y = side * (w / 2 + 0.35), l / 2 - 0.24
        k.box("nightstand", x - 0.25, y - 0.21, 0, x + 0.25, y + 0.22, 0.5, s.walnut, 0.01)
        k.rod("lamp_base", x, y, 0.5, 0.85, 0.06, s.brass, 16)
        k.rod("lamp_shade", x, y, 0.8, 1.05, 0.15, s.shade, 40, 0.12)
        k.lamp(x, y, 0.9, 18)


def bench(k, f, s, ceiling):
    x, y = f["w"] / 2, f["d"] / 2
    k.box("bench", -x, -y, 0, x, y, 0.45, s.cloth("#6E665C"), 0.03, 3)


def wardrobe(k, f, s, ceiling):
    x, y = f["w"] / 2, f["d"] / 2
    m = s.m.plain(f"wardrobe{f['colour']}", f["colour"], 0.5) if f.get("colour") else s.white
    k.box("wardrobe", -x, -y, 0, x, y, min(2.4, ceiling), m, 0.005)
    n = max(2, round(f["w"] / 0.55))
    for i in range(1, n):
        a = -x + i * f["w"] / n
        k.box("gap", a - 0.002, -y - 0.001, 0.05, a + 0.002, -y + 0.01, 2.35, s.black)
    if f.get("handles"):
        for i in range(n):
            a = -x + (i + 0.85) * f["w"] / n
            k.box("handle", a, -y - 0.015, 1.0, a + 0.02, -y, 1.5, s.brass)


def desk(k, f, s, ceiling):
    w, d, c = f["w"], f["d"], s.cushions[0]
    k.box("top", -w / 2, -d / 2, 0.72, w / 2, d / 2, 0.76, s.walnut, 0.01)
    legs(k, w, d, 0.04, 0.72, s.black, 0.05)
    y = -d / 2 - 0.1
    k.box("chair_seat", -0.23, y - 0.45, 0.44, 0.23, y, 0.5, c, 0.03, 3)
    k.box("chair_back", -0.23, y - 0.48, 0.5, 0.23, y - 0.41, 0.95, c, 0.03, 3)
    k.rod("chair_stem", 0, y - 0.22, 0.03, 0.44, 0.03, s.black, 16)
    k.rod("chair_foot", 0, y - 0.22, 0, 0.03, 0.24, s.black, 32)


def shoe_cabinet(k, f, s, ceiling):
    x, y = f["w"] / 2, f["d"] / 2
    k.box("cabinet", -x, -y, 0.15, x, y, 0.9, s.walnut, 0.01)
    k.box("mirror", -x + 0.2, y - 0.02, 1.2, x - 0.2, y, 2.0, s.mirror)


def vanity(k, f, s, ceiling):
    x, y = f["w"] / 2, f["d"] / 2
    k.box("cabinet", -x, -y, 0.45, x, y, 0.85, s.walnut, 0.01)
    k.box("top", -x, -y - 0.02, 0.85, x, y, 0.88, s.stone)
    k.rod("basin", 0, 0, 0.88, 1.0, 0.18, s.white, 40, 0.2)
    k.rod("tap", 0, y - 0.05, 0.88, 1.12, 0.012, s.steel, 12)
    k.box("mirror", -x + 0.05, y - 0.02, 1.15, x - 0.05, y, 1.95, s.mirror)


def wc(k, f, s, ceiling):
    x, y = f["w"] / 2, f["d"] / 2
    k.box("bowl", -x, -y, 0, x, y - 0.18, 0.4, s.white, 0.08, 4)
    k.box("cistern", -x + 0.02, y - 0.18, 0.3, x - 0.02, y, 0.75, s.white, 0.03, 3)


def shower(k, f, s, ceiling):
    x, y = f["w"] / 2, f["d"] / 2
    k.box("screen", -x, -y, 0, -x + 0.01, y, 2.0, s.glass)
    k.box("tray", -x, -y, 0, x, y, 0.03, s.m.tiles("shower_floor", "#9E9A94", "#96928b", 0.1))
    k.rod("head", 0, 0, 2.05, 2.08, 0.12, s.steel, 32)
    k.rod("arm", 0, 0, 2.08, ceiling, 0.01, s.steel, 12)


def draw(kit, plan, look, ceiling):
    for i, f in enumerate(plan["furniture"]):
        item = globals()[f["item"]]
        item(kit.at(f["x"], f["y"], f["rot"], seed=f"{f['item']}{i}"), f, look, ceiling)

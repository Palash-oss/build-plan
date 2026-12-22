"""The same flat while it is being built: what is finished, and what is lying around, at each stage."""

STAGES = ("blockwork", "electrical", "plaster", "flooring", "paint")


def done(stage, what):
    """True once `what` has been reached at `stage`."""
    return STAGES.index(stage) >= STAGES.index(what)


def draw(kit, plan, mats, stage, top, lights):
    from . import walls

    brick, cement = mats.brick(), mats.plain("cement", "#D8D3C8", 0.95)
    sand = mats.rough("sand", "#B59A6E", "#CDB58A", 8, 1)
    steel, ply = mats.plain("rebar", "#4a3c34", 0.6, 0.7), mats.rough("ply", "#B48D5F", "#C9A274", 3, 0.8)
    rooms = sorted(walls.indoor(plan).values(), key=lambda r: -(r["x1"] - r["x0"]) * (r["y1"] - r["y0"]))
    big = [r for r in rooms if min(r["x1"] - r["x0"], r["y1"] - r["y0"]) > 2.4]

    for i, r in enumerate(big):
        # Materials stand in the corner furthest from the cutaway's camera, where no wall hides them.
        x, y = r["x1"] - 1.65, r["y1"] - 0.95
        if not done(stage, "plaster") and i % 2 == 0:
            for a in range(5):
                for b in range(5):
                    for c in range(5 - i // 2):
                        p = (x + a * 0.235, y + b * 0.115, c * 0.085)
                        kit.box("brick", *p, p[0] + 0.225, p[1] + 0.105, p[2] + 0.08, brick, 0.005)
        else:
            for c in range(3):
                kit.box("bag", x, y + c * 0.02, c * 0.15, x + 0.6, y + 0.4 + c * 0.02, (c + 1) * 0.15, cement, 0.05, 4)
                kit.box("bag", x + 0.65, y, c * 0.15, x + 1.25, y + 0.4, (c + 1) * 0.15, cement, 0.05, 4)
    if big and not done(stage, "flooring"):
        r = big[0]
        cx, cy = (r["x0"] + r["x1"]) / 2, (r["y0"] + r["y1"]) / 2
        kit.rod("sand", cx, cy + 0.6, 0, 0.55, 1.0, sand, 48, 0.05)
        kit.box("plank", cx - 1.25, cy - 1.0, 0.9, cx + 1.25, cy - 0.7, 0.95, ply)
        for x in (cx - 1.05, cx + 1.0):
            kit.box("trestle", x, cy - 1.05, 0, x + 0.05, cy - 0.65, 0.9, steel)
        kit.rod("bucket", cx + 1.5, cy, 0, 0.32, 0.13, mats.plain("bucket", "#2d3035", 0.6), 32, 0.16)
    if len(big) > 1 and not done(stage, "plaster"):
        r = big[1]
        for i in range(12):
            y = r["y0"] + 0.4 + i * 0.04
            kit.box("bar", r["x0"] + 0.3, y, 0.02, r["x1"] - 0.3, y + 0.02, 0.04, steel)
    if stage == "electrical":
        conduits(kit, plan, mats, top)
    if lights:
        glow = mats.plain("bulb", "#FFE6B3", 0.3, emit=20)
        for r in rooms:
            x, y = (r["x0"] + r["x1"]) / 2, (r["y0"] + r["y1"]) / 2
            kit.lamp(x, y, 2.5, 25, (1, 0.85, 0.6), 0.03)
            kit.ball("bulb", x, y, 2.5, 0.04, glow)
            kit.rod("cord", x, y, 2.5, top, 0.004, mats.plain("black", "#1E1F21", 0.5), 6)


def conduits(kit, plan, mats, top):
    """Orange pipes chased into the walls: down to a switch box, and along at socket height."""
    from . import walls

    pipe, box = mats.plain("conduit", "#E06A28", 0.55), mats.plain("switch_box", "#E9E7E2", 0.5)
    for _, run, side, a, b, off in walls.faces(plan):
        for lo, hi in walls.solid(walls.openings_on(plan, run), a, b):
            if hi - lo < 1.6:
                continue
            near, far = sorted((run.at + off, run.at + off + side * 0.02))

            def put(name, u0, u1, z0, z1, mat, deep=0.0):
                n, f = (near - deep, far) if side < 0 else (near, far + deep)
                spot = (u0, n, z0, u1, f, z1) if run.axis == "y" else (n, u0, z0, f, u1, z1)
                kit.box(name, *spot, mat)

            drops = (lo + 0.35, hi - 0.35)
            for u in drops:
                put("conduit", u, u + 0.03, 0.3, top, pipe)
                put("switch_box", u - 0.04, u + 0.08, 1.1, 1.2, box, 0.01)
            put("conduit", drops[0], drops[1], 0.3, 0.33, pipe)

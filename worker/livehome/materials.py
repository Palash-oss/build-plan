"""Materials, all drawn by nodes (no image files). Ported from render/build.py."""

import bpy

SOCKET = {
    "trans": "Transmission Weight",
    "ior": "IOR",
    "sheen": "Sheen Weight",
    "emit": "Emission Strength",
    "sss": "Subsurface Weight",
}


def rgb(h):
    c = [int(h[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


class Materials:
    """Makes each material once, by name."""

    def __init__(self):
        self.made = {}

    def plain(self, name, colour="#CCCCCC", rough=0.6, metal=0.0, **extra):
        if name in self.made:
            return self.made[name]
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        p = m.node_tree.nodes["Principled BSDF"].inputs
        p["Base Color"].default_value = (*rgb(colour), 1)
        p["Roughness"].default_value = rough
        p["Metallic"].default_value = metal
        for k, v in extra.items():
            p[SOCKET[k]].default_value = v
        if extra.get("emit"):
            p["Emission Color"].default_value = (*rgb(colour), 1)
        self.made[name] = m
        return m

    def _textured(self, name, build, **kw):
        if name not in self.made:
            m = self.plain(name, **kw)
            build(_Graph(m.node_tree))
        return self.made[name]

    def planks(self, name, c1, c2, turn=0.0):
        def build(g):
            v = g.coords(turn=turn)
            br = g.bricks(v, c1, c2, "#3b2a1c", 1.4, 0.19, 0.0025, offset=0.37)
            wave = g.node("ShaderNodeTexWave", Scale=6, Distortion=7, Detail=3)
            g.link(g.mapping(v, (0.15, 4, 1)), wave.inputs["Vector"])
            g.colour(g.multiply(br.outputs["Color"], wave.outputs["Color"], 0.25))
            g.bump(br.outputs["Fac"], 0.35, 0.002)

        return self._textured(name, build, rough=0.38)

    def tiles(self, name, c1, c2, size=0.6, ratio=1.0, joint="#9a9690", rough=0.25, gap=0.003, wall=False):
        def build(g):
            v = g.coords()
            br = g.bricks(g.upright(v) if wall else v, c1, c2, joint, size * ratio, size, gap)
            g.colour(br.outputs["Color"])
            g.bump(br.outputs["Fac"], 0.3, 0.002)

        return self._textured(name, build, rough=rough)

    def marble(self, name, base, vein, rough=0.15, scale=1.5):
        def build(g):
            nz = g.noise(g.coords(), scale, 12, Distortion=2.5)
            g.colour(g.ramp(nz.outputs["Fac"], ((0.47, base), (0.5, vein), (0.53, base))))

        return self._textured(name, build, rough=rough)

    def fabric(self, name, colour, rough=0.95, scale=180):
        def build(g):
            g.bump(g.noise(g.coords(), scale).outputs["Fac"], 0.25, 0.002)

        return self._textured(name, build, colour=colour, rough=rough, sheen=0.6)

    def rough(self, name, c1, c2, scale=4, rough=0.9, depth=0.4):
        def build(g):
            v = g.coords()
            g.colour(g.ramp(g.noise(v, scale, 10).outputs["Fac"], ((0, c1), (1, c2))))
            g.bump(g.noise(v, 60).outputs["Fac"], depth, 0.003)

        return self._textured(name, build, rough=rough)

    def brick(self):
        def build(g):
            v = g.coords()
            br = g.bricks(g.upright(v), "#9c4a30", "#b8653f", "#a9a196", 0.23, 0.085, 0.012, offset=0.5)
            g.colour(g.multiply(br.outputs["Color"], g.noise(v, 40).outputs["Color"], 0.35))
            g.bump(br.outputs["Fac"], 0.6, 0.006)

        return self._textured("brick", build, rough=0.95)

    def facade(self):
        def build(g):
            br = g.bricks(g.upright(g.coords()), "#4a5560", "#6b7782", "#d9d4ca", 3.2, 3.0, 0.5)
            g.colour(br.outputs["Color"])

        return self._textured("facade", build, rough=0.5)


class _Graph:
    """Short names for building a node graph that ends in the material's Principled BSDF."""

    def __init__(self, tree):
        self.t = tree
        self.out = tree.nodes["Principled BSDF"].inputs

    def node(self, kind, **values):
        n = self.t.nodes.new(kind)
        for k, v in values.items():
            n.inputs[k].default_value = v
        return n

    def link(self, a, b):
        self.t.links.new(a, b)

    def mapping(self, v, scale=(1, 1, 1), turn=0.0):
        m = self.node("ShaderNodeMapping", Scale=scale, Rotation=(0, 0, turn))
        self.link(v, m.inputs["Vector"])
        return m.outputs["Vector"]

    def coords(self, turn=0.0):
        return self.mapping(self.node("ShaderNodeTexCoord").outputs["Object"], turn=turn)

    def upright(self, v):
        """(x + y, z): the same pattern on walls along x and along y."""
        sep, add, out = (self.node(f"ShaderNode{k}") for k in ("SeparateXYZ", "Math", "CombineXYZ"))
        self.link(v, sep.inputs[0])
        self.link(sep.outputs["X"], add.inputs[0])
        self.link(sep.outputs["Y"], add.inputs[1])
        self.link(add.outputs[0], out.inputs["X"])
        self.link(sep.outputs["Z"], out.inputs["Y"])
        return out.outputs[0]

    def bricks(self, v, c1, c2, joint, width, height, gap, offset=0.0):
        b = self.node(
            "ShaderNodeTexBrick",
            Color1=(*rgb(c1), 1),
            Color2=(*rgb(c2), 1),
            Mortar=(*rgb(joint), 1),
            Scale=1,
        )
        b.inputs["Mortar Size"].default_value = gap
        b.inputs["Brick Width"].default_value = width
        b.inputs["Row Height"].default_value = height
        b.offset = offset
        self.link(v, b.inputs["Vector"])
        return b

    def noise(self, v, scale, detail=2, **more):
        n = self.node("ShaderNodeTexNoise", Scale=scale, Detail=detail, **more)
        self.link(v, n.inputs["Vector"])
        return n

    def ramp(self, fac, stops):
        r = self.node("ShaderNodeValToRGB")
        e = r.color_ramp.elements
        while len(e) < len(stops):
            e.new(0.5)
        for el, (at, colour) in zip(e, stops):
            el.position = at
        for el, (at, colour) in zip(e, stops):
            el.color = (*rgb(colour), 1)
        self.link(fac, r.inputs["Fac"])
        return r.outputs["Color"]

    def multiply(self, a, b, factor):
        m = self.node("ShaderNodeMix")
        m.data_type, m.blend_type = "RGBA", "MULTIPLY"
        m.inputs["Factor"].default_value = factor
        self.link(a, m.inputs[6])
        self.link(b, m.inputs[7])
        return m.outputs[2]

    def colour(self, c):
        self.link(c, self.out["Base Color"])

    def bump(self, height, strength, distance):
        b = self.node("ShaderNodeBump", Strength=strength, Distance=distance)
        self.link(height, b.inputs["Height"])
        self.link(b.outputs["Normal"], self.out["Normal"])

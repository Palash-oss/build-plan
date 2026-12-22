"""Shapes and lamps, placed in the scene through one transform."""

import math
import random

import bmesh
import bpy
from mathutils import Euler, Matrix


class Kit:
    """Draws in its own space; `at()` gives a kit for something standing at x, y and turned by `rot` degrees."""

    def __init__(self, col, mats, matrix=None, seed=""):
        self.col, self.mats = col, mats
        self.matrix = matrix or Matrix.Identity(4)
        self.rnd = random.Random(seed)

    def at(self, x, y, rot=0.0, seed=""):
        turned = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(math.radians(rot), 4, "Z")
        return Kit(self.col, self.mats, self.matrix @ turned, seed)

    def _add(self, name, data, local=None):
        o = bpy.data.objects.new(name, data)
        self.col.objects.link(o)
        o.matrix_world = self.matrix @ (local or Matrix.Identity(4))
        return o

    def _mesh(self, name, bm, mat, local=None, smooth=False):
        me = bpy.data.meshes.new(name)
        bm.to_mesh(me)
        bm.free()
        me.materials.append(mat)
        if smooth:
            # Flat ends stay flat, or a cylinder's lid is shaded like a dome.
            for p in me.polygons:
                p.use_smooth = len(p.vertices) <= 4
        return self._add(name, me, local)

    def box(self, name, x0, y0, z0, x1, y1, z1, mat, bevel=0.0, seg=2, tilt=(0, 0, 0)):
        """`tilt` turns the box about its own middle, in degrees."""
        bm = bmesh.new()
        c = ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2) if any(tilt) else (0, 0, 0)
        v = [bm.verts.new((x - c[0], y - c[1], z - c[2])) for z in (z0, z1) for y in (y0, y1) for x in (x0, x1)]
        for f in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)):
            bm.faces.new([v[i] for i in f])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        local = Matrix.Translation(c) @ Euler([math.radians(a) for a in tilt]).to_matrix().to_4x4()
        o = self._mesh(name, bm, mat, local)
        if bevel:
            b = o.modifiers.new("bevel", "BEVEL")
            b.width, b.segments, b.limit_method = bevel, seg, "NONE"
        return o

    def rod(self, name, x, y, z0, z1, r, mat, sides=48, top=None):
        bm = bmesh.new()
        bmesh.ops.create_cone(
            bm, cap_ends=True, segments=sides, radius1=r, radius2=r if top is None else top, depth=z1 - z0
        )
        return self._mesh(name, bm, mat, Matrix.Translation((x, y, (z0 + z1) / 2)), smooth=True)

    def ball(self, name, x, y, z, r, mat, scale=(1, 1, 1), turn=(0, 0, 0)):
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=16, radius=r)
        local = Matrix.Translation((x, y, z)) @ Euler(turn).to_matrix().to_4x4() @ Matrix.Diagonal((*scale, 1))
        return self._mesh(name, bm, mat, local, smooth=True)

    def lamp(self, x, y, z, watts, colour=(1, 0.8, 0.6), soft=0.1, size=None):
        """A point lamp, or with `size` a small panel facing down."""
        d = bpy.data.lights.new("lamp", "AREA" if size else "POINT")
        d.energy, d.color = watts, colour
        if size:
            d.size = size
        else:
            d.shadow_soft_size = soft
        return self._add("lamp", d, Matrix.Translation((x, y, z)))

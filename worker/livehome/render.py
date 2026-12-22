"""One image of a plan: cutaway, still or 360° view, finished or on site."""

import math

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

from . import walls
from .scene import Scene

SIZES = {"cutaway": (1920, 1340), "still": (1600, 1000), "pano": (2048, 1024)}
SAMPLES = {"cutaway": 128, "still": 192, "pano": 192}
#: From above and in front, the same for every plan.
VIEW = Vector((-17, -21, 24))


def camera(scene, kind, room, size):
    plan, s = scene.plan, scene.s
    d = bpy.data.cameras.new("camera")
    o = bpy.data.objects.new("camera", d)
    s.collection.objects.link(o)
    s.camera = o
    d.clip_end = 500
    if kind == "cutaway":
        d.type = "ORTHO"
        o.rotation_euler = (-VIEW).to_track_quat("-Z", "Y").to_euler()
        # Fit the whole building, balconies included, with a margin.
        x0, y0, x1, y1 = walls.bounds(plan, outdoor=True)
        turn = o.rotation_euler.to_matrix().inverted()
        pts = [
            turn @ Vector((x, y, z))
            for x in (x0 - 0.4, x1 + 0.4)
            for y in (y0 - 0.4, y1 + 0.4)
            for z in (-0.35, scene.height)
        ]
        lo = [min(p[i] for p in pts) for i in (0, 1)]
        hi = [max(p[i] for p in pts) for i in (0, 1)]
        d.ortho_scale = 1.06 * max(hi[0] - lo[0], (hi[1] - lo[1]) * size[0] / size[1])
        middle = Vector(((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, 60))
        o.location = o.rotation_euler.to_matrix() @ middle
        s.render.film_transparent = True
    elif kind == "pano":
        d.type, d.panorama_type = "PANO", "EQUIRECTANGULAR"
        o.location = plan["panos"][room]["pos"]
        # The middle of the image looks along +x (tour.js, uvOf).
        o.rotation_euler = (math.radians(90), 0, math.radians(-90))
    else:
        still = plan["stills"][room]
        a, b = Vector(still["from"]), Vector(still["to"])
        o.location, d.lens, d.sensor_width = a, still["lens"], 36
        o.rotation_euler = (b - a).to_track_quat("-Z", "Y").to_euler()
    bpy.context.view_layer.update()
    return o


def device(want):
    """Use a graphics card if asked to and there is one. Returns what will be used."""
    if want == "cpu":
        return "CPU"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("OPTIX", "CUDA"):
        try:
            prefs.compute_device_type = kind
            prefs.refresh_devices()
        except (TypeError, RuntimeError):
            continue
        cards = [d for d in prefs.devices if d.type == kind]
        if cards:
            for d in prefs.devices:
                d.use = d.type == kind
            return kind
    if want == "gpu":
        raise SystemExit("No graphics card that Blender can use.")
    return "CPU"


def settings(s, size, samples, kind, used):
    s.render.engine = "CYCLES"
    c = s.cycles
    c.device = "CPU" if used == "CPU" else "GPU"
    c.samples, c.seed = samples, 0
    c.use_adaptive_sampling, c.adaptive_threshold = True, 0.03
    c.use_denoising, c.denoiser = True, "OPENIMAGEDENOISE"
    c.max_bounces, c.diffuse_bounces, c.glossy_bounces = 6, 3, 3
    c.transmission_bounces = c.transparent_max_bounces = 6
    c.sample_clamp_indirect = 6
    c.caustics_reflective = c.caustics_refractive = False
    c.use_light_tree = True
    s.render.resolution_x, s.render.resolution_y = size
    s.render.resolution_percentage = 100
    s.view_settings.view_transform = "AgX"
    s.view_settings.look = "AgX - Medium High Contrast"
    s.view_settings.exposure = 0.1 if kind == "cutaway" else 0.6
    s.render.image_settings.file_format = "PNG"


def meta(plan, s, cam, kind):
    """What the app needs to know about an image: for the cutaway, where each room's pin goes."""
    if kind != "cutaway":
        return {}
    pins = {}
    for k, r in plan["rooms"].items():
        v = world_to_camera_view(s, cam, Vector(((r["x0"] + r["x1"]) / 2, (r["y0"] + r["y1"]) / 2, 0.05)))
        pins[k] = [round(v.x, 4), round(1 - v.y, 4)]
    return {"pins": pins}


def render(plan, kind, room, out, state="finished", stage="electrical", size=None, samples=None, want="auto"):
    """Render to `out` (PNG) and return the image's meta."""
    size = size or SIZES[kind]
    scene = Scene(plan, kind == "cutaway", state, stage)
    cam = camera(scene, kind, room, size)
    used = device(want)
    settings(scene.s, size, samples or SAMPLES[kind], kind, used)
    scene.s.render.filepath = str(out)
    bpy.ops.render.render(write_still=True)
    return {**meta(plan, scene.s, cam, kind), "width": size[0], "height": size[1], "device": used}

"""Pixel-diff smoke test, run by hand (it needs Docker): small renders compared with stored ones.

    python worker/tests/smoke.py            compare
    python worker/tests/smoke.py --update   store new references, after looking at them

Always on the CPU, so the result doesn't depend on the graphics card.
"""

import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image, ImageChops

HERE = Path(__file__).parent
ROOT = HERE.parents[1]
REFERENCE = HERE / "reference"
VIEWS = {
    "3bhk-cutaway": ["--plan", "/plans/3bhk.json", "--view", "cutaway", "--size", "480x336"],
    "3bhk-site": ["--plan", "/plans/3bhk.json", "--view", "cutaway", "--state", "site", "--size", "480x336"],
    "2bhk-cutaway": ["--plan", "/plans/2bhk.json", "--view", "cutaway", "--size", "480x336"],
    "3bhk-living": ["--plan", "/plans/3bhk.json", "--view", "pano:living", "--size", "480x240"],
}
STEP, LIMIT = 24, 0.003  # a pixel differs by more than 24 of 255; at most 0.3% may (repeat runs: 0.00%)


def differs(a, b):
    """Share of pixels that differ, both shown on white."""
    flat = []
    for im in (a, b):
        im = im.convert("RGBA")
        flat.append(Image.alpha_composite(Image.new("RGBA", im.size, "white"), im).convert("RGB"))
    if flat[0].size != flat[1].size:
        return 1.0
    r, g, b = ImageChops.difference(*flat).split()
    most = ImageChops.lighter(ImageChops.lighter(r, g), b)
    return sum(most.histogram()[STEP + 1 :]) / (most.width * most.height)


def main():
    update, bad = "--update" in sys.argv, []
    subprocess.run(["docker", "build", "-q", "-t", "livehome-render", str(ROOT / "worker")], check=True)
    with tempfile.TemporaryDirectory() as tmp:
        for name, args in VIEWS.items():
            subprocess.run(
                ["docker", "run", "--rm", "--user", "0"]
                + ["-v", f"{ROOT / 'apps/web/lib/plans/layouts'}:/plans:ro", "-v", f"{tmp}:/out"]
                + ["livehome-render", "render", *args, "--samples", "32", "--device", "cpu"]
                + ["--out", f"/out/{name}.png"],
                check=True,
                stdout=subprocess.DEVNULL,
            )
            new = Image.open(Path(tmp) / f"{name}.png")
            stored = REFERENCE / f"{name}.png"
            if update:
                new.save(stored, optimize=True)
                print(f"{name}: stored")
                continue
            share = differs(new, Image.open(stored))
            print(f"{name}: {share:.2%} of pixels differ")
            if share > LIMIT:
                bad.append(name)
            new.close()
    if bad:
        raise SystemExit(f"Over {LIMIT:.1%}: {', '.join(bad)}")


if __name__ == "__main__":
    main()

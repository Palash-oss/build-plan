"""python -m livehome render --plan plan.json --view cutaway --out cutaway.png
python -m livehome work --url http://host.docker.internal:3000"""

import argparse
import json
import time
from pathlib import Path

from .site import STAGES


def main():
    ap = argparse.ArgumentParser(prog="livehome")
    sub = ap.add_subparsers(dest="cmd", required=True)
    r = sub.add_parser("render", help="render one image of a plan")
    r.add_argument("--plan", type=Path, required=True)
    r.add_argument("--view", default="cutaway", help="cutaway, still:<room> or pano:<room>")
    r.add_argument("--state", choices=("finished", "site"), default="finished")
    r.add_argument("--stage", choices=STAGES, default="electrical", help="for --state site")
    r.add_argument("--size", help="width x height, for example 960x670")
    r.add_argument("--samples", type=int)
    r.add_argument("--device", choices=("auto", "cpu", "gpu"), default="auto")
    r.add_argument("--out", type=Path, required=True, help="PNG; its meta is written next to it as .json")
    w = sub.add_parser("work", help="take jobs from the app's queue; needs RENDER_SECRET")
    w.add_argument("--url", required=True, help="the app, for example http://host.docker.internal:3000")
    w.add_argument("--once", action="store_true", help="stop when the queue is empty")
    w.add_argument("--samples", help="lower quality, for a quick try")
    w.add_argument("--device", choices=("auto", "cpu", "gpu"), default="auto")
    a = ap.parse_args()
    if a.cmd == "work":
        from .work import work

        extra = ["--device", a.device, *(["--samples", a.samples] if a.samples else [])]
        return work(a.url, a.once, extra)

    kind, _, room = a.view.partition(":")
    plan = json.loads(a.plan.read_text(encoding="utf-8"))
    known = {"cutaway": {""}, "still": set(plan["stills"]), "pano": set(plan["panos"])}
    if room not in known.get(kind, ()):
        ap.error(f"this plan has no view {a.view!r}")
    from .render import render

    began = time.time()
    size = tuple(int(n) for n in a.size.split("x")) if a.size else None
    meta = render(plan, kind, room, a.out.resolve(), a.state, a.stage, size, a.samples, a.device)
    meta["seconds"] = round(time.time() - began, 1)
    a.out.with_suffix(".json").write_text(json.dumps(meta, indent=1), encoding="utf-8")
    print(f"{a.out} in {meta['seconds']} s on {meta['device']}")


main()

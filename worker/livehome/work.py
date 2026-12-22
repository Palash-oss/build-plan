"""The worker loop: ask the app for a job, render it, hand in the image. Plain HTTP; no database access.

Each render runs in its own process, so a crash in Blender costs one job and not the worker.
"""

import json
import os
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
from pathlib import Path

from PIL import Image

QUALITY = {"cutaway": 86, "pano": 90, "still": 84}  # as render/convert.py


class Lost(Exception):
    """The app no longer wants this job from us (it was taken over, or the plan changed)."""


class App:
    def __init__(self, url, secret):
        self.url, self.secret = url.rstrip("/"), secret

    def post(self, path, body=b"", headers=None):
        req = urllib.request.Request(f"{self.url}/api/worker/{path}", data=body, method="POST")
        for k, v in {"Authorization": f"Bearer {self.secret}", **(headers or {})}.items():
            req.add_header(k, v)
        try:
            with urllib.request.urlopen(req, timeout=120) as res:
                return json.load(res)
        except urllib.error.HTTPError as e:
            if e.code == 409:
                raise Lost from e
            if e.code == 401:
                raise SystemExit("The app refused RENDER_SECRET.") from e
            raise RuntimeError(f"{path}: {e.code} {e.read(500).decode(errors='replace')}") from e

    def claim(self):
        return self.post("claim")["job"]

    def result(self, job, image, meta):
        headers = {"X-Render-Token": job["token"], "X-Render-Meta": json.dumps(meta)}
        self.post(f"jobs/{job['id']}/result", image, {**headers, "Content-Type": "image/webp"})

    def failure(self, job, error):
        body = json.dumps({"token": job["token"], "error": error[-1000:]}).encode()
        self.post(f"jobs/{job['id']}/failure", body, {"Content-Type": "application/json"})


def command(job, folder, extra):
    """The `render` command for a job."""
    view = job["kind"] + (f":{job['room']}" if job["room"] else "")
    out = [sys.executable, "-m", "livehome", "render", "--plan", str(folder / "plan.json"), "--view", view]
    out += ["--state", job["state"], "--out", str(folder / "image.png"), *extra]
    return out + (["--stage", job["stage"]] if job["stage"] else [])


def do(job, extra=()):
    """Render one job. Returns the image (WebP) and its meta."""
    with tempfile.TemporaryDirectory() as tmp:
        folder = Path(tmp)
        (folder / "plan.json").write_text(json.dumps(job["plan"]), encoding="utf-8")
        run = subprocess.run(command(job, folder, extra), check=False, capture_output=True, text=True, errors="replace")
        if run.returncode or not (folder / "image.png").exists():
            raise RuntimeError((run.stderr or run.stdout or "Blender stopped without a message.").strip()[-1000:])
        meta = json.loads((folder / "image.json").read_text(encoding="utf-8"))
        with Image.open(folder / "image.png") as im:
            # Only the cutaway is see-through.
            im = im if job["kind"] == "cutaway" else im.convert("RGB")
            im.save(folder / "image.webp", "WEBP", quality=QUALITY[job["kind"]], method=5)
        return (folder / "image.webp").read_bytes(), meta


def work(url, once=False, extra=(), render=do, sleep=time.sleep):
    """Take jobs until there are none (`once`), or for ever."""
    secret = os.environ.get("RENDER_SECRET")
    if not secret:
        raise SystemExit("Set RENDER_SECRET to the app's render secret.")
    app = App(url, secret)
    while True:
        try:
            job = app.claim()
        except (OSError, RuntimeError) as e:
            if once:
                raise
            print(f"Can't reach the app: {e}", flush=True)
            sleep(30)
            continue
        if not job:
            if once:
                return
            sleep(10)
            continue
        name = " ".join(filter(None, (job["kind"], job["room"], job["state"])))
        began = time.time()
        try:
            try:
                app.result(job, *render(job, extra))
                print(f"{name}: done in {time.time() - began:.0f} s", flush=True)
            except Lost:
                raise
            except Exception as e:  # noqa: BLE001 - whatever went wrong, the app should know why
                print(f"{name}: failed: {e}", flush=True)
                app.failure(job, str(e))
        except Lost:
            print(f"{name}: no longer needed", flush=True)
        except (OSError, RuntimeError) as e:
            # The job's lease runs out and it is offered again.
            print(f"{name}: couldn't report back: {e}", flush=True)
            sleep(10)

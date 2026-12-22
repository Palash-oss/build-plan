"""The worker loop against a stand-in app; no Blender."""

import json
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer

import pytest

from livehome import work

SECRET = "test-secret"
JOB = {"id": "j1", "token": "t1", "kind": "pano", "room": "living", "state": "site", "stage": "electrical", "plan": {}}


@pytest.fixture
def app(monkeypatch):
    monkeypatch.setenv("RENDER_SECRET", SECRET)

    class Handler(BaseHTTPRequestHandler):
        jobs, seen, answer = [], [], 200

        def do_POST(self):
            body = self.rfile.read(int(self.headers["Content-Length"] or 0))
            name = self.path.rsplit("/", 1)[1]
            code = 200 if self.headers["Authorization"] == f"Bearer {SECRET}" else 401
            if code == 200 and name != "claim":
                self.seen.append((name, dict(self.headers), body))
                code = self.answer
            out = {"job": self.jobs.pop(0) if self.jobs else None} if name == "claim" else {"ok": True}
            self.send_response(code)
            self.end_headers()
            self.wfile.write(json.dumps(out).encode())

        def log_message(self, *_):
            pass

    server = HTTPServer(("127.0.0.1", 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    Handler.url = f"http://127.0.0.1:{server.server_port}"
    yield Handler
    server.shutdown()


def test_hands_in_the_image_with_its_token_and_meta(app):
    app.jobs[:] = [JOB]
    work.work(app.url, once=True, render=lambda job, extra: (b"image", {"width": 2}))
    [(name, headers, body)] = app.seen
    assert (name, body, headers["X-Render-Token"]) == ("result", b"image", "t1")
    assert json.loads(headers["X-Render-Meta"]) == {"width": 2}


def test_reports_why_a_render_failed_and_goes_on(app):
    def render(job, extra):
        if job["id"] == "j1":
            raise RuntimeError("Out of memory")
        return b"ok", {}

    app.jobs[:] = [JOB, {**JOB, "id": "j2"}]
    work.work(app.url, once=True, render=render)
    assert [n for n, *_ in app.seen] == ["failure", "result"]
    assert json.loads(app.seen[0][2]) == {"token": "t1", "error": "Out of memory"}


def test_drops_a_job_the_app_no_longer_wants(app):
    app.jobs[:], app.answer = [JOB], 409
    work.work(app.url, once=True, render=lambda job, extra: (b"image", {}))
    assert [n for n, *_ in app.seen] == ["result"]  # and no failure report


def test_stops_when_the_secret_is_wrong(app, monkeypatch):
    monkeypatch.setenv("RENDER_SECRET", "other")
    with pytest.raises(SystemExit, match="refused"):
        work.work(app.url, once=True)


def test_the_render_command(tmp_path):
    args = work.command(JOB, tmp_path, ["--samples", "8"])
    assert args[args.index("--view") + 1] == "pano:living"
    assert args[args.index("--stage") + 1] == "electrical"
    assert "--stage" not in work.command({**JOB, "stage": None}, tmp_path, [])

# Render worker

Turns a plan (`plan_json`, see `apps/web/lib/plans/layout.ts`) into photoreal images with Blender Cycles, in Docker.
It replaces the reference script `render/build.py`: nothing here knows about one particular flat.

```sh
docker build -t livehome-render worker

docker run --rm -v "$PWD/apps/web/lib/plans/layouts:/plans:ro" -v "$PWD/worker/out:/out" --user 0 \
  livehome-render render --plan /plans/2bhk.json --view cutaway --out /out/cutaway.png
```

Add `--gpus all -e NVIDIA_DRIVER_CAPABILITIES=all` to use an NVIDIA card.

| Option | Values |
|---|---|
| `--view` | `cutaway`, `still:<room>`, `pano:<room>` (rooms from the plan's `stills` and `panos`) |
| `--state` | `finished`, `site` |
| `--stage` | with `site`: `blockwork`, `electrical`, `plaster`, `flooring`, `paint` |
| `--size`, `--samples` | default to full quality |

Next to each image is a `.json` with its size and, for a cutaway, where each room's pin goes.

## Working through the queue

Saving a layout in the app, or pressing "Start the renders" on `/admin`, queues its images. `work` takes them one at a
time, renders them and hands them in. It talks to the app only over HTTP and signs in with `RENDER_SECRET`, a random text
of at least 32 characters that the app needs too (`openssl rand -hex 32`, kept in `apps/web/.env.local`, never committed).

```sh
export RENDER_SECRET=...   # the same value as in apps/web/.env.local
docker run --rm --gpus all -e NVIDIA_DRIVER_CAPABILITIES=all -e RENDER_SECRET \
  livehome-render work --url http://host.docker.internal:3000
```

`--once` stops when the queue is empty. `--samples 32` makes quick, rough images. If a worker stops halfway, its job is
offered again after 45 minutes; a job that fails three times is marked failed, and `/admin` says why and can retry it.

```text
livehome/walls.py      walls, slab and openings from the rooms; plain Python
livehome/scene.py      the building, daylight and city
livehome/furniture.py  one function per item a plan can name
livehome/site.py       the flat while it is being built
livehome/render.py     cameras, settings, output
livehome/work.py       the queue: claim, render, hand in
```

## Tests

```sh
pip install -r worker/requirements-dev.txt
cd worker && pytest        # geometry; also runs in CI
python tests/smoke.py      # small renders compared with stored ones; needs Docker, run by hand
```

After a change that is meant to alter the images, look at them, then store new references with `--update`.

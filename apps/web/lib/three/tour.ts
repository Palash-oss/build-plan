/**
 * The virtual tour: one equirectangular render per room on the inside of a sphere (port of
 * mockup/tour.js). Drag, the wheel and the arrow keys look around; hotspots at the doorways walk
 * to the next room. Returns null when WebGL is off, so the page can show the still renders.
 */
import * as THREE from "three";
import { panoOf, SAMPLE_FLAT, type FlatRoomKey } from "@/lib/plans/flat";

export type TourState = "finished" | "today";
export type TourOpts = {
  room: FlatRoomKey;
  state: TourState;
  /** Text for the canvas and the hotspots (from the page's messages). */
  labels: { canvas: string; go: (room: string) => string };
  onRoom?: (k: FlatRoomKey) => void;
  onYaw?: (yaw: number) => void;
};
export type TourCtl = { go: (k: FlatRoomKey) => void; state: (s: TourState) => void; dispose: () => void };

const TAU = Math.PI * 2;
const EYE = 1.45;
export const panoUrl = (k: FlatRoomKey, s: TourState) => `/img/pano_${k}_${s}.webp`;

/** Plan direction → image (u, v). Equirect from Blender: u = 0.5 looks along +x, growing clockwise. */
export function uvOf(dx: number, dy: number, dz: number): [number, number] {
  const lam = Math.atan2(-dy, dx);
  const u = (((0.5 + lam / TAU) % 1) + 1) % 1;
  const e = Math.atan2(dz, Math.hypot(dx, dy));
  return [u, 0.5 - e / Math.PI];
}
const P = (u: number, v: number, r = 10) => {
  const th = Math.PI * v;
  const ph = TAU * u;
  return new THREE.Vector3(
    Math.cos(ph) * Math.sin(th) * r,
    Math.cos(th) * r,
    Math.sin(ph) * Math.sin(th) * r,
  );
};

export function mount(el: HTMLElement, o: TourOpts): TourCtl | null {
  let R: THREE.WebGLRenderer;
  try {
    R = new THREE.WebGLRenderer({ antialias: true });
    if (!R.getContext()) return null;
  } catch {
    return null;
  }
  R.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  R.outputColorSpace = THREE.SRGBColorSpace;
  const cv = R.domElement;
  el.prepend(cv);
  cv.setAttribute("role", "img");
  cv.setAttribute("aria-label", o.labels.canvas);

  const sc = new THREE.Scene();
  let fov = 72;
  const cam = new THREE.PerspectiveCamera(fov, 1, 0.1, 100);
  const geo = new THREE.SphereGeometry(50, 96, 64);
  geo.scale(-1, 1, 1);
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  sc.add(new THREE.Mesh(geo, mat));
  const loader = new THREE.TextureLoader();
  const cache = new Map<string, THREE.Texture>();

  let room = o.room;
  let state = o.state;
  let lu = 0.5;
  let lv = 0.52;
  let dirty = true;
  let alive = true;
  const hsBox = document.createElement("div");
  hsBox.style.cssText = "position:absolute;inset:0;pointer-events:none";
  el.appendChild(hsBox);

  function tex(k: FlatRoomKey, s: TourState, cb: (t: THREE.Texture | null) => void) {
    const key = `${k}_${s}`;
    const hit = cache.get(key);
    if (hit) return cb(hit);
    loader.load(
      panoUrl(k, s),
      (t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 8;
        t.minFilter = THREE.LinearFilter;
        t.generateMipmaps = false;
        cache.set(key, t);
        cb(t);
      },
      undefined,
      () => cb(null),
    );
  }
  function lookAt(k: FlatRoomKey) {
    const p = panoOf(k)!;
    const [u, v] = uvOf(p.look[0] - p.pos[0], p.look[1] - p.pos[1], 0.9 - EYE);
    lu = u;
    lv = Math.min(0.6, Math.max(0.45, v));
  }
  let hs: { btn: HTMLButtonElement; p: THREE.Vector3 }[] = [];
  function buildHs() {
    hsBox.replaceChildren();
    const a = panoOf(room)!.pos;
    hs = panoOf(room)!.links.map(([k, bx, by]) => {
      const [u, v] = uvOf(bx - a[0], by - a[1], 0.05 - EYE);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "hs";
      btn.style.pointerEvents = "auto";
      const name = SAMPLE_FLAT.rooms[k].name;
      btn.append(
        document.createElement("i"),
        Object.assign(document.createElement("span"), { textContent: name }),
      );
      btn.setAttribute("aria-label", o.labels.go(name));
      btn.onclick = () => go(k);
      hsBox.appendChild(btn);
      return { btn, p: P(u, v, 40) };
    });
  }
  function show(k: FlatRoomKey, s: TourState) {
    tex(k, s, (t) => {
      if (!alive || k !== room) return;
      mat.map = t;
      mat.needsUpdate = true;
      el.dataset.shown = t ? `${k}_${s}` : "";
      dirty = true;
    });
  }
  function go(k: FlatRoomKey) {
    if (!panoOf(k)) return;
    room = k;
    if (!panoOf(k)!.today) state = "finished";
    lookAt(k);
    buildHs();
    cv.style.opacity = "0.15";
    show(k, state);
    setTimeout(() => {
      cv.style.transition = "opacity .35s";
      cv.style.opacity = "1";
      setTimeout(() => (cv.style.transition = ""), 400);
    }, 120);
    o.onRoom?.(k);
    dirty = true;
  }

  lookAt(room);
  buildHs();
  show(room, state);
  // Preload the neighbouring rooms.
  panoOf(room)!.links.forEach(([k]) => tex(k, "finished", () => {}));

  let drag: { x: number; y: number } | null = null;
  cv.addEventListener("pointerdown", (e) => {
    drag = { x: e.clientX, y: e.clientY };
    cv.setPointerCapture(e.pointerId);
  });
  cv.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const k = fov / 72;
    lu -= ((e.clientX - drag.x) / cv.clientWidth) * 0.32 * k;
    lv -= ((e.clientY - drag.y) / cv.clientHeight) * 0.28 * k;
    lv = Math.min(0.85, Math.max(0.15, lv));
    lu = ((lu % 1) + 1) % 1;
    drag = { x: e.clientX, y: e.clientY };
    dirty = true;
  });
  cv.addEventListener("pointerup", () => (drag = null));
  cv.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      fov = Math.min(90, Math.max(40, fov + e.deltaY * 0.04));
      cam.fov = fov;
      cam.updateProjectionMatrix();
      dirty = true;
    },
    { passive: false },
  );
  el.tabIndex = 0;
  const keys: Record<string, [number, number]> = {
    ArrowLeft: [-0.02, 0],
    ArrowRight: [0.02, 0],
    ArrowUp: [0, -0.02],
    ArrowDown: [0, 0.02],
  };
  const onKey = (e: KeyboardEvent) => {
    const s = keys[e.key];
    if (!s || e.target !== el) return;
    e.preventDefault();
    lu = (((lu + s[0]) % 1) + 1) % 1;
    lv = Math.min(0.85, Math.max(0.15, lv + s[1]));
    dirty = true;
  };
  el.addEventListener("keydown", onKey);
  const size = () => {
    const w = el.clientWidth;
    const h = el.clientHeight;
    if (!w || !h) return;
    R.setSize(w, h, false);
    cam.aspect = w / h;
    cam.fov = fov = w < 600 ? 84 : fov;
    cam.updateProjectionMatrix();
    dirty = true;
  };
  const ro = new ResizeObserver(size);
  ro.observe(el);
  size();

  const v = new THREE.Vector3();
  let raf = 0;
  const loop = () => {
    if (!alive) return;
    if (dirty) {
      cam.lookAt(P(lu, lv));
      R.render(sc, cam);
      const w = el.clientWidth;
      const h = el.clientHeight;
      for (const { btn, p } of hs) {
        v.copy(p).project(cam);
        const vis = v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05;
        btn.style.display = vis ? "" : "none";
        btn.style.transform = `translate(${(v.x * 0.5 + 0.5) * w}px,${(-v.y * 0.5 + 0.5) * h}px) translate(-50%,-50%)`;
      }
      o.onYaw?.((lu - 0.5) * TAU);
      dirty = false;
    }
    raf = requestAnimationFrame(loop);
  };
  loop();

  return {
    go,
    state(s) {
      state = s;
      show(room, s);
    },
    dispose() {
      alive = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      el.removeEventListener("keydown", onKey);
      hsBox.remove();
      cv.remove();
      cache.forEach((t) => t.dispose());
      geo.dispose();
      mat.dispose();
      R.dispose();
    },
  };
}

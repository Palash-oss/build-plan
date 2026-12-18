/**
 * Instant 3D model from a plan, ported from mockup/plan3d.js: walls with doors and windows, textured
 * floors, furniture placed by room name, sky lighting with soft sun shadows. Two modes: orbit around the
 * model ("Look around") or walk inside it at eye height ("Walk inside").
 *
 * Ported from three.js r128 to the current release. To keep the mockup's look:
 * - colour management is off, so hex colours are used as-is, as r128 did;
 * - light intensities are converted from r128's legacy lighting (×π; room lights also make up for
 *   the physical 1/d² falloff).
 */
import * as THREE from "three";
import { floorKind, isOut, layoutFloor, WET, type Plan, type Room, type Run, type Side } from "./plan";

THREE.ColorManagement.enabled = false;

const FH = 3.2; // floor to floor
const WH = 3.0; // wall height
const T = 0.15; // wall thickness
const EYE = 1.6;
const RAD = 0.22; // walker collision radius
const LEGACY = Math.PI; // r128 legacy light units → physical
const ROOM_LIGHT = Math.PI * 4; // + average 1/d² falloff at room scale

export type Plan3DLabels = {
  canvas: string;
  mode: string;
  lookAround: string;
  walkInside: string;
  fullscreen: string;
  timeOfDay: string;
  hintOrbit: string;
  hintWalkKeys: string;
  hintWalkTouch: string;
  outside: string;
  area: (m2: string) => string;
};

export type Plan3DOptions = {
  /** Compact landing-page use: no hint text. */
  mini?: boolean;
  /** Turn slowly when idle. */
  auto?: boolean;
  /** Hour of day, 6–21.5. */
  hour?: number;
  labels: Plan3DLabels;
  onSelect?: (floor: number, room: number) => void;
};

export type Plan3D = {
  update: (plan: Plan) => void;
  setMode: (mode: "orbit" | "walk", at?: [number, number]) => void;
  setTime: (hour: number) => void;
  select: (floor: number, room: number) => void;
  stop: () => void;
};

/* ---------- procedural textures ---------- */
type Draw = (g: CanvasRenderingContext2D, px: number) => void;
function rnd(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
function ctex(px: number, draw: Draw, srgb = true) {
  const c = document.createElement("canvas");
  c.width = c.height = px;
  draw(c.getContext("2d")!, px);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function speck(
  g: CanvasRenderingContext2D,
  n: number,
  px: number,
  cols: string[],
  r0: number,
  r1: number,
  R: () => number,
) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = cols[(R() * cols.length) | 0];
    g.globalAlpha = 0.25 + R() * 0.6;
    g.beginPath();
    g.arc(R() * px, R() * px, r0 + R() * (r1 - r0), 0, 7);
    g.fill();
  }
  g.globalAlpha = 1;
}
type Tex = Record<
  "wood" | "tile" | "stone" | "deck" | "grass" | "pave" | "plaster" | "fabric",
  THREE.Texture
>;
let TEX: Tex | null = null;
function textures(): Tex {
  if (TEX) return TEX;
  TEX = {
    wood: ctex(1024, (g, p) => {
      const R = rnd(7);
      const rows = 8;
      const h = p / rows;
      for (let i = 0; i < rows; i++) {
        let x = -R() * p;
        while (x < p) {
          const w = p * (0.45 + R() * 0.5);
          const t = R();
          g.fillStyle = `hsl(${24 + t * 8},${38 + t * 14}%,${40 + t * 12}%)`;
          g.fillRect(x, i * h, w, h);
          for (let k = 0; k < 28; k++) {
            g.strokeStyle = `rgba(${60 + R() * 30},${30 + R() * 20},10,${0.08 + R() * 0.12})`;
            g.lineWidth = 0.6 + R() * 1.8;
            g.beginPath();
            const yy = i * h + R() * h;
            g.moveTo(x, yy);
            g.bezierCurveTo(
              x + w * 0.3,
              yy + (R() - 0.5) * 8,
              x + w * 0.6,
              yy + (R() - 0.5) * 8,
              x + w,
              yy + (R() - 0.5) * 6,
            );
            g.stroke();
          }
          g.fillStyle = "rgba(30,16,8,.55)";
          g.fillRect(x, i * h, 2, h);
          x += w;
        }
        g.fillStyle = "rgba(30,16,8,.5)";
        g.fillRect(0, i * h, p, 2);
      }
    }),
    tile: ctex(1024, (g, p) => {
      const R = rnd(11);
      const n = 4;
      const s = p / n;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          const t = R();
          g.fillStyle = `hsl(36,${14 + t * 6}%,${86 + t * 4}%)`;
          g.fillRect(i * s, j * s, s, s);
          speck(g, 40, s, ["#cbbfae", "#e9e2d6", "#b9ab98"], 0.5, 2.5, R);
        }
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          g.save();
          g.translate(i * s, j * s);
          g.globalAlpha = 0.25;
          speck(g, 60, s, ["#d8cdbd", "#c8bba8"], 1, 4, R);
          g.restore();
        }
      g.fillStyle = "#bdb3a5";
      for (let i = 0; i <= n; i++) {
        g.fillRect(i * s - 2, 0, 4, p);
        g.fillRect(0, i * s - 2, p, 4);
      }
    }),
    stone: ctex(1024, (g, p) => {
      const R = rnd(5);
      g.fillStyle = "#E9E2D7";
      g.fillRect(0, 0, p, p);
      speck(g, 5200, p, ["#c9542e", "#8d8578", "#3b3a36", "#d4c7b3", "#b59a7a", "#ffffff"], 0.8, 3.2, R);
      g.fillStyle = "rgba(150,140,125,.35)";
      for (let i = 0; i <= 2; i++) {
        g.fillRect((i * p) / 2 - 1, 0, 2, p);
        g.fillRect(0, (i * p) / 2 - 1, p, 2);
      }
    }),
    deck: ctex(512, (g, p) => {
      const R = rnd(3);
      const n = 6;
      const h = p / n;
      for (let i = 0; i < n; i++) {
        g.fillStyle = `hsl(${20 + R() * 6},${28 + R() * 8}%,${34 + R() * 10}%)`;
        g.fillRect(0, i * h, p, h - 6);
        g.fillStyle = "#2a1f18";
        g.fillRect(0, i * h + h - 6, p, 6);
      }
    }),
    grass: ctex(512, (g, p) => {
      const R = rnd(9);
      g.fillStyle = "#5f7a43";
      g.fillRect(0, 0, p, p);
      speck(g, 9000, p, ["#6e8a4c", "#556e3b", "#7d955a", "#4b6334", "#8aa064"], 0.6, 2.4, R);
    }),
    pave: ctex(512, (g, p) => {
      const R = rnd(13);
      const n = 4;
      const s = p / n;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n * 2; j++) {
          const o = ((j % 2) * s) / 2;
          g.fillStyle = `hsl(30,${8 + R() * 6}%,${62 + R() * 10}%)`;
          g.fillRect(i * s + o, (j * s) / 2, s - 4, s / 2 - 4);
          g.fillRect(i * s + o - p, (j * s) / 2, s - 4, s / 2 - 4);
        }
    }),
    plaster: ctex(256, (g, p) => {
      const R = rnd(17);
      g.fillStyle = "#ffffff";
      g.fillRect(0, 0, p, p);
      for (let i = 0; i < 2500; i++) {
        const v = (225 + R() * 30) | 0;
        g.fillStyle = `rgba(${v},${v - 4},${v - 10},.35)`;
        g.fillRect(R() * p, R() * p, 1 + R() * 3, 1 + R() * 3);
      }
    }),
    fabric: ctex(128, (g, p) => {
      g.fillStyle = "#fff";
      g.fillRect(0, 0, p, p);
      g.strokeStyle = "rgba(0,0,0,.07)";
      for (let i = 0; i < p; i += 3) {
        g.beginPath();
        g.moveTo(i, 0);
        g.lineTo(i, p);
        g.stroke();
        g.beginPath();
        g.moveTo(0, i);
        g.lineTo(p, i);
        g.stroke();
      }
    }),
  };
  return TEX;
}
const FSCALE: Record<string, number> = { wood: 2.4, tile: 2.4, stone: 3, deck: 1.2, pave: 2.4, grass: 4 };

/**
 * Software renderers (SwiftShader, llvmpipe) draw at a few frames a second at full quality: they get no
 * antialiasing, pixel ratio 1 and a smaller shadow map. Probed on a throwaway context, because
 * antialiasing can't be changed once the renderer exists.
 */
let lowPower: boolean | undefined;
export function isLowPower() {
  if (lowPower !== undefined) return lowPower;
  try {
    const gl =
      document.createElement("canvas").getContext("webgl2") ??
      document.createElement("canvas").getContext("webgl");
    const info = gl?.getExtension("WEBGL_debug_renderer_info");
    const name = gl && info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    lowPower = /swiftshader|llvmpipe|software|basic render/i.test(name);
  } catch {
    lowPower = false;
  }
  return lowPower;
}

type RoomRec = Room & { f: number; ey: number; i: number };
type Col = { f: number; x0: number; y0: number; x1: number; y1: number };
type BoxOpts = { cast?: boolean; col?: boolean | number; f?: number; fy?: number };

/** Mount a 3D view in `el`. Returns null when WebGL is unavailable. */
export function mount(el: HTMLElement, o: Plan3DOptions): Plan3D | null {
  let R: THREE.WebGLRenderer;
  const low = isLowPower();
  try {
    R = new THREE.WebGLRenderer({ antialias: !low, preserveDrawingBuffer: true });
    if (!R.getContext()) throw new Error("no WebGL");
  } catch {
    return null;
  }
  const L = o.labels;
  const X = textures();
  R.setPixelRatio(low ? 1 : Math.min(2, devicePixelRatio || 1));
  R.outputColorSpace = THREE.SRGBColorSpace;
  R.toneMapping = THREE.ACESFilmicToneMapping;
  R.toneMappingExposure = 0.66;
  R.shadowMap.enabled = true;
  R.shadowMap.type = THREE.PCFShadowMap; // PCFSoftShadowMap was removed after r128
  el.appendChild(R.domElement);
  const cv = R.domElement;
  cv.tabIndex = 0;
  cv.setAttribute("role", "application");
  cv.setAttribute("aria-label", L.canvas);

  /* sky */
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      top: { value: new THREE.Color("#7FA6CF") },
      mid: { value: new THREE.Color("#CFDCE6") },
      bot: { value: new THREE.Color("#F2E6D8") },
      sun: { value: new THREE.Vector3(-0.5, 0.62, 0.6).normalize() },
    },
    vertexShader:
      "varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:
      "uniform vec3 top,mid,bot,sun;varying vec3 vP;void main(){float h=vP.y;vec3 c=h>0.?mix(mid,top,pow(clamp(h,0.,1.),.55)):bot;c=mix(bot,c,smoothstep(-.02,.12,h));float s=max(dot(vP,sun),0.);c+=vec3(1.,.86,.66)*(pow(s,600.)*3.+pow(s,8.)*.18);gl_FragColor=vec4(c,1.);}",
  });
  const U = skyMat.uniforms as Record<"top" | "mid" | "bot", { value: THREE.Color }> & {
    sun: { value: THREE.Vector3 };
  };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), skyMat);
  const eq = ctex(256, (g, p) => {
    const gr = g.createLinearGradient(0, 0, 0, p);
    gr.addColorStop(0, "#6F98C4");
    gr.addColorStop(0.45, "#D5E0E8");
    gr.addColorStop(0.5, "#F2E6D8");
    gr.addColorStop(0.52, "#8F8A6E");
    gr.addColorStop(1, "#6E7B52");
    g.fillStyle = gr;
    g.fillRect(0, 0, p, p);
    const sg = g.createRadialGradient(p * 0.62, p * 0.2, 0, p * 0.62, p * 0.2, p * 0.12);
    sg.addColorStop(0, "rgba(255,245,225,1)");
    sg.addColorStop(1, "rgba(255,245,225,0)");
    g.fillStyle = sg;
    g.fillRect(0, 0, p, p);
  });
  eq.mapping = THREE.EquirectangularReflectionMapping;
  const pm = new THREE.PMREMGenerator(R);
  let env: THREE.Texture | null = null;
  try {
    env = pm.fromEquirectangular(eq).texture;
  } catch {
    env = null;
  }
  pm.dispose();
  const sc = new THREE.Scene();
  sc.environment = env;
  sc.add(sky);
  const fog = new THREE.Fog("#E9E2D8", 60, 260);
  sc.fog = fog;
  const hemi = new THREE.HemisphereLight("#dfe9f3", "#8a7a62", 0.25 * LEGACY);
  sc.add(hemi);
  const sun = new THREE.DirectionalLight("#ffe8cc", 2.6 * LEGACY);
  sun.castShadow = true;
  sun.shadow.mapSize.set(low ? 1024 : 2048, low ? 1024 : 2048);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  sun.shadow.radius = 3;
  sc.add(sun, sun.target);
  const plights: THREE.PointLight[] = [];
  for (let i = 0; i < 6; i++) {
    const l = new THREE.PointLight("#ffd9ad", 0, 8, 2);
    l.visible = false; // lights that are off stay out of every shader
    sc.add(l);
    plights.push(l);
  }
  const cam = new THREE.PerspectiveCamera(35, 1, 0.05, 900);
  const hlM = new THREE.MeshBasicMaterial({
    color: "#1F3BE8",
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
  });
  const hvM = new THREE.MeshBasicMaterial({
    color: "#7C8598",
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
  });
  const hl = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), hlM);
  const hv = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), hvM);
  hl.visible = hv.visible = false;
  hl.renderOrder = hv.renderOrder = 2;
  sc.add(hl, hv);
  const olM = new THREE.MeshBasicMaterial({
    color: "#1F3BE8",
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
  });
  const ring = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), olM);
    b.renderOrder = 3;
    ring.add(b);
  }
  ring.visible = false;
  sc.add(ring);

  let hour = o.hour ?? 15;
  let night = 0;
  let envOK = true;
  const ctr = new THREE.Vector3();
  let goalT: THREE.Vector3 | null = null;
  let lastAct = performance.now();
  let seen = true;
  let plotKey = "";
  const CS = (a: string | THREE.Color, b: string | THREE.Color, t: number) =>
    new THREE.Color(a).lerp(new THREE.Color(b), t);
  const sm = (a: number, b: number, x: number) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };

  /* materials */
  const M = (c: string, r = 0.8, m = 0, extra: THREE.MeshStandardMaterialParameters = {}) =>
    new THREE.MeshStandardMaterial({
      color: c,
      roughness: r,
      metalness: m,
      envMapIntensity: m > 0.5 ? 1.1 : 0.4,
      ...extra,
    });
  const tex = (t: THREE.Texture, c = "#fff", r = 0.7) => M(c, r, 0, { map: t });
  const MAT = {
    wall: M("#E6DACA", 0.95, 0, { map: X.plaster }),
    skirt: M("#5B4A3C", 0.6),
    frame: M("#3B3630", 0.5, 0.2),
    door: M("#7A5236", 0.55),
    glass: M("#BFD6E0", 0.05, 0.2, {
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      envMapIntensity: 1.6,
    }),
    ceil: M("#F7F4EF", 0.95, 0, { emissive: "#6b625a", emissiveIntensity: 0.35 }),
    slab: M("#D9D2C6", 0.9),
    plinth: M("#C9BFB1", 0.9),
    wood: tex(X.wood, "#fff", 0.55),
    tile: tex(X.tile, "#fff", 0.35),
    stone: tex(X.stone, "#fff", 0.3),
    deck: tex(X.deck, "#fff", 0.8),
    pave: tex(X.pave, "#fff", 0.9),
    grass: tex(X.grass, "#8f9c78", 1),
    oak: M("#9C6B45", 0.6),
    walnut: M("#5E3D29", 0.55),
    white: M("#F3F1EC", 0.4),
    ceramic: M("#FAFAF8", 0.15),
    black: M("#1F1E1D", 0.4),
    steel: M("#C9CCCF", 0.28, 0.85),
    brass: M("#B88A4A", 0.3, 0.9),
    sofa: M("#3D4656", 0.9, 0, { map: X.fabric }),
    beige: M("#D8CBB8", 0.95, 0, { map: X.fabric }),
    linen: M("#F2EEE7", 0.9, 0, { map: X.fabric }),
    grey: M("#6F6A64", 0.9, 0, { map: X.fabric }),
    rug: M("#D7C6AE", 1, 0, { map: X.fabric }),
    marble: M("#EDE8E1", 0.18),
    counter: M("#E7E1D7", 0.25),
    cab: M("#E9E1D3", 0.5),
    leaf: M("#355A29", 0.9),
    pot: M("#8A8F99", 0.8),
    trunk: M("#5B4434", 0.9),
    car: M("#1F3BE8", 0.25, 0.6),
    tyre: M("#1b1b1b", 0.9),
    screen: M("#0d0f12", 0.15, 0.3),
    box: M("#C8A27A", 0.9),
    boundary: M("#E3D9CB", 0.9),
  };
  const floorMat = { wood: MAT.wood, tile: MAT.tile, stone: MAT.stone, deck: MAT.deck, pave: MAT.pave };

  let grp = new THREE.Group();
  sc.add(grp);
  let S0: Plan | null = null;
  let mode: "orbit" | "walk" = "orbit";
  let cols: Col[] = [];
  let floors: Array<{ rs: Room[]; y0: number }> = [];
  let rooms: RoomRec[] = [];
  const tgt = new THREE.Vector3();
  const sph = { r: 30, th: -0.7, ph: 0.95, init: false };
  const goal = { r: 30, th: -0.7, ph: 0.95 };
  let dirty = true;
  let alive = true;
  const walk = { x: 0, z: 0, y: EYE, yaw: 0, pitch: 0, f: 0, go: null as null | { x: number; y: number } };
  const keys = new Set<string>();

  /* geometry helpers: plan coords (x, y) → world (x, -y) */
  function pbox(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    b: number,
    t: number,
    m: THREE.Material,
    op: BoxOpts = {},
  ) {
    if (x1 - x0 < 0.005 || y1 - y0 < 0.005 || t - b < 0.002) return null;
    const me = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, t - b, y1 - y0), m);
    me.position.set((x0 + x1) / 2, (b + t) / 2, -(y0 + y1) / 2);
    me.castShadow = op.cast !== false;
    me.receiveShadow = true;
    grp.add(me);
    if (op.col && t - (op.fy ?? 0) > 0.35 && b - (op.fy ?? 0) < 1.2)
      cols.push({ f: op.f ?? 0, x0, y0, x1, y1 });
    return me;
  }
  function cyl(
    x: number,
    y: number,
    b: number,
    t: number,
    r: number,
    m: THREE.Material,
    op: { r1?: number; col?: boolean | number; f?: number } = {},
  ) {
    const me = new THREE.Mesh(new THREE.CylinderGeometry(op.r1 ?? r, r, t - b, 24), m);
    me.position.set(x, (b + t) / 2, -y);
    me.castShadow = true;
    me.receiveShadow = true;
    grp.add(me);
    if (op.col) cols.push({ f: op.f ?? 0, x0: x - r, y0: y - r, x1: x + r, y1: y + r });
    return me;
  }
  function plane(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    h: number,
    m: THREE.Material,
    kind: string,
    down = false,
  ) {
    const w = x1 - x0;
    const d = y1 - y0;
    const g = new THREE.PlaneGeometry(w, d);
    const s = FSCALE[kind] || 1;
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w + x0) / s, (uv.getY(i) * d + y0) / s);
    const me = new THREE.Mesh(g, m);
    me.rotation.x = down ? Math.PI / 2 : -Math.PI / 2;
    me.position.set((x0 + x1) / 2, h, -(y0 + y1) / 2);
    me.receiveShadow = true;
    grp.add(me);
    return me;
  }

  /* ---------- walls ---------- */
  function wallRun(r: Run, y0: number, H: number, f: number, m: THREE.Material = MAT.wall) {
    const ops = [...r.ops].sort((p, q) => p.s0 - q.s0);
    const seg = (s0: number, s1: number, b: number, t: number, mm = m, ext = 0) => {
      const e0 = s0 <= r.a + 1e-6 ? T / 2 : 0;
      const e1 = s1 >= r.b - 1e-6 ? T / 2 : 0;
      if (r.ax === "h")
        pbox(s0 - e0, r.c - T / 2 - ext, s1 + e1, r.c + T / 2 + ext, y0 + b, y0 + t, mm, {
          col: 1,
          f,
          fy: y0,
        });
      else
        pbox(r.c - T / 2 - ext, s0 - e0, r.c + T / 2 + ext, s1 + e1, y0 + b, y0 + t, mm, {
          col: 1,
          f,
          fy: y0,
        });
    };
    let s = r.a;
    for (const op of ops) {
      if (op.s0 > s) seg(s, op.s0, 0, H);
      const lo = Math.min(op.lo, H);
      const hi = Math.min(op.hi, H);
      if (lo > 0) seg(op.s0, op.s1, 0, lo);
      if (hi < H) seg(op.s0, op.s1, hi, H);
      const fr = (a: number, b: number, c: number, d: number, mm: THREE.Material = MAT.frame, th = 0.06) => {
        if (r.ax === "h") pbox(a, r.c - th, b, r.c + th, y0 + c, y0 + d, mm);
        else pbox(r.c - th, a, r.c + th, b, y0 + c, y0 + d, mm);
      };
      if (op.type === "win" || op.type === "shopfront" || op.type === "glassdoor") {
        const t1 = Math.min(op.hi, H);
        if (t1 > lo) {
          if (op.type !== "glassdoor") fr(op.s0, op.s1, lo, t1, MAT.glass, 0.012);
          fr(op.s0, op.s0 + 0.05, lo, t1);
          fr(op.s1 - 0.05, op.s1, lo, t1);
          if (op.hi <= H) fr(op.s0, op.s1, op.hi - 0.05, op.hi);
          fr(op.s0 - 0.05, op.s1 + 0.05, lo - 0.04, lo, MAT.white, 0.1);
          const n = Math.round((op.s1 - op.s0) / 1.2);
          for (let k = 1; k < n; k++) {
            const c = op.s0 + ((op.s1 - op.s0) * k) / n;
            fr(c - 0.025, c + 0.025, lo, t1);
          }
        }
      }
      if (op.type === "door") {
        const top = Math.min(op.hi, H);
        fr(op.s0 - 0.06, op.s0, 0, top, MAT.frame, 0.09);
        fr(op.s1, op.s1 + 0.06, 0, top, MAT.frame, 0.09);
        if (op.hi < H) fr(op.s0 - 0.06, op.s1 + 0.06, op.hi, op.hi + 0.06, MAT.frame, 0.09);
        if (top >= 2) {
          const w = op.s1 - op.s0;
          const leaf = new THREE.Mesh(
            new THREE.BoxGeometry(w - 0.02, op.hi - 0.02, 0.04),
            op.main ? MAT.walnut : MAT.door,
          );
          leaf.castShadow = true;
          leaf.receiveShadow = true;
          const piv = new THREE.Group();
          const into = op.into ?? 1;
          if (r.ax === "h") {
            piv.position.set(op.s0, y0 + op.hi / 2, -r.c);
            leaf.position.x = w / 2;
            piv.rotation.y = into * 1.25;
          } else {
            piv.position.set(r.c, y0 + op.hi / 2, -op.s0);
            leaf.rotation.y = Math.PI / 2;
            leaf.position.z = -w / 2;
            piv.rotation.y = -into * 1.25;
          }
          piv.add(leaf);
          const kn = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), MAT.brass);
          kn.position.set(r.ax === "h" ? w - 0.08 : 0, -0.05, r.ax === "h" ? 0.04 : -(w - 0.08));
          if (r.ax !== "h") kn.position.x = 0.04;
          piv.add(kn);
          grp.add(piv);
        }
      }
      s = op.s1;
    }
    if (s < r.b) seg(s, r.b, 0, H);
    if (H > 1.5) {
      // skirting on both faces
      const k = 0.012;
      if (r.ax === "h")
        pbox(r.a, r.c - T / 2 - k, r.b, r.c + T / 2 + k, y0, y0 + 0.08, MAT.skirt, { cast: false });
      else pbox(r.c - T / 2 - k, r.a, r.c + T / 2 + k, r.b, y0, y0 + 0.08, MAT.skirt, { cast: false });
    }
  }

  /* ---------- furniture by room name ---------- */
  const OPP: Record<Side, Side> = { N: "S", S: "N", W: "E", E: "W" };
  function frame(r: Room, side: Side) {
    const ns = side === "S" || side === "N";
    const W = ns ? r.x1 - r.x0 : r.y1 - r.y0;
    const D = ns ? r.y1 - r.y0 : r.x1 - r.x0;
    const rect = (u0: number, u1: number, v0: number, v1: number): [number, number, number, number] =>
      side === "S"
        ? [r.x0 + u0, r.y0 + v0, r.x0 + u1, r.y0 + v1]
        : side === "N"
          ? [r.x1 - u1, r.y1 - v1, r.x1 - u0, r.y1 - v0]
          : side === "W"
            ? [r.x0 + v0, r.y0 + u0, r.x0 + v1, r.y0 + u1]
            : [r.x1 - v1, r.y0 + u0, r.x1 - v0, r.y0 + u1];
    return { W, D, rect };
  }
  function furnish(r: Room, y0: number, f: number, blocked: Set<Side>) {
    const n = r.n;
    const sides = (["N", "S", "W", "E"] as Side[]).filter((s) => !blocked.has(s));
    const long = (s: Side) => (s === "N" || s === "S" ? r.x1 - r.x0 : r.y1 - r.y0);
    sides.sort((p, q) => long(q) - long(p));
    const side: Side = sides[0] || "N";
    const F = frame(r, side);
    const { W, D } = F;
    const c = W / 2;
    const B = (
      u0: number,
      u1: number,
      v0: number,
      v1: number,
      b: number,
      t: number,
      m: THREE.Material,
      col = 1,
    ) => {
      const q = F.rect(u0, u1, v0, v1);
      return pbox(q[0], q[1], q[2], q[3], y0 + b, y0 + t, m, { col, f, fy: y0 });
    };
    const C = (
      u: number,
      v: number,
      b: number,
      t: number,
      rr: number,
      m: THREE.Material,
      op: { r1?: number; col?: number } = {},
    ) => {
      const q = F.rect(u, u, v, v);
      return cyl(q[0], q[1], y0 + b, y0 + t, rr, m, { ...op, f });
    };
    const plant = (u: number, v: number, s = 1) => {
      C(u, v, 0, 0.38 * s, 0.16 * s, MAT.pot, { r1: 0.2 * s, col: 1 });
      for (let k = 0; k < 4; k++) {
        const q = F.rect(u, u, v, v);
        const me = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22 * s, 1), MAT.leaf);
        me.position.set(
          q[0] + ((k % 2) - 0.5) * 0.14 * s,
          y0 + (0.62 + k * 0.17) * s,
          -q[1] + ((k >> 1) - 0.5) * 0.14 * s,
        );
        me.castShadow = true;
        grp.add(me);
      }
    };
    const chair = (u: number, v: number, rot: number) => {
      B(u - 0.22, u + 0.22, v - 0.22, v + 0.22, 0.43, 0.48, MAT.oak, 0);
      for (const [a, b] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ])
        B(
          u + a * 0.19 - 0.02,
          u + a * 0.19 + 0.02,
          v + b * 0.19 - 0.02,
          v + b * 0.19 + 0.02,
          0,
          0.43,
          MAT.oak,
          0,
        );
      const bv = rot > 0 ? v + 0.2 : v - 0.24;
      B(u - 0.22, u + 0.22, bv, bv + 0.04, 0.48, 0.9, MAT.oak, 0);
    };
    const bed = (u0: number) => {
      const bw = W - u0 >= 2.6 ? 1.6 : 1.2;
      const cc = u0 + (W - u0) / 2;
      B(cc - bw / 2, cc + bw / 2, 0.12, 2.15, 0.1, 0.42, MAT.walnut);
      B(cc - bw / 2 + 0.03, cc + bw / 2 - 0.03, 0.15, 2.12, 0.42, 0.62, MAT.linen);
      B(cc - bw / 2 + 0.01, cc + bw / 2 - 0.01, 0.95, 2.14, 0.6, 0.67, MAT.beige, 0);
      B(cc - bw / 2 + 0.01, cc + bw / 2 - 0.01, 1.45, 1.75, 0.66, 0.7, MAT.sofa, 0);
      B(cc - bw / 2 + 0.1, cc - 0.05, 0.22, 0.55, 0.62, 0.78, MAT.linen, 0);
      B(cc + 0.05, cc + bw / 2 - 0.1, 0.22, 0.55, 0.62, 0.78, MAT.linen, 0);
      B(cc - bw / 2 - 0.06, cc + bw / 2 + 0.06, 0.08, 0.16, 0, 1.15, MAT.grey);
      for (const sg of [-1, 1]) {
        const u = cc + sg * (bw / 2 + 0.33);
        if (u - 0.25 < u0 || u + 0.25 > W) continue;
        B(u - 0.24, u + 0.24, 0.12, 0.55, 0, 0.5, MAT.oak);
        C(u, 0.33, 0.5, 0.56, 0.07, MAT.brass, { r1: 0.07 });
        C(u, 0.33, 0.56, 0.82, 0.012, MAT.brass);
        C(u, 0.33, 0.8, 0.98, 0.13, MAT.linen, { r1: 0.09 });
      }
      if (D > 3.4)
        B(cc - bw / 2 - 0.4, cc + bw / 2 + 0.4, 1.2, Math.min(D - 0.4, 2.9), 0.004, 0.014, MAT.rug, 0);
    };
    const sofaSet = (u0: number, u1: number) => {
      const w = u1 - u0;
      const cc = (u0 + u1) / 2;
      const sw = Math.min(2.5, w - 0.9);
      if (sw < 1.4) return;
      B(cc - sw / 2, cc + sw / 2, 0.18, 1.02, 0.1, 0.44, MAT.sofa);
      B(cc - sw / 2, cc + sw / 2, 0.12, 0.36, 0.44, 0.86, MAT.sofa);
      B(cc - sw / 2 - 0.12, cc - sw / 2 + 0.02, 0.18, 1.02, 0.1, 0.66, MAT.sofa);
      B(cc + sw / 2 - 0.02, cc + sw / 2 + 0.12, 0.18, 1.02, 0.1, 0.66, MAT.sofa);
      for (let k = 0; k < 3; k++) {
        const a = cc - sw / 2 + 0.04 + (k * (sw - 0.08)) / 3;
        B(a + 0.02, a + (sw - 0.08) / 3 - 0.02, 0.38, 0.98, 0.44, 0.54, MAT.sofa, 0);
      }
      B(cc - sw / 2 + 0.25, cc - sw / 2 + 0.7, 0.36, 0.5, 0.5, 0.92, MAT.beige, 0);
      B(cc + sw / 2 - 0.7, cc + sw / 2 - 0.25, 0.36, 0.5, 0.5, 0.92, MAT.linen, 0);
      if (D > 3.2) {
        B(cc - 1.5, cc + 1.5, 1.15, Math.min(D - 0.7, 3.3), 0.004, 0.014, MAT.rug, 0);
        C(cc, 1.75, 0, 0.36, 0.3, MAT.walnut, { r1: 0.3, col: 1 });
        C(cc, 1.75, 0.36, 0.4, 0.5, MAT.marble, { r1: 0.5 });
      }
      if (D > 3.8) {
        B(cc - 1, cc + 1, D - 0.55, D - 0.12, 0, 0.46, MAT.walnut);
        B(cc - 0.72, cc + 0.72, D - 0.16, D - 0.13, 0.95, 1.76, MAT.screen, 0);
        B(cc - 0.3, cc + 0.3, D - 0.4, D - 0.2, 0.46, 0.52, MAT.black, 0);
      }
      if (u0 + 0.5 < cc - sw / 2 - 0.5) plant(u0 + 0.4, 0.4, 1.2);
    };
    const dining = (u0: number, u1: number, v: number) => {
      const cc = (u0 + u1) / 2;
      const tw = Math.min(1.8, u1 - u0 - 1.4);
      if (tw < 0.9) return;
      B(cc - tw / 2, cc + tw / 2, v - 0.45, v + 0.45, 0.72, 0.76, MAT.oak);
      for (const [a, b] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ])
        B(
          cc + a * (tw / 2 - 0.08) - 0.03,
          cc + a * (tw / 2 - 0.08) + 0.03,
          v + b * 0.37 - 0.03,
          v + b * 0.37 + 0.03,
          0,
          0.72,
          MAT.oak,
          0,
        );
      const nC = tw > 1.5 ? 3 : 2;
      for (let k = 0; k < nC; k++) {
        const u = cc - tw / 2 + (tw * (k + 0.5)) / nC;
        chair(u, v - 0.72, 1);
        chair(u, v + 0.72, -1);
      }
      const q = F.rect(cc, cc, v, v);
      cyl(q[0], q[1], y0 + 1.7, y0 + 1.92, 0.22, MAT.brass, { r1: 0.04 });
      cyl(q[0], q[1], y0 + 1.92, y0 + WH, 0.006, MAT.black);
    };
    const counter = (u0: number, u1: number, fridge = true) => {
      const e = fridge && u1 - u0 > 2.4 ? u1 - 0.78 : u1;
      B(u0, e, 0.1, 0.7, 0.1, 0.86, MAT.cab);
      B(u0, e, 0.08, 0.72, 0.86, 0.9, MAT.counter, 0);
      B(u0, e, 0.1, 0.66, 0, 0.1, MAT.black, 0);
      B(u0, e, 0.1, 0.45, 1.45, 2.15, MAT.cab, 0);
      const hc = u0 + (e - u0) * 0.62;
      B(hc - 0.3, hc + 0.3, 0.2, 0.58, 0.9, 0.905, MAT.black, 0);
      B(hc - 0.32, hc + 0.32, 0.1, 0.45, 1.6, 1.75, MAT.steel, 0);
      const sk = u0 + (e - u0) * 0.22;
      B(sk - 0.3, sk + 0.3, 0.18, 0.6, 0.86, 0.905, MAT.steel, 0);
      for (let x = u0 + 0.3; x < e; x += 0.6) B(x - 0.25, x + 0.25, 0.7, 0.71, 0.78, 0.8, MAT.steel, 0);
      if (e < u1) B(e + 0.04, u1, 0.1, 0.75, 0, 1.9, MAT.steel);
    };

    if (/stair/i.test(n)) {
      const dir = D > W ? "v" : "u";
      const Ls = dir === "v" ? D - 0.2 : W - 0.2;
      const nS = 16;
      const st = Ls / nS;
      for (let k = 0; k < nS; k++) {
        if (dir === "v") B(0.1, W - 0.1, 0.1 + k * st, 0.1 + (k + 1) * st, 0, (k + 1) * (FH / nS), MAT.stone);
        else B(0.1 + k * st, 0.1 + (k + 1) * st, 0.1, D - 0.1, 0, (k + 1) * (FH / nS), MAT.stone);
      }
      return;
    }
    if (/bed|master|guest/i.test(n) && !WET.test(n)) {
      bed(0);
      if (D > 3.6 && W > 2.6) {
        const s2 = frame(r, OPP[side]);
        if (!blocked.has(OPP[side])) {
          const q = s2.rect(0.2, Math.min(2.2, s2.W - 0.9), 0.1, 0.7);
          pbox(q[0], q[1], q[2], q[3], y0, y0 + 2.2, MAT.walnut, { col: 1, f, fy: y0 });
        }
      }
      return;
    }
    if (/living|lounge|family/i.test(n)) {
      if (/dining/i.test(n) && W >= 6) {
        sofaSet(0, W * 0.56);
        dining(W * 0.6, W, D * 0.45);
      } else sofaSet(0, W);
      return;
    }
    if (/dining/i.test(n)) return void dining(0, W, D / 2);
    if (/kitchen|pantry/i.test(n)) {
      counter(0.1, W - 0.1, /kitchen/i.test(n));
      if (D > 3.8 && W > 3) {
        B(c - 0.9, c + 0.9, D / 2 - 0.1, D / 2 + 0.7, 0, 0.9, MAT.cab);
        B(c - 0.95, c + 0.95, D / 2 - 0.15, D / 2 + 0.75, 0.9, 0.94, MAT.counter, 0);
      }
      return;
    }
    if (/dress/i.test(n)) return void B(0.1, W - 0.1, 0.1, 0.7, 0, 2.3, MAT.walnut);
    if (/bath|toilet|wc|powder/i.test(n)) {
      B(0.15, Math.min(1.05, W - 0.9), 0.1, 0.58, 0.45, 0.85, MAT.walnut);
      B(0.25, Math.min(0.95, W - 1), 0.15, 0.5, 0.85, 0.9, MAT.ceramic, 0);
      B(0.2, Math.min(1, W - 0.95), 0.08, 0.1, 1.1, 1.85, MAT.glass, 0);
      const u = W - 0.45;
      B(u - 0.19, u + 0.19, 0.12, 0.32, 0.38, 0.82, MAT.ceramic);
      C(u, 0.52, 0, 0.42, 0.2, MAT.ceramic, { r1: 0.18, col: 1 });
      if (D > 2.2 && W > 1.8) {
        B(W - 1.05, W - 0.1, D - 1, D - 0.1, 0, 0.04, MAT.ceramic, 0);
        B(W - 1.06, W - 1.04, D - 1, D - 0.1, 0.04, 2, MAT.glass, 0);
      }
      return;
    }
    if (/workspace|office/i.test(n)) {
      for (let v = 1.1; v < D - 0.8; v += 1.9)
        for (let u = 0.6; u + 1.4 < W - 0.3; u += 1.6) {
          B(u, u + 1.4, v, v + 0.7, 0.72, 0.75, MAT.white);
          B(u + 0.05, u + 0.09, v + 0.05, v + 0.65, 0, 0.72, MAT.black, 0);
          B(u + 1.31, u + 1.35, v + 0.05, v + 0.65, 0, 0.72, MAT.black, 0);
          B(u + 0.45, u + 0.95, v + 0.08, v + 0.11, 0.8, 1.12, MAT.screen, 0);
          C(u + 0.7, v + 1.02, 0, 0.48, 0.25, MAT.grey, { col: 1 });
          B(u + 0.5, u + 0.9, v + 1.2, v + 1.25, 0.48, 0.95, MAT.grey, 0);
        }
      plant(0.4, 0.4, 1.2);
      return;
    }
    if (/meeting|conference/i.test(n)) {
      const tw = Math.min(W - 1.6, 3.6);
      B(c - tw / 2, c + tw / 2, D / 2 - 0.55, D / 2 + 0.55, 0.72, 0.76, MAT.walnut);
      B(c - tw / 2 + 0.3, c + tw / 2 - 0.3, D / 2 - 0.3, D / 2 + 0.3, 0, 0.72, MAT.black);
      for (let k = 0; k < Math.floor(tw / 0.8); k++) {
        const u = c - tw / 2 + 0.4 + k * 0.8;
        chair(u, D / 2 - 0.95, 1);
        chair(u, D / 2 + 0.95, -1);
      }
      B(c - 0.9, c + 0.9, 0.1, 0.14, 1, 2, MAT.screen, 0);
      return;
    }
    if (/cabin|consult|doctor/i.test(n)) {
      B(c - 0.75, c + 0.75, D * 0.45, D * 0.45 + 0.7, 0.72, 0.76, MAT.walnut);
      B(c - 0.7, c + 0.7, D * 0.45 + 0.05, D * 0.45 + 0.65, 0, 0.72, MAT.walnut);
      C(c, D * 0.45 + 1.05, 0, 0.5, 0.27, MAT.grey, { col: 1 });
      chair(c - 0.35, D * 0.45 - 0.45, -1);
      chair(c + 0.35, D * 0.45 - 0.45, -1);
      B(0.1, Math.min(1.6, W - 0.4), 0.1, 0.45, 0, 2, MAT.oak);
      if (/consult/i.test(n) && W > 2.6) B(W - 0.8, W - 0.15, 0.6, 2.4, 0.1, 0.72, MAT.linen);
      return;
    }
    if (/reception|billing/i.test(n)) {
      B(c - 1, c + 1, Math.min(1.2, D - 0.9), Math.min(1.8, D - 0.3), 0, 1.05, MAT.walnut);
      B(c - 1.05, c + 1.05, Math.min(1.15, D - 0.95), Math.min(1.85, D - 0.25), 1.05, 1.1, MAT.marble, 0);
      C(c, Math.min(0.65, D - 1.3), 0, 0.5, 0.25, MAT.grey, { col: 1 });
      plant(W - 0.4, D - 0.4);
      return;
    }
    if (/waiting/i.test(n)) {
      for (let v = 1; v < D - 0.6; v += 1.6) {
        B(0.6, W - 0.6, v, v + 0.5, 0.42, 0.48, MAT.sofa);
        B(0.6, W - 0.6, v + 0.42, v + 0.5, 0.48, 0.88, MAT.sofa);
        for (let u = 0.7; u < W - 0.7; u += 1.2) B(u, u + 0.05, v + 0.1, v + 0.4, 0, 0.42, MAT.black, 0);
      }
      plant(0.4, D - 0.4, 1.3);
      return;
    }
    if (/showroom|shop/i.test(n)) {
      B(0.2, W - 0.2, 0.1, 0.55, 0, 2.4, MAT.walnut);
      for (const h of [0.5, 1.1, 1.7])
        for (let u = 0.4; u < W - 0.5; u += 0.5)
          B(
            u,
            u + 0.3,
            0.18,
            0.45,
            h,
            h + 0.32,
            [MAT.sofa, MAT.beige, MAT.box, MAT.white][((u * 7 + h * 3) | 0) % 4],
            0,
          );
      for (let k = 0; k < 2; k++) {
        const u = (W * (k + 1)) / 3;
        B(u - 0.8, u + 0.8, D * 0.45, D * 0.45 + 0.9, 0, 0.9, MAT.white);
        for (let j = 0; j < 3; j++)
          B(u - 0.6 + j * 0.45, u - 0.3 + j * 0.45, D * 0.45 + 0.3, D * 0.45 + 0.6, 0.9, 1.15, MAT.box, 0);
      }
      return;
    }
    if (/store|storage|pharmacy|stock/i.test(n)) {
      for (let v = 0.1; v < D - 0.8; v += 1.4) {
        B(0.2, W - 0.2, v, v + 0.5, 0, 2.1, MAT.steel);
        for (const h of [0.3, 0.9, 1.5])
          for (let u = 0.3; u < W - 0.5; u += 0.55)
            B(u, u + 0.4, v + 0.05, v + 0.45, h, h + 0.35, MAT.box, 0);
      }
      return;
    }
    if (/procedure|treatment/i.test(n)) {
      B(c - 0.4, c + 0.4, D / 2 - 1, D / 2 + 1, 0, 0.8, MAT.steel);
      B(c - 0.38, c + 0.38, D / 2 - 0.95, D / 2 + 0.95, 0.8, 0.9, MAT.linen, 0);
      B(0.1, 1.2, 0.1, 0.6, 0, 0.9, MAT.white);
      return;
    }
    if (/puja|prayer/i.test(n)) {
      B(c - 0.6, c + 0.6, 0.1, 0.6, 0, 0.9, MAT.white);
      B(c - 0.5, c + 0.5, 0.1, 0.15, 0.9, 1.9, MAT.oak);
      C(c, 0.4, 0.9, 1.02, 0.08, MAT.brass, { r1: 0.04 });
      return;
    }
    if (/porch|parking/i.test(n)) {
      const cu = c;
      const cvv = D / 2;
      const q = F.rect(cu - 0.9, cu + 0.9, cvv - 2.1, cvv + 2.1);
      pbox(q[0], q[1], q[2], q[3], y0 + 0.3, y0 + 0.95, MAT.car, { col: 1, f, fy: y0 });
      const q2 = F.rect(cu - 0.78, cu + 0.78, cvv - 0.9, cvv + 1);
      pbox(q2[0], q2[1], q2[2], q2[3], y0 + 0.95, y0 + 1.42, MAT.screen, {});
      for (const [a, b] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ]) {
        const qq = F.rect(cu + a * 0.88, cu + a * 0.88, cvv + b * 1.35, cvv + b * 1.35);
        const t = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.24, 20), MAT.tyre);
        const ns = side === "S" || side === "N";
        t.rotation.z = ns ? Math.PI / 2 : 0;
        if (!ns) t.rotation.x = Math.PI / 2;
        t.position.set(qq[0], y0 + 0.33, -qq[1]);
        t.castShadow = true;
        grp.add(t);
      }
      return;
    }
    if (/terrace|balcony|garden|sit/i.test(n)) {
      chair(c - 0.5, D / 2, 1);
      chair(c + 0.5, D / 2, 1);
      C(c, D / 2 + 0.6, 0, 0.5, 0.3, MAT.oak, { r1: 0.3, col: 1 });
      plant(0.4, 0.4, 1.3);
      plant(W - 0.4, 0.4, 1);
      return;
    }
    if (/loading/i.test(n)) {
      for (let k = 0; k < 3; k++) B(0.5 + k * 1.4, 1.6 + k * 1.4, 0.5, 1.6, 0, 0.9 + (k % 2) * 0.4, MAT.box);
      return;
    }
    if (/entrance|foyer|lobby/i.test(n)) {
      B(c - 0.6, c + 0.6, 0.1, 0.45, 0, 0.85, MAT.walnut);
      plant(0.35, 0.35);
    }
  }

  /* ---------- build ---------- */
  function build(S: Plan) {
    S0 = S;
    sc.remove(grp);
    grp.traverse((ob) => (ob as THREE.Mesh).geometry?.dispose());
    grp = new THREE.Group();
    sc.add(grp);
    cols = [];
    floors = [];
    rooms = [];
    const [pw, pd] = S.plot;
    const top = S.f;
    const walkMode = mode === "walk";
    /* site */
    plane(-60, -60, pw + 60, pd + 60, -0.02, MAT.grass, "grass");
    plane(-1.5, -3.5, pw + 1.5, pd + 1.5, 0.0, MAT.pave, "pave");
    if (S.t !== "flat") {
      const bw = (a: number, b: number, c: number, d: number) =>
        pbox(a, b, c, d, 0, 0.9, MAT.boundary, { col: 1, f: 0, fy: 0 });
      bw(-1.6, pd + 1.4, pw + 1.6, pd + 1.55);
      bw(-1.6, -3.6, -1.45, pd + 1.55);
      bw(pw + 1.45, -3.6, pw + 1.6, pd + 1.55);
      bw(-1.6, -3.6, pw / 2 - 1.6, -3.45);
      bw(pw / 2 + 1.6, -3.6, pw + 1.6, -3.45);
      for (const [x, y, s] of [
        [-4, pd * 0.3, 1.2],
        [pw + 4, pd * 0.7, 1],
        [-5, pd + 4, 1.4],
        [pw + 5, -4, 1.1],
        [pw * 0.6, pd + 5, 1.3],
      ]) {
        cyl(x, y, 0, 2.2 * s, 0.12 * s, MAT.trunk);
        for (let k = 0; k < 5; k++) {
          const me = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1 * s, 1), MAT.leaf);
          me.position.set(
            x + Math.cos(k * 1.3) * 0.7 * s,
            (2.6 + (k % 3) * 0.5) * s,
            -y + Math.sin(k * 1.3) * 0.7 * s,
          );
          me.castShadow = true;
          grp.add(me);
        }
      }
    }
    for (let f = 0; f <= top; f++) {
      const rs = S.floors[f];
      const y0 = f * FH + 0.15;
      const H = f === top && S.cut && !walkMode ? 1.3 : WH;
      if (!rs?.length) continue;
      const xs = [
        Math.min(...rs.map((r) => r.x0)),
        Math.min(...rs.map((r) => r.y0)),
        Math.max(...rs.map((r) => r.x1)),
        Math.max(...rs.map((r) => r.y1)),
      ];
      if (f === 0)
        pbox(xs[0] - 0.25, xs[1] - 0.25, xs[2] + 0.25, xs[3] + 0.25, 0, 0.15, MAT.plinth, { cast: false });
      rs.forEach((r, ri) => {
        if (f > 0) pbox(r.x0 - T / 2, r.y0 - T / 2, r.x1 + T / 2, r.y1 + T / 2, y0 - 0.2, y0, MAT.slab);
        const k = floorKind(r);
        plane(r.x0, r.y0, r.x1, r.y1, y0 + 0.005, floorMat[k], k).userData = { floor: 1, f, y: y0, i: ri };
        rooms.push({ ...r, f, ey: y0, i: ri });
      });
      const { runs, blocked } = layoutFloor(rs, f, S.t);
      for (const r of runs) {
        const own = r.own.map((i) => rs[i]);
        if (own.every(isOut)) {
          if (own.length === 1 && f > 0) wallRun(r, y0, 1.05, f, MAT.wall);
          continue;
        }
        if (own.length === 1 && isOut(own[0])) continue;
        wallRun(r, y0, H, f);
      }
      rs.forEach((r, i) => furnish(r, y0, f, blocked[i]));
      if (walkMode && f === top)
        rs.forEach((r) => {
          if (!isOut(r)) plane(r.x0, r.y0, r.x1, r.y1, y0 + WH, MAT.ceil, "", true);
        });
      floors[f] = { rs, y0 };
    }
    const big = Math.max(pw, pd) / 2 + 8;
    Object.assign(sun.shadow.camera, { left: -big, right: big, top: big, bottom: -big, near: 1, far: 200 });
    sun.shadow.camera.updateProjectionMatrix();
    ctr.set(pw / 2, 0, -pd / 2);
    const key = `${S.t}${pw}x${pd}f${top}`;
    if (key !== plotKey) {
      plotKey = key;
      tgt.set(pw / 2, top * FH * 0.6 + 0.6, -pd / 2);
      goalT = null;
      goal.r = Math.hypot(pw, pd) * 1.35 + top * 3;
      if (!sph.init) {
        sph.r = goal.r;
        sph.init = true;
      }
    }
    if (S.sel != null && S.floors[S.f]?.[S.sel]) showSel(S.f, S.sel, false);
    else hl.visible = ring.visible = false;
    setTime(hour);
  }
  const roomRec = (f: number, i: number) => rooms.find((r) => r.f === f && r.i === i);
  function place(m: THREE.Mesh, r: RoomRec, lift: number) {
    m.position.set((r.x0 + r.x1) / 2, r.ey + lift, -(r.y0 + r.y1) / 2);
    m.scale.set(r.x1 - r.x0, 1, r.y1 - r.y0);
    m.visible = true;
  }
  function showSel(f: number, i: number, fly: boolean) {
    const r = roomRec(f, i);
    if (!r) {
      hl.visible = ring.visible = false;
      return;
    }
    place(hl, r, 0.03);
    const w = r.x1 - r.x0;
    const d = r.y1 - r.y0;
    const th = 0.1;
    ring.position.set((r.x0 + r.x1) / 2, r.ey + 0.06, -(r.y0 + r.y1) / 2);
    (
      [
        [0, -d / 2, w + th, th],
        [0, d / 2, w + th, th],
        [-w / 2, 0, th, d + th],
        [w / 2, 0, th, d + th],
      ] as const
    ).forEach(([x, z, sx, sz], k) => {
      const b = ring.children[k];
      b.position.set(x, 0, z);
      b.scale.set(sx, 0.08, sz);
    });
    ring.visible = true;
    ring.userData.t0 = performance.now();
    if (fly && mode === "orbit") {
      goalT = new THREE.Vector3((r.x0 + r.x1) / 2, r.ey + 0.8, -(r.y0 + r.y1) / 2);
      goal.r = Math.max(9, Math.hypot(r.x1 - r.x0, r.y1 - r.y0) * 2.6);
    }
    dirty = true;
  }
  const roomAt = (x: number, y: number, f: number) =>
    rooms.find((r) => r.f === f && x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1);
  function lightsUpdate() {
    const on = mode === "walk" || night > 0.25;
    const ff = mode === "walk" ? walk.f : (S0?.f ?? 0);
    const cand = rooms
      .filter((r) => r.f === ff && !isOut(r))
      .map((r) => ({
        r,
        d:
          mode === "walk"
            ? Math.hypot((r.x0 + r.x1) / 2 - walk.x, (r.y0 + r.y1) / 2 + walk.z)
            : -(r.x1 - r.x0) * (r.y1 - r.y0),
      }))
      .sort((p, q) => p.d - q.d);
    plights.forEach((l, i) => {
      const c = cand[i];
      l.intensity = on && c ? (mode === "walk" ? 1.1 : 0.85 * night) * ROOM_LIGHT : 0;
      l.visible = l.intensity > 0;
      if (c) {
        l.position.set((c.r.x0 + c.r.x1) / 2, c.r.ey + WH - 0.35, -(c.r.y0 + c.r.y1) / 2);
        l.distance = Math.max(6, Math.hypot(c.r.x1 - c.r.x0, c.r.y1 - c.r.y0) * 1.4);
      }
    });
  }
  function setTime(hh: number) {
    hour = hh;
    const k = (hh - 6) / 12;
    const elv = Math.sin(Math.PI * Math.max(0, k));
    const az = Math.PI * Math.min(1.15, Math.max(-0.15, k));
    night = sm(0.08, -0.12, elv) * (hh < 6.5 || hh > 17.5 ? 1 : 0);
    const gold = (1 - sm(0.05, 0.45, elv)) * (1 - night);
    const dir = new THREE.Vector3(-Math.cos(az), Math.max(0.06, elv) * 1.1, 0.45).normalize();
    sun.position.copy(ctr).addScaledVector(dir, 48);
    sun.target.position.copy(ctr);
    sun.intensity = (2.7 * sm(0, 0.25, elv) * (1 - night) + 0.12 * night) * LEGACY;
    sun.color.copy(CS("#ffe8cc", "#ff7432", gold)).lerp(new THREE.Color("#9fb2ff"), night);
    U.top.value.copy(CS(CS("#7FA6CF", "#5B6CB2", gold), "#070B26", night));
    U.mid.value.copy(CS(CS("#CFDCE6", "#F5A97E", gold), "#141B47", night));
    U.bot.value.copy(CS(CS("#F2E6D8", "#F8CDA8", gold), "#1D2246", night));
    U.sun.value.copy(dir);
    fog.color.copy(U.bot.value);
    hemi.intensity = (0.25 * (1 - night) + 0.18 * night) * LEGACY;
    hemi.color.copy(CS(CS("#dfe9f3", "#ffc29a", gold), "#4a5a9a", night));
    sc.environment = envOK && night < 0.5 ? env : null;
    R.toneMappingExposure = 0.66 + night * 0.1 + gold * 0.06;
    MAT.glass.emissive = new THREE.Color("#ffb56b");
    MAT.glass.emissiveIntensity = night * 1.4;
    MAT.glass.opacity = 0.28 + night * 0.45;
    const tl = ui?.querySelector(".p3time span");
    if (tl)
      tl.textContent = `${String(Math.floor(hh)).padStart(2, "0")}:${String(Math.round((hh % 1) * 60)).padStart(2, "0")}`;
    lightsUpdate();
    dirty = true;
  }

  /* ---------- walking ---------- */
  const hit = (x: number, y: number) =>
    cols.some((c) => c.f === walk.f && x + RAD > c.x0 && x - RAD < c.x1 && y + RAD > c.y0 && y - RAD < c.y1);
  function tryMove(dx: number, dy: number) {
    const x = walk.x;
    const y = -walk.z;
    let moved = false;
    if (!hit(x + dx, y)) {
      walk.x += dx;
      moved = true;
    }
    if (!hit(walk.x, y + dy)) {
      walk.z -= dy;
      moved = true;
    }
    return moved;
  }
  function spawn(px?: number, py?: number) {
    if (!S0) return;
    const fl = floors[S0.f];
    if (!fl) return;
    walk.f = S0.f;
    walk.y = fl.y0 + EYE;
    if (px == null || py == null) {
      const rs = fl.rs.filter((r) => !isOut(r));
      const r =
        rs.find((q) => /entrance|foyer|reception|waiting|showroom|living|lounge|workspace/i.test(q.n)) ||
        [...rs].sort((p, q) => (q.x1 - q.x0) * (q.y1 - q.y0) - (p.x1 - p.x0) * (p.y1 - p.y0))[0];
      if (!r) return;
      const cx = (r.x0 + r.x1) / 2;
      const cy = (r.y0 + r.y1) / 2;
      px = cx;
      py = cy;
      for (const [a, b] of [
        [r.x0 + 0.7, r.y0 + 0.7],
        [r.x1 - 0.7, r.y0 + 0.7],
        [r.x0 + 0.7, r.y1 - 0.7],
        [r.x1 - 0.7, r.y1 - 0.7],
      ]) {
        if (!hit(a, b)) {
          px = a;
          py = b;
          break;
        }
      }
      walk.yaw = Math.atan2(cx - px, cy - py);
    }
    walk.x = px;
    walk.z = -py;
    if (hit(px, py)) {
      for (let k = 1; k < 30; k++) {
        const a = k * 2.4;
        const d = k * 0.1;
        if (!hit(px + Math.cos(a) * d, py + Math.sin(a) * d)) {
          walk.x = px + Math.cos(a) * d;
          walk.z = -(py + Math.sin(a) * d);
          break;
        }
      }
    }
    walk.pitch = -0.05;
    walk.go = null;
  }

  /* ---------- UI overlay ---------- */
  let hintT: ReturnType<typeof setTimeout> | undefined;
  const ui = document.createElement("div");
  ui.className = "p3ui";
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  ui.innerHTML = `<div class="p3top"><div class="seg" role="group" aria-label="${esc(L.mode)}"><button type="button" data-m="orbit" class="on" aria-pressed="true">${esc(L.lookAround)}</button><button type="button" data-m="walk" aria-pressed="false">${esc(L.walkInside)}</button></div>
  <div class="row" style="gap:6px"><span class="p3room hide" aria-live="polite"></span><button type="button" class="p3btn" data-fs aria-label="${esc(L.fullscreen)}"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4"/></svg></button></div></div>
  <div class="p3bot"><span class="p3hint">${esc(L.hintOrbit)}</span><label class="p3time" title="${esc(L.timeOfDay)}"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="8" cy="8" r="3"/><path d="M8 1v2M8 13v2M1 8h2M13 8h2M3 3l1.4 1.4M11.6 11.6 13 13M3 13l1.4-1.4M11.6 4.4 13 3"/></svg><input type="range" min="6" max="21.5" step=".25" aria-label="${esc(L.timeOfDay)}"><span>15:00</span></label><div class="p3pad hide" aria-hidden="true"><button type="button" data-k="ArrowUp">▲</button><button type="button" data-k="ArrowLeft">◀</button><button type="button" data-k="ArrowDown">▼</button><button type="button" data-k="ArrowRight">▶</button></div></div>`;
  el.appendChild(ui);
  const $ = <E extends HTMLElement = HTMLElement>(s: string) => ui.querySelector<E>(s)!;
  const tip = document.createElement("div");
  tip.className = "p3tip";
  tip.hidden = true;
  el.appendChild(tip);
  const timeIn = $<HTMLInputElement>(".p3time input");
  timeIn.value = String(hour);
  timeIn.addEventListener("input", () => {
    setTime(Number(timeIn.value));
    lastAct = performance.now();
  });
  if (o.mini) $(".p3hint").hidden = true;

  function setMode(m: "orbit" | "walk", at?: [number, number]) {
    mode = m;
    ui.querySelectorAll<HTMLElement>("[data-m]").forEach((b) => {
      b.classList.toggle("on", b.dataset.m === m);
      b.setAttribute("aria-pressed", String(b.dataset.m === m));
    });
    $(".p3pad").classList.toggle("hide", m !== "walk");
    $(".p3time").classList.toggle("hide", m === "walk" && matchMedia("(max-width:600px)").matches);
    tip.hidden = true;
    hv.visible = false;
    $(".p3room").classList.toggle("hide", m !== "walk");
    $(".p3hint").textContent =
      m === "walk"
        ? matchMedia("(pointer:coarse)").matches
          ? L.hintWalkTouch
          : L.hintWalkKeys
        : L.hintOrbit;
    clearTimeout(hintT);
    $(".p3hint").style.opacity = "1";
    hintT = setTimeout(() => ($(".p3hint").style.opacity = "0"), 7000);
    cam.fov = m === "walk" ? 72 : 35;
    cam.near = m === "walk" ? 0.05 : 0.3;
    cam.updateProjectionMatrix();
    if (S0) build(S0);
    if (m === "walk") {
      spawn(at?.[0], at?.[1]);
      lightsUpdate();
      cv.focus({ preventScroll: true });
    }
    dirty = true;
  }
  ui.addEventListener("click", (e) => {
    const b = (e.target as Element).closest<HTMLElement>("button");
    if (!b) return;
    if (b.dataset.m && b.dataset.m !== mode) setMode(b.dataset.m as "orbit" | "walk");
    if (b.dataset.fs !== undefined) {
      if (document.fullscreenElement) void document.exitFullscreen();
      else void el.requestFullscreen?.();
    }
  });
  const pad = $(".p3pad");
  pad.addEventListener("pointerdown", (e) => {
    const k = (e.target as HTMLElement).dataset.k;
    if (k) {
      keys.add(k);
      e.preventDefault();
    }
  });
  for (const ev of ["pointerup", "pointerleave", "pointercancel"])
    pad.addEventListener(ev, () => keys.clear());
  const WALK_KEYS = ["w", "a", "s", "d", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Shift"];
  cv.addEventListener("keydown", (e) => {
    if (mode !== "walk") return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (WALK_KEYS.includes(k)) {
      keys.add(k);
      e.preventDefault();
      walk.go = null;
    }
  });
  cv.addEventListener("keyup", (e) => keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key));
  cv.addEventListener("blur", () => keys.clear());

  /* pointer: orbit drag, pinch, walk look, tap to go */
  const ptr = new Map<number, { x: number; y: number }>();
  let down: { x: number; y: number; t: number } | null = null;
  let pinch = 0;
  const ray = new THREE.Raycaster();
  function pick(e: { clientX: number; clientY: number }) {
    const r = cv.getBoundingClientRect();
    ray.setFromCamera(
      new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1),
      cam,
    );
    const fl = grp.children.filter(
      (ob) => ob.userData.floor && (mode !== "walk" || ob.userData.f === walk.f),
    );
    return ray.intersectObjects(fl, false)[0] ?? null;
  }
  cv.addEventListener("pointerdown", (e) => {
    lastAct = performance.now();
    goalT = null;
    ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
    cv.setPointerCapture?.(e.pointerId);
    down = { x: e.clientX, y: e.clientY, t: performance.now() };
    if (ptr.size === 2) {
      const [a, b] = [...ptr.values()];
      pinch = Math.hypot(a.x - b.x, a.y - b.y);
    }
  });
  let hvT = 0;
  cv.addEventListener("pointermove", (e) => {
    const p = ptr.get(e.pointerId);
    if (!p) {
      if (mode !== "orbit" || e.pointerType === "touch" || performance.now() - hvT < 45) return;
      hvT = performance.now();
      const h = pick(e);
      if (h) {
        const r = roomRec(h.object.userData.f, h.object.userData.i);
        if (r) {
          place(hv, r, 0.025);
          const b = el.getBoundingClientRect();
          tip.hidden = false;
          tip.innerHTML = `<b>${esc(r.n)}</b><span>${esc(L.area(((r.x1 - r.x0) * (r.y1 - r.y0)).toFixed(1)))}</span>`;
          tip.style.transform = `translate(${e.clientX - b.left + 14}px,${e.clientY - b.top + 14}px)`;
          cv.style.cursor = "pointer";
          dirty = true;
          return;
        }
      }
      if (hv.visible) {
        hv.visible = false;
        dirty = true;
      }
      tip.hidden = true;
      cv.style.cursor = "";
      return;
    }
    lastAct = performance.now();
    tip.hidden = true;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    if (ptr.size === 2 && mode === "orbit") {
      const [a, b] = [...ptr.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch) goal.r = Math.min(140, Math.max(6, (goal.r * pinch) / d));
      pinch = d;
      dirty = true;
      return;
    }
    if (mode === "orbit") {
      goal.th -= dx * 0.007;
      goal.ph = Math.min(1.42, Math.max(0.18, goal.ph - dy * 0.005));
    } else {
      walk.yaw += dx * 0.0045;
      walk.pitch = Math.min(1.1, Math.max(-1.1, walk.pitch + dy * 0.0035));
    }
    dirty = true;
  });
  cv.addEventListener("pointerleave", () => {
    tip.hidden = true;
    if (hv.visible) {
      hv.visible = false;
      dirty = true;
    }
  });
  cv.addEventListener("pointerup", (e) => {
    ptr.delete(e.pointerId);
    pinch = 0;
    const tap =
      down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6 && performance.now() - down.t < 400;
    if (tap && mode === "orbit") {
      const h = pick(e);
      if (h) {
        showSel(h.object.userData.f, h.object.userData.i, true);
        o.onSelect?.(h.object.userData.f, h.object.userData.i);
      }
    }
    if (tap && mode === "walk") {
      const h = pick(e);
      if (h && h.object.userData.f === walk.f) walk.go = { x: h.point.x, y: -h.point.z };
    }
    down = null;
  });
  cv.addEventListener("pointercancel", (e) => {
    ptr.delete(e.pointerId);
    pinch = 0;
  });
  cv.addEventListener("dblclick", (e) => {
    if (mode !== "orbit" || !S0) return;
    const h = pick(e);
    if (!h) return;
    S0.f = h.object.userData.f;
    setMode("walk", [h.point.x, -h.point.z]);
  });
  cv.addEventListener(
    "wheel",
    (e) => {
      if (mode !== "orbit") return;
      lastAct = performance.now();
      e.preventDefault();
      goal.r = Math.min(140, Math.max(6, goal.r * (1 + e.deltaY * 0.001)));
      dirty = true;
    },
    { passive: false },
  );
  const io = new IntersectionObserver((es) => {
    seen = es[0].isIntersecting;
  });
  io.observe(el);
  const size = () => {
    const w = el.clientWidth;
    const h = el.clientHeight;
    if (!w || !h) return;
    R.setSize(w, h, false);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    dirty = true;
  };
  const ro = new ResizeObserver(size);
  ro.observe(el);
  size();

  let last = performance.now();
  let lastRoom = "";
  let checked = false;
  function frameTick(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (mode === "orbit" && o.auto && seen && now - lastAct > 2500 && !ptr.size) {
      goal.th += dt * 0.16;
      dirty = true;
    }
    if (goalT) {
      tgt.lerp(goalT, Math.min(1, dt * 5));
      if (tgt.distanceTo(goalT) < 0.01) goalT = null;
      dirty = true;
    }
    if (ring.visible) {
      const a = (now - ring.userData.t0) / 1000;
      olM.opacity = 0.55 + 0.4 * (0.5 + 0.5 * Math.cos(a * 3));
      hlM.opacity = 0.22 + 0.1 * (0.5 + 0.5 * Math.cos(a * 3));
      if (seen) dirty = true;
    }
    if (mode === "orbit") {
      for (const k of ["r", "th", "ph"] as const) {
        const d = goal[k] - sph[k];
        if (Math.abs(d) > 1e-4) {
          sph[k] += d * Math.min(1, dt * 9);
          dirty = true;
        }
      }
      cam.position.set(
        tgt.x + sph.r * Math.sin(sph.ph) * Math.sin(sph.th),
        tgt.y + sph.r * Math.cos(sph.ph),
        tgt.z + sph.r * Math.sin(sph.ph) * Math.cos(sph.th),
      );
      cam.lookAt(tgt);
    } else {
      let f = 0;
      let s = 0;
      if (keys.has("w") || keys.has("ArrowUp")) f++;
      if (keys.has("s") || keys.has("ArrowDown")) f--;
      if (keys.has("a")) s--;
      if (keys.has("d")) s++;
      if (keys.has("ArrowLeft")) {
        walk.yaw -= dt * 1.6;
        dirty = true;
      }
      if (keys.has("ArrowRight")) {
        walk.yaw += dt * 1.6;
        dirty = true;
      }
      const sp = (keys.has("Shift") ? 3 : 1.5) * dt;
      if (walk.go) {
        const gx = walk.go.x - walk.x;
        const gy = walk.go.y + walk.z;
        const d = Math.hypot(gx, gy);
        if (d < 0.12) walk.go = null;
        else {
          const want = Math.atan2(gx, gy);
          let dyaw = want - walk.yaw;
          dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
          walk.yaw += dyaw * Math.min(1, dt * 6);
          if (!tryMove((gx / d) * Math.min(sp, d), (gy / d) * Math.min(sp, d))) walk.go = null;
          dirty = true;
        }
      }
      if (f || s) {
        const fx = Math.sin(walk.yaw);
        const fy = Math.cos(walk.yaw);
        tryMove((fx * f + fy * s) * sp, (fy * f - fx * s) * sp);
        dirty = true;
      }
      const bob = f || walk.go ? Math.sin(now * 0.011) * 0.012 : 0;
      cam.position.set(walk.x, walk.y + bob, walk.z);
      const dir = new THREE.Vector3(
        Math.sin(walk.yaw) * Math.cos(walk.pitch),
        -Math.sin(walk.pitch),
        -Math.cos(walk.yaw) * Math.cos(walk.pitch),
      );
      cam.lookAt(cam.position.clone().add(dir));
      const rm = roomAt(walk.x, -walk.z, walk.f);
      const nm = rm ? rm.n : L.outside;
      if (nm !== lastRoom) {
        lastRoom = nm;
        $(".p3room").textContent = nm;
        lightsUpdate();
      }
    }
    if (dirty) {
      R.render(sc, cam);
      dirty = false;
      if (!checked) {
        // Some software renderers draw the image-based sky light black: switch it off and raise the hemisphere.
        checked = true;
        const g = R.getContext();
        const px = new Uint8Array(4);
        g.readPixels(cv.width >> 1, cv.height - 4, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px);
        if (sc.environment && px[0] + px[1] + px[2] === 0) {
          envOK = false;
          sc.environment = null;
          hemi.intensity = 1 * LEGACY;
          R.render(sc, cam);
        }
      }
    }
  }
  function dispose() {
    alive = false;
    ro.disconnect();
    io.disconnect();
    clearTimeout(hintT);
    grp.traverse((ob) => (ob as THREE.Mesh).geometry?.dispose());
    R.dispose();
    env?.dispose();
    ui.remove();
    tip.remove();
    cv.remove();
  }
  (function loop(now: number) {
    if (!alive) return;
    if (!el.isConnected) return dispose();
    frameTick(now || performance.now());
    requestAnimationFrame(loop);
  })(performance.now());

  function update(S: Plan) {
    S0 = S;
    build(S);
    if (mode === "walk") {
      const fl = floors[S.f];
      if (walk.f !== S.f || !roomAt(walk.x, -walk.z, S.f)) spawn();
      else if (fl) walk.y = fl.y0 + EYE;
    }
  }
  return {
    update,
    setMode,
    setTime,
    select: (f, i) => showSel(f, i, true),
    stop: dispose,
  };
}

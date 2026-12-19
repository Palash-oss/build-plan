/**
 * The studio's photoreal view (port of the mockup's compositor): a pre-rendered base image, an
 * albedo pass and a material mask per view. A colour choice relights the masked pixels from the
 * albedo; a material choice swaps in a rendered variant; items are drawn on top. Canvas 2D only,
 * no WebGL. Phase 4b replaces this with the real compositor and catalogue.
 */
import { CAT, GMAP, H, itemOn, optOf, VMETA, W, type Cfg, type ViewKey } from "./catalogue";

type Loaded = {
  b: Uint8ClampedArray;
  a: Uint8ClampedArray;
  ids: Uint8Array;
  /** Mean albedo luminance per mask group. */
  ml: number[];
  vars: Record<string, Uint8ClampedArray>;
  items: Record<string, HTMLImageElement>;
};
const cache = new Map<ViewKey, Promise<Loaded>>();

const loadImg = (src: string) =>
  new Promise<HTMLImageElement>((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = () => rej(new Error(src));
    i.src = src;
  });

/** Load a view's passes once (shared between canvases). */
export function loadView(k: ViewKey): Promise<Loaded> {
  let p = cache.get(k);
  if (!p) {
    p = load(k);
    p.catch(() => cache.delete(k));
    cache.set(k, p);
  }
  return p;
}

async function load(k: ViewKey): Promise<Loaded> {
  const dir = `/img/cfg/${k}/`;
  const m = VMETA[k];
  const [base, alb, mask, ...rest] = await Promise.all([
    loadImg(dir + "base.webp"),
    loadImg(dir + "alb.webp"),
    loadImg(dir + "mask.png"),
    ...m.vars.map((v) => loadImg(`${dir}${v}.webp`)),
    ...m.items.map((i) => loadImg(`${dir}item_${i}.webp`)),
  ]);
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const x = c.getContext("2d", { willReadFrequently: true })!;
  const get = (img: HTMLImageElement) => {
    x.clearRect(0, 0, W, H);
    x.drawImage(img, 0, 0, W, H);
    return x.getImageData(0, 0, W, H).data;
  };
  const b = get(base);
  const a = get(alb);
  const md = get(mask);
  const ids = new Uint8Array(W * H);
  const sum = new Float64Array(16);
  const cnt = new Float64Array(16);
  for (let i = 0, p = 0; p < ids.length; p++, i += 4) {
    const g = Math.round(md[i] / 16);
    ids[p] = g;
    sum[g] += (0.2126 * a[i] + 0.7152 * a[i + 1] + 0.0722 * a[i + 2]) / 255;
    cnt[g]++;
  }
  const ml = [...sum].map((s, g) => (cnt[g] ? s / cnt[g] : 1));
  const vars: Loaded["vars"] = {};
  m.vars.forEach((v, j) => (vars[v] = get(rest[j])));
  const items: Loaded["items"] = {};
  m.items.forEach((it, j) => (items[it] = rest[m.vars.length + j]));
  return { b, a, ids, ml, vars, items };
}

/** Soft shoulder so relit highlights don't clip. */
const soft = (x: number) => (x < 190 ? x : 190 + 65 * (1 - Math.exp(-(x - 190) / 65)));
const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

type Group = { t: 1; c: number[]; m: number } | { t: 2; v: Uint8ClampedArray } | null;

/** Paint view `k` with choices `cfg` into `canvas` (W × H). */
export async function paint(canvas: HTMLCanvasElement, k: ViewKey, cfg: Cfg) {
  const d = await loadView(k);
  const ctx = canvas.getContext("2d")!;
  const out = ctx.createImageData(W, H);
  const o = out.data;
  const { b, a, ids, ml } = d;
  const G: Group[] = new Array(16).fill(null);
  for (const [g, key] of Object.entries(GMAP)) {
    const c = CAT[key];
    const op = optOf(key, cfg);
    if (!op || !op[1]) continue;
    if (c.type === "color") G[+g] = { t: 1, c: hex(op[1]), m: ml[+g] };
    else if (c.type === "var" && d.vars[op[1]]) G[+g] = { t: 2, v: d.vars[op[1]] };
  }
  for (let p = 0, i = 0; p < ids.length; p++, i += 4) {
    const s = G[ids[p]];
    if (!s) {
      o[i] = b[i];
      o[i + 1] = b[i + 1];
      o[i + 2] = b[i + 2];
    } else if (s.t === 1) {
      const f = (0.2126 * a[i] + 0.7152 * a[i + 1] + 0.0722 * a[i + 2]) / 255 / s.m;
      for (let c = 0; c < 3; c++) {
        const na = s.c[c] * f * 255;
        o[i + c] = soft(b[i + c] * Math.min(4, na / Math.max(a[i + c], 10)));
      }
    } else {
      for (let c = 0; c < 3; c++)
        o[i + c] = soft(b[i + c] * Math.min(4, s.v[i + c] / Math.max(a[i + c], 10)));
    }
    o[i + 3] = 255;
  }
  ctx.putImageData(out, 0, 0);
  for (const [it, img] of Object.entries(d.items)) if (itemOn(cfg, it)) ctx.drawImage(img, 0, 0, W, H);
}

/** Number count-up, ported from mockup/motion.js. Pure parts are exported for tests. */

export const easeOutExpo = (t: number) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));

/** Indian digit grouping: 48800 → "48,800", 1234567 → "12,34,567". */
export const fmtIN = (n: number) => Math.round(n).toLocaleString("en-IN");

export type CountOpts = { dec?: number; pre?: string; suf?: string; fmt?: boolean };

/** The text shown at a given value. */
export function formatCount(v: number, { dec = 0, pre = "", suf = "", fmt }: CountOpts = {}) {
  return pre + (fmt ? fmtIN(v) : v.toFixed(dec)) + suf;
}

/** Split text such as "₹48,800 saved" into prefix, number and suffix. Null when there's nothing to count. */
export function parseCount(text: string): { to: number; opts: CountOpts } | null {
  const m = text.trim().match(/^([^\d-]*)([\d,]+(?:\.\d+)?)(.*)$/);
  if (!m) return null;
  const raw = m[2].replace(/,/g, "");
  const to = parseFloat(raw);
  if (!isFinite(to) || to === 0) return null;
  return {
    to,
    opts: { dec: (raw.split(".")[1] || "").length, pre: m[1], suf: m[3], fmt: m[2].includes(",") },
  };
}

type Target = { textContent: string | null };
type Clock = { now: () => number; frame: (cb: (t: number) => void) => unknown };
const realClock: Clock = {
  now: () => performance.now(),
  frame: (cb) => requestAnimationFrame(cb),
};

/** Count `el` up to `to` over 1.4 s. With reduced motion the final value is shown at once. */
export function countTo(el: Target, to: number, opts: CountOpts = {}, reduce = false, clock = realClock) {
  if (reduce) {
    el.textContent = formatCount(to, opts);
    return;
  }
  const t0 = clock.now();
  const dur = 1400;
  let last: string | null = null;
  const step = (now: number) => {
    // Something else changed the text (React re-rendered a new value): stop, never write over it.
    if (last !== null && el.textContent !== last) return;
    const k = Math.min(1, (now - t0) / dur);
    el.textContent = last = formatCount(to * easeOutExpo(k), opts);
    if (k < 1) clock.frame(step);
  };
  step(t0);
}

/** Count up whatever number the element's text already shows. */
export function countText(el: Target, reduce = false, clock = realClock) {
  const p = parseCount(el.textContent ?? "");
  if (p) countTo(el, p.to, p.opts, reduce, clock);
}

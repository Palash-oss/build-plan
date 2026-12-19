import { describe, expect, it } from "vitest";
import { countText, countTo, easeOutExpo, fmtIN, formatCount, parseCount } from "@/lib/motion/count";

/** A clock you step by hand, so animation frames are deterministic. */
function fakeClock() {
  let t = 0;
  const q: Array<(t: number) => void> = [];
  return {
    now: () => t,
    frame: (cb: (t: number) => void) => q.push(cb),
    advance(ms: number) {
      t += ms;
      const cbs = q.splice(0);
      cbs.forEach((cb) => cb(t));
      return cbs.length;
    },
  };
}

describe("count-up", () => {
  it("formats in Indian digit grouping", () => {
    expect(fmtIN(48800)).toBe("48,800");
    expect(fmtIN(1234567)).toBe("12,34,567");
    expect(fmtIN(999.6)).toBe("1,000");
  });

  it("parses prefix, number and suffix", () => {
    expect(parseCount("₹48,800 saved")).toEqual({
      to: 48800,
      opts: { dec: 0, pre: "₹", suf: " saved", fmt: true },
    });
    expect(parseCount("38 wk")).toEqual({ to: 38, opts: { dec: 0, pre: "", suf: " wk", fmt: false } });
    expect(parseCount("104.6 m²")?.opts.dec).toBe(1);
    expect(parseCount("0")).toBeNull();
    expect(parseCount("Paid")).toBeNull();
  });

  it("formats a value with its prefix and suffix", () => {
    expect(formatCount(48800, { pre: "₹", fmt: true })).toBe("₹48,800");
    expect(formatCount(104.62, { dec: 1, suf: " m²" })).toBe("104.6 m²");
  });

  it("eases from 0 to exactly 1", () => {
    expect(easeOutExpo(0)).toBe(0);
    expect(easeOutExpo(1)).toBe(1);
    expect(easeOutExpo(0.5)).toBeGreaterThan(0.9);
  });

  it("with reduced motion shows the final value at once, with no animation frames", () => {
    const el = { textContent: "0" };
    const clock = fakeClock();
    countTo(el, 48800, { fmt: true, pre: "₹" }, true, clock);
    expect(el.textContent).toBe("₹48,800");
    expect(clock.advance(16)).toBe(0);
  });

  it("with motion counts up over 1.4 s and lands on the final value", () => {
    const el = { textContent: "0" };
    const clock = fakeClock();
    countTo(el, 38, {}, false, clock);
    expect(el.textContent).toBe("0");
    clock.advance(300);
    const mid = Number(el.textContent);
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(38);
    for (let i = 0; i < 100; i++) clock.advance(16);
    expect(el.textContent).toBe("38");
  });

  it("counts up whatever number the text already shows", () => {
    const el = { textContent: "₹1,23,000" };
    countText(el, true);
    expect(el.textContent).toBe("₹1,23,000");
  });
});

describe("countTo leaves text it no longer owns", () => {
  it("stops when something else changes the text mid-count", () => {
    let t = 0;
    const frames: ((n: number) => void)[] = [];
    const clock = { now: () => t, frame: (cb: (n: number) => void) => frames.push(cb) };
    const el = { textContent: "0" as string | null };
    countTo(el, 100, {}, false, clock);
    el.textContent = "3"; // React renders a new value
    t = 2000;
    frames.shift()!(t);
    expect(el.textContent).toBe("3");
    expect(frames).toHaveLength(0);
  });
});

/** Motion layer, ported from mockup/motion.js. Everything settles instantly with reduced motion. */
import { countText, countTo } from "./count";

/**
 * The element's only text node, or null. Counters write to this node, not the element: replacing an
 * element's text would swap out the node React owns, and React's later updates would be lost.
 */
const textNode = (el: Element): Text | null =>
  el.childNodes.length === 1 && el.firstChild?.nodeType === Node.TEXT_NODE ? (el.firstChild as Text) : null;

export const prefersReduced = () =>
  typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

const RIPPLE = ".btn,.opt,.types button,.vchips button,.seg button,.cats button,.views button";
const GLOW = ".glow,.card,.feat>div,.types button";

/** Reveal [data-rv] elements once and start [data-count] counters when they scroll into view. */
function reveals(reduce: boolean) {
  const start = (c: HTMLElement) => {
    const node = textNode(c);
    if (node) countTo(node, Number(c.dataset.count), { fmt: c.dataset.fmt === "in" }, reduce);
  };
  const io = new IntersectionObserver(
    (es) =>
      es.forEach((e) => {
        if (!e.isIntersecting) return;
        const t = e.target as HTMLElement;
        t.classList.add("rv-in");
        io.unobserve(t);
        if (t.dataset.count != null) start(t);
        t.querySelectorAll<HTMLElement>("[data-count]").forEach(start);
      }),
    { threshold: 0.12 },
  );
  const scan = () =>
    document.querySelectorAll("[data-rv]:not(.rv-in),[data-count]:not(.rv-in)").forEach((x) => io.observe(x));
  scan();
  // New content (route changes, client renders) gets observed too.
  const mo = new MutationObserver(scan);
  mo.observe(document.body, { childList: true, subtree: true });
  return () => {
    io.disconnect();
    mo.disconnect();
  };
}

/** Soft blue glow that follows the cursor on cards. */
function glow(e: PointerEvent) {
  const c = (e.target as Element | null)?.closest?.<HTMLElement>(GLOW);
  if (!c) return;
  const r = c.getBoundingClientRect();
  c.style.setProperty("--mx", `${e.clientX - r.left}px`);
  c.style.setProperty("--my", `${e.clientY - r.top}px`);
}

/** Primary buttons lean toward the pointer. */
function magnetic(e: PointerEvent) {
  const b = (e.target as Element | null)?.closest?.<HTMLElement>(".mag");
  document.querySelectorAll<HTMLElement>(".mag.pull").forEach((x) => {
    if (x !== b) {
      x.classList.remove("pull");
      x.style.transform = "";
    }
  });
  if (!b) return;
  const r = b.getBoundingClientRect();
  const dx = e.clientX - (r.left + r.width / 2);
  const dy = e.clientY - (r.top + r.height / 2);
  b.classList.add("pull");
  b.style.transform = `translate(${dx * 0.18}px,${dy * 0.3}px)`;
}

/** Ripple from the press point. */
function ripple(e: PointerEvent) {
  const b = (e.target as Element | null)?.closest?.<HTMLElement>(RIPPLE);
  if (!b || (b as HTMLButtonElement).disabled) return;
  const r = b.getBoundingClientRect();
  const d = Math.max(r.width, r.height) * 2.2;
  const s = document.createElement("span");
  s.className = "rip";
  s.setAttribute("aria-hidden", "true");
  s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
  b.appendChild(s);
  setTimeout(() => s.remove(), 650);
}

/** Install the page-wide motion layer. Returns a cleanup function. */
export function installMotion(reduce = prefersReduced()) {
  const off: Array<() => void> = [reveals(reduce)];
  const on = <K extends keyof DocumentEventMap>(t: K, fn: (e: DocumentEventMap[K]) => void) => {
    document.addEventListener(t, fn, { passive: true });
    off.push(() => document.removeEventListener(t, fn));
  };
  on("pointermove", glow);
  if (!reduce && matchMedia("(pointer:fine)").matches) on("pointermove", magnetic);
  if (!reduce) on("pointerdown", ripple);
  return () => off.forEach((f) => f());
}

/** Page entry: children rise in with a short stagger and the first numbers count up. */
export function enterView(view: HTMLElement, reduce = prefersReduced()) {
  if (reduce) return;
  view.classList.remove("vin");
  [...view.children].forEach((c, i) => (c as HTMLElement).style.setProperty("--i", String(Math.min(i, 8))));
  view.querySelectorAll<HTMLElement>(".stg i").forEach((c, i) => c.style.setProperty("--i", String(i)));
  void view.offsetWidth;
  view.classList.add("vin");
  [...view.querySelectorAll<HTMLElement>("b.num")].slice(0, 12).forEach((b) => {
    const node = textNode(b);
    if (node) countText(node);
  });
}

export type NavBox = { x: number; y: number; w: number; h: number };

/**
 * The nav highlight slides from the previous item to the current one. It follows x and width too, so
 * it also works on the phone's sideways menu (the mockup's version only moved down and spanned the
 * whole row), and the current item is scrolled into view there.
 */
export function slideNav(nav: HTMLElement, prev: NavBox | null, reduce = prefersReduced()): NavBox | null {
  const on = nav.querySelector<HTMLElement>("a.on");
  let ind = nav.querySelector<HTMLElement>(".nind");
  if (!ind) {
    ind = document.createElement("i");
    ind.className = "nind";
    ind.setAttribute("aria-hidden", "true");
    nav.prepend(ind);
  }
  if (!on) {
    ind.style.opacity = "0";
    return null;
  }
  const box = { x: on.offsetLeft, y: on.offsetTop, w: on.offsetWidth, h: on.offsetHeight };
  const place = (b: NavBox) => {
    ind.style.right = "auto";
    ind.style.transform = `translate(${b.x}px, ${b.y}px)`;
    ind.style.width = `${b.w}px`;
    ind.style.height = `${b.h}px`;
  };
  if (prev && !reduce) {
    ind.style.transition = "none";
    place(prev);
    void ind.offsetWidth;
    ind.style.transition = "";
  }
  ind.style.opacity = "1";
  place(box);
  if (nav.scrollWidth > nav.clientWidth) {
    const left = box.x - (nav.clientWidth - box.w) / 2;
    nav.scrollTo({ left: Math.max(0, left), behavior: reduce || !prev ? "auto" : "smooth" });
  }
  // Short windows: the sidebar menu scrolls up and down. Only move it when the item is out of sight.
  if (box.y < nav.scrollTop || box.y + box.h > nav.scrollTop + nav.clientHeight)
    nav.scrollTo({ top: Math.max(0, box.y - (nav.clientHeight - box.h) / 2), behavior: "auto" });
  return box;
}

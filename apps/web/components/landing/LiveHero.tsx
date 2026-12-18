"use client";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { planOf } from "@/lib/plans/samples";
import { prefersReduced } from "@/lib/motion/dom";
import type { BuildingType } from "@/lib/three/plan";
import type { Plan3D, Plan3DLabels } from "@/lib/three/plan3d";
import { cx } from "@/lib/cx";
import { APP } from "@/config/app";

const ORDER: BuildingType[] = ["house", "flat", "office", "shop", "clinic"];
const CHIPS: BuildingType[] = ["flat", "house", "shop", "office", "clinic"];
const EVERY_MS = 7000;

/** Labels for the 3D view, from the translation files. */
export function usePlan3DLabels(): Plan3DLabels {
  const t = useTranslations("plan3d");
  return {
    canvas: t("canvas"),
    mode: t("mode"),
    lookAround: t("lookAround"),
    walkInside: t("walkInside"),
    fullscreen: t("fullscreen"),
    timeOfDay: t("timeOfDay"),
    hintOrbit: t("hintOrbit"),
    hintWalkKeys: t("hintWalkKeys"),
    hintWalkTouch: t("hintWalkTouch"),
    outside: t("outside"),
    area: (m2) => t("area", { m2 }),
  };
}

/** "Draw any ___ and walk through it": the word rotates with the live model's building type. */
export function LiveHero() {
  const t = useTranslations("landing.live");
  const labels = usePlan3DLabels();
  const [type, setTypeState] = useState<BuildingType>("house");
  const [shown, setShown] = useState<BuildingType>("house");
  const [leaving, setLeaving] = useState(false);
  const [gl, setGl] = useState<"loading" | "on" | "off">("loading");
  const box = useRef<HTMLDivElement>(null);
  const ctl = useRef<Plan3D | null>(null);
  const auto = useRef(true);
  const seen = useRef(true);

  const typeRef = useRef<BuildingType>("house");

  /** Change the model's type; the word slides out, then the new one springs in. */
  const setType = useCallback((next: BuildingType) => {
    if (typeRef.current === next) return;
    typeRef.current = next;
    setTypeState(next);
    if (prefersReduced()) return setShown(next);
    setLeaving(true);
    setTimeout(() => {
      setShown(next);
      setLeaving(false);
    }, 300);
  }, []);

  // Mount the 3D view once, when it scrolls into view: three.js and the model cost
  // CPU and battery, so visitors who never scroll this far don't pay for them.
  useEffect(() => {
    let dead = false;
    let started = false;
    const el = box.current!;
    const start = () => {
      started = true;
      import("@/lib/three/plan3d").then(({ mount }) => {
        if (dead) return;
        ctl.current = mount(el, { mini: true, auto: true, hour: 16.75, labels });
        setGl(ctl.current ? "on" : "off");
      });
    };
    const io = new IntersectionObserver(
      (es) => {
        seen.current = es[0].isIntersecting;
        if (seen.current && !started) start();
      },
      { rootMargin: "0px" },
    );
    io.observe(el);
    const stop = () => (auto.current = false);
    el.addEventListener("pointerdown", stop, { once: true });
    return () => {
      dead = true;
      io.disconnect();
      el.removeEventListener("pointerdown", stop);
      ctl.current?.stop();
      ctl.current = null;
    };
    // labels are stable for the page's lifetime
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The model follows the type.
  useEffect(() => {
    if (gl !== "on") return;
    ctl.current?.update(planOf(type));
    box.current?.setAttribute("data-type", type);
  }, [type, gl]);

  // Idle rotation through the building types, until someone takes over.
  useEffect(() => {
    auto.current = !prefersReduced();
    const id = setInterval(() => {
      if (!auto.current || !seen.current || document.hidden) return;
      setType(ORDER[(ORDER.indexOf(typeRef.current) + 1) % ORDER.length]);
    }, EVERY_MS);
    return () => clearInterval(id);
  }, [setType]);

  return (
    <section className="lhero" id="live3d" aria-label={t("label")}>
      <div className="lw hin">
        <div className="hcopy">
          <span className="eyebrow-pill">
            <i />
            {t("eyebrow")}
          </span>
          <h2 className="h1x">
            {t("before")}
            <span className="rot" aria-live="polite">
              <span key={shown} data-rotw className={cx(leaving && "out")}>
                {t(`word.${shown}`)}
              </span>
            </span>
            {t("after")}
          </h2>
          <p>{t("lede", { app: APP.name })}</p>
          <div className="row">
            <Link className="btn pri mag" href="/newproj">
              {t("draw")}
            </Link>
            <Link className="btn glass mag" href="/overview">
              {t("demo")}
            </Link>
          </div>
          <dl className="hstats">
            <div>
              <dt>
                <span data-count="5">{t("zero")}</span>
              </dt>
              <dd>{t("statTypes")}</dd>
            </div>
            <div>
              <dt>
                <span data-count="38">{t("zero")}</span>
                {t("weeksUnit")}
              </dt>
              <dd>{t("statWeeks")}</dd>
            </div>
            <div>
              <dt>
                {t("currency")}
                <span data-count="48800" data-fmt="in">
                  {t("zero")}
                </span>
              </dt>
              <dd>{t("statSaved")}</dd>
            </div>
          </dl>
        </div>
        <div className="hvis">
          <div className="vcard">
            <div className="p3d" id="hp3d" ref={box}>
              {gl === "loading" && (
                <div className="ld" id="hp3l">
                  {t("loading")}
                </div>
              )}
              {gl === "off" && <p className="tnote">{t("noWebGL")}</p>}
            </div>
          </div>
          <div className="vchips" role="group" aria-label={t("chipsLabel")}>
            {CHIPS.map((c) => (
              <button
                key={c}
                type="button"
                data-ht={c}
                className={cx(c === type && "on")}
                aria-pressed={c === type}
                onClick={() => {
                  auto.current = false;
                  setType(c);
                }}
              >
                {t(`chip.${c}`)}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

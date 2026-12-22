"use client";
import { useEffect, useReducer, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useRole } from "@/components/app/role";
import { usePlan3DLabels } from "@/components/landing/LiveHero";
import { useToast } from "@/components/ui/Toast";
import { clock, useDemo } from "@/lib/demo/store";
import { edit, MAX_FLOORS, newEditor } from "@/lib/plans/edit";
import { BUILDING_TYPES } from "@/lib/plans/samples";
import { area, type BuildingType } from "@/lib/three/plan";
import type { Plan3D } from "@/lib/three/plan3d";
import { PlanEditor } from "./PlanEditor";

const ICON: Record<BuildingType, string> = {
  flat: "M9 5a1 1 0 0 1 1-1h18a1 1 0 0 1 1 1v28a1 1 0 0 1-1 1H10a1 1 0 0 1-1-1ZM14 10h3M21 10h3M14 16h3M21 16h3M14 22h3M21 22h3M17 34v-6h4v6",
  house: "M5 18 19 7l14 11v16H5ZM15 34v-9h8v9",
  shop: "M5 14h28v20H5ZM5 14l3-8h22l3 8M9 34V22h9v12M22 22h7v6h-7z",
  office:
    "M6 7a1 1 0 0 1 1-1h24a1 1 0 0 1 1 1v26a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1ZM11 12h16M11 18h16M11 24h16M17 34v-5h4v5",
  clinic: "M6 10a1 1 0 0 1 1-1h24a1 1 0 0 1 1 1v23a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1ZM19 15v10M14 20h10",
};
const FLOORS = ["ground", "first", "second"] as const;
const STEPS = ["plan", "trace", "model", "photo"] as const;
/** How long the demo pretends to read an uploaded plan. */
const READ_MS = 2200;

/**
 * New project (mockup V.newproj): pick a building type, draw its rooms and see them in 3D at once.
 * `walk` opens the sample flat from the inside (the tour's "Walk inside" link).
 */
export function NewProject({ walk }: { walk: boolean }) {
  const t = useTranslations("app.newproj");
  const labels = usePlan3DLabels();
  const role = useRole();
  const toast = useToast();
  const { dispatch } = useDemo();
  const [ed, act] = useReducer(edit, walk ? "flat" : "house", newEditor);
  const [upload, setUpload] = useState<{ name: string; read: boolean } | null>(null);
  const { plan } = ed;
  const { floors, f, sel, cut, t: type } = plan;
  const rooms = floors[f]!;
  const all = floors.flat();

  /* ---------- 3D: follows the plan, and a room clicked there is selected here ---------- */
  const box = useRef<HTMLDivElement>(null);
  const ctl = useRef<Plan3D | null>(null);
  const latest = useRef(ed);
  latest.current = ed;
  /** The last room picked in the 3D view, which already shows it (no need to fly there). */
  const from3d = useRef<string | null>(null);
  const [gl, setGl] = useState<"loading" | "on" | "off">("loading");
  useEffect(() => {
    let dead = false;
    void import("@/lib/three/plan3d").then(({ mount }) => {
      if (dead || !box.current) return;
      const c = mount(box.current, {
        labels,
        onSelect: (floor, i) => {
          from3d.current = `${floor}:${i}`;
          act({ type: "select", f: floor, i });
        },
      });
      ctl.current = c;
      c?.update(latest.current.plan);
      if (walk) c?.setMode("walk");
      setGl(c ? "on" : "off");
    });
    return () => {
      dead = true;
      ctl.current?.stop();
      ctl.current = null;
    };
    // Mounted once; labels and walk don't change while the page is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    // Rebuilding the model takes a moment: wait for typing and held arrow keys to pause.
    const id = setTimeout(() => ctl.current?.update(latest.current.plan), 150);
    return () => clearTimeout(id);
  }, [floors, f, cut, type]);
  useEffect(() => {
    const key = `${f}:${sel}`;
    if (from3d.current !== key) ctl.current?.select(f, sel ?? -1);
    from3d.current = null;
  }, [f, sel]);

  /* ---------- keyboard: nudge, delete, undo ---------- */
  const history = (type: "undo" | "redo") => {
    if (!latest.current[type].length) return;
    act({ type });
    toast(t(type === "undo" ? "undone" : "redone"));
  };
  const onKey = useRef<(e: KeyboardEvent) => void>(() => {});
  onKey.current = (e) => {
    const el = e.target as HTMLElement;
    if (el.closest?.("input,textarea,select,[role=dialog]")) return;
    const k = e.key.toLowerCase();
    if ((e.metaKey || e.ctrlKey) && (k === "z" || k === "y")) {
      e.preventDefault();
      return history(k === "y" || e.shiftKey ? "redo" : "undo");
    }
    // The 3D view uses the arrow keys itself, to walk.
    if (sel === null || e.metaKey || e.ctrlKey || e.altKey || el.closest?.(".p3d")) return;
    if (e.key === "Escape") return act({ type: "select", i: null });
    const s = e.shiftKey ? 1 : 0.5;
    const by = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, s], ArrowDown: [0, -s] }[e.key];
    if (e.key === "Delete" || e.key === "Backspace") act({ type: "remove", i: sel });
    else if (by) act({ type: "nudge", dx: by[0]!, dy: by[1]! });
    else return;
    e.preventDefault();
  };
  useEffect(() => {
    const on = (e: KeyboardEvent) => onKey.current(e);
    document.addEventListener("keydown", on);
    return () => document.removeEventListener("keydown", on);
  }, []);

  /* ---------- a drawn room is named straight away ---------- */
  const list = useRef<HTMLDivElement>(null);
  const nameNext = useRef(false);
  useEffect(() => {
    if (!nameNext.current) return;
    nameNext.current = false;
    const inputs = list.current?.querySelectorAll("input");
    inputs?.[inputs.length - 1]?.select();
  }, [rooms.length]);

  /* ---------- upload (demo: any file reads as the sample flat) ---------- */
  const reading = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(reading.current), []);
  const receive = (name: string) => {
    setUpload({ name, read: false });
    dispatch({ type: "notify", to: role, t: t("received", { name }), link: "newproj", time: clock() });
    clearTimeout(reading.current);
    reading.current = setTimeout(() => {
      act({ type: "load", t: "flat" });
      setUpload({ name, read: true });
      toast(t("toastRead"));
    }, READ_MS);
  };
  const load = (k: BuildingType) => {
    clearTimeout(reading.current);
    setUpload(null);
    act({ type: "load", t: k });
  };
  const create = () => {
    dispatch({
      type: "notify",
      to: role === "owner" ? "builder" : "owner",
      t: t("started", { by: t(`by_${role}`), type: t(`types.${type}.n`).toLowerCase(), n: all.length }),
      link: "newproj",
      time: clock(),
    });
    toast(t("toastCreate"));
  };

  return (
    <>
      <div className="ph">
        <div>
          <h1>{t("h1")}</h1>
          <p>{t("lede")}</p>
        </div>
      </div>
      <div className="types" role="group" aria-label={t("typeLabel")}>
        {BUILDING_TYPES.map((k) => (
          <button
            key={k}
            type="button"
            className={k === type ? "on" : undefined}
            aria-pressed={k === type}
            onClick={() => load(k)}
          >
            <svg viewBox="0 0 38 38" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <path d={ICON[k]} />
            </svg>
            <b style={{ fontWeight: 500 }}>{t(`types.${k}.n`)}</b>
            <span className="sm muted">{t(`types.${k}.d`)}</span>
          </button>
        ))}
      </div>
      <div className="card">
        <div className="bd">
          <h4 style={{ marginBottom: 12 }}>{t("how")}</h4>
          <div className="how">
            {STEPS.map((s, i) => (
              <div key={s}>
                <b>{t("step", { n: i + 1 })}</b>
                <h4>{t(`steps.${s}.h`)}</h4>
                <p className="sm muted">{t(`steps.${s}.p`)}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="pl">
        <div className="ped">
          <div className="spread" style={{ padding: "10px 14px", borderBottom: "1px solid var(--line)" }}>
            <div className="row">
              {floors.map((_, i) => (
                <button
                  key={i}
                  className={i === f ? "btn sm pri" : "btn sm"}
                  type="button"
                  aria-pressed={i === f}
                  onClick={() => act({ type: "floor", f: i })}
                >
                  {t(`floor.${FLOORS[i]!}`)}
                </button>
              ))}
              {type === "house" && floors.length < MAX_FLOORS && (
                <button className="btn ghost sm" type="button" onClick={() => act({ type: "addFloor" })}>
                  {t("addFloor")}
                </button>
              )}
            </div>
            <span className="sm muted num">
              {t("plot", {
                w: plan.plot[0],
                d: plan.plot[1],
                a: all.reduce((s, r) => s + area(r), 0).toFixed(1),
              })}
            </span>
          </div>
          <div>
            <PlanEditor plan={plan} dispatch={act} onDrawn={() => (nameNext.current = true)} />
          </div>
          <div className="spread" style={{ padding: "10px 14px", gap: 10, flexWrap: "wrap" }}>
            <p className="sm muted" style={{ margin: 0 }}>
              {t("help")}
            </p>
            <div className="row" style={{ gap: 6 }}>
              <button
                className="btn sm"
                type="button"
                disabled={!ed.undo.length}
                aria-keyshortcuts="Control+Z"
                onClick={() => history("undo")}
              >
                {t("undo")}
              </button>
              <button
                className="btn sm"
                type="button"
                disabled={!ed.redo.length}
                aria-keyshortcuts="Control+Y"
                onClick={() => history("redo")}
              >
                {t("redo")}
              </button>
            </div>
          </div>
        </div>
        <div style={{ display: "grid", gap: 12, gridTemplateRows: "minmax(420px,1fr) auto" }}>
          <div className="p3d" id="p3d" ref={box} data-gl={gl}>
            {gl === "loading" && <div className="ld">{t("loading")}</div>}
            {gl === "off" && <p className="tnote">{t("noWebGL")}</p>}
          </div>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <div className="seg" role="group" aria-label={t("walls")}>
              {[true, false].map((c) => (
                <button
                  key={String(c)}
                  type="button"
                  className={cut === c ? "on" : undefined}
                  aria-pressed={cut === c}
                  onClick={() => act({ type: "cut", cut: c })}
                >
                  {t(c ? "cut" : "full")}
                </button>
              ))}
            </div>
            <span className="sm muted">{t("furniture")}</span>
          </div>
        </div>
      </div>
      <div className="grid">
        <div className="card">
          <div className="hd">
            <h4>{t("rooms", { floor: t(`floor.${FLOORS[f]!}`).toLowerCase() })}</h4>
            <span className="sm muted">{rooms.length}</span>
          </div>
          <div className="rlist" ref={list}>
            {rooms.map((r, i) => (
              <div
                className={i === sel ? "rr on" : "rr"}
                key={i}
                onClick={(e) => {
                  if (!(e.target as Element).closest("button,input")) act({ type: "select", i });
                }}
              >
                <input
                  value={r.n}
                  aria-label={t("roomName")}
                  onFocus={() => act({ type: "select", i })}
                  onChange={(e) => act({ type: "rename", i, n: e.target.value })}
                />
                <span className="num sm muted">{t("m2", { a: area(r).toFixed(1) })}</span>
                <button
                  className="btn ghost sm"
                  type="button"
                  aria-label={t("remove", { n: r.n })}
                  onClick={() => act({ type: "remove", i })}
                >
                  {t("x")}
                </button>
              </div>
            ))}
          </div>
        </div>
        <div className="card">
          <div className="hd">
            <h4>{t("orUpload")}</h4>
          </div>
          <div className="bd" style={{ display: "grid", gap: 12 }}>
            <label className="f">
              {t("file")}
              <input
                className="in"
                type="file"
                accept=".pdf,.dwg,.dxf,image/*"
                onChange={(e) => e.target.files?.[0] && receive(e.target.files[0].name)}
              />
            </label>
            {upload && (
              <div className="warnl">
                <div>
                  {t.rich(upload.read ? "read" : "got", {
                    name: upload.name,
                    n: all.length,
                    b: (c) => <b style={{ fontWeight: 600 }}>{c}</b>,
                  })}
                  {upload.read && (
                    <span className="sample" style={{ display: "block", marginTop: 4 }}>
                      {t("readDemo")}
                    </span>
                  )}
                </div>
              </div>
            )}
            <button className="btn pri" type="button" onClick={create}>
              {t("create", { type: t(`types.${type}.n`).toLowerCase() })}
            </button>
            <p className="sample">{t("sample")}</p>
            {upload && !upload.read && (
              <div className="reading" role="status">
                <i />
                <span>{t("reading")}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

"use client";
import { useRef, useState, type MouseEvent } from "react";
import { useTranslations } from "next-intl";
import { useRole } from "@/components/app/role";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { roomName, SAMPLE_FLAT, type FlatRoomKey } from "@/lib/plans/flat";
import type { Snag, SnagState } from "@/lib/demo/seed";
import { snagActions } from "@/lib/demo/state";
import { clock, useDemo } from "@/lib/demo/store";

type Filter = "all" | "open" | "fixed" | "closed";
const FILTERS: Filter[] = ["all", "open", "fixed", "closed"];
const TAG: Record<SnagState, string> = { open: "neg", fixing: "warn", fixed: "", closed: "ok" };
const ROOMS = Object.keys(SAMPLE_FLAT.rooms) as FlatRoomKey[];

/** The room whose pin on the cutaway is nearest the spot tapped (the mockup's nearRoom). */
const nearRoom = (x: number, y: number) =>
  SAMPLE_FLAT.pins.reduce<[FlatRoomKey, number]>(
    (b, [k, u, v]) => {
      const d = (u - x) ** 2 + (v - y) ** 2;
      return d < b[1] ? [k, d] : b;
    },
    ["living", 9],
  )[0];

type Dialog =
  { k: "add"; x: number; y: number; room: FlatRoomKey } | { k: "assign" | "fixed" | "back"; s: Snag } | null;

/** Snag list (mockup V.snags): pins on the cutaway, filters, and each side's own steps. */
export function Snags() {
  const t = useTranslations("app.snags");
  const role = useRole();
  const toast = useToast();
  const { state, dispatch } = useDemo();
  const [filter, setFilter] = useState<Filter>("all");
  const [sel, setSel] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const [dialog, setDialog] = useState<Dialog>(null);
  const owner = role === "owner";
  const snags = state.snags;
  const c = (k: SnagState) => snags.filter((s) => s.st === k).length;
  const ready = snags.length ? Math.round((c("closed") / snags.length) * 100) : 0;
  const list = snags.filter((s) => filter === "all" || s.st === filter);
  const spot = dialog?.k === "add" ? dialog : null;

  const pick = (s: Snag) => {
    setSel(s.id);
    if (filter !== "all" && s.st !== filter) setFilter("all");
    requestAnimationFrame(() =>
      document.getElementById(`sn-${s.id}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" }),
    );
  };
  const tap = (e: MouseEvent<HTMLDivElement>) => {
    if (!adding) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    setDialog({ k: "add", x, y, room: nearRoom(x, y) });
  };
  const endAdd = () => {
    setDialog(null);
    setAdding(false);
  };
  const act = (k: "assign" | "fixed" | "close" | "back", s: Snag) => {
    if (k === "close") {
      dispatch({ type: "snagClose", role, id: s.id, time: clock() });
      toast(t("toastClose"));
    } else setDialog({ k, s });
  };

  return (
    <>
      <div className="ph">
        <div>
          <h1>{t("h1")}</h1>
          <p>{t(owner ? "ledeOwner" : "ledeBuilder")}</p>
        </div>
        {owner && (
          <button
            className="btn pri"
            type="button"
            aria-pressed={adding}
            onClick={() => {
              setAdding(!adding);
              setDialog(null);
            }}
          >
            {t(adding ? "reporting" : "report")}
          </button>
        )}
      </div>
      <div className="kv">
        <div>
          <small>{t("kOpen")}</small>
          <b className="num">{c("open")}</b>
        </div>
        <div>
          <small>{t("kFixing")}</small>
          <b className="num">{c("fixing")}</b>
        </div>
        <div>
          <small>{t(owner ? "kCheckOwner" : "kCheckBuilder")}</small>
          <b className="num">{c("fixed")}</b>
        </div>
        <div>
          <small>{t("kReady")}</small>
          <b className="num">{t("pct", { n: ready })}</b>
          <div className="mbar">
            <i style={{ width: `${ready}%` }} />
          </div>
        </div>
      </div>
      <div className="grid">
        <div className="card">
          <div className="hd">
            <h4>{t("where")}</h4>
            {adding ? (
              <span className="sm muted">
                {t("hintAdd")}{" "}
                {/* Keyboard and screen-reader users can't tap a spot: they pick the room instead. */}
                <button
                  type="button"
                  className="lnk"
                  onClick={() => {
                    const [, x, y] = SAMPLE_FLAT.pins[0]!;
                    setDialog({ k: "add", x, y, room: "living" });
                  }}
                >
                  {t("byRoom")}
                </button>
              </span>
            ) : (
              <span className="sm muted">{t("hintPin")}</span>
            )}
          </div>
          {/* The tap target is the picture; the same step is offered as a button above. */}
          <div className={adding ? "snmap adding" : "snmap"} id="snMap" onClick={tap}>
            {/* eslint-disable-next-line @next/next/no-img-element -- pins sit on the picture at its natural size */}
            <img src="/img/doll_finished.webp" alt={t("mapAlt")} />
            {snags.map((s) => (
              <button
                key={s.id}
                type="button"
                className={["snpin", s.st, sel === s.id && "on"].filter(Boolean).join(" ")}
                style={{ left: `${s.x * 100}%`, top: `${s.y * 100}%` }}
                aria-label={t("pin", { id: s.id, t: s.t, st: t(`st.${s.st}`) })}
                aria-pressed={sel === s.id}
                onClick={(e) => {
                  if (adding) return;
                  e.stopPropagation();
                  pick(s);
                }}
              >
                {s.id}
              </button>
            ))}
            {spot && (
              <span className="snpin tmp" style={{ left: `${spot.x * 100}%`, top: `${spot.y * 100}%` }}>
                {t("spot")}
              </span>
            )}
          </div>
        </div>
        <div className="card">
          <div className="hd">
            <h4>{t("list")}</h4>
            <div className="seg" role="group" aria-label={t("show")}>
              {FILTERS.map((k) => (
                <button
                  key={k}
                  type="button"
                  className={filter === k ? "on" : undefined}
                  aria-pressed={filter === k}
                  onClick={() => setFilter(k)}
                >
                  {t(`f.${k}`)}
                </button>
              ))}
            </div>
          </div>
          {list.length ? (
            list.map((s) => (
              <div className={sel === s.id ? "dec snrow sel" : "dec snrow"} id={`sn-${s.id}`} key={s.id}>
                <div className="spread">
                  <span className="row" style={{ gap: 8 }}>
                    <span className={`snn ${s.st}`}>{s.id}</span>
                    <span className="sm muted">{t("reported", { room: roomName(s.room), at: s.at })}</span>
                  </span>
                  <span className={`tag ${TAG[s.st]}`.trim()}>{t(`st.${s.st}`)}</span>
                </div>
                <h4>{s.t}</h4>
                <div className="row sm">
                  <span className="tag">{t(`sev.${s.sev}`)}</span>
                  <span className="muted">{t("photos", { n: s.ph })}</span>
                  {s.who && <span className="muted">{t("who", { who: s.who, due: s.due ?? "" })}</span>}
                </div>
                {s.fix && (
                  <p className="sm">
                    <span className="muted">{t("fix")}</span> {s.fix}
                  </p>
                )}
                {s.back && (
                  <p className="sm">
                    <span className="muted">{t("back")}</span> {s.back}
                  </p>
                )}
                {/* Always there, even empty, as in the mockup (its gap is part of the row spacing). */}
                <div className="row">
                  {snagActions(role, s.st).map((k) => (
                    <button
                      key={k}
                      className={k === "back" ? "btn sm" : "btn pri sm"}
                      type="button"
                      onClick={() => act(k, s)}
                    >
                      {t(k === "back" ? "sendBack" : k)}
                    </button>
                  ))}
                </div>
              </div>
            ))
          ) : (
            <p className="empty">{t("empty")}</p>
          )}
        </div>
      </div>
      <p className="sample">{t("sample")}</p>
      {dialog?.k === "add" && (
        <Report
          spot={dialog}
          onClose={endAdd}
          onDone={(id) => {
            endAdd();
            setFilter("all");
            setSel(id);
          }}
        />
      )}
      {dialog && dialog.k !== "add" && <Step k={dialog.k} s={dialog.s} onClose={() => setDialog(null)} />}
    </>
  );
}

function Report({
  spot,
  onClose,
  onDone,
}: {
  spot: { x: number; y: number; room: FlatRoomKey };
  onClose: () => void;
  onDone: (id: number) => void;
}) {
  const t = useTranslations("app.snags");
  const toast = useToast();
  const role = useRole();
  const { state, dispatch } = useDemo();
  const [room, setRoom] = useState(spot.room);
  const [what, setWhat] = useState("");
  const [sev, setSev] = useState<Snag["sev"]>("Minor");
  const [ph, setPh] = useState(0);
  const field = useRef<HTMLInputElement>(null);
  const go = () => {
    if (!what.trim()) {
      toast(t("needWhat"));
      field.current?.focus();
      return;
    }
    const id = Math.max(0, ...state.snags.map((s) => s.id)) + 1;
    dispatch({ type: "snagAdd", role, s: { room, t: what, sev, x: spot.x, y: spot.y, ph }, time: clock() });
    toast(t("toastAdd"));
    onDone(id);
  };
  return (
    <Modal label={t("report")} onClose={onClose}>
      <h3>{t("report")}</h3>
      <label className="f">
        {t("room")}
        <select className="in" value={room} onChange={(e) => setRoom(e.target.value as FlatRoomKey)}>
          {ROOMS.map((k) => (
            <option key={k} value={k}>
              {roomName(k)}
            </option>
          ))}
        </select>
      </label>
      <label className="f">
        {t("what")}
        <input
          ref={field}
          className="in"
          placeholder={t("whatPh")}
          value={what}
          onChange={(e) => setWhat(e.target.value)}
        />
      </label>
      <label className="f">
        {t("how")}
        <select className="in" value={sev} onChange={(e) => setSev(e.target.value as Snag["sev"])}>
          {(["Major", "Minor", "Cosmetic"] as const).map((k) => (
            <option key={k} value={k}>
              {t(`sev.${k}`)}
            </option>
          ))}
        </select>
      </label>
      <label className="f">
        {t("photo")}
        <input
          className="in"
          type="file"
          accept="image/*"
          capture="environment"
          multiple
          onChange={(e) => setPh(e.target.files?.length ?? 0)}
        />
      </label>
      <div className="row" style={{ justifyContent: "flex-end" }}>
        <button className="btn" type="button" onClick={onClose}>
          {t("cancel")}
        </button>
        <button className="btn pri" type="button" onClick={go}>
          {t("go")}
        </button>
      </div>
    </Modal>
  );
}

/** Assign (builder), mark fixed (builder) or send back (owner): each asks for one detail first. */
function Step({ k, s, onClose }: { k: "assign" | "fixed" | "back"; s: Snag; onClose: () => void }) {
  const t = useTranslations("app.snags");
  const toast = useToast();
  const role = useRole();
  const { dispatch } = useDemo();
  const [a, setA] = useState(
    t(k === "assign" ? "whoDefault" : k === "fixed" ? "doneDefault" : "backDefault"),
  );
  const [b, setB] = useState(t("dueDefault"));
  const go = () => {
    const time = clock();
    if (k === "assign") {
      dispatch({ type: "snagAssign", role, id: s.id, who: a, due: b, time });
      toast(t("toastAssign"));
    } else if (k === "fixed") {
      dispatch({ type: "snagFixed", role, id: s.id, fix: a, time });
      toast(t("toastFixed"));
    } else {
      dispatch({ type: "snagBack", role, id: s.id, why: a, time });
      toast(t("toastBack"));
    }
    onClose();
  };
  const label = t(k === "assign" ? "assignL" : k === "fixed" ? "fixedL" : "backL");
  return (
    <Modal label={label} onClose={onClose}>
      <h3>
        {k === "assign" ? t("assignH", { id: s.id }) : k === "fixed" ? t("fixedH", { id: s.id }) : t("backH")}
      </h3>
      <p className="sm muted">{s.t}</p>
      {k === "assign" ? (
        <>
          <label className="f">
            {t("whoL")}
            <input className="in" value={a} onChange={(e) => setA(e.target.value)} />
          </label>
          <label className="f">
            {t("dueL")}
            <input className="in" value={b} onChange={(e) => setB(e.target.value)} />
          </label>
        </>
      ) : (
        <label className="f">
          {t(k === "fixed" ? "done" : "backWhat")}
          <textarea className="in" value={a} onChange={(e) => setA(e.target.value)} />
        </label>
      )}
      {k === "fixed" && (
        <label className="f">
          {t("fixPhoto")}
          <input className="in" type="file" accept="image/*" capture="environment" />
        </label>
      )}
      <div className="row" style={{ justifyContent: "flex-end" }}>
        <button className="btn" type="button" onClick={onClose}>
          {t("cancel")}
        </button>
        <button className="btn pri" type="button" onClick={go}>
          {t(k === "assign" ? "assignGo" : k === "fixed" ? "fixedGo" : "backGo")}
        </button>
      </div>
    </Modal>
  );
}

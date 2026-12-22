"use client";
import { Fragment, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useRole } from "@/components/app/role";
import { useToast } from "@/components/ui/Toast";
import { incomingVersion, siteWorkFrom, versionOf } from "@/lib/demo/state";
import { clock, useDemo, useProblem } from "@/lib/demo/store";
import { inr } from "@/lib/money";
import {
  CAT,
  CATS,
  checks,
  diff,
  H,
  pick,
  price,
  signed,
  VIEWS,
  W,
  type Cat,
  type CatKey,
  type Opt,
  type ViewKey,
} from "@/lib/studio/catalogue";

const GROUPS = [...new Set(CATS.map((c) => c.g))];
const firstName = (s: string) => s.split(",")[0];

/** Design studio (mockup studio.js): choices on photoreal views, their cost, and shared versions. */
export function Studio() {
  const t = useTranslations("app.studio");
  const role = useRole();
  const toast = useToast();
  const { state, dispatch, send } = useDemo();
  const problem = useProblem();
  const { versions, from, draft } = state.studio;
  const [view, setView] = useState<ViewKey>("liv_sofa");
  const [cat, setCat] = useState<CatKey>("wall");
  const [cmp, setCmp] = useState<number | null>(null);
  const [cmpPos, setCmpPos] = useState(50);
  const [noteOpen, setNoteOpen] = useState(false);
  const [note, setNote] = useState("");
  const other = role === "owner" ? "Vikram" : "S. Kale";

  const base = versionOf(state, from);
  const changes = diff(base.cfg, draft);
  const pr = price(draft);
  const ch = checks(draft);
  const now = ch.reduce((s, c) => s + c[1], 0);
  const incoming = incomingVersion(state, role);
  const c = CAT[cat];

  const choose = (k: CatKey, name: string) => {
    dispatch({ type: "studioPick", k, name });
    if (!CAT[k].views.includes(view)) setView(CAT[k].views[0]);
  };
  const openCat = (k: CatKey) => {
    setCat(k);
    if (!CAT[k].views.includes(view)) setView(CAT[k].views[0]);
  };
  const startNote = () => {
    setNote(`${changes.map(([n, x]) => `${n}: ${x.split("→").pop()!.trim()}`).join(". ")}.`);
    setNoteOpen(true);
  };
  const sendVersion = () => {
    const n = versions.length + 1;
    dispatch({ type: "studioSend", role, note, time: clock() });
    setNoteOpen(false);
    toast(t("toastSent", { n, name: other }));
  };
  const accept = async () => {
    if (!incoming) return;
    const added = siteWorkFrom(state, incoming).length;
    const no = await send({ type: "siteWork", version: incoming.n, cfg: incoming.cfg });
    if (no) return toast(problem(no));
    dispatch({ type: "studioAccept", role, time: clock() });
    toast(t("toastAgreed", { n: incoming.n, added }));
  };

  return (
    <>
      <div className="ph">
        <div>
          <h1>{t("h1")}</h1>
          <p>{t(role === "owner" ? "ledeOwner" : "ledeBuilder")}</p>
        </div>
        {cmp !== null && (
          <button className="btn sm" type="button" onClick={() => setCmp(null)}>
            {t("stopCompare")}
          </button>
        )}
      </div>
      <div className="studio">
        <div style={{ display: "grid", gap: 12, minWidth: 0 }}>
          <Stage view={view} cmp={cmp} cmpPos={cmpPos} onCmpPos={setCmpPos} />
          <div className="views" role="group" aria-label={t("views")}>
            {VIEWS.map((v) => (
              <button
                key={v.k}
                type="button"
                className={v.k === view ? "on" : undefined}
                aria-pressed={v.k === view}
                onClick={() => setView(v.k)}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- small pre-made thumbnails */}
                <img src={`/img/cfg/${v.k}/base.webp`} alt="" loading="lazy" />
                {v.n}
              </button>
            ))}
          </div>
          <div className="dock">
            <div className="cats" role="tablist" aria-label={t("categories")}>
              {GROUPS.map((g, gi) => (
                <Fragment key={g}>
                  {gi > 0 && <span className="grp" />}
                  {CATS.filter((x) => x.g === g).map((x) => (
                    <button
                      key={x.k}
                      type="button"
                      role="tab"
                      className={x.k === cat ? "on" : undefined}
                      aria-selected={x.k === cat}
                      onClick={() => openCat(x.k)}
                    >
                      {x.n}
                    </button>
                  ))}
                </Fragment>
              ))}
            </div>
            {c.note && (
              <p className="sm muted" style={{ padding: "10px 14px 0" }}>
                {c.note}
              </p>
            )}
            <div className="opts" role="tabpanel" aria-label={c.n}>
              {c.opts.map((o) => (
                <OptCard key={o[0]} c={c} o={o} onPick={() => choose(c.k, o[0])} />
              ))}
            </div>
          </div>
          <p className="sample">{t("sample")}</p>
        </div>
        <aside className="side2">
          {incoming && (
            <div className="card">
              <div className="bd" style={{ display: "grid", gap: 10 }}>
                <span className="tag warn" style={{ justifySelf: "start" }}>
                  <span className="dot" />
                  {t("waiting")}
                </span>
                <h4>{t("sentVersion", { name: firstName(incoming.by), n: incoming.n })}</h4>
                <p className="sm ink2">{incoming.note}</p>
                <div className="row">
                  <button className="btn pri sm" type="button" onClick={() => void accept()}>
                    {t("accept", { n: incoming.n })}
                  </button>
                  <button className="btn sm" type="button" onClick={() => setCmp(incoming.n - 1)}>
                    {t("compareWith", { n: incoming.n - 1 })}
                  </button>
                </div>
              </div>
            </div>
          )}
          <div className="card">
            <div className="hd">
              <h4>{changes.length ? t("unsaved") : t("version", { n: from })}</h4>
              {changes.length ? (
                <span className="tag warn">{t("draft")}</span>
              ) : (
                <span className={base.st === "agreed" ? "tag ok" : "tag"}>{t(base.st)}</span>
              )}
            </div>
            <div className="bd" style={{ display: "grid", gap: 12 }}>
              {changes.length ? (
                <>
                  <div className="chg">
                    {changes.map(([n, x]) => (
                      <div key={n + x}>
                        <span>{n}</span>
                        {x}
                      </div>
                    ))}
                  </div>
                  {noteOpen ? (
                    <>
                      <label className="f">
                        {t("noteFor", { name: other })}
                        <textarea
                          className="in"
                          value={note}
                          onChange={(e) => setNote(e.target.value)}
                          autoFocus
                        />
                      </label>
                      <div className="row">
                        <button className="btn pri sm" type="button" onClick={sendVersion}>
                          {t("send", { n: versions.length + 1 })}
                        </button>
                        <button className="btn ghost sm" type="button" onClick={() => setNoteOpen(false)}>
                          {t("cancel")}
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="row">
                      <button className="btn pri sm" type="button" onClick={startNote}>
                        {t("save", { n: versions.length + 1 })}
                      </button>
                      <button
                        className="btn sm"
                        type="button"
                        onClick={() => {
                          dispatch({ type: "studioReset" });
                          setNoteOpen(false);
                        }}
                      >
                        {t("discard")}
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <p className="sm muted">{t("startNext", { n: versions.length + 1, name: other })}</p>
              )}
            </div>
          </div>
          <div className="card">
            <div className="hd">
              <h4>{t("cost")}</h4>
            </div>
            <div className="bd" style={{ display: "grid", gap: 8, fontSize: 14 }}>
              <div className="spread">
                <span className="muted">{t("finishes")}</span>
                <span className="num">{signed(pr.fin)}</span>
              </div>
              <div className="spread">
                <span className="muted">{t("appliances")}</span>
                <span className="num">{inr(pr.app)}</span>
              </div>
              <div className="spread">
                <span className="muted">{t("siteWork")}</span>
                <span className="num">{inr(now)}</span>
              </div>
              <div className="spread" style={{ borderTop: "1px solid var(--line)", paddingTop: 8 }}>
                <b style={{ fontWeight: 500 }}>{t("total")}</b>
                <b className="num" style={{ fontWeight: 500 }} id="sTotal">
                  {signed(pr.fin + pr.app + now)}
                </b>
              </div>
              {ch.length > 0 && (
                <div className="warnl" style={{ marginTop: 6 }}>
                  {ch.map(([w, n, l]) => (
                    <div key={w}>
                      {t.rich("check", {
                        what: w,
                        now: inr(n),
                        later: inr(l),
                        n: (s) => <span className="num">{s}</span>,
                        l: (s) => (
                          <span className="num" style={{ color: "var(--neg)" }}>
                            {s}
                          </span>
                        ),
                      })}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
          <div className="card">
            <div className="hd">
              <h4>{t("versions")}</h4>
              <span className="sm muted">{versions.length}</span>
            </div>
            <div className="vh">
              {[...versions].reverse().map((v) => (
                <button
                  key={v.n}
                  type="button"
                  className={cmp === v.n ? "on" : undefined}
                  aria-pressed={cmp === v.n}
                  onClick={() => setCmp(cmp === v.n ? null : v.n)}
                >
                  <span className="vn">{t("vn", { n: v.n })}</span>
                  <span>
                    <span className="sm">{t("byAt", { by: v.by, at: v.at })}</span>
                    <br />
                    <span className="sm muted">{v.note}</span>
                    <br />
                    <span
                      className={v.st === "agreed" ? "tag ok" : v.st === "sent" ? "tag warn" : "tag"}
                      style={{ marginTop: 6 }}
                    >
                      {t(v.st)}
                    </span>
                  </span>
                </button>
              ))}
            </div>
            <div className="bd sm muted" style={{ borderTop: "1px solid var(--line)" }}>
              {t("compareHint")}
            </div>
          </div>
        </aside>
      </div>
    </>
  );
}

/** An option: swatch or label, name, price over standard, and a dot if it needs site work. */
function OptCard({ c, o, onPick }: { c: Cat; o: Opt; onPick: () => void }) {
  const t = useTranslations("app.studio");
  const { state } = useDemo();
  const draft = state.studio.draft;
  const on = c.type === "toggle" ? draft.items.includes(o[1]!) : draft[c.k] === o[0];
  const flag = !on && checks(pick(draft, c.k, o[0])).length > checks(draft).length;
  const p = o[2];
  return (
    <button type="button" className={on ? "opt on" : "opt"} aria-pressed={on} onClick={onPick}>
      {c.type === "color" || c.type === "var" ? (
        <div className="sw" style={{ background: o[3] ?? o[1] ?? undefined }} />
      ) : o[1] ? (
        <div
          className="sw"
          style={{
            background: "var(--sunk)",
            display: "grid",
            placeItems: "center",
            font: "500 15px var(--m)",
            color: "var(--ink2)",
          }}
        >
          {o[0].replace("-inch", "″").replace("Split AC, 1.5 t", "AC")}
        </div>
      ) : (
        <div className="sw none">{t("none")}</div>
      )}
      <b>{o[0]}</b>
      <span>{p ? signed(p) : c.type === "toggle" || c.g === "Appliances" ? "" : t("included")}</span>
      {flag && <i className="flag" title={t("needsWork")} />}
    </button>
  );
}

/**
 * The photoreal view: two canvases cross-fade so a change never shows half-painted, and a third
 * shows a saved version under a drag handle when comparing.
 */
function Stage({
  view,
  cmp,
  cmpPos,
  onCmpPos,
}: {
  view: ViewKey;
  cmp: number | null;
  cmpPos: number;
  onCmpPos: (n: number) => void;
}) {
  const t = useTranslations("app.studio");
  const { state } = useDemo();
  const draft = state.studio.draft;
  const cmpCfg = cmp === null ? null : versionOf(state, cmp).cfg;
  const a = useRef<HTMLCanvasElement>(null);
  const b = useRef<HTMLCanvasElement>(null);
  const cc = useRef<HTMLCanvasElement>(null);
  const front = useRef<"a" | "b">("a");
  const [load, setLoad] = useState<"loading" | "ok" | "failed">("loading");
  const viewName = VIEWS.find((v) => v.k === view)!.n.toLowerCase();

  useEffect(() => {
    let dead = false;
    import("@/lib/studio/compose").then(async ({ paint }) => {
      const back = front.current === "a" ? b.current : a.current;
      const shown = front.current === "a" ? a.current : b.current;
      if (dead || !back || !shown) return;
      try {
        await paint(back, view, draft);
        if (cmpCfg && cc.current) await paint(cc.current, view, cmpCfg);
      } catch {
        if (!dead) setLoad("failed");
        return;
      }
      if (dead) return;
      back.style.opacity = "1";
      shown.style.opacity = "0";
      back.setAttribute("aria-hidden", "false");
      shown.setAttribute("aria-hidden", "true");
      front.current = front.current === "a" ? "b" : "a";
      setLoad("ok");
    });
    return () => {
      dead = true;
    };
  }, [view, draft, cmpCfg]);

  const label = t("canvas", { view: viewName });
  return (
    <div className="stage" id="stage" data-view={view} data-ready={load === "ok" ? "" : undefined}>
      <canvas ref={a} width={W} height={H} role="img" aria-label={label} />
      <canvas
        ref={b}
        width={W}
        height={H}
        role="img"
        aria-label={label}
        aria-hidden="true"
        style={{ opacity: 0 }}
      />
      {cmp !== null && (
        <>
          <canvas
            ref={cc}
            className="cmp"
            width={W}
            height={H}
            aria-hidden="true"
            style={{ clipPath: `inset(0 ${100 - cmpPos}% 0 0)` }}
          />
          <div className="cbar" style={{ left: `${cmpPos}%` }} />
          <span className="clab" style={{ left: 12 }}>
            {t("version", { n: cmp })}
          </span>
          <span className="clab" style={{ right: 12 }}>
            {t("yourDraft")}
          </span>
          <input
            className="cr"
            type="range"
            min={0}
            max={100}
            value={cmpPos}
            onChange={(e) => onCmpPos(+e.target.value)}
            aria-label={t("compareRange", { n: cmp })}
          />
        </>
      )}
      {load !== "ok" && <div className="ld">{t(load === "failed" ? "failed" : "loading")}</div>}
    </div>
  );
}

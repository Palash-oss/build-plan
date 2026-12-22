"use client";
import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { useRole } from "@/components/app/role";
import { useToast } from "@/components/ui/Toast";
import { raiseProblems, type RaiseProblem } from "@/lib/demo/state";
import { useDemo, useProblem } from "@/lib/demo/store";
import { TODAY, wk } from "@/lib/demo/timeline";
import { rs } from "@/lib/money";
import { SAMPLE_FLAT, type FlatRoomKey } from "@/lib/plans/flat";

/** Rupees typed in a field → paise; NaN when it's empty or not a whole number. */
const money = (v: string) => (/^\s*\d[\d,]*\s*$/.test(v) ? rs(+v.replace(/[\s,]/g, "")) : NaN);

/** Raise a decision (mockup V['site-req']): cost now, cost later and the lock date, to the owner. */
export function SiteReq() {
  const t = useTranslations("app.siteReq");
  const tApp = useTranslations("app");
  const role = useRole();
  const toast = useToast();
  const { state, send } = useDemo();
  const problem = useProblem();
  const [busy, setBusy] = useState(false);
  const [problems, setProblems] = useState<RaiseProblem[]>([]);
  const all = state.decisions.filter((d) => d.kind !== "pay");

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const d = {
      title: String(f.get("title")),
      why: String(f.get("why")),
      now: money(String(f.get("now"))),
      later: money(String(f.get("later"))),
      by: String(f.get("by")),
      room: String(f.get("room")) as FlatRoomKey,
    };
    const p = raiseProblems(d);
    setProblems(p);
    if (p.length || busy) return;
    setBusy(true);
    const no = await send({ type: "raise", ...d });
    setBusy(false);
    toast(no ? problem(no) : t("toast"));
  };
  const err = (k: RaiseProblem) =>
    problems.includes(k) && (
      <span className="sm err" role="alert">
        {t(`err.${k}`, { today: TODAY })}
      </span>
    );

  return (
    <>
      <div className="ph">
        <div>
          <h1>{t("h1")}</h1>
          <p>{t("lede")}</p>
        </div>
      </div>
      <div className="grid">
        {role === "builder" && (
          <form className="card" onSubmit={(e) => void submit(e)} noValidate>
            <div className="hd">
              <h4>{t("form")}</h4>
            </div>
            <div className="bd" style={{ display: "grid", gap: 14 }}>
              <label className="f">
                {t("title")}
                <input
                  className="in"
                  name="title"
                  defaultValue={t("titleDefault")}
                  aria-invalid={problems.includes("title")}
                />
                {err("title")}
              </label>
              <label className="f">
                {t("why")}
                <textarea
                  className="in"
                  name="why"
                  defaultValue={t("whyDefault")}
                  aria-invalid={problems.includes("why")}
                />
                {err("why")}
              </label>
              <div className="row" style={{ alignItems: "stretch" }}>
                <label className="f" style={{ flex: 1 }}>
                  {t("now")}
                  <input
                    className="in num"
                    name="now"
                    inputMode="numeric"
                    defaultValue="1200"
                    aria-invalid={problems.includes("now")}
                  />
                  {err("now")}
                </label>
                <label className="f" style={{ flex: 1 }}>
                  {t("later")}
                  <input
                    className="in num"
                    name="later"
                    inputMode="numeric"
                    defaultValue="7500"
                    aria-invalid={problems.includes("later")}
                  />
                  {err("later")}
                </label>
              </div>
              <label className="f">
                {t("by")}
                <input
                  className="in"
                  name="by"
                  defaultValue={t("byDefault", { date: wk(18) })}
                  aria-invalid={problems.includes("by") || problems.includes("past")}
                />
                {err("by")}
                {err("past")}
              </label>
              <label className="f">
                {t("room")}
                <select className="in" name="room">
                  {Object.entries(SAMPLE_FLAT.rooms).map(([k, r]) => (
                    <option key={k} value={k}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </label>
              <button className="btn pri" type="submit" aria-disabled={busy}>
                {t("send")}
              </button>
            </div>
          </form>
        )}
        <div className="card">
          <div className="hd">
            <h4>{t("all")}</h4>
          </div>
          {all.map((d) => (
            <div className="dec" key={d.id}>
              <div className="spread">
                <span>{d.title}</span>
                {d.st === "open" ? (
                  <span className="tag warn">{t("waiting")}</span>
                ) : d.st === "yes" ? (
                  <span className="tag ok">{t("approved")}</span>
                ) : (
                  <span className="tag neg">{t("declined")}</span>
                )}
              </div>
              {d.q && (
                <p className="sm">
                  <span className="muted">{t("asked")}</span> {d.q}
                </p>
              )}
            </div>
          ))}
        </div>
      </div>
      <p className="sample">{tApp("sample")}</p>
    </>
  );
}

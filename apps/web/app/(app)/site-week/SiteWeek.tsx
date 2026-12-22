"use client";
import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { useRole } from "@/components/app/role";
import { UpdateRow } from "@/components/app/UpdateRow";
import { useToast } from "@/components/ui/Toast";
import { STAGES } from "@/lib/demo/seed";
import { useDemo, useProblem } from "@/lib/demo/store";
import { WEEK } from "@/lib/demo/timeline";

/** This week (mockup V['site-week']): the site engineer posts the week's update. */
export function SiteWeek() {
  const t = useTranslations("app.siteWeek");
  const tApp = useTranslations("app");
  const role = useRole();
  const toast = useToast();
  const { state, send } = useDemo();
  const problem = useProblem();
  const [busy, setBusy] = useState(false);
  const [pct, setPct] = useState(40);
  const waiting = state.decisions.filter((d) => d.st === "open");

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = e.currentTarget.elements as unknown as {
      stage: HTMLSelectElement;
      text: HTMLTextAreaElement;
      photos: HTMLInputElement;
    };
    if (busy) return;
    setBusy(true);
    const no = await send({
      type: "post",
      stage: f.stage.value,
      pct,
      text: f.text.value,
      files: [...(f.photos.files ?? [])],
      to: "flat",
    });
    setBusy(false);
    toast(no ? problem(no) : t("toast"));
  };

  return (
    <>
      <div className="ph">
        <div>
          <h1>{t("h1", { week: WEEK })}</h1>
          <p>{t("lede")}</p>
        </div>
      </div>
      <div className="grid">
        {role === "builder" && (
          <form className="card" onSubmit={(e) => void submit(e)}>
            <div className="hd">
              <h4>{t("form")}</h4>
            </div>
            <div className="bd" style={{ display: "grid", gap: 14 }}>
              <label className="f">
                {t("stage")}
                <select
                  className="in"
                  name="stage"
                  defaultValue={STAGES.find((s) => s.state === "current")?.name}
                >
                  {STAGES.map((s) => (
                    <option key={s.name}>{s.name}</option>
                  ))}
                </select>
              </label>
              <label className="f">
                <span>{t.rich("progress", { pct, n: (c) => <span className="num">{c}</span> })}</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={pct}
                  onChange={(e) => setPct(+e.target.value)}
                  style={{ accentColor: "currentColor", height: 28 }}
                />
              </label>
              <label className="f">
                {t("text")}
                <textarea className="in" name="text" defaultValue={t("textDefault")} />
              </label>
              <label className="f">
                {t("photos")}
                <input className="in" type="file" name="photos" accept="image/*" multiple />
              </label>
              <button className="btn pri" type="submit" aria-disabled={busy}>
                {t("post")}
              </button>
            </div>
          </form>
        )}
        <div style={{ display: "grid", gap: 24 }}>
          <div className="card">
            <div className="hd">
              <h4>{t("waiting")}</h4>
            </div>
            {waiting.length ? (
              waiting.map((d) => (
                <div className="dec" key={d.id}>
                  <div className="spread">
                    <span>{d.title}</span>
                    <span className="tag warn">{d.by.split(",")[0]}</span>
                  </div>
                  {d.q && (
                    <p className="sm">
                      <span className="muted">{t("asked")}</span> {d.q}
                    </p>
                  )}
                </div>
              ))
            ) : (
              <p className="empty">{t("nothing")}</p>
            )}
          </div>
          <div className="card">
            <div className="hd">
              <h4>{t("posted")}</h4>
            </div>
            {state.updates.slice(0, 3).map((u, i) => (
              <UpdateRow key={`${u.w}-${i}`} u={u} />
            ))}
          </div>
        </div>
      </div>
      <p className="sample">{tApp("sample")}</p>
    </>
  );
}

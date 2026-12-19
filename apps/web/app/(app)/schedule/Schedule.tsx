"use client";
import { useTranslations } from "next-intl";
import { UpdateRow } from "@/components/app/UpdateRow";
import { LOCKS, STAGES } from "@/lib/demo/seed";
import { useDemo } from "@/lib/demo/store";
import { TOTAL_WEEKS, wk } from "@/lib/demo/timeline";

/** Schedule (mockup V.schedule): the stages over the build, what locks when, and the site updates. */
export function Schedule() {
  const t = useTranslations("app.schedule");
  const tApp = useTranslations("app");
  const { state } = useDemo();
  return (
    <>
      <div className="ph">
        <div>
          <h1>{t("h1")}</h1>
          <p>{t("lede", { weeks: TOTAL_WEEKS })}</p>
        </div>
      </div>
      <div className="grid">
        <div className="card" style={{ paddingTop: 18 }}>
          <ol className="tl">
            {STAGES.map((s, i) => (
              <li key={s.name} className={s.state === "done" ? "d" : s.state === "current" ? "c" : undefined}>
                <span className="d">{wk(s.from)}</span>
                <span className="m" />
                <div>
                  <div className="spread">
                    <h4>{s.name}</h4>
                    <span className="num sm muted">
                      {s.to > s.from ? t("weeks", { from: s.from, to: s.to }) : t("week", { w: s.from })}
                    </span>
                  </div>
                  {LOCKS[i] && (
                    <p className="sm" style={{ marginTop: 4, color: "var(--warn)" }}>
                      {LOCKS[i]}
                    </p>
                  )}
                  {s.state === "current" && (
                    <span className="tag warn" style={{ marginTop: 8 }}>
                      {t("now")}
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </div>
        <div className="card">
          <div className="hd">
            <h4>{t("updates")}</h4>
          </div>
          {state.updates.map((u) => (
            <UpdateRow key={u.w} u={u} />
          ))}
        </div>
      </div>
      <p className="sample">{tApp("sample")}</p>
    </>
  );
}

"use client";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { DecisionRow } from "@/components/app/DecisionRow";
import { UpdateRow } from "@/components/app/UpdateRow";
import { Dollhouse } from "@/components/landing/Dollhouse";
import { Wipe } from "@/components/ui/Wipe";
import { LOCKS, PEOPLE, POSSESSION, STAGES, TOTAL } from "@/lib/demo/seed";
import { openDecisions, openDemands, paidAmount, saving } from "@/lib/demo/state";
import { useDemo } from "@/lib/demo/store";
import { fullDate, TOTAL_WEEKS, WEEK, wk } from "@/lib/demo/timeline";
import { inr, lakh } from "@/lib/money";

/** Stages as a strip of bars: done, current, coming (mockup stageBar). */
export function StageBar() {
  const t = useTranslations("app.overview");
  return (
    <div className="stg">
      {STAGES.map((s) => (
        <i
          key={s.name}
          className={s.state === "done" ? "d" : s.state === "current" ? "c" : undefined}
          title={t("stageTitle", { name: s.name, from: s.from, to: s.to })}
        />
      ))}
    </div>
  );
}

/** The owner's Overview (mockup V.overview with the possession tracker from features.js). */
export function Overview() {
  const t = useTranslations("app.overview");
  const { state } = useDemo();
  const paid = paidAmount(state);
  const waiting = [...openDemands(state), ...openDecisions(state)];
  const save = saving(state);
  const next = state.payments.find((p) => p.s === "next" || p.s === "req");
  const current = STAGES.find((s) => s.state === "current")!;
  const lateWeeks = Math.round((POSSESSION.forecast - POSSESSION.promised) / 86_400_000 / 7);

  return (
    <>
      <div className="ph">
        <div>
          <h1>{t("h1", { week: WEEK, stage: current.name.toLowerCase() })}</h1>
          <p>{t("lede", { date: wk(18) })}</p>
        </div>
        <Link className="btn pri" href="/tour">
          {t("tour")}
        </Link>
      </div>
      <div className="kv">
        <div>
          <small>{t("progress")}</small>
          <b className="num">{t("pct", { n: Math.round((WEEK / TOTAL_WEEKS) * 100) })}</b>
          <div className="sm muted">{t("weekOf", { week: WEEK, total: TOTAL_WEEKS })}</div>
        </div>
        <div>
          <small>{t("paid")}</small>
          <b className="num">{lakh(paid)}</b>
          <div className="sm muted">
            {t("paidOf", { total: lakh(TOTAL), pct: Math.round((paid / TOTAL) * 100) })}
          </div>
        </div>
        <div>
          <small>{t("waiting")}</small>
          <b className="num">{waiting.length}</b>
          <div className="sm muted">{save ? t("saving", { amount: inr(save) }) : t("nothingPending")}</div>
        </div>
        <div>
          <small>{t("next")}</small>
          <b className="num">{next ? lakh(next.amt) : t("none")}</b>
          <div className="sm muted">{next ? t("nextWhen", { stage: next.n }) : ""}</div>
        </div>
      </div>
      <div className="grid">
        <div style={{ display: "grid", gap: 24 }}>
          <Dollhouse variant="app" />
          <div className="card">
            <div className="hd">
              <h4>{t("schedule")}</h4>
              <Link className="sm" href="/schedule">
                {t("fullSchedule")}
              </Link>
            </div>
            <div className="bd">
              <StageBar />
              <div className="spread sm" style={{ marginTop: 10 }}>
                <span>{t("stageNow", { name: current.name, from: current.from, to: current.to })}</span>
                <span className="muted">{t("nextLock", { what: LOCKS[3].toLowerCase(), week: 18 })}</span>
              </div>
            </div>
          </div>
        </div>
        <div style={{ display: "grid", gap: 24 }}>
          <div className="card">
            <div className="hd">
              <h4>{t("possession")}</h4>
              <span className="tag warn">{t("late", { n: lateWeeks })}</span>
            </div>
            <div className="bd" style={{ display: "grid", gap: 10 }}>
              <div className="pbar">
                <i style={{ width: `${Math.round((WEEK / TOTAL_WEEKS) * 100)}%` }} />
                <span className="pmk" style={{ left: `${POSSESSION.promisedAt}%` }} title={t("promised")} />
                <span className="pmk f" style={{ left: `${POSSESSION.forecastAt}%` }} title={t("forecast")} />
              </div>
              <div className="spread sm">
                <span className="row" style={{ gap: 6 }}>
                  <i className="lg" />
                  {t("promised")}
                </span>
                <b className="num">{fullDate(POSSESSION.promised)}</b>
              </div>
              <div className="spread sm">
                <span className="row" style={{ gap: 6 }}>
                  <i className="lg f" />
                  {t("forecast")}
                </span>
                <b className="num" style={{ color: "var(--warn)" }}>
                  {fullDate(POSSESSION.forecast)}
                </b>
              </div>
              <p className="sm ink2">{t("possessionNote")}</p>
              <Link className="sm" href="/docs">
                {t("registration")}
              </Link>
            </div>
          </div>
          <div className="card">
            <div className="hd">
              <h4>{t("yourDecision")}</h4>
              <Link className="sm" href="/decisions">
                {t("allDecisions")}
              </Link>
            </div>
            {waiting.length ? (
              waiting.slice(0, 3).map((d) => <DecisionRow key={d.id} d={d} />)
            ) : (
              <p className="empty">{t("nothingWaiting")}</p>
            )}
          </div>
          <div className="card">
            <div className="hd">
              <h4>{t("thisWeek")}</h4>
              <span className="sm muted">{PEOPLE.engineer.split(",")[0]}</span>
            </div>
            <Wipe
              initial={38}
              label={t("wipe")}
              style={{ borderRadius: 0, aspectRatio: "16/9" }}
              after={{ src: "/img/living_finished.webp", alt: t("altFinished") }}
              before={{ src: "/img/living_today.webp", alt: t("altToday", { week: WEEK }) }}
            >
              <span className="rlab">{t("onSite", { week: WEEK })}</span>
            </Wipe>
            <UpdateRow u={state.updates[0]} />
          </div>
        </div>
      </div>
      <p className="sample">{t("sample")}</p>
    </>
  );
}

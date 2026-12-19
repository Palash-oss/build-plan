"use client";
import { useTranslations } from "next-intl";
import { DecisionRow } from "@/components/app/DecisionRow";
import { openDecisions, openDemands, saving } from "@/lib/demo/state";
import { useDemo } from "@/lib/demo/store";
import { inr } from "@/lib/money";

/** Decisions (mockup V.decisions): what's waiting, with cost now and later, and what's been decided. */
export function Decisions() {
  const t = useTranslations("app.decisions");
  const { state } = useDemo();
  const open = [...openDemands(state), ...openDecisions(state)];
  const done = state.decisions.filter((d) => d.st !== "open");
  const n = openDecisions(state).length;
  return (
    <>
      <div className="ph">
        <div>
          <h1>{t("h1")}</h1>
          <p>{n ? t("lede", { n, amount: inr(saving(state)) }) : t("ledeNone")}</p>
        </div>
      </div>
      <div className="grid">
        <div className="card">
          <div className="hd">
            <h4>{t("waiting")}</h4>
            <span className="tag warn">{open.length}</span>
          </div>
          {open.length ? (
            open.map((d) => <DecisionRow key={d.id} d={d} full />)
          ) : (
            <p className="empty">{t("nothing")}</p>
          )}
        </div>
        <div className="card">
          <div className="hd">
            <h4>{t("decided")}</h4>
            <span className="sm muted">{done.length}</span>
          </div>
          {done.map((d) => (
            <DecisionRow key={d.id} d={d} full />
          ))}
        </div>
      </div>
      <p className="sample">{t("sample")}</p>
    </>
  );
}

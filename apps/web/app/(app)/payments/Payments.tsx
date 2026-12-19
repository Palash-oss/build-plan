"use client";
import { useTranslations } from "next-intl";
import { DecisionRow } from "@/components/app/DecisionRow";
import { TOTAL } from "@/lib/demo/seed";
import type { Payment } from "@/lib/demo/seed";
import { approvedChanges, nextInstalment, openDemands, paidAmount } from "@/lib/demo/state";
import { useDemo } from "@/lib/demo/store";
import { inr, lakh } from "@/lib/money";

/** Status tag for an instalment, shared with Home loan (where a sent bank letter shows first). */
export function PayStatus({ p, sent }: { p: Payment; sent?: boolean }) {
  const t = useTranslations("app.payments");
  if (sent) return <span className="tag">{t("letterSent")}</span>;
  if (p.s === "paid") return <span className="tag ok">{t("paid", { d: p.d })}</span>;
  if (p.s === "next") return <span className="tag warn">{t("next")}</span>;
  if (p.s === "req") return <span className="tag warn">{t("raised")}</span>;
  return <span className="sm muted">{t("later")}</span>;
}

/** Payments (mockup V.payments): the construction-linked plan and the demands waiting for release. */
export function Payments() {
  const t = useTranslations("app.payments");
  const tApp = useTranslations("app");
  const { state } = useDemo();
  const paid = paidAmount(state);
  const demands = openDemands(state);
  return (
    <>
      <div className="ph">
        <div>
          <h1>{t("h1")}</h1>
          <p>{t("lede", { total: lakh(TOTAL), n: state.payments.length })}</p>
        </div>
      </div>
      <div className="kv" style={{ gridTemplateColumns: "repeat(3,minmax(0,1fr))" }}>
        <div>
          <small>{t("kPaid")}</small>
          <b className="num">{lakh(paid)}</b>
        </div>
        <div>
          <small>{t("kLeft")}</small>
          <b className="num">{lakh(TOTAL - paid)}</b>
        </div>
        <div>
          <small>{t("kChanges")}</small>
          <b className="num">{inr(approvedChanges(state))}</b>
        </div>
      </div>
      <div className="grid">
        <div className="card">
          <div className="scroll">
            <table className="stk">
              <thead>
                <tr>
                  <th>{t("stage")}</th>
                  <th className="r">{t("share")}</th>
                  <th className="r">{t("amount")}</th>
                  <th>{t("status")}</th>
                </tr>
              </thead>
              <tbody>
                {state.payments.map((p) => (
                  <tr key={p.n}>
                    <td>{p.n}</td>
                    <td className="r num">{t("pct", { p: p.p })}</td>
                    <td className="r num">{lakh(p.amt)}</td>
                    <td>
                      <PayStatus p={p} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="card">
          <div className="hd">
            <h4>{t("demands")}</h4>
          </div>
          {demands.length ? (
            demands.map((d) => <DecisionRow key={d.id} d={d} full />)
          ) : (
            <p className="empty">{t("none", { stage: (nextInstalment(state)?.n ?? "").toLowerCase() })}</p>
          )}
        </div>
      </div>
      <p className="sample">{tApp("sample")}</p>
    </>
  );
}

"use client";
import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { useRole } from "@/components/app/role";
import { useToast } from "@/components/ui/Toast";
import { clock, useDemo } from "@/lib/demo/store";
import { lakh } from "@/lib/money";

/** Demands (mockup V['site-pay']): the developer raises the next instalment with proof photos. */
export function SitePay() {
  const t = useTranslations("app.sitePay");
  const role = useRole();
  const toast = useToast();
  const { state, dispatch } = useDemo();
  const [unconfirmed, setUnconfirmed] = useState(false);
  const nx = state.payments.find((p) => p.s === "next");

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = e.currentTarget.elements as unknown as { ok: HTMLInputElement; photos: HTMLInputElement };
    if (!f.ok.checked) return setUnconfirmed(true);
    setUnconfirmed(false);
    dispatch({ type: "demand", photos: f.photos.files?.length ?? 0, time: clock(), id: `p${Date.now()}` });
    toast(t("toast"));
  };

  return (
    <>
      <div className="ph">
        <div>
          <h1>{t("h1")}</h1>
          <p>{t("lede")}</p>
        </div>
      </div>
      <div className="grid">
        <div className="card">
          <div className="scroll">
            <table className="stk">
              <thead>
                <tr>
                  <th>{t("stage")}</th>
                  <th className="r">{t("amount")}</th>
                  <th>{t("status")}</th>
                </tr>
              </thead>
              <tbody>
                {state.payments.map((p) => (
                  <tr key={p.n}>
                    <td>{p.n}</td>
                    <td className="r num">{lakh(p.amt)}</td>
                    <td>
                      {p.s === "paid" ? (
                        <span className="tag ok">{t("paid", { d: p.d })}</span>
                      ) : p.s === "next" ? (
                        <span className="tag warn">{t("next")}</span>
                      ) : p.s === "req" ? (
                        <span className="tag">{t("raised")}</span>
                      ) : (
                        <span className="sm muted">{t("later")}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        {nx && role === "builder" ? (
          <form className="card" onSubmit={submit}>
            <div className="hd">
              <h4>{t("form", { amt: lakh(nx.amt), stage: nx.n.toLowerCase() })}</h4>
            </div>
            <div className="bd" style={{ display: "grid", gap: 14 }}>
              <label className="f">
                {t("photos")}
                <input className="in" type="file" name="photos" accept="image/*" multiple />
              </label>
              <label className="row sm">
                <input
                  type="checkbox"
                  name="ok"
                  style={{ width: 18, height: 18 }}
                  aria-invalid={unconfirmed}
                />
                {t("complete", { stage: nx.n })}
              </label>
              {unconfirmed && (
                <p className="sm err" role="alert">
                  {t("confirm")}
                </p>
              )}
              <button className="btn pri" type="submit">
                {t("raise")}
              </button>
              <p className="sm muted">{t("one")}</p>
            </div>
          </form>
        ) : (
          <div className="card">
            <p className="empty">{t("withOwner")}</p>
          </div>
        )}
      </div>
    </>
  );
}

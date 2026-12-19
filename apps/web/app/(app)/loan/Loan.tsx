"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { APP } from "@/config/app";
import { useToast } from "@/components/ui/Toast";
import { Modal } from "@/components/ui/Modal";
import { DEVELOPER, LOAN, PEOPLE, TOTAL } from "@/lib/demo/seed";
import { bankPaid, loanShares, nextInstalment } from "@/lib/demo/state";
import { clock, useDemo } from "@/lib/demo/store";
import { TODAY, YEAR } from "@/lib/demo/timeline";
import { lakh } from "@/lib/money";
import { PayStatus } from "../payments/Payments";

/** Home loan (mockup V.loan): own money first, then the bank stage by stage, and its demand letters. */
export function Loan() {
  const t = useTranslations("app.loan");
  const { state } = useDemo();
  const [letter, setLetter] = useState(false);
  const rows = loanShares(state);
  const own = TOTAL - LOAN.sanction;
  const disb = bankPaid(state);
  const nx = nextInstalment(state);
  return (
    <>
      <div className="ph">
        <div>
          <h1>{t("h1")}</h1>
          <p>{t("lede")}</p>
        </div>
      </div>
      <div className="kv">
        <div>
          <small>{t("kSanction")}</small>
          <b className="num">{lakh(LOAN.sanction)}</b>
          <div className="sm muted">{LOAN.bank}</div>
        </div>
        <div>
          <small>{t("kOwn")}</small>
          <b className="num">{lakh(own)}</b>
          <div className="sm muted">{t("kOwnSub")}</div>
        </div>
        <div>
          <small>{t("kBankPaid")}</small>
          <b className="num">{lakh(disb)}</b>
        </div>
        <div>
          <small>{t("kBankLeft")}</small>
          <b className="num">{lakh(LOAN.sanction - disb)}</b>
        </div>
      </div>
      <div className="grid">
        <div className="card">
          <div className="scroll">
            <table className="stk">
              <thead>
                <tr>
                  <th>{t("stage")}</th>
                  <th className="r">{t("fromOwn")}</th>
                  <th className="r">{t("fromBank")}</th>
                  <th>{t("status")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.n}>
                    <td>{p.n}</td>
                    <td className="r num">{p.fromOwn ? lakh(p.fromOwn) : t("none")}</td>
                    <td className="r num">{p.fromBank ? lakh(p.fromBank) : t("none")}</td>
                    <td>
                      <PayStatus
                        p={{ ...p, s: p.s === "paid" ? "paid" : p.n === nx?.n ? "next" : "" }}
                        sent={p.s !== "paid" && state.letters.includes(p.n)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="card">
          <div className="hd">
            <h4>{t("letterH")}</h4>
          </div>
          <div className="bd" style={{ display: "grid", gap: 12 }}>
            {nx ? (
              <>
                <p className="sm ink2">{t("letterLede", { stage: nx.n.toLowerCase(), app: APP.name })}</p>
                <button className="btn pri" type="button" onClick={() => setLetter(true)}>
                  {t("prepare", { stage: nx.n.toLowerCase() })}
                </button>
              </>
            ) : (
              <p className="sm">{t("allPaid")}</p>
            )}
            <p className="sample">{t("sample")}</p>
          </div>
        </div>
      </div>
      {letter && nx && <Letter onClose={() => setLetter(false)} />}
    </>
  );
}

/** The developer's disbursement request to the bank, filled in from the plan and the site photos. */
function Letter({ onClose }: { onClose: () => void }) {
  const t = useTranslations("app.loan");
  const toast = useToast();
  const { state, dispatch } = useDemo();
  const row = loanShares(state).find((p) => p.n === nextInstalment(state)?.n)!;
  const send = () => {
    dispatch({ type: "letter", time: clock() });
    onClose();
    toast(t("toastSent"));
  };
  return (
    <Modal label={t("letterH")} onClose={onClose} wide>
      <div className="docpg letter">
        <div className="spread">
          <b>{DEVELOPER}</b>
          <span className="sm muted">{t("date", { day: TODAY, year: YEAR })}</span>
        </div>
        <p style={{ marginTop: 16 }}>{t("to", { bank: LOAN.bank, branch: LOAN.branch })}</p>
        <p>
          <b>{t("subject", { stage: row.n })}</b>
        </p>
        <p>
          {t("body", {
            stage: row.n.toLowerCase(),
            owner: PEOPLE.owner,
            account: LOAN.account,
            p: row.p,
            amt: lakh(row.amt),
            bank: lakh(row.fromBank),
          })}
        </p>
        <p>{t("attached")}</p>
        <div className="lphotos">
          {/* eslint-disable-next-line @next/next/no-img-element -- fixed sample images, printed as they are */}
          <img src="/img/living_today.webp" alt={t("photoAlt")} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/img/pano_kitchen_today.webp" alt={t("photoAlt")} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/img/doll_today.webp" alt={t("cutawayAlt")} />
        </div>
        <p className="sm muted">{t("renders")}</p>
        <p style={{ marginTop: 18 }}>
          {t("for", { dev: DEVELOPER })}
          <br />
          <span className="muted">{t("signatory")}</span>
        </p>
      </div>
      <div className="row" style={{ justifyContent: "flex-end", marginTop: 12 }}>
        <button className="btn" type="button" onClick={() => window.print()}>
          {t("print")}
        </button>
        <button className="btn pri" type="button" onClick={send}>
          {t("send")}
        </button>
      </div>
    </Modal>
  );
}

"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { useToast } from "@/components/ui/Toast";
import { checkChain, type Check } from "@/lib/demo/chain";
import { clock, useDemo } from "@/lib/demo/store";
import { inr, lakh, rs } from "@/lib/money";

/** Signed records (mockup V.records): every signed action, newest first, and the chain check. */
export function Records() {
  const t = useTranslations("app.records");
  const tApp = useTranslations("app");
  const toast = useToast();
  const { state } = useDemo();
  const recs = state.records;
  const [checked, setChecked] = useState<(Check & { time: string }) | null>(null);

  async function check() {
    const c = await checkChain(recs);
    setChecked({ ...c, time: clock() });
    toast(t(c.ok ? "toastOk" : "toastBad"));
  }

  return (
    <>
      <div className="ph">
        <div>
          <h1>{t("h1")}</h1>
          <p>{t("lede")}</p>
        </div>
        <button className="btn pri" type="button" onClick={() => void check()}>
          {t("check")}
        </button>
      </div>
      {checked && (
        <div className={checked.ok ? "okbar" : "okbar bad"} role="status">
          <svg
            width="18"
            height="18"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            {checked.ok ? <path d="m4 10 4 4 8-8" /> : <path d="M10 6v5M10 14v.01M10 2l8 15H2Z" />}
          </svg>
          <span>
            {checked.ok
              ? t("intact", { n: checked.n, time: checked.time })
              : t("broken", { no: checked.at + 1, what: recs[checked.at]?.what ?? "" })}
          </span>
        </div>
      )}
      <div className="card">
        {recs
          .map((r, i) => ({ r, no: i + 1 }))
          .reverse()
          .map(({ r, no }) => (
            <div className="rrec" key={no}>
              <div className="rn num">{no}</div>
              <div>
                <b>{r.what}</b>
                <div className="sm muted">{t("meta", { by: r.by, method: r.method, at: r.at })}</div>
              </div>
              <div className="r">
                <span className="num">
                  {r.amount ? (r.amount >= rs(100000) ? lakh(r.amount) : inr(r.amount)) : ""}
                </span>
                <code title={t("fingerprint")}>
                  {r.hash ? t("hash", { h: r.hash.slice(0, 10) }) : t("sealing")}
                </code>
              </div>
            </div>
          ))}
      </div>
      <p className="sample">{tApp("sample")}</p>
    </>
  );
}

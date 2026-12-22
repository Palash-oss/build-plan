"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { useToast } from "@/components/ui/Toast";
import { APP } from "@/config/app";
import { STUDIOS } from "@/lib/demo/seed";
import { useDemo } from "@/lib/demo/store";
import { lakh, rs } from "@/lib/money";
import { boq, boqTotal } from "@/lib/studio/boq";

/** What the rest of a full interior costs beyond the material list (mockup: 4.8 lakh), in paise. */
const BEYOND_LIST = rs(480000);

/**
 * Interiors (mockup V.interiors): partner studios estimate from the saved design. Shown in a fixed
 * order with no ratings or reviews; the referral note says fees never change that order.
 */
export function Interiors() {
  const t = useTranslations("app.interiors");
  const toast = useToast();
  const { state } = useDemo();
  const [asked, setAsked] = useState<string[]>([]);
  const base = boqTotal(boq(state.studio.draft)) + BEYOND_LIST;

  return (
    <>
      <div className="ph">
        <div>
          <h1>{t("h1")}</h1>
          <p>{t("lede")}</p>
        </div>
      </div>
      <div className="icards">
        {STUDIOS.map((s) => {
          const done = asked.includes(s.n);
          // Rounded to ₹10,000, as the mockup does.
          const est = rs(Math.round(((base / 100) * s.k) / 10000) * 10000);
          return (
            <div className="card icard" key={s.n}>
              <div className="bd" style={{ display: "grid", gap: 10 }}>
                <span className="tag">{t("partner")}</span>
                <h3>{s.n}</h3>
                <p className="sm muted">{s.d}</p>
                <div className="spread">
                  <span className="sm muted">{t("estimate")}</span>
                  <b className="num">{lakh(est)}</b>
                </div>
                <div className="spread sm">
                  <span className="muted">{t("time")}</span>
                  <span>{s.w}</span>
                </div>
                <button
                  className={done ? "btn sm" : "btn pri sm"}
                  type="button"
                  disabled={done}
                  onClick={() => {
                    setAsked([...asked, s.n]);
                    toast(t("toast", { n: s.n }));
                  }}
                >
                  {t(done ? "asked" : "ask")}
                </button>
              </div>
            </div>
          );
        })}
      </div>
      <p className="sample">{t("sample", { app: APP.name })}</p>
    </>
  );
}

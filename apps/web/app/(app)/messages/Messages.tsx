"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { useRole } from "@/components/app/role";
import { APP } from "@/config/app";
import { whatsappFor } from "@/lib/demo/state";
import { clock, useDemo } from "@/lib/demo/store";

/**
 * WhatsApp alerts (mockup V.messages): the template messages this role has been sent, newest at the
 * bottom as in a chat, and the opt-in. Replies never sign anything; approvals need the in-app code.
 */
export function Messages() {
  const t = useTranslations("app.messages");
  const role = useRole();
  const { state, dispatch } = useDemo();
  const [time, setTime] = useState("");
  const on = state.channels[role].wa;
  const ms = whatsappFor(state, role).slice(0, 8).reverse();

  // The phone's clock, after mount so the server's render never disagrees with the browser's.
  useEffect(() => setTime(clock()), []);

  return (
    <>
      <div className="ph">
        <div>
          <h1>{t("h1")}</h1>
          <p>{t(role === "owner" ? "ledeOwner" : "ledeBuilder")}</p>
        </div>
        <label className="row sm" style={{ fontWeight: 600 }}>
          <input
            type="checkbox"
            checked={on}
            onChange={(e) => dispatch({ type: "channel", role, ch: "wa", on: e.target.checked })}
            style={{ width: 18, height: 18 }}
          />{" "}
          {t("optIn")}
        </label>
      </div>
      <div className="phonewrap">
        <div className="phone">
          <div className="pbar2">
            <span>{time}</span>
            <span>{t("signal")}</span>
          </div>
          <div className="wah">
            <span className="wav" aria-hidden="true">
              {t("avatar")}
            </span>
            <div>
              <b>{APP.name}</b>
              <span>{t("business")}</span>
            </div>
          </div>
          <div className="wachat" role="log" aria-label={t("chat", { app: APP.name })}>
            {on ? (
              ms.map((m, i) => (
                <div className="wab" key={`${m.at}-${i}`}>
                  <p>{m.t}</p>
                  <Link href={`/${m.link}`}>{t("open", { app: APP.name })}</Link>
                  <span>{m.at}</span>
                </div>
              ))
            ) : (
              <p className="sm muted" style={{ textAlign: "center", padding: 20 }}>
                {t("off")}
              </p>
            )}
          </div>
        </div>
        <div className="card">
          <div className="hd">
            <h4>{t("how")}</h4>
          </div>
          <div className="bd" style={{ display: "grid", gap: 10 }}>
            <p className="sm ink2">{t("templates")}</p>
            <p className="sm ink2">{t("stop")}</p>
            <p className="sample">{t("demo")}</p>
          </div>
        </div>
      </div>
    </>
  );
}

"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Modal } from "@/components/ui/Modal";
import { DEMO_CODE, DEMO_PHONE, PEOPLE, type Decision } from "@/lib/demo/seed";
import { cx } from "@/lib/cx";
import { inr, lakh } from "@/lib/money";

/**
 * The sign step before an approval, decline or payment release takes effect (mockup LH.sign).
 * The server checks the code. Demo: it is shown on screen and nothing is sent; Phase 8 sends a real OTP by SMS and WhatsApp.
 */
export function SignDialog({
  x,
  ok,
  onSign,
  onClose,
}: {
  x: Decision;
  ok: boolean;
  /** Sends the code. False: it was refused. */
  onSign: (code: string) => Promise<boolean>;
  onClose: () => void;
}) {
  const t = useTranslations("app.sign");
  const [code, setCode] = useState("");
  const [wrong, setWrong] = useState(false);
  const pay = x.kind === "pay";
  const amt = pay ? (x.amt ?? 0) : x.now;
  const verb = t(ok ? (pay ? "release" : "approve") : "decline");
  const title = t("title", { verb });
  const [busy, setBusy] = useState(false);
  const go = async () => {
    if (busy) return;
    setBusy(true);
    const ok = await onSign(code.replace(/\D/g, ""));
    setBusy(false);
    setWrong(!ok);
  };
  return (
    <Modal label={title} onClose={onClose}>
      <h3>{title}</h3>
      <p className="sm muted" style={{ marginTop: 6 }}>
        {t("lede")}
      </p>
      <div className="sbox">
        <b>{x.title}</b>
        <div className="spread sm">
          <span className="muted">{t(pay ? "instalment" : "costNow")}</span>
          <span className="num">{amt ? (pay ? lakh(amt) : inr(amt)) : t("noCost")}</span>
        </div>
        {!pay && ok && x.later > 0 && (
          <div className="spread sm">
            <span className="muted">{t("costLater")}</span>
            <span className="num">{inr(x.later)}</span>
          </div>
        )}
        <div className="spread sm">
          <span className="muted">{t("signedBy")}</span>
          <span>{PEOPLE.owner}</span>
        </div>
      </div>
      <label className="f">
        {t("codeLabel", { phone: DEMO_PHONE })}
        <input
          className="in otp"
          id="otpIn"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          placeholder={t("codePlaceholder")}
          aria-describedby="otpHelp"
          value={code}
          onChange={(e) => {
            setCode(e.target.value);
            setWrong(false);
          }}
          onKeyDown={(e) => e.key === "Enter" && void go()}
        />
      </label>
      <p className="sm muted" id="otpHelp">
        {t.rich("demoCode", { code: DEMO_CODE, b: (c) => <b className="num">{c}</b> })}{" "}
        <button type="button" className="lnk" onClick={() => setCode(DEMO_CODE)}>
          {t("fill")}
        </button>
      </p>
      <p className={cx("sm err", !wrong && "hide")} role="alert">
        {wrong ? t("wrong") : ""}
      </p>
      <div className="row" style={{ justifyContent: "flex-end", marginTop: 6 }}>
        <button className="btn" type="button" onClick={onClose}>
          {t("cancel")}
        </button>
        <button className="btn pri" type="button" aria-disabled={busy} onClick={() => void go()}>
          {title}
        </button>
      </div>
    </Modal>
  );
}

"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Photos } from "@/components/app/Photos";
import { SignDialog } from "@/components/app/SignDialog";
import { useRole } from "@/components/app/role";
import { useToast } from "@/components/ui/Toast";
import { canDecide, hasProof } from "@/lib/demo/state";
import { useDemo, useProblem } from "@/lib/demo/store";
import type { Decision } from "@/lib/demo/seed";
import { hasTour, roomName } from "@/lib/plans/flat";
import { inr, lakh } from "@/lib/money";

/**
 * One decision or payment demand (mockup decRow). `full` adds the reason, "Ask a question" and
 * "See in 3D". The owner approves, declines or releases through the sign step.
 */
export function DecisionRow({ d, full }: { d: Decision; full?: boolean }) {
  const t = useTranslations("app.dec");
  const role = useRole();
  const toast = useToast();
  const { send } = useDemo();
  const problem = useProblem();
  const [sign, setSign] = useState<boolean | null>(null);
  const [asking, setAsking] = useState(false);
  const q = useRef<HTMLTextAreaElement>(null);
  const pay = d.kind === "pay";

  const signWith = async (ok: boolean, code: string) => {
    const no = await send({ type: "decide", id: d.id, ok, code });
    if (no?.rule === "code") return false;
    setSign(null);
    toast(no ? problem(no) : t(ok ? (pay ? "toastReleased" : "toastApproved") : "toastDeclined"));
    return true;
  };
  const sendQuestion = async () => {
    const v = q.current?.value.trim() ?? "";
    if (!v) return toast(t("toastEmpty"));
    const no = await send({ type: "ask", id: d.id, q: v });
    if (no) return toast(problem(no));
    setAsking(false);
    toast(t("toastAsked", { name: d.from.split(",")[0] }));
  };

  return (
    <div className="dec" id={`dec-${d.id}`}>
      <div className="spread">
        <span className="sm muted">
          {d.from}
          {d.room ? `, ${roomName(d.room)}` : ""}
        </span>
        {d.st === "open" ? (
          <span className="tag warn">
            <span className="dot" />
            {d.by}
          </span>
        ) : d.st === "yes" ? (
          <span className="tag ok">{t("approved")}</span>
        ) : (
          <span className="tag neg">{t("declined")}</span>
        )}
      </div>
      <h4>{d.title}</h4>
      {full && d.why && <p className="sm ink2">{d.why}</p>}
      {pay ? (
        <div className="cost">
          <div>
            <small>{t("instalment")}</small>
            <span className="num">{lakh(d.amt ?? 0)}</span>
          </div>
          <div>
            <small>{t("proof")}</small>
            <span>{d.proof}</span>
          </div>
        </div>
      ) : (
        <div className="cost">
          <div>
            <small>{t("now")}</small>
            <span className="num">{d.now ? inr(d.now) : t("noCost")}</span>
          </div>
          <div>
            <small>{t("later")}</small>
            <span className="num later">{inr(d.later)}</span>
          </div>
        </div>
      )}
      {d.photos && <Photos links={d.photos} />}
      {d.at && <span className="sm muted">{d.at}</span>}
      {d.q && (
        <p className="sm">
          <span className="muted">{t("yourQuestion")}</span> {d.q}
        </p>
      )}
      {canDecide(role, d) && (
        <div className="row">
          <button
            className="btn pri sm"
            type="button"
            disabled={pay && !hasProof(d)}
            onClick={() => setSign(true)}
          >
            {pay
              ? t("release", { amount: lakh(d.amt ?? 0) })
              : d.now
                ? t("approve", { amount: inr(d.now) })
                : t("approveFree")}
          </button>
          <button className="btn sm" type="button" onClick={() => setSign(false)}>
            {t(pay ? "notYet" : "decline")}
          </button>
          {full && (
            <button
              className="btn ghost sm"
              type="button"
              aria-expanded={asking}
              onClick={() => setAsking((a) => !a)}
            >
              {t("ask")}
            </button>
          )}
          {full && d.room && hasTour(d.room) && (
            <Link className="btn ghost sm" href={`/tour?room=${d.room}`}>
              {t("see3d")}
            </Link>
          )}
        </div>
      )}
      {asking && (
        <div className="askbox">
          <textarea className="in" aria-label={t("yourQuestionLabel")} ref={q} autoFocus />
          <div className="row" style={{ marginTop: 8 }}>
            <button className="btn pri sm" type="button" onClick={() => void sendQuestion()}>
              {t("send")}
            </button>
          </div>
        </div>
      )}
      {sign !== null && (
        <SignDialog x={d} ok={sign} onSign={(code) => signWith(sign, code)} onClose={() => setSign(null)} />
      )}
    </div>
  );
}

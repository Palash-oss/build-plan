"use client";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type { Role } from "@/lib/nav";

/** Default extra channels per role, as in the mockup (CH). The app itself always notifies. */
const CHANNELS: Record<Role, { wa: boolean; mail: boolean }> = {
  owner: { wa: true, mail: false },
  builder: { wa: true, mail: true },
};

/**
 * Notifications bell. Empty until Phase 2 seeds notifications; the panel shows "Nothing yet."
 * Channel choices are kept per role for this visit only (nothing is sent in the demo).
 */
export function Bell({ role }: { role: Role }) {
  const t = useTranslations("app.bell");
  const [open, setOpen] = useState(false);
  const [ch, setCh] = useState(CHANNELS);
  const box = useRef<HTMLDivElement>(null);
  const unread = 0;

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("click", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("click", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const toggle = (k: "wa" | "mail") => setCh((c) => ({ ...c, [role]: { ...c[role], [k]: !c[role][k] } }));

  return (
    <div className="bell" id="bell" ref={box}>
      <button
        type="button"
        id="bellBtn"
        aria-label={t("label", { n: unread })}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          aria-hidden="true"
        >
          <path d="M6 9a6 6 0 1 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9Z" />
          <path d="M10 20a2 2 0 0 0 4 0" />
        </svg>
      </button>
      {open && (
        <div className="npanel" role="dialog" aria-label={t("title")}>
          <div className="spread" style={{ padding: "12px 14px" }}>
            <h4>{t("title")}</h4>
            <button className="btn ghost sm" type="button" disabled={unread === 0}>
              {t("markAll")}
            </button>
          </div>
          <p className="empty">{t("empty")}</p>
          <div className="ch">
            <span className="muted">{t("also")}</span>
            <label>
              <input type="checkbox" checked={ch[role].wa} onChange={() => toggle("wa")} /> {t("wa")}
            </label>
            <label>
              <input type="checkbox" checked={ch[role].mail} onChange={() => toggle("mail")} /> {t("mail")}
            </label>
            <span className="sample">{t("demo")}</span>
          </div>
        </div>
      )}
    </div>
  );
}

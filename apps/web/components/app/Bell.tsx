"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useDemo } from "@/lib/demo/store";
import { notificationsFor, unread } from "@/lib/demo/state";
import { cx } from "@/lib/cx";
import type { Role } from "@/lib/nav";

/** Notifications bell: the role's notifications, unread count, mark read, extra channels (nothing is sent). */
export function Bell({ role }: { role: Role }) {
  const t = useTranslations("app.bell");
  const { state, dispatch, send } = useDemo();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const mine = notificationsFor(state, role);
  const un = unread(state, role);
  const ch = state.channels[role];

  useEffect(() => setOpen(false), [role]);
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

  return (
    <div className="bell" id="bell" ref={box}>
      <button
        type="button"
        id="bellBtn"
        aria-label={t("label", { n: un })}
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
        {un > 0 && <span className="c">{un}</span>}
      </button>
      {open && (
        <div className="npanel" role="dialog" aria-label={t("title")}>
          <div className="spread" style={{ padding: "12px 14px" }}>
            <h4>{t("title")}</h4>
            <button
              className="btn ghost sm"
              type="button"
              id="markAll"
              disabled={un === 0}
              onClick={() => {
                dispatch({ type: "readAll", role });
                void send({ type: "read" });
              }}
            >
              {t("markAll")}
            </button>
          </div>
          {mine.length ? (
            mine.map((n) => (
              <Link
                key={n.id}
                className={cx("it", n.un && "un")}
                href={`/${n.link}`}
                onClick={() => {
                  if (n.index !== null) dispatch({ type: "read", index: n.index });
                  else if (n.un) void send({ type: "read", ids: [n.id] });
                  setOpen(false);
                }}
              >
                <i />
                <span>
                  {n.t}
                  <br />
                  <span className="muted">{n.at}</span>
                </span>
              </Link>
            ))
          ) : (
            <p className="empty">{t("empty")}</p>
          )}
          <div className="ch">
            <span className="muted">{t("also")}</span>
            {(["wa", "mail"] as const).map((k) => (
              <label key={k}>
                <input
                  type="checkbox"
                  checked={ch[k]}
                  onChange={(e) => dispatch({ type: "channel", role, ch: k, on: e.target.checked })}
                />{" "}
                {t(k)}
              </label>
            ))}
            <span className="sample">{t("demo")}</span>
          </div>
        </div>
      )}
    </div>
  );
}

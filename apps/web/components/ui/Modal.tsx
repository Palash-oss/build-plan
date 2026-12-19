"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { cx } from "@/lib/cx";

const FOCUSABLE = 'button,[href],input:not([type="hidden"]),select,textarea,[tabindex]:not([tabindex="-1"])';

/**
 * Dialog over the page (the mockup's modal): Escape, the close button or a click outside closes it;
 * Tab stays inside; focus goes to the first field (or the primary button) and back on close.
 */
export function Modal({
  label,
  onClose,
  wide,
  children,
}: {
  label: string;
  onClose: () => void;
  wide?: boolean;
  children: ReactNode;
}) {
  const t = useTranslations("ui");
  const box = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    const el = box.current!;
    const first =
      el.querySelector<HTMLElement>('input:not([type="file"]),textarea,select,.btn.pri') ??
      el.querySelector<HTMLElement>(".mx");
    first?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") return close.current();
      if (e.key !== "Tab") return;
      const all = [...el.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((x) => !x.hasAttribute("disabled"));
      if (!all.length) return;
      const [a, z] = [all[0], all[all.length - 1]];
      const to = e.shiftKey
        ? document.activeElement === a
          ? z
          : null
        : document.activeElement === z
          ? a
          : null;
      if (to) {
        e.preventDefault();
        to.focus();
      }
    };
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("keydown", key);
      back?.focus?.();
    };
  }, []);

  return createPortal(
    <div className="mdl" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={box}
        className={cx("mbox", wide && "wide")}
        role="dialog"
        aria-modal="true"
        aria-label={label}
      >
        <button className="mx" type="button" aria-label={t("close")} onClick={onClose}>
          <svg
            width="12"
            height="12"
            viewBox="0 0 12 12"
            stroke="currentColor"
            strokeWidth="1.6"
            aria-hidden="true"
          >
            <path d="m2 2 8 8M10 2l-8 8" />
          </svg>
        </button>
        {children}
      </div>
    </div>,
    document.body,
  );
}

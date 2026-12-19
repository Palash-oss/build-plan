"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { cx } from "@/lib/cx";

type Toast = { msg: string; undo?: () => void; id: number };
const Ctx = createContext<(msg: string, undo?: () => void) => void>(() => {});

/** A short message at the bottom of the screen, with an optional Undo, gone after 4.5 s (as the mockup). */
export function ToastProvider({ children }: { children: ReactNode }) {
  const t = useTranslations("ui");
  const [toast, setToast] = useState<Toast | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const show = useCallback((msg: string, undo?: () => void) => setToast({ msg, undo, id: Date.now() }), []);
  useEffect(() => {
    if (!toast) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(timer.current);
  }, [toast]);
  return (
    <Ctx.Provider value={show}>
      {children}
      <div id="toast" className={cx("toast", !toast && "hide")} role="status" key={toast?.id}>
        {toast?.msg}
        {toast?.undo && (
          <button
            type="button"
            onClick={() => {
              toast.undo?.();
              setToast(null);
            }}
          >
            {t("undo")}
          </button>
        )}
      </div>
    </Ctx.Provider>
  );
}

export const useToast = () => useContext(Ctx);

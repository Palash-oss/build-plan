import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

/** Small status label. Status colours are for status only. */
export function Tag({
  tone = "default",
  dot,
  children,
}: {
  tone?: "default" | "ok" | "warn" | "neg";
  dot?: boolean;
  children: ReactNode;
}) {
  return (
    <span className={cx("tag", tone !== "default" && tone)}>
      {dot && <span className="dot" aria-hidden="true" />}
      {children}
    </span>
  );
}

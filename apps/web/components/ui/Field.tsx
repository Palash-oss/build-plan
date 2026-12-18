import type { ComponentProps } from "react";
import { cx } from "@/lib/cx";

/** Labelled text input. */
export function Field({ label, className, ...rest }: { label: string } & ComponentProps<"input">) {
  return (
    <label className="f">
      {label}
      <input className={cx("in", className)} {...rest} />
    </label>
  );
}

export function TextArea({ label, className, ...rest }: { label: string } & ComponentProps<"textarea">) {
  return (
    <label className="f">
      {label}
      <textarea className={cx("in", className)} {...rest} />
    </label>
  );
}

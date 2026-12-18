import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

/** 14 px radius, hairline border, soft blue glow under the cursor (motion layer). */
export function Card({
  title,
  actions,
  children,
  className,
  bodyless,
}: {
  title?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  /** Render children directly, without the padded body. */
  bodyless?: boolean;
}) {
  return (
    <section className={cx("card", className)}>
      {(title || actions) && (
        <div className="hd">
          {typeof title === "string" ? <h3>{title}</h3> : title}
          {actions}
        </div>
      )}
      {bodyless ? children : <div className="bd">{children}</div>}
    </section>
  );
}

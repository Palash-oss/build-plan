import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cx } from "@/lib/cx";

export type ButtonVariant = "default" | "pri" | "ghost" | "glass" | "onimg" | "onimgo";
type Common = {
  variant?: ButtonVariant;
  size?: "md" | "sm";
  /** Lean toward the pointer (primary calls to action). */
  magnetic?: boolean;
  className?: string;
  children: ReactNode;
};

const classes = ({ variant = "default", size = "md", magnetic, className }: Omit<Common, "children">) =>
  cx("btn", variant !== "default" && variant, size === "sm" && "sm", magnetic && "mag", className);

/** Pill button. Renders a link when `href` is given. */
export function Button(props: Common & ComponentProps<"button">) {
  const { variant, size, magnetic, className, children, type = "button", ...rest } = props;
  return (
    <button type={type} className={classes({ variant, size, magnetic, className })} {...rest}>
      {children}
    </button>
  );
}

export function ButtonLink(props: Common & Omit<ComponentProps<typeof Link>, "className">) {
  const { variant, size, magnetic, className, children, ...rest } = props;
  return (
    <Link className={classes({ variant, size, magnetic, className })} {...rest}>
      {children}
    </Link>
  );
}

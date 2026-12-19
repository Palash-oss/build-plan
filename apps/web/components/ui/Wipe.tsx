"use client";
import { useState, type CSSProperties, type ReactNode } from "react";
import { cx } from "@/lib/cx";

/**
 * Drag to compare two images. `before` sits on top, clipped to the left of the bar.
 * A transparent range input covers the image, so mouse, touch and arrow keys all work.
 */
export function Wipe({
  after,
  before,
  label,
  initial = 50,
  className,
  style,
  children,
}: {
  after: { src: string; alt: string };
  before: { src: string; alt: string };
  label: string;
  initial?: number;
  className?: string;
  style?: CSSProperties;
  /** Overlays inside the frame, such as a render label. */
  children?: ReactNode;
}) {
  const [v, setV] = useState(initial);
  return (
    <div className={cx("wipe", className)} style={style} data-wipe>
      {/* eslint-disable-next-line @next/next/no-img-element -- renders are pre-sized webp; next/image adds nothing here */}
      <img src={after.src} alt={after.alt} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        className="raw"
        src={before.src}
        alt={before.alt}
        style={{ clipPath: `inset(0 ${100 - v}% 0 0)` }}
      />
      <div className="bar" style={{ left: `${v}%` }} />
      <input
        type="range"
        className="wr"
        min={0}
        max={100}
        value={v}
        aria-label={label}
        onChange={(e) => setV(Number(e.target.value))}
      />
      {children}
    </div>
  );
}

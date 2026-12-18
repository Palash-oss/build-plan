"use client";
import { useEffect } from "react";
import { installMotion } from "@/lib/motion/dom";

/** Mounts the page-wide motion layer once. */
export function Motion() {
  useEffect(() => installMotion(), []);
  return null;
}

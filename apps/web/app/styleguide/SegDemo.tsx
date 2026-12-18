"use client";
import { useState } from "react";
import { Seg } from "@/components/ui";

export function SegDemo({ label, a, b }: { label: string; a: string; b: string }) {
  const [v, setV] = useState<"a" | "b">("a");
  return (
    <Seg
      label={label}
      value={v}
      onChange={setV}
      options={[
        { value: "a", label: a },
        { value: "b", label: b },
      ]}
    />
  );
}

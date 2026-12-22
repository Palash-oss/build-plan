"use client";
import { useTranslations } from "next-intl";

/** Photos taken on site: small, each opening full size. The links are private and expire (LH-06). */
export function Photos({ links }: { links: string[] }) {
  const t = useTranslations("app.photos");
  return (
    <div className="phs">
      {links.map((src, i) => (
        <a key={src.split("?")[0]} href={src} target="_blank" rel="noreferrer">
          {/* eslint-disable-next-line @next/next/no-img-element -- private, expiring link: not for the image cache */}
          <img src={src} alt={t("alt", { n: i + 1, of: links.length })} />
        </a>
      ))}
    </div>
  );
}

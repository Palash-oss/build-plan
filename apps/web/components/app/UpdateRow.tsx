"use client";
import { useTranslations } from "next-intl";
import { Photos } from "@/components/app/Photos";
import type { Update } from "@/lib/demo/seed";
import { wk } from "@/lib/demo/timeline";

/** One weekly site update (mockup updRow): week, text, stage and progress, photos, and the on-site stamp. */
export function UpdateRow({ u }: { u: Update }) {
  const t = useTranslations("app.upd");
  return (
    <div className="upd">
      <div>
        <div className="w">{t("week", { w: u.w })}</div>
        <div className="sm muted">{wk(u.w)}</div>
      </div>
      <div>
        <p>{u.t}</p>
        <div className="row" style={{ marginTop: 8 }}>
          <span className="tag">{t("stage", { st: u.st, pct: u.pct })}</span>
          {u.ph > 0 && <span className="sm muted">{t("photos", { n: u.ph })}</span>}
          {u.unverified && (
            <span className="tag warn" title={t("offSiteTitle")}>
              {t("offSite")}
            </span>
          )}
          {u.ver && (
            <>
              <span className="tag ok" title={u.ver}>
                {t("onSite")}
              </span>
              <span className="sm muted">{u.ver}</span>
            </>
          )}
        </div>
        {u.photos && <Photos links={u.photos} />}
      </div>
    </div>
  );
}

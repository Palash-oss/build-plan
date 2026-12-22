"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRole } from "@/components/app/role";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { PEOPLE } from "@/lib/demo/seed";
import { docList, searchDocs, type DocRow } from "@/lib/demo/state";
import { clock, useDemo } from "@/lib/demo/store";

const svg = {
  width: 18,
  height: 18,
  viewBox: "0 0 20 20",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.6,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};
const DocIcon = () => (
  <svg {...svg}>
    <path d="M5 2h7l4 4v12H5Z" />
    <path d="M12 2v4h4M8 10h6M8 13h6M8 16h4" />
  </svg>
);
const Lock = ({ s = 12 }: { s?: number }) => (
  <svg {...svg} width={s} height={s}>
    <rect x="4" y="9" width="12" height="9" rx="1.5" />
    <path d="M7 9V6a3 3 0 0 1 6 0v3" />
  </svg>
);

/** Documents (mockup V.docs): every paper for the flat, grouped and searchable; uploads tell the other side. */
export function Docs() {
  const t = useTranslations("app.docs");
  const tApp = useTranslations("app");
  const role = useRole();
  const toast = useToast();
  const { state, dispatch } = useDemo();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<DocRow | null>(null);
  const shown = searchDocs(docList(state, role), q);
  const cats = [...new Set(shown.map((d) => d.cat))];

  return (
    <>
      <div className="ph">
        <div>
          <h1>{t("h1")}</h1>
          <p>{t("lede")}</p>
        </div>
        <label className="btn" style={{ cursor: "pointer" }}>
          {t("upload")}
          <input
            type="file"
            className="hide"
            multiple
            onChange={(e) => {
              const files = [...(e.target.files ?? [])].map((f) => ({
                n: f.name,
                kb: Math.round(f.size / 1024),
              }));
              e.target.value = "";
              if (!files.length) return;
              dispatch({ type: "upload", role, files, time: clock() });
              toast(t("toastUp"));
            }}
          />
        </label>
      </div>
      <div className="card">
        <div className="bd">
          <input
            className="in"
            type="search"
            placeholder={t("search")}
            aria-label={t("search")}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <p className="sr-only" role="status">
          {t("count", { n: shown.length })}
        </p>
        {cats.length ? (
          cats.map((c) => (
            <div className="dgrp" key={c}>
              <h4>{c}</h4>
              {shown
                .filter((d) => d.cat === c)
                .map((d, i) => (
                  <div className="drow" key={`${d.n}-${i}`}>
                    <DocIcon />
                    <div>
                      <b>{d.n}</b>
                      <span className="sm muted">{d.meta}</span>
                    </div>
                    {d.st === "signed" ? (
                      <span className="tag ok">
                        <Lock /> {t("signed")}
                      </span>
                    ) : d.st === "wait" ? (
                      <span className="tag warn">{t("wait")}</span>
                    ) : null}
                    {d.st !== "wait" && (
                      <button
                        className="btn sm"
                        type="button"
                        aria-label={`${t("view")}: ${d.n}`}
                        onClick={() => setOpen(d)}
                      >
                        {t("view")}
                      </button>
                    )}
                  </div>
                ))}
            </div>
          ))
        ) : (
          <p className="empty">{t("none")}</p>
        )}
      </div>
      <p className="sample">{tApp("sample")}</p>
      {open && (
        <Modal label={open.n} wide onClose={() => setOpen(null)}>
          <div className="docpg">
            <div className="spread">
              <b>{t("dev")}</b>
              <span className="sm muted">{t("site")}</span>
            </div>
            <h3 style={{ marginTop: 18 }}>{open.n}</h3>
            <p className="sm muted">{open.meta}</p>
            <div className="dlines">
              <p>{t("flat", { owner: PEOPLE.owner })}</p>
              {Array.from({ length: 9 }, (_, i) => (
                <i key={i} />
              ))}
            </div>
            {open.st === "signed" && (
              <div className="sig">
                <Lock s={14} /> {t("sig")}
              </div>
            )}
          </div>
          <p className="sample" style={{ marginTop: 10 }}>
            {t("preview")}
          </p>
          <div className="row" style={{ justifyContent: "flex-end" }}>
            <button className="btn" type="button" onClick={() => window.print()}>
              {t("print")}
            </button>
            <button className="btn pri" type="button" onClick={() => setOpen(null)}>
              {t("done")}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}

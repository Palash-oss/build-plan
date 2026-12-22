"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { useToast } from "@/components/ui/Toast";
import type { Layout } from "@/lib/plans/layout";
import type { JobView, RenderView } from "@/lib/server/renders";
import { api, Refused } from "./api";

type Row = { id: string; name: string; sample: boolean; done: number; waiting: number; failed: number };
export type LayoutDetails = {
  id: string;
  name: string;
  plan: Layout;
  jobs: JobView[];
  renders: RenderView[];
};
const TAG = { queued: "", running: "warn", done: "ok", failed: "neg" } as const;

export function Admin({ demo }: { demo: boolean }) {
  const t = useTranslations("admin");
  const toast = useToast();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [locked, setLocked] = useState(false);
  const [id, setId] = useState<string | null>(null);
  const [open, setOpen] = useState<LayoutDetails | null>(null);

  const problem = useCallback(
    (e: unknown) => {
      if (!(e instanceof Refused)) throw e;
      if (e.status === 401 || e.status === 403) setLocked(true);
      else toast(e.message || t("problem"));
    },
    [t, toast],
  );
  const load = useCallback(async () => {
    try {
      const { layouts } = await api<{ layouts: Row[] }>("layouts");
      const now = layouts.find((l) => l.id === id) ?? layouts[0];
      const details = now ? await api<LayoutDetails>(`layouts/${encodeURIComponent(now.id)}`) : null;
      setRows(layouts);
      setOpen(details);
      setLocked(false);
    } catch (e) {
      problem(e);
    }
  }, [id, problem]);

  const waiting = !!open?.jobs.some((j) => j.status === "queued" || j.status === "running");
  useEffect(() => void load(), [load]);
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => void load(), 5000);
    return () => clearInterval(timer);
  }, [waiting, load]);

  /** Make a change, say so, and show the result. */
  const act = async (path: string, said: string) => {
    try {
      await api(path, {});
      if (said) toast(said);
      await load();
    } catch (e) {
      problem(e);
    }
  };
  const what = (v: Pick<JobView, "kind" | "room" | "state">) =>
    t(`kind.${v.kind}`, { room: (v.room && open?.plan.rooms[v.room]?.name) || "" });

  return (
    <main className="admin wrap">
      <Link href="/portfolio" className="sm">
        {t("back")}
      </Link>
      <div className="ph">
        <div>
          <h1>{t("h1")}</h1>
          <p>{t("lede")}</p>
        </div>
      </div>
      {locked && (
        <div className="card">
          <div className="bd">
            <p>{t("locked")}</p>
            {demo && (
              <button
                type="button"
                className="btn pri"
                onClick={() => void api("demo/session", { role: "admin" }).then(load).catch(problem)}
              >
                {t("enter")}
              </button>
            )}
          </div>
        </div>
      )}
      {!locked && rows && (
        <>
          <div className="seg" role="group" aria-label={t("layouts")}>
            {rows.map((l) => (
              <button
                key={l.id}
                type="button"
                className={l.id === open?.id ? "on" : undefined}
                aria-pressed={l.id === open?.id}
                onClick={() => setId(l.id)}
              >
                {l.name}
              </button>
            ))}
          </div>
          {open && (
            <>
              <section className="card">
                <div className="hd">
                  <h2>{t("images")}</h2>
                  <button
                    type="button"
                    className="btn sm"
                    onClick={() => void act(`layouts/${encodeURIComponent(open.id)}/renders`, t("queued"))}
                  >
                    {open.jobs.length ? t("again") : t("start")}
                  </button>
                </div>
                <div className="bd">
                  {open.renders.length ? (
                    <div className="rgrid">
                      {open.renders.map((r) => (
                        <figure key={r.id}>
                          {/* eslint-disable-next-line @next/next/no-img-element -- private image behind a signed link */}
                          <img
                            src={r.url}
                            alt={`${what(r)}, ${t(`state.${r.state}`)}`}
                            data-kind={r.kind}
                            loading="lazy"
                          />
                          <figcaption className="sm">
                            {what(r)}{" "}
                            <span className="muted">{t("render", { state: t(`state.${r.state}`) })}</span>
                          </figcaption>
                        </figure>
                      ))}
                    </div>
                  ) : (
                    <p className="muted">{t("none")}</p>
                  )}
                </div>
              </section>
              {open.jobs.length > 0 && (
                <section className="card">
                  <div className="hd">
                    <h2>{t("queue")}</h2>
                    <span className="sm muted" role="status">
                      {t("progress", {
                        done: open.jobs.filter((j) => j.status === "done").length,
                        of: open.jobs.length,
                      })}
                    </span>
                  </div>
                  <ul className="jobs">
                    {open.jobs.map((j) => (
                      <li key={j.id}>
                        <span>
                          {what(j)} <span className="muted">{t(`state.${j.state}`)}</span>
                          {j.error && <span className="sm err">{j.error}</span>}
                        </span>
                        <span className={`tag ${TAG[j.status]}`}>{t(`status.${j.status}`)}</span>
                        {j.status === "failed" && (
                          <button
                            type="button"
                            className="btn sm"
                            onClick={() => void act(`render-jobs/${j.id}/retry`, "")}
                          >
                            {t("retry")}
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              <p className="sample">{t("sample")}</p>
            </>
          )}
        </>
      )}
    </main>
  );
}

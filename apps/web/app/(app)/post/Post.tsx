"use client";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useRole } from "@/components/app/role";
import { useToast } from "@/components/ui/Toast";
import { floorFlats, towerFlats, type Flat } from "@/lib/demo/flats";
import { STAGES } from "@/lib/demo/seed";
import type { Action } from "@/lib/demo/state";
import { clock, useDemo } from "@/lib/demo/store";
import { TODAY, WEEK } from "@/lib/demo/timeline";

type Target = "flat" | "floor" | "common";
type PostAction = Extract<Action, { type: "post" }>;

/** Who a post reaches: the demo flat, everyone on its floor, or everyone in the tower. */
const reach = (to: Target): Flat[] =>
  to === "flat"
    ? floorFlats("B", 12).filter((f) => f.no === "1204")
    : to === "floor"
      ? floorFlats("B", 12)
      : towerFlats("B");

/** Post from phone (mockup V.post): the site engineer's weekly update, made for a phone on site. */
export function Post() {
  const t = useTranslations("app.post");
  const tApp = useTranslations("app");
  const role = useRole();
  const toast = useToast();
  const { dispatch } = useDemo();
  const [time, setTime] = useState("");
  const [to, setTo] = useState<Target>("flat");
  const [pct, setPct] = useState(35);
  const [photos, setPhotos] = useState<string[]>([]);
  const [offline, setOffline] = useState(false);
  const [offsite, setOffsite] = useState(false);
  const [queue, setQueue] = useState<{ a: PostAction; to: Target }[]>([]);
  const [last, setLast] = useState<Target | null>(null);
  const stage = useRef<HTMLSelectElement>(null);
  const note = useRef<HTMLTextAreaElement>(null);

  // The phone's clock (after mount, so the server's render never disagrees with the browser's).
  useEffect(() => {
    setTime(clock());
    const id = setInterval(() => setTime(clock()), 15_000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => () => photos.forEach((u) => URL.revokeObjectURL(u)), [photos]);

  const send = (items: { a: PostAction; to: Target }[]) => {
    for (const { a } of items) dispatch(a);
    setLast(items.at(-1)!.to);
  };
  const go = () => {
    const a: PostAction = {
      type: "post",
      stage: stage.current!.value,
      pct,
      text: note.current!.value,
      photos: photos.length,
      time: clock(),
      stamp: offsite ? "off-site" : "matched",
    };
    if (offline) {
      setQueue((q) => [...q, { a, to }]);
      toast(t("toastQueued"));
      return;
    }
    send([{ a, to }]);
    setPhotos([]);
    toast(t(to === "flat" ? "toastOne" : "toastMany"));
  };
  const signal = (off: boolean) => {
    setOffline(off);
    if (!off && queue.length) {
      send(queue);
      toast(t("toastBack", { n: queue.length }));
      setQueue([]);
    }
  };

  const sent = last ? reach(last) : [];
  return (
    <>
      <div className="ph">
        <div>
          <h1>{t("h1")}</h1>
          <p>{t("lede")}</p>
        </div>
      </div>
      <div className="phonewrap">
        <div className="phone">
          <div className="pbar2">
            <span>{time}</span>
            <span>{offline ? t("noSignal") : t("signal")}</span>
          </div>
          {role === "builder" && (
            <div className="pscr">
              <h3>{t("h3", { week: WEEK })}</h3>
              <label className="f">
                {t("to")}
                <select className="in" value={to} onChange={(e) => setTo(e.target.value as Target)}>
                  <option value="flat">{t("toFlat")}</option>
                  <option value="floor">{t("toFloor")}</option>
                  <option value="common">{t("toCommon")}</option>
                </select>
              </label>
              <label className="f">
                {t("stage")}
                <select
                  className="in"
                  ref={stage}
                  defaultValue={STAGES.find((s) => s.state === "current")?.name}
                >
                  {STAGES.map((s) => (
                    <option key={s.name}>{s.name}</option>
                  ))}
                </select>
              </label>
              <label className="f">
                <span>{t.rich("progress", { pct, n: (c) => <span className="num">{c}</span> })}</span>
                <input type="range" min={0} max={100} value={pct} onChange={(e) => setPct(+e.target.value)} />
              </label>
              <label className="camb">
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 20 20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M3 6h3l1.5-2h5L14 6h3v11H3Z" />
                  <circle cx="10" cy="11" r="3" />
                </svg>
                <span>{t("photos")}</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  multiple
                  onChange={(e) => {
                    const add = [...(e.target.files ?? [])].slice(0, 8).map((f) => URL.createObjectURL(f));
                    setPhotos((p) => [...p, ...add].slice(-8));
                    e.target.value = "";
                  }}
                />
              </label>
              <div className="thumbs2">
                {photos.map((u, i) => (
                  // eslint-disable-next-line @next/next/no-img-element -- local previews of picked files
                  <img key={u} src={u} alt={t("photoAlt", { n: i + 1 })} />
                ))}
              </div>
              <div className={offsite ? "stamp bad" : "stamp"} role="status">
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 20 20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  {offsite ? <path d="M10 6v5M10 14v.01M10 2l8 15H2Z" /> : <path d="m4 10 4 4 8-8" />}
                </svg>
                <div>
                  <b>{offsite ? t("notVerified") : photos.length ? t("stamped") : t("willStamp")}</b>
                  <span>
                    {t(offsite ? "noMatch" : "matches", { day: TODAY, time })}{" "}
                    {/* Demo: try a photo taken away from the site (a real phone reads the photo's location). */}
                    <button
                      type="button"
                      className="lnk"
                      aria-pressed={offsite}
                      onClick={() => setOffsite((o) => !o)}
                    >
                      {t(offsite ? "onsiteTry" : "offsiteTry")}
                    </button>
                  </span>
                </div>
              </div>
              <label className="f">
                {t("note")}
                <textarea
                  className="in"
                  ref={note}
                  placeholder={t("notePlaceholder")}
                  defaultValue={t("noteDefault")}
                />
              </label>
              <label className="row sm">
                <input
                  type="checkbox"
                  checked={offline}
                  onChange={(e) => signal(e.target.checked)}
                  style={{ width: 18, height: 18 }}
                />
                {t("offline")}
              </label>
              <button className="btn pri" type="button" style={{ width: "100%" }} onClick={go}>
                {offline ? t("save") : t("post")}
              </button>
              {queue.length > 0 && (
                <p className="sm muted" role="status">
                  {t("queued", { n: queue.length })} {offline && t("queuedWait")}
                </p>
              )}
            </div>
          )}
        </div>
        <div style={{ display: "grid", gap: 24 }}>
          <div className="card">
            <div className="hd">
              <h4>{t("gets")}</h4>
            </div>
            <div className="bd" style={{ display: "grid", gap: 10 }}>
              <p className="sm ink2">{t("gets1")}</p>
              <p className="sm ink2">{t("gets2")}</p>
            </div>
          </div>
          {last && (
            <div className="card" id="reach">
              <div className="hd">
                <h4>{t("sent", { n: sent.filter((f) => f.sold).length })}</h4>
              </div>
              {last === "common" ? (
                <p className="bd sm ink2">{t("sentCommon", { n: sent.filter((f) => f.sold).length })}</p>
              ) : (
                <ul className="bd" style={{ display: "grid", gap: 8, listStyle: "none", margin: 0 }}>
                  {sent.map((f) => (
                    <li className="spread sm" key={f.id}>
                      <span>{t("sentFlat", { no: f.no })}</span>
                      <span className={f.sold ? undefined : "muted"}>{f.sold ? f.buyer : t("unsold")}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>
      <p className="sample">{tApp("sample")}</p>
    </>
  );
}

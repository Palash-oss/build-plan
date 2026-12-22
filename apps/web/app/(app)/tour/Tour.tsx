"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { PlanInset } from "@/components/app/PlanInset";
import { WEEK } from "@/lib/demo/timeline";
import { panoOf, roomArea, roomName, SAMPLE_FLAT, type FlatRoomKey } from "@/lib/plans/flat";
import type { TourCtl, TourState } from "@/lib/three/tour";

const still = (k: FlatRoomKey, s: TourState) => `/img/pano_${k}_${s}.webp`;

/** Virtual tour (mockup V.tour and mountTour): 360° rooms, Finished / On site, room buttons, plan. */
export function Tour({ initial }: { initial: FlatRoomKey }) {
  const t = useTranslations("app.tour");
  const [room, setRoom] = useState(initial);
  const [ts, setTs] = useState<TourState>("finished");
  const [yaw, setYaw] = useState(0);
  const [gl, setGl] = useState<"loading" | "on" | "off">("loading");
  const box = useRef<HTMLDivElement>(null);
  const ctl = useRef<TourCtl | null>(null);
  const hasToday = panoOf(room)!.today;
  // A room without an on-site view shows the finished one (the tour does the same).
  const shown: TourState = hasToday ? ts : "finished";

  useEffect(() => {
    let dead = false;
    import("@/lib/three/tour").then(({ mount }) => {
      if (dead || !box.current) return;
      ctl.current = mount(box.current, {
        room: initial,
        state: "finished",
        labels: { canvas: t("canvas"), go: (name) => t("go", { room: name }) },
        onRoom: (k) => {
          setRoom(k);
          // The tour drops to Finished in a room with no on-site view; the switch follows.
          if (!panoOf(k)!.today) setTs("finished");
        },
        onYaw: setYaw,
      });
      setGl(ctl.current ? "on" : "off");
    });
    return () => {
      dead = true;
      ctl.current?.dispose();
      ctl.current = null;
    };
    // Mounted once; room changes go through ctl.go.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Once the visitor changes room, keep the address in step so it can be shared or reloaded.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    history.replaceState(history.state, "", `/tour?room=${room}`);
  }, [room]);

  const go = (k: FlatRoomKey) => {
    if (ctl.current) return ctl.current.go(k);
    setRoom(k);
    if (!panoOf(k)!.today) setTs("finished");
  };
  const pick = (s: TourState) => {
    setTs(s);
    ctl.current?.state(s);
  };

  return (
    <>
      <div className="ph">
        <div>
          <h1>{t("h1")}</h1>
          <p>{t("lede")}</p>
        </div>
        <Link className="btn" href="/newproj?walk=1">
          {t("walk")}
        </Link>
      </div>
      <div className="tour" id="tour" ref={box} data-room={room} data-state={shown} data-gl={gl}>
        {gl === "loading" && <div className="tnote">{t("loading")}</div>}
        {gl === "off" && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- the still render stands in for the 360° view */}
            <img className="tstill" src={still(room, shown)} alt={t("stillAlt", { room: roomName(room) })} />
            <div className="tnote low">{t("noWebGL")}</div>
          </>
        )}
        <div className="tbar">
          <div className="troom">
            <b>{roomName(room)}</b>
            <span className="num">{t("area", { area: roomArea(room) })}</span>
          </div>
          <div className="seg" role="group" aria-label={t("show")}>
            <button
              type="button"
              className={shown === "finished" ? "on" : undefined}
              onClick={() => pick("finished")}
            >
              {t("finished")}
            </button>
            <button
              type="button"
              className={shown === "today" ? "on" : undefined}
              disabled={!hasToday}
              title={hasToday ? undefined : t("noToday")}
              onClick={() => pick("today")}
            >
              {t("today", { week: WEEK })}
            </button>
          </div>
        </div>
        {/* Section 8: an on-site view is labelled with the week and as a render; rooms without one say so. */}
        <span className="rlab">
          {hasToday ? (shown === "today" ? t("rlab", { week: WEEK }) : null) : t("noToday")}
        </span>
        <div className="thumbs" role="group" aria-label={t("rooms")}>
          {SAMPLE_FLAT.tour.map((k) => (
            <button
              key={k}
              type="button"
              className={k === room ? "on" : undefined}
              aria-pressed={k === room}
              onClick={() => go(k)}
            >
              {roomName(k)}
            </button>
          ))}
        </div>
        <div className="mapw">
          <PlanInset cur={room} yaw={yaw} onGo={go} />
        </div>
      </div>
      <p className="sample">{t("sample")}</p>
    </>
  );
}

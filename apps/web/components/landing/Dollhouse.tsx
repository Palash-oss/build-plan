"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Seg } from "@/components/ui/Seg";
import { SAMPLE_FLAT, hasTour, roomArea, roomName, type FlatRoomKey } from "@/lib/plans/flat";
import { SAMPLE } from "@/lib/sample";

type State = "finished" | "today";

/** Rooms with chips on phones, where the pins are too small to tap. */
const LANDING_CHIPS: FlatRoomKey[] = ["living", "kitchen", "master", "bed2"];

export const tourHref = (k: FlatRoomKey) => `/tour?room=${k}`;

/**
 * Cutaway render of the sample flat with room pins. Pins of rooms with a 360° view open the tour.
 * The on-site render is labelled with the week and as a render (never passed off as a photo).
 * `app`: the Overview's version (mockup dollCard): pins and chips for rooms with a 360° view only.
 */
export function Dollhouse({ variant = "landing" }: { variant?: "landing" | "app" }) {
  const t = useTranslations("landing");
  const tc = useTranslations(variant === "app" ? "app.doll" : "landing.tour");
  const app = variant === "app";
  const pins = app ? SAMPLE_FLAT.pins.filter(([k]) => hasTour(k)) : SAMPLE_FLAT.pins;
  const chips = app ? SAMPLE_FLAT.tour : LANDING_CHIPS;
  const router = useRouter();
  const [state, setState] = useState<State>("finished");
  return (
    <div className="doll" id={app ? "doll" : "ldoll"}>
      <div className="dimg">
        {/* eslint-disable-next-line @next/next/no-img-element -- pre-sized webp render */}
        <img
          src={`/img/doll_${state}.webp`}
          alt={state === "finished" ? tc("altFinished") : tc("altToday", { week: SAMPLE.week })}
          data-dimg
        />
        {state === "today" && <span className="rlab">{t("onSite", { week: SAMPLE.week })}</span>}
      </div>
      <div className="dolltog">
        <Seg
          label={t("tour.show")}
          value={state}
          onChange={setState}
          options={[
            { value: "finished", label: tc("finished") },
            { value: "today", label: tc("today", { week: SAMPLE.week }) },
          ]}
        />
      </div>
      <div data-pins>
        {pins.map(([k, u, v]) => {
          const style = { left: `${u * 100}%`, top: `${v * 100}%` };
          const body = (
            <>
              {roomName(k)}
              <span>{t("tour.area", { area: roomArea(k) })}</span>
            </>
          );
          return hasTour(k) ? (
            <button
              key={k}
              type="button"
              className="pin"
              style={style}
              data-goroom={k}
              aria-label={t("tour.open", { room: roomName(k) })}
              onClick={() => router.push(tourHref(k))}
            >
              {body}
            </button>
          ) : (
            <span key={k} className="pin" style={{ ...style, cursor: "default" }}>
              {body}
            </span>
          );
        })}
      </div>
      <div className="dchips">
        {chips.map((k) => (
          <Link key={k} className="btn sm" href={tourHref(k)} data-goroom={k}>
            {roomName(k)}
          </Link>
        ))}
      </div>
    </div>
  );
}

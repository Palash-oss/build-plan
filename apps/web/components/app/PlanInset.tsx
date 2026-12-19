"use client";
import { useTranslations } from "next-intl";
import { panoOf, SAMPLE_FLAT, type FlatRoomKey } from "@/lib/plans/flat";

const S = 11;
const X = (x: number) => 4 + x * S;
const Y = (y: number) => 4 + (10 - y) * S;

/**
 * The plan in the corner of the tour (mockup LH.planSVG): every room, the 360° viewpoints, and a
 * wedge for where you're looking. Rooms and viewpoints with a 360° view are clickable; the room
 * buttons under the tour do the same from the keyboard. Accent colours replace the mockup's green.
 */
export function PlanInset({
  cur,
  yaw,
  onGo,
}: {
  cur: FlatRoomKey;
  yaw: number;
  onGo: (k: FlatRoomKey) => void;
}) {
  const t = useTranslations("app.tour");
  const p = panoOf(cur)!.pos;
  const cx = X(p[0]);
  const cy = Y(p[1]);
  const sp = 0.55;
  const r = 26;
  const go = (k: FlatRoomKey) => (panoOf(k) ? { onClick: () => onGo(k), style: { cursor: "pointer" } } : {});
  return (
    <svg
      viewBox={`0 0 ${14 * S + 8} ${11.6 * S + 8}`}
      role="img"
      aria-label={t("planLabel", { room: SAMPLE_FLAT.rooms[cur].name })}
    >
      {(Object.entries(SAMPLE_FLAT.rooms) as [FlatRoomKey, (typeof SAMPLE_FLAT.rooms)[FlatRoomKey]][]).map(
        ([k, rm]) => (
          <rect
            key={k}
            x={X(rm.x0)}
            y={Y(rm.y1)}
            width={(rm.x1 - rm.x0) * S}
            height={(rm.y1 - rm.y0) * S}
            fill={k === cur ? "var(--acc-soft)" : "#fff"}
            stroke="#111213"
            strokeWidth={k === "balcony" ? 0.8 : 1.6}
            {...go(k)}
          />
        ),
      )}
      {SAMPLE_FLAT.tour.map((k) => {
        const q = panoOf(k)!.pos;
        return (
          <circle
            key={k}
            cx={X(q[0])}
            cy={Y(q[1])}
            r={k === cur ? 3.4 : 2.4}
            fill={k === cur ? "var(--acc)" : "#9a9c9f"}
            {...go(k)}
          />
        );
      })}
      <path
        d={`M${cx} ${cy} L${cx + Math.cos(yaw - sp) * r} ${cy + Math.sin(yaw - sp) * r} A${r} ${r} 0 0 1 ${cx + Math.cos(yaw + sp) * r} ${cy + Math.sin(yaw + sp) * r} Z`}
        fill="var(--acc)"
        fillOpacity={0.22}
      />
    </svg>
  );
}

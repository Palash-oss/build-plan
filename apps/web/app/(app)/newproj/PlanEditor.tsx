"use client";
import { useRef, useState, type PointerEvent } from "react";
import { useTranslations } from "next-intl";
import { moveRoom, rectOf, resizeRoom, snap, type Corner, type EditAction, MIN } from "@/lib/plans/edit";
import { area, type Plan, type Room } from "@/lib/three/plan";

const K = 40; // drawing units per metre
const PAD = 20;
const MONO = "JetBrains Mono,monospace";
const trim = (v: number) => v.toFixed(1).replace(/\.0$/, "");

type Drag =
  | { mode: "move"; i: number; from: [number, number]; r0: Room }
  | { mode: "resize"; i: number; c: Corner; r0: Room }
  | { mode: "draw"; from: [number, number] };

/**
 * One floor of the plan, to scale on a half-metre grid. Drag empty space to draw a room, a room to
 * move it, a corner to resize it. The plan changes once, when the drag ends, so a drag is one Undo.
 */
export function PlanEditor({
  plan,
  dispatch,
  onDrawn,
}: {
  plan: Plan;
  dispatch: (a: EditAction) => void;
  onDrawn: () => void;
}) {
  const t = useTranslations("app.newproj");
  const [pw, pd] = plan.plot;
  const w = pw * K + PAD * 2;
  const h = pd * K + PAD * 2;
  const X = (x: number) => PAD + x * K;
  const Y = (y: number) => PAD + (pd - y) * K;
  const drag = useRef<Drag | null>(null);
  const [live, setLive] = useState<Room | null>(null);
  const [ghost, setGhost] = useState<Omit<Room, "n"> | null>(null);
  const rooms = plan.floors[plan.f]!.map((r, i) => (live && i === plan.sel ? live : r));
  const sel = plan.sel === null ? undefined : rooms[plan.sel];

  /** Pointer position in metres on the plan, on the grid. */
  const at = (e: PointerEvent<SVGSVGElement>): [number, number] => {
    const b = e.currentTarget.getBoundingClientRect();
    const sx = ((e.clientX - b.left) / b.width) * w;
    const sy = ((e.clientY - b.top) / b.height) * h;
    return [snap((sx - PAD) / K), snap(pd - (sy - PAD) / K)];
  };

  const down = (e: PointerEvent<SVGSVGElement>) => {
    if (e.button || drag.current) return;
    const el = e.target as Element;
    const corner = el.closest<SVGElement>("[data-h]")?.dataset.h as Corner | undefined;
    const ri = el.closest<SVGElement>("[data-ri]")?.dataset.ri;
    if (corner && sel) drag.current = { mode: "resize", i: plan.sel!, c: corner, r0: sel };
    else if (ri !== undefined) {
      drag.current = { mode: "move", i: +ri, from: at(e), r0: rooms[+ri]! };
      dispatch({ type: "select", i: +ri });
    } else drag.current = { mode: "draw", from: at(e) };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const result = (d: Exclude<Drag, { mode: "draw" }>, p: [number, number]) =>
    d.mode === "move"
      ? moveRoom(d.r0, p[0] - d.from[0], p[1] - d.from[1], plan.plot)
      : resizeRoom(d.r0, d.c, p, plan.plot);
  const move = (e: PointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (!d) return;
    if (d.mode === "draw") setGhost(rectOf(d.from, at(e), plan.plot));
    else setLive(result(d, at(e)));
  };
  const up = (e: PointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    setLive(null);
    setGhost(null);
    if (e.type === "pointercancel") return;
    if (d.mode !== "draw") return dispatch({ type: "place", i: d.i, r: result(d, at(e)) });
    const r = rectOf(d.from, at(e), plan.plot);
    if (r.x1 - r.x0 < MIN || r.y1 - r.y0 < MIN) return dispatch({ type: "select", i: null });
    dispatch({ type: "draw", r: { n: t("newRoom", { n: rooms.length + 1 }), ...r } });
    onDrawn();
  };

  const [x0, x1, y0, y1] = sel ? [X(sel.x0), X(sel.x1), Y(sel.y1), Y(sel.y0)] : [0, 0, 0, 0];
  const corners: [Corner, number, number][] = [
    ["nw", x0, y0],
    ["ne", x1, y0],
    ["sw", x0, y1],
    ["se", x1, y1],
  ];

  return (
    <svg
      id="ped"
      viewBox={`0 0 ${w} ${h}`}
      role="application"
      aria-label={t("editor")}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    >
      {Array.from({ length: pw + 1 }, (_, x) => (
        <line
          key={`x${x}`}
          x1={X(x)}
          y1={Y(0)}
          x2={X(x)}
          y2={Y(pd)}
          stroke="var(--line)"
          strokeWidth={x % 5 ? 0.6 : 1.2}
        />
      ))}
      {Array.from({ length: pd + 1 }, (_, y) => (
        <line
          key={`y${y}`}
          x1={X(0)}
          y1={Y(y)}
          x2={X(pw)}
          y2={Y(y)}
          stroke="var(--line)"
          strokeWidth={y % 5 ? 0.6 : 1.2}
        />
      ))}
      <rect
        x={X(0)}
        y={Y(pd)}
        width={pw * K}
        height={pd * K}
        fill="none"
        stroke="var(--line2)"
        strokeDasharray="6 5"
      />
      {rooms.map((r, i) => {
        const on = i === plan.sel;
        const cx = X((r.x0 + r.x1) / 2);
        const cy = Y((r.y0 + r.y1) / 2);
        return (
          <g key={i} data-ri={i} style={{ cursor: "move" }}>
            <rect
              x={X(r.x0)}
              y={Y(r.y1)}
              width={(r.x1 - r.x0) * K}
              height={(r.y1 - r.y0) * K}
              fill={on ? "var(--acc-soft)" : "var(--panel)"}
              stroke={on ? "var(--acc)" : "var(--ink)"}
              strokeWidth={on ? 3 : 2}
            />
            <text
              x={cx}
              y={cy - 2}
              textAnchor="middle"
              fontSize="13"
              fill="var(--ink)"
              fontFamily="Manrope,sans-serif"
              fontWeight="600"
            >
              {r.n}
            </text>
            <text x={cx} y={cy + 14} textAnchor="middle" fontSize="11" fill="var(--muted)" fontFamily={MONO}>
              {t("m2", { a: area(r).toFixed(1) })}
            </text>
          </g>
        );
      })}
      {sel && (
        <>
          <g className="dims" pointerEvents="none">
            <line x1={x0} y1={y0 - 12} x2={x1} y2={y0 - 12} stroke="var(--acc)" strokeWidth="1.2" />
            <line x1={x0} y1={y0 - 17} x2={x0} y2={y0 - 7} stroke="var(--acc)" />
            <line x1={x1} y1={y0 - 17} x2={x1} y2={y0 - 7} stroke="var(--acc)" />
            <Dim x={(x0 + x1) / 2} y={y0 - 12.5} label={t("m", { v: trim(sel.x1 - sel.x0) })} />
            <line x1={x1 + 12} y1={y0} x2={x1 + 12} y2={y1} stroke="var(--acc)" strokeWidth="1.2" />
            <Dim x={x1 + 28} y={(y0 + y1) / 2} label={t("m", { v: trim(sel.y1 - sel.y0) })} />
          </g>
          {corners.map(([c, x, y]) => (
            <rect
              key={c}
              className="hdl"
              data-h={c}
              x={x - 7}
              y={y - 7}
              width="14"
              height="14"
              rx="4"
              fill="#fff"
              stroke="var(--acc)"
              strokeWidth="2.5"
              style={{ cursor: `${c === "nw" || c === "se" ? "nwse" : "nesw"}-resize` }}
            />
          ))}
        </>
      )}
      {ghost && (
        <g id="ghost" pointerEvents="none">
          <rect
            x={X(ghost.x0)}
            y={Y(ghost.y1)}
            width={(ghost.x1 - ghost.x0) * K}
            height={(ghost.y1 - ghost.y0) * K}
            fill="var(--acc-soft)"
            stroke="var(--acc)"
            strokeWidth="2"
            strokeDasharray="6 4"
            rx="2"
          />
          <text
            x={X((ghost.x0 + ghost.x1) / 2)}
            y={Y((ghost.y0 + ghost.y1) / 2) + 4}
            textAnchor="middle"
            fontSize="12"
            fill="var(--acc-ink)"
            fontFamily={MONO}
          >
            {t("by", { w: ghost.x1 - ghost.x0, d: ghost.y1 - ghost.y0 })}
          </text>
        </g>
      )}
      <text x={X(pw / 2)} y={h - 4} textAnchor="middle" fontSize="11" fill="var(--muted)" fontFamily={MONO}>
        {t("m", { v: pw })}
      </text>
    </svg>
  );
}

/** A blue pill with a length, centred on a point. */
function Dim({ x, y, label }: { x: number; y: number; label: string }) {
  return (
    <>
      <rect x={x - 24} y={y - 8.5} width="48" height="17" rx="8.5" fill="var(--acc)" />
      <text x={x} y={y + 3.5} textAnchor="middle" fontSize="11" fill="#fff" fontFamily={MONO}>
        {label}
      </text>
    </>
  );
}

"use client";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useToast } from "@/components/ui/Toast";
import { SPECS } from "@/lib/demo/seed";
import { useDemo, useProblem } from "@/lib/demo/store";
import { hasTour, roomName, type FlatRoomKey } from "@/lib/plans/flat";

/** Specifications (mockup V.specs): what goes into each room, with a change request per room. */
export function Specs() {
  const t = useTranslations("app.specs");
  const tApp = useTranslations("app");
  const toast = useToast();
  const { send } = useDemo();
  const problem = useProblem();
  const ask = async (room: FlatRoomKey) => {
    const no = await send({ type: "change", room });
    toast(no ? problem(no) : t("toast", { room: roomName(room).toLowerCase() }));
  };
  return (
    <>
      <div className="ph">
        <div>
          <h1>{t("h1")}</h1>
          <p>{t("lede")}</p>
        </div>
      </div>
      <div className="grid sgrid">
        {(Object.entries(SPECS.rooms) as [FlatRoomKey, [string, string][]][]).map(([k, rows]) => (
          <div className="card" key={k}>
            <div className="hd">
              <h4>{roomName(k)}</h4>
              {hasTour(k) && (
                <Link className="sm" href={`/tour?room=${k}`}>
                  {t("see3d")}
                </Link>
              )}
            </div>
            <table className="spec">
              <tbody>
                {rows.map(([a, b]) => (
                  <tr key={a}>
                    <td>{a}</td>
                    <td>{b}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="bd" style={{ borderTop: "1px solid var(--line)" }}>
              <button className="btn sm" type="button" onClick={() => void ask(k)}>
                {t("ask")}
              </button>
            </div>
          </div>
        ))}
      </div>
      <p className="sample">{tApp("sample")}</p>
    </>
  );
}

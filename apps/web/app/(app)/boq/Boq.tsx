"use client";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useRole } from "@/components/app/role";
import { useToast } from "@/components/ui/Toast";
import { clock, useDemo } from "@/lib/demo/store";
import { inr } from "@/lib/money";
import { boq, boqCsv, boqTotal } from "@/lib/studio/boq";

/** Material list (mockup V.boq): what the current studio design needs, with quantities, rates and a total. */
export function Boq() {
  const t = useTranslations("app.boq");
  const role = useRole();
  const toast = useToast();
  const { state, dispatch } = useDemo();
  const rows = boq(state.studio.draft);
  const total = boqTotal(rows);

  const download = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([boqCsv(rows)], { type: "text/csv;charset=utf-8" }));
    a.download = "flat-1204-material-list.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 0);
    toast(t("toastCsv"));
  };
  const share = () => {
    dispatch({ type: "boqShare", role, items: rows.length, time: clock() });
    toast(t("toastShare"));
  };

  return (
    <>
      <div className="ph">
        <div>
          <h1>{t("h1")}</h1>
          <p>{t("lede")}</p>
        </div>
        <div className="row">
          <Link className="btn" href="/studio">
            {t("change")}
          </Link>
          <button className="btn" type="button" onClick={download}>
            {t("csv")}
          </button>
          <button className="btn pri" type="button" onClick={share}>
            {t(role === "owner" ? "sendSite" : "sendContractor")}
          </button>
        </div>
      </div>
      <div className="card">
        <div className="scroll">
          <table className="stk">
            <thead>
              <tr>
                <th>{t("item")}</th>
                <th>{t("spec")}</th>
                <th className="r">{t("qty")}</th>
                <th className="r">{t("rate")}</th>
                <th className="r">{t("amount")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((x, i) => (
                <tr key={`${x.item}-${i}`}>
                  <td>{x.item}</td>
                  <td className="muted">{x.spec}</td>
                  <td className="r num">{t("q", { q: x.q, u: x.u })}</td>
                  <td className="r num">{inr(x.rate)}</td>
                  <td className="r num">{inr(x.amt)}</td>
                </tr>
              ))}
              <tr className="tot">
                <td>
                  <b>{t("total")}</b>
                </td>
                <td />
                <td />
                <td />
                <td className="r num">
                  <b>{inr(total)}</b>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      <p className="sample">{t("sample")}</p>
    </>
  );
}

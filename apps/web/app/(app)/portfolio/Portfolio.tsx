"use client";
import Link from "next/link";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import {
  kpis,
  lit,
  OWN_FLAT,
  portfolio,
  recipients,
  TOWERS,
  type Highlight,
  type NoticeTo,
  type Tower,
} from "@/lib/demo/flats";
import { openDecisions } from "@/lib/demo/state";
import { clock, useDemo } from "@/lib/demo/store";

const HIGHLIGHTS: Highlight[] = ["sold", "dec", "pay", "sn"];

/** All flats (mockup V.portfolio): every flat by tower and floor, highlights, a panel per flat, notices. */
export function Portfolio() {
  const t = useTranslations("app.portfolio");
  const tApp = useTranslations("app");
  const toast = useToast();
  const { state } = useDemo();
  const [tower, setTower] = useState<Tower>("B");
  const [hl, setHl] = useState<Highlight>("sold");
  const [sel, setSel] = useState(OWN_FLAT);
  const [notice, setNotice] = useState(false);
  const flats = portfolio({
    decisions: openDecisions(state).length,
    snags: state.snags.filter((x) => x.st !== "closed").length,
  });
  const k = kpis(flats);
  const f = flats.find((x) => x.id === sel)!;
  const floors = Array.from({ length: TOWERS[tower] }, (_, i) => TOWERS[tower] - i);

  return (
    <>
      <div className="ph">
        <div>
          <h1>{t("h1")}</h1>
          <p>{t("lede", { n: k.flats })}</p>
        </div>
        <button className="btn pri" type="button" onClick={() => setNotice(true)}>
          {t("notice")}
        </button>
      </div>
      <div className="kv">
        <div>
          <small>{t("kSold")}</small>
          <b className="num">{k.sold}</b>
          <div className="sm muted">{t("kOf", { n: k.flats })}</div>
        </div>
        <div>
          <small>{t("kDec")}</small>
          <b className="num">{k.decisions}</b>
          <div className="sm muted">{t("kIn", { n: k.decisionFlats })}</div>
        </div>
        <div>
          <small>{t("kPay")}</small>
          <b className="num">{k.overdue}</b>
          <div className="sm muted">{t("kFlats")}</div>
        </div>
        <div>
          <small>{t("kSnags")}</small>
          <b className="num">{k.snags}</b>
        </div>
      </div>
      <div className="grid">
        <div className="card">
          <div className="hd">
            <div className="seg" role="group" aria-label={t("tower")}>
              {(Object.keys(TOWERS) as Tower[]).map((x) => (
                <button
                  key={x}
                  type="button"
                  className={tower === x ? "on" : undefined}
                  aria-pressed={tower === x}
                  onClick={() => setTower(x)}
                >
                  {t("towerN", { t: x })}
                </button>
              ))}
            </div>
            <div className="seg" role="group" aria-label={t("highlight")}>
              {HIGHLIGHTS.map((h) => (
                <button
                  key={h}
                  type="button"
                  className={hl === h ? "on" : undefined}
                  aria-pressed={hl === h}
                  onClick={() => setHl(h)}
                >
                  {t(`hl.${h}`)}
                </button>
              ))}
            </div>
          </div>
          <div className="bd">
            <div className="heat" role="group" aria-label={t("gridLabel", { t: tower })}>
              {floors.map((fl) => (
                <div className="hr" key={fl}>
                  <span className="hf num">{fl}</span>
                  {flats
                    .filter((x) => x.tower === tower && x.floor === fl)
                    .map((x) => (
                      <button
                        key={x.id}
                        type="button"
                        className={["hc", lit(x, hl) && "on", !x.sold && "unsold", x.id === sel && "sel"]
                          .filter(Boolean)
                          .join(" ")}
                        aria-label={t(x.sold ? "flatLabel" : "flatUnsold", { id: x.id })}
                        aria-pressed={x.id === sel}
                        data-lit={lit(x, hl) ? "" : undefined}
                        onClick={() => setSel(x.id)}
                      >
                        {x.no}
                      </button>
                    ))}
                </div>
              ))}
            </div>
            <p className="sm muted" style={{ marginTop: 10 }}>
              {t(`key.${hl}`)}
            </p>
          </div>
        </div>
        <div className="card" id="flatPanel">
          <div className="hd">
            <h4>{t("flat", { id: f.id.replace("-", " ") })}</h4>
            {f.sold ? (
              <span className="tag ok">{t("sold")}</span>
            ) : (
              <span className="tag">{t("unsold")}</span>
            )}
          </div>
          <div className="bd" style={{ display: "grid", gap: 10 }}>
            {f.sold ? (
              <>
                <div className="spread sm">
                  <span className="muted">{t("buyer")}</span>
                  <span>{f.buyer}</span>
                </div>
                <div className="spread sm">
                  <span className="muted">{t("kDec")}</span>
                  <span className="num">{f.dec}</span>
                </div>
                <div className="spread sm">
                  <span className="muted">{t("payment")}</span>
                  <span>{f.pay ? <span className="tag warn">{t("overdue")}</span> : t("onTime")}</span>
                </div>
                <div className="spread sm">
                  <span className="muted">{t("kSnags")}</span>
                  <span className="num">{f.sn}</span>
                </div>
                {f.id === OWN_FLAT ? (
                  <Link className="btn pri sm" href="/site-week">
                    {t("open", { no: f.no })}
                  </Link>
                ) : (
                  <>
                    <button
                      className="btn sm"
                      type="button"
                      onClick={() => toast(t("toastRemind", { id: f.id }))}
                    >
                      {t("remind", { name: f.buyer })}
                    </button>
                    <p className="sample">{t("onlyDemo")}</p>
                  </>
                )}
              </>
            ) : (
              <p className="sm muted">{t("noBuyer")}</p>
            )}
          </div>
        </div>
      </div>
      {notice && <Notice tower={tower} onClose={() => setNotice(false)} flats={flats} />}
      <p className="sample">{tApp("sample")}</p>
    </>
  );
}

function Notice({
  tower,
  flats,
  onClose,
}: {
  tower: Tower;
  flats: ReturnType<typeof portfolio>;
  onClose: () => void;
}) {
  const t = useTranslations("app.portfolio");
  const toast = useToast();
  const { dispatch } = useDemo();
  const [to, setTo] = useState<NoticeTo>("tower");
  const [text, setText] = useState(t("noticeDefault"));
  const send = () => {
    const r = recipients(flats, to, tower);
    dispatch({ type: "notice", text, reachesOwner: r.some((x) => x.id === OWN_FLAT), time: clock() });
    onClose();
    toast(t("toastSent", { n: r.length }));
  };
  return (
    <Modal label={t("notice")} onClose={onClose}>
      <h3>{t("notice")}</h3>
      <label className="f">
        {t("to")}
        <select className="in" value={to} onChange={(e) => setTo(e.target.value as NoticeTo)}>
          <option value="tower">{t("toTower", { t: tower })}</option>
          <option value="dec">{t("toDec")}</option>
          <option value="pay">{t("toPay")}</option>
          <option value="all">{t("toAll")}</option>
        </select>
      </label>
      <p className="sm muted" role="status">
        {t("count", { n: recipients(flats, to, tower).length })}
      </p>
      <label className="f">
        {t("message")}
        <textarea className="in" value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      <div className="row" style={{ justifyContent: "flex-end" }}>
        <button className="btn" type="button" onClick={onClose}>
          {t("cancel")}
        </button>
        <button className="btn pri" type="button" onClick={send} disabled={!text.trim()}>
          {t("send")}
        </button>
      </div>
    </Modal>
  );
}

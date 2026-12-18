import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { Tag } from "@/components/ui/Tag";
import { Wipe } from "@/components/ui/Wipe";
import { Dollhouse } from "@/components/landing/Dollhouse";
import { APP } from "@/config/app";
import { SAMPLE } from "@/lib/sample";

/** A landing section: heading on the left, lede on the right, then the body. */
function Lsec({ id, h2, lede, children }: { id: string; h2: string; lede: string; children: ReactNode }) {
  return (
    <section className="lsec" id={id}>
      <div className="lw">
        <div className="lhead" data-rv>
          <div>
            <h2>{h2}</h2>
          </div>
          <p>{lede}</p>
        </div>
        {children}
      </div>
    </section>
  );
}

function Feat({ items }: { items: { h3: string; body: string; extra?: ReactNode }[] }) {
  return (
    <>
      {items.map((f) => (
        <div key={f.h3}>
          <h3>{f.h3}</h3>
          <p className="ink2">{f.body}</p>
          {f.extra}
        </div>
      ))}
    </>
  );
}

const Row = ({ a, b, muted, bClass }: { a: string; b: ReactNode; muted?: boolean; bClass?: string }) => (
  <div className="spread sm">
    <span className={muted ? "muted" : undefined}>{a}</span>
    {typeof b === "string" ? <span className={bClass}>{b}</span> : b}
  </div>
);

export async function Tour() {
  const t = await getTranslations("landing.tour");
  return (
    <Lsec id="tourl" h2={t("h2")} lede={t("lede")}>
      <Dollhouse />
    </Lsec>
  );
}

export async function Studio() {
  const t = await getTranslations("landing.studio");
  return (
    <Lsec id="studiol" h2={t("h2")} lede={t("lede")}>
      <Wipe
        initial={50}
        label={t("wipe")}
        style={{ aspectRatio: "16/10" }}
        after={{ src: "/img/studio_b.webp", alt: t("altB") }}
        before={{ src: "/img/studio_a.webp", alt: t("altA") }}
      />
      <div className="feat" data-rv style={{ marginTop: 28 }}>
        <Feat
          items={[
            { h3: t("f1"), body: t("f1b") },
            { h3: t("f2"), body: t("f2b") },
            { h3: t("f3"), body: t("f3b") },
          ]}
        />
      </div>
    </Lsec>
  );
}

export async function AnyBuilding() {
  const t = await getTranslations("landing.any");
  return (
    <Lsec id="anyl" h2={t("h2")} lede={t("lede")}>
      <div className="row">
        <ButtonLink variant="pri" href="/newproj">
          {t("cta")}
        </ButtonLink>
      </div>
    </Lsec>
  );
}

const bar = { height: 4, background: "var(--line)", borderRadius: 2 };
const fill = { width: "55%", height: "100%", background: "var(--acc)", borderRadius: 2 };

export async function Decide() {
  const t = await getTranslations("landing.decide");
  return (
    <Lsec id="decide" h2={t("h2")} lede={t("lede", { app: APP.name })}>
      <div className="feat" data-rv>
        <Feat
          items={[
            {
              h3: t("f1"),
              body: t("f1b"),
              extra: (
                <div className="mini">
                  <div className="spread">
                    <h4>{t("hob")}</h4>
                    <Tag tone="warn">{t("hobBy")}</Tag>
                  </div>
                  <Row muted a={t("now")} b={t("nowAmt")} bClass="num" />
                  <Row
                    muted
                    a={t("later")}
                    b={
                      <span className="num" style={{ color: "var(--neg)" }}>
                        {t("laterAmt")}
                      </span>
                    }
                  />
                </div>
              ),
            },
            {
              h3: t("f2"),
              body: t("f2b"),
              extra: (
                <div className="mini">
                  <Row a={t("block")} b={<Tag tone="ok">{t("paid")}</Tag>} />
                  <Row a={t("plaster")} b={<Tag>{t("next")}</Tag>} />
                  <div style={bar}>
                    <div style={fill} />
                  </div>
                </div>
              ),
            },
            {
              h3: t("f3"),
              body: t("f3b"),
              extra: (
                <div className="mini">
                  <Row a={t("s1")} b={t("s1w")} bClass="num muted" />
                  <Row muted a={t("s2")} b={t("s2w")} bClass="num muted" />
                  <Row muted a={t("s3")} b={t("s3w")} bClass="num muted" />
                </div>
              ),
            },
          ]}
        />
      </div>
    </Lsec>
  );
}

export async function Builders() {
  const t = await getTranslations("landing");
  const steps = [1, 2, 3] as const;
  return (
    <section className="lsec" id="builders">
      <div className="lw bld">
        <div className="dimg">
          {/* eslint-disable-next-line @next/next/no-img-element -- pre-sized webp render */}
          <img src="/img/doll_today.webp" alt={t("builders.alt", { week: SAMPLE.week })} loading="lazy" />
          <span className="rlab">{t("onSite", { week: SAMPLE.week })}</span>
        </div>
        <div>
          <h2>{t("builders.h2")}</h2>
          <p className="ink2" style={{ fontSize: 17, marginTop: 16 }}>
            {t("builders.lede")}
          </p>
          <ol className="steps">
            {steps.map((n) => (
              <li key={n}>
                <b>{t(`builders.n${n}`)}</b>
                <div>
                  <h4>{t(`builders.t${n}`)}</h4>
                  <p className="muted sm">{t(`builders.b${n}`)}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="row" style={{ marginTop: 28 }}>
            <ButtonLink variant="pri" href="/site-week">
              {t("builders.cta")}
            </ButtonLink>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Solid blue closing band. */
export async function Closing() {
  const t = await getTranslations("landing.cta");
  return (
    <section className="cta">
      <div className="lw">
        <h2 style={{ maxWidth: "14em" }}>{t("h2")}</h2>
        <div className="row">
          <ButtonLink variant="pri" magnetic href="/overview">
            {t("demo")}
          </ButtonLink>
          <ButtonLink variant="glass" magnetic href="/newproj">
            {t("draw")}
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}

export async function Footer() {
  const t = await getTranslations("landing.foot");
  return (
    <footer className="lfoot">
      <div className="lw spread">
        <span>{t("note", { app: APP.name })}</span>
        <Link href="/overview">{t("demo")}</Link>
      </div>
    </footer>
  );
}

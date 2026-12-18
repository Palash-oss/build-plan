import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Wipe } from "@/components/ui/Wipe";
import { SAMPLE } from "@/lib/sample";

/** Photoreal hero: drag between the site this week and the finished flat. */
export async function Hero() {
  const t = await getTranslations("landing.hero");
  return (
    <section className="hero" id="nowl" aria-label={t("label")}>
      <Wipe
        initial={38}
        label={t("wipe")}
        after={{ src: "/img/living_finished.webp", alt: t("altFinished") }}
        before={{ src: "/img/living_today.webp", alt: t("altToday", { week: SAMPLE.week }) }}
      />
      <div className="shade" />
      <span className="wlab l">{t("today", { week: SAMPLE.week })}</span>
      <span className="wlab r">{t("finished")}</span>
      <div className="copy">
        <div className="lw">
          <h1>{t("h1")}</h1>
          <div>
            <p>{t("lede")}</p>
            <div className="row">
              <Link className="btn onimg" href="/overview">
                {t("demo")}
              </Link>
              <a className="btn onimgo" href="#builders">
                {t("developers")}
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Wordmark } from "./Wordmark";

/** Site navigation over the hero. Items marked "o" hide on phones. */
export async function SiteNav() {
  const t = await getTranslations("landing.nav");
  return (
    <header className="lnav">
      <div className="lw">
        <Wordmark />
        <nav aria-label={t("label")}>
          <a className="o" href="#tourl">
            {t("tour")}
          </a>
          <a className="o" href="#studiol">
            {t("studio")}
          </a>
          <a className="o" href="#decide">
            {t("decisions")}
          </a>
          <a className="o" href="#builders">
            {t("developers")}
          </a>
          <Link href="/signin">{t("signIn")}</Link>
          <Link href="/overview">{t("demo")}</Link>
        </nav>
      </div>
    </header>
  );
}

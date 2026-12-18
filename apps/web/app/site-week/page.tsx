import { getTranslations } from "next-intl/server";
import { Placeholder } from "@/components/ui/Placeholder";

/** Replaced by the app shell in ticket 8. */
export default async function SiteWeek() {
  const t = await getTranslations("placeholder");
  return <Placeholder title={t("siteWeekTitle")} body={t("siteWeekBody")} back={t("back")} />;
}

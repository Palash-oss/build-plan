import { getTranslations } from "next-intl/server";
import { Placeholder } from "@/components/ui/Placeholder";

/** Replaced by the app shell in ticket 8. */
export default async function Overview() {
  const t = await getTranslations("placeholder");
  return <Placeholder title={t("demoTitle")} body={t("demoBody")} back={t("back")} />;
}

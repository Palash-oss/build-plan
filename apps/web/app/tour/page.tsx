import { getTranslations } from "next-intl/server";
import { Placeholder } from "@/components/ui/Placeholder";

/** Replaced by the app shell in ticket 8 and the virtual tour in Phase 2. */
export default async function Tour() {
  const t = await getTranslations("placeholder");
  return <Placeholder title={t("tourTitle")} body={t("tourBody")} back={t("back")} />;
}

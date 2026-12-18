import { getTranslations } from "next-intl/server";
import { Placeholder } from "@/components/ui/Placeholder";

/** Replaced by the app shell in ticket 8 and the plan editor in Phase 4c. */
export default async function NewProject() {
  const t = await getTranslations("placeholder");
  return <Placeholder title={t("newProjTitle")} body={t("newProjBody")} back={t("back")} />;
}

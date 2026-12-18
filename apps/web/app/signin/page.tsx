import { getTranslations } from "next-intl/server";
import { Placeholder } from "@/components/ui/Placeholder";

export default async function SignIn() {
  const t = await getTranslations("placeholder");
  return <Placeholder title={t("signInTitle")} body={t("signInBody")} back={t("back")} />;
}

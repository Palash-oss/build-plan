import { getTranslations } from "next-intl/server";
import { APP } from "@/config/app";

export default async function Home() {
  const t = await getTranslations("home");
  return (
    <main>
      <p data-testid="placeholder">{t("placeholder", { app: APP.name })}</p>
    </main>
  );
}

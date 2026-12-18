import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { isView, VIEWS } from "@/lib/nav";

export const dynamicParams = false;
export const generateStaticParams = () => VIEWS.map((view) => ({ view }));

/** An empty page per menu item. Phase 2 replaces each one with its screen, on sample data. */
export default async function EmptyView({ params }: { params: Promise<{ view: string }> }) {
  const { view } = await params;
  if (!isView(view)) notFound();
  const t = await getTranslations("app");
  return (
    <>
      <div className="ph">
        <div>
          <h1>{t(`nav.views.${view}`)}</h1>
          <p className="ink2">{t("soon")}</p>
        </div>
      </div>
      <p className="sample">{t("sample")}</p>
    </>
  );
}

import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Button, Card, Field, Tag } from "@/components/ui";
import { OverlayDemo } from "./OverlayDemo";
import { SegDemo } from "./SegDemo";

export const metadata: Metadata = { robots: { index: false } };

/** Every base component on one page, for screenshots and tests. */
export default async function Styleguide() {
  const t = await getTranslations("styleguide");
  return (
    <main style={{ padding: 32, display: "grid", gap: 24, maxWidth: 960 }}>
      <h1>{t("h1")}</h1>
      <h2>{t("h2")}</h2>
      <h3>{t("h3")}</h3>
      <p className="num" data-testid="num">
        {t("number")}
      </p>
      <div className="row" data-testid="buttons">
        <Button variant="pri">{t("primary")}</Button>
        <Button>{t("secondary")}</Button>
        <Button variant="ghost">{t("ghost")}</Button>
        <Button variant="pri" size="sm" magnetic data-testid="mag">
          {t("small")}
        </Button>
      </div>
      <div className="row" style={{ background: "#0A0B0E", padding: 16, borderRadius: 14 }}>
        <Button variant="onimg">{t("onImage")}</Button>
        <Button variant="onimgo">{t("onImageOutline")}</Button>
      </div>
      <div className="row">
        <Tag>{t("tagDefault")}</Tag>
        <Tag tone="ok">{t("tagOk")}</Tag>
        <Tag tone="warn">{t("tagWarn")}</Tag>
        <Tag tone="neg" dot>
          {t("tagNeg")}
        </Tag>
      </div>
      <div>
        <SegDemo label={t("segLabel")} a={t("segA")} b={t("segB")} />
      </div>
      <Card title={t("cardTitle")}>
        <p className="ink2">{t("cardBody")}</p>
      </Card>
      <Field label={t("fieldLabel")} placeholder={t("fieldPlaceholder")} />
      <OverlayDemo
        open={t("modalOpen")}
        title={t("modalTitle")}
        field={t("modalField")}
        ok={t("modalOk")}
        toast={t("toastShow")}
        done={t("toastDone")}
        undone={t("toastUndone")}
      />
      <div style={{ height: "120vh" }} aria-hidden="true" />
      <section className="card" data-rv data-testid="reveal">
        <div className="bd">
          <h3>{t("motionTitle")}</h3>
          <p className="num" style={{ fontSize: 32 }}>
            {t("currency")}
            <span data-count="48800" data-fmt="in" data-testid="count">
              {t("zero")}
            </span>
          </p>
        </div>
      </section>
    </main>
  );
}

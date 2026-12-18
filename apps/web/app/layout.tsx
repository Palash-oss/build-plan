import type { Metadata, Viewport } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { Motion } from "@/components/motion/Motion";
import { APP } from "@/config/app";
import { fontVars } from "@/lib/fonts";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: APP.name, description: t("description") };
}

/** The site is always light, even on a device in dark mode. */
export const viewport: Viewport = { colorScheme: "light" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  return (
    <html lang={locale} className={fontVars}>
      <body>
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
        <Motion />
      </body>
    </html>
  );
}

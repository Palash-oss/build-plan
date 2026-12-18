import type { Metadata, Viewport } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { Motion } from "@/components/motion/Motion";
import { APP } from "@/config/app";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: APP.name, description: t("description") };
}

/** Fonts used above the fold on every page. */
const PRELOAD = ["unbounded", "manrope", "jetbrains-mono"];

/** The site is always light, even on a device in dark mode. */
export const viewport: Viewport = { colorScheme: "light" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  return (
    <html lang={locale}>
      <head>
        {PRELOAD.map((f) => (
          <link
            key={f}
            rel="preload"
            href={`/fonts/${f}-latin-wght-normal.woff2`}
            as="font"
            type="font/woff2"
            crossOrigin=""
          />
        ))}
      </head>
      <body>
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
        <Motion />
      </body>
    </html>
  );
}

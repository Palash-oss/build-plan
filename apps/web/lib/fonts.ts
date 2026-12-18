import { JetBrains_Mono, Manrope, Unbounded } from "next/font/google";

/** Unbounded for h1 and h2 only, Manrope for everything else, JetBrains Mono for numbers and codes. */
export const unbounded = Unbounded({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-unbounded",
  display: "swap",
});
export const manrope = Manrope({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-manrope",
  display: "swap",
});
export const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const fontVars = `${unbounded.variable} ${manrope.variable} ${jetbrains.variable}`;

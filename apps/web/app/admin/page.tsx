import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ToastProvider } from "@/components/ui/Toast";
import { demoMode } from "@/config/app";
import { Admin } from "./Admin";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("admin"))("h1") };
}

/** The developer's admin: layouts, their renders and the pins on the cutaway. Not in the buyer's app menu. */
export default function AdminPage() {
  return (
    <ToastProvider>
      <Admin demo={demoMode()} />
    </ToastProvider>
  );
}

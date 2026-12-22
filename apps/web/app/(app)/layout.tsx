import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { Shell } from "@/components/app/Shell";
import { ToastProvider } from "@/components/ui/Toast";
import { DemoProvider } from "@/lib/demo/store";
import { demoMode } from "@/config/app";
import { parseRole, ROLE_COOKIE } from "@/lib/nav";

/** Every app screen sits in the shell. The role comes from the demo cookie, so the menu renders right first time. */
export default async function AppLayout({ children }: { children: ReactNode }) {
  const role = parseRole((await cookies()).get(ROLE_COOKIE)?.value);
  return (
    <DemoProvider demo={demoMode()}>
      <ToastProvider>
        <Shell initialRole={role} demo={demoMode()}>
          {children}
        </Shell>
      </ToastProvider>
    </DemoProvider>
  );
}

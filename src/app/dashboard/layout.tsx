import type { ReactNode } from "react";
import { AreaShell } from "@/components/area-shell";
import { requireRole } from "@/lib/session";

/** Customer area. Real authorization check (the proxy only does a cheap cookie-presence redirect). */
async function Guard({ children }: { children: ReactNode }) {
  await requireRole("customer");
  return children;
}

export default function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  return <AreaShell guard={Guard}>{children}</AreaShell>;
}

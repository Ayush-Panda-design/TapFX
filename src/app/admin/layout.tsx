import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AreaShell } from "@/components/area-shell";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { robots: { index: false } };

async function Guard({ children }: { children: ReactNode }) {
  await requireRole("admin");
  return children;
}

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return <AreaShell guard={Guard}>{children}</AreaShell>;
}

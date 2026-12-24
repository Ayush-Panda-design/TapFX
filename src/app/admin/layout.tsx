import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AreaShell } from "@/components/area-shell";
import { requireRole } from "@/lib/session";
import { AdminNav } from "./admin-nav";

export const metadata: Metadata = { robots: { index: false } };

async function Guard({ children }: { children: ReactNode }) {
  await requireRole("admin");
  return (
    <>
      <AdminNav />
      {children}
    </>
  );
}

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return <AreaShell guard={Guard}>{children}</AreaShell>;
}

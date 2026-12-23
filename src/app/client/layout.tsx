import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AreaShell } from "@/components/area-shell";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { robots: { index: false } };

async function Guard({ children }: { children: ReactNode }) {
  await requireRole("client");
  return children;
}

export default function ClientLayout({ children }: LayoutProps<"/client">) {
  return <AreaShell guard={Guard}>{children}</AreaShell>;
}

import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AreaShell } from "@/components/area-shell";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { robots: { index: false } };

/** Checkout and orders: any signed-in role ("own orders", guide page 31). Each page checks again. */
async function Guard({ children }: { children: ReactNode }) {
  await requireUser();
  return children;
}

export default function MemberLayout({ children }: { children: ReactNode }) {
  return <AreaShell guard={Guard}>{children}</AreaShell>;
}

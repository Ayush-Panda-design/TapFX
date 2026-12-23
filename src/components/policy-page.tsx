import type { ReactNode } from "react";
import { PageIntro, Prose } from "./marketing";
import { SiteFooter, SiteHeader } from "./site-header";

/** Date shown on the policy pages. Change it whenever a policy's wording changes. */
export const POLICIES_UPDATED = "23 December 2026";

export function PolicyPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        <PageIntro eyebrow="Policies" title={title}>
          <p className="text-base">Last updated: {POLICIES_UPDATED}</p>
        </PageIntro>
        <Prose>{children}</Prose>
      </main>
      <SiteFooter />
    </>
  );
}

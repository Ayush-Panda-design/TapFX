import type { ReactNode } from "react";
import { PageMain } from "@/components/motion/page-main";
import { Prose } from "./marketing";
import { PageIntro } from "./stands";
import { SiteFooter, SiteHeader } from "./site-header";

/** Date shown on the policy pages. Change it whenever a policy's wording changes. */
export const POLICIES_UPDATED = "23 December 2026";

export function PolicyPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <SiteHeader />
      <PageMain>
        <PageIntro eyebrow="Policies" title={title}>
          <p className="text-base">Last updated: {POLICIES_UPDATED}</p>
        </PageIntro>
        <Prose>{children}</Prose>
      </PageMain>
      <SiteFooter />
    </>
  );
}

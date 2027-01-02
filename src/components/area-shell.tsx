import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { PageMain } from "./motion/page-main";
import { SiteFooter, SiteHeader } from "./site-header";

function PageSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading">
      <div className="h-9 w-64 animate-pulse rounded-lg bg-muted" />
      <div className="h-64 animate-pulse rounded-2xl bg-muted" />
    </div>
  );
}

/** Frame for a private area. The guard does the role check; each page and action checks again. */
export function AreaShell({ guard: Guard, children }: { guard: (p: { children: ReactNode }) => Promise<ReactNode>; children: ReactNode }) {
  return (
    <>
      <SiteHeader />
      <PageMain className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        <Suspense fallback={<PageSkeleton />}>
          <Guard>{children}</Guard>
        </Suspense>
      </PageMain>
      <SiteFooter />
    </>
  );
}

export function AreaHeading({ title, intro, action }: { title: string; intro: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-3xl">{title}</h1>
        <p className="mt-1 text-muted-foreground">
          {intro}{" "}
          <Link href="/orders" className="text-primary hover:underline">
            My orders
          </Link>
          {" · "}
          <Link href="/account" className="text-primary hover:underline">
            Account details
          </Link>
        </p>
      </div>
      {action}
    </div>
  );
}

import { ViewTransition, type ReactNode } from "react";

/** The page's <main>: the old page leaves and the new one rises in, while the header stays where it is. */
export function PageMain({ className = "flex-1", children }: { className?: string; children: ReactNode }) {
  return (
    <ViewTransition enter="page" exit="page" default="none">
      <main className={className}>{children}</main>
    </ViewTransition>
  );
}

/** The same for pages inside an area, whose <main> stays. Used from template.tsx, which is new for every page. */
export function PageFade({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter="page" exit="page" default="none">
      <div>{children}</div>
    </ViewTransition>
  );
}

/** A product photo that moves from a list to the product's own page. One per product on a page. */
export function Morph({ name, children }: { name: string; children: ReactNode }) {
  return (
    <ViewTransition name={name} share="morph" default="none">
      {children}
    </ViewTransition>
  );
}

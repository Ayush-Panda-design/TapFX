import type { ReactNode } from "react";
import { CheckList, Container, CtaBand, FaqList, Price, ProductVisual, Section, Steps } from "./marketing";
import { SiteFooter, SiteHeader } from "./site-header";
import { LinkButton } from "./ui";
import type { Product } from "@/lib/catalog";

/** Shared layout for a single product's public page: hero with price and order button, steps, extras, FAQ. */
export function ProductPage({
  product,
  title,
  intro,
  steps,
  stepsTitle = "How it works",
  freeAction,
  children,
  faq,
}: {
  product: Product;
  title: string;
  intro: ReactNode;
  steps: { title: string; text: string }[];
  stepsTitle?: string;
  /** Optional second button for the free part of the product, e.g. "Make your free menu". */
  freeAction?: { href: string; label: string };
  children?: ReactNode;
  faq?: { q: string; a: string }[];
}) {
  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        <Container className="grid items-center gap-10 pb-12 pt-10 sm:pt-14 lg:grid-cols-[1fr_24rem] lg:gap-14">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-primary">{product.name}</p>
            <h1 className="mt-2 text-balance text-3xl leading-tight sm:text-5xl">{title}</h1>
            <div className="mt-4 max-w-2xl text-lg text-muted-foreground">{intro}</div>
            <CheckList items={product.highlights} className="mt-6" />
            <div className="mt-7 flex flex-wrap items-end gap-x-8 gap-y-4">
              <Price product={product} size="lg" />
              <div className="flex flex-wrap gap-2">
                <LinkButton href={`/order?product=${product.slug}`} className="h-12 px-7 text-base">
                  Order now
                </LinkButton>
                {freeAction && (
                  <LinkButton href={freeAction.href} variant="secondary" className="h-12 px-6 text-base">
                    {freeAction.label}
                  </LinkButton>
                )}
              </div>
            </div>
          </div>
          <div className="mx-auto w-full max-w-sm">
            <ProductVisual product={product} priority className="shadow-xl" />
          </div>
        </Container>

        <Section muted title={stepsTitle}>
          <Steps steps={steps} />
        </Section>

        {children}

        {faq && faq.length > 0 && (
          <Section title="Questions">
            <FaqList items={faq} />
          </Section>
        )}

        <CtaBand title={`Order your ${product.name.toLowerCase()}`} text={product.summary} href={`/order?product=${product.slug}`} />
      </main>
      <SiteFooter />
    </>
  );
}

/** A simple two-column table for "what you get" style lists. */
export function InfoTable({ caption, head, rows }: { caption: string; head: [string, string, string?]; rows: string[][] }) {
  return (
    <div className="relative overflow-x-auto rounded-2xl border border-border bg-card">
      <table className="w-full min-w-[32rem] text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-border bg-muted/60">
            {head.filter(Boolean).map((h) => (
              <th key={h} scope="col" className="p-4 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((r) => (
            <tr key={r[0]}>
              {r.map((cell, i) =>
                i === 0 ? (
                  <th key={i} scope="row" className="p-4 font-medium">
                    {cell}
                  </th>
                ) : (
                  <td key={i} className="p-4 text-muted-foreground">
                    {cell}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

import type { ReactNode } from "react";
import { PageMain } from "@/components/motion/page-main";
import { CheckList, Container, CtaBand, FaqList, Price, Section, Steps } from "./marketing";
import { Accent, SceneShapes } from "./scene";
import { SiteFooter, SiteHeader } from "./site-header";
import { ProductStand } from "./stands";
import { LinkButton } from "./ui";
import type { Product, ProductImage } from "@/lib/catalog";

/** Shared layout for a single product's public page: hero with price and order button, steps, extras, FAQ. */
export function ProductPage({
  product,
  title,
  intro,
  steps,
  stepsTitle = "How it works",
  freeAction,
  photo,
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
  /** The place the product is used in, shown behind it. */
  photo: ProductImage;
  children?: ReactNode;
  faq?: { q: string; a: string }[];
}) {
  return (
    <>
      <SiteHeader />
      <PageMain>
        <div className="scene">
          <SceneShapes next="sand" />
          <Container className="grid items-center gap-12 pb-24 pt-10 sm:pb-32 sm:pt-16 lg:grid-cols-[1.1fr_0.9fr] lg:gap-12">
            <div>
              <p className="rise inline-block rounded-full bg-primary-soft px-4 py-1.5 text-sm font-semibold text-primary">{product.name}</p>
              <h1 className="headline rise mt-5 text-balance text-4xl leading-[1.06] sm:text-6xl">
                <Accent text={title} />
              </h1>
              <div className="rise mt-5 max-w-xl text-lg text-muted-foreground">{intro}</div>
              <CheckList items={product.highlights} className="rise mt-6" />
              <div className="rise mt-7 flex flex-wrap items-end gap-x-8 gap-y-4">
                <Price product={product} size="lg" />
                <div className="flex flex-wrap gap-3">
                  <LinkButton href={`/order?product=${product.slug}`} arrow className="h-13 px-7 text-base">
                    Order now
                  </LinkButton>
                  {freeAction && (
                    <LinkButton href={freeAction.href} variant="secondary" className="h-13 px-6 text-base">
                      {freeAction.label}
                    </LinkButton>
                  )}
                </div>
              </div>
            </div>
            <div className="mx-auto w-full max-w-[32rem]">
              <ProductStand product={product} photo={photo} />
            </div>
          </Container>
        </div>

        <Section muted joined title={stepsTitle}>
          <Steps steps={steps} />
        </Section>

        {children}

        {faq && faq.length > 0 && (
          <Section title="Questions">
            <FaqList items={faq} />
          </Section>
        )}

        <CtaBand title={`Order your ${product.name.toLowerCase()}`} text={product.summary} href={`/order?product=${product.slug}`} image={product.image} />
      </PageMain>
      <SiteFooter />
    </>
  );
}

/** A simple two-column table for "what you get" style lists. */
export function InfoTable({ caption, head, rows }: { caption: string; head: [string, string, string?]; rows: string[][] }) {
  return (
    <div className="relative overflow-x-auto rounded-3xl border border-border bg-card">
      <table className="w-full min-w-[32rem] text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-border bg-muted/60">
            {head.filter((h) => h !== undefined).map((h) => (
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

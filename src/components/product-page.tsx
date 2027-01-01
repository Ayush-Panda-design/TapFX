import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import { Morph, PageMain } from "@/components/motion/page-main";
import { Reveal } from "@/components/motion/reveal";
import { CheckList, Container, CtaBand, FaqList, Price, ProductVisual, Section, Steps } from "./marketing";
import { SiteFooter, SiteHeader } from "./site-header";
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
  /** The place the product is used in, behind the top of the page. */
  photo: ProductImage;
  children?: ReactNode;
  faq?: { q: string; a: string }[];
}) {
  const wide = !!product.image && product.image.width > product.image.height;
  return (
    <>
      <SiteHeader />
      <PageMain>
        <div className="stage">
          <div aria-hidden className="absolute inset-0 -z-10">
            <Image src={photo.src} alt="" fill preload sizes="100vw" className="object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/75 to-black/45 lg:bg-gradient-to-r lg:from-black/95 lg:via-black/75 lg:to-black/25" />
          </div>
          <Container className="grid items-center gap-12 pb-14 pt-12 sm:pb-20 sm:pt-20 lg:grid-cols-[1fr_22rem] lg:gap-14">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-sky-blue">{product.name}</p>
              <h1 className="mt-3 text-balance text-4xl leading-tight sm:text-6xl">{title}</h1>
              <div className="mt-4 max-w-2xl text-lg text-muted-foreground">{intro}</div>
              <CheckList items={product.highlights} className="mt-6" />
              <div className="mt-7 flex flex-wrap items-end gap-x-8 gap-y-4">
                <Price product={product} size="lg" />
                <div className="flex flex-wrap gap-2">
                  <LinkButton href={`/order?product=${product.slug}`} className="h-12 px-7 text-base">
                    Order now
                  </LinkButton>
                  {freeAction && (
                    <LinkButton href={freeAction.href} variant="glass" className="h-12 px-6 text-base">
                      {freeAction.label}
                    </LinkButton>
                  )}
                </div>
              </div>
            </div>
            <Reveal from="none" loop className={`mx-auto w-full ${wide ? "max-w-sm" : "max-w-64"}`}>
              <div className="float" style={{ "--r": wide ? "-3deg" : "3deg" } as CSSProperties}>
                <Morph name={`product-${product.slug}`}>
                  <div>
                    <ProductVisual product={product} priority className="shadow-2xl" />
                  </div>
                </Morph>
              </div>
            </Reveal>
          </Container>
        </div>

        <Section muted title={stepsTitle}>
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
    <div className="relative overflow-x-auto rounded-2xl border border-border bg-card">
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

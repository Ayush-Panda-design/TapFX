import type { Metadata } from "next";
import Image from "next/image";
import { PageMain } from "@/components/motion/page-main";
import {
  CheckList,
  Container,
  Price,
  ProductVisual,
} from "@/components/marketing";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { LinkButton } from "@/components/ui";
import { BRAND, CONTACT, LOGO } from "@/lib/brand";
import {
  CARD_COMPARISON,
  CARDS,
  MORE_PRODUCTS,
  type Product,
} from "@/lib/catalog";

export const metadata: Metadata = {
  title: "TapFX Booklet: cards, features and prices",
  description:
    "A quick overview of every TapFX card and product, with features and prices. Read it on your phone or download it as a PDF.",
  alternates: { canonical: "/booklet" },
};

/**
 * Booklet (guide page 7): a short overview of cards, features and prices, readable on a phone and
 * downloadable as a PDF. The PDF in /public is made from this page (npm run booklet:pdf); later the admin
 * panel will let the owner upload a replacement.
 */
const BOOKLET_PDF = "/tapfx-booklet.pdf";

export default function BookletPage() {
  return (
    <>
      <div className="print:hidden">
        <SiteHeader />
      </div>
      <PageMain className="flex-1 print:text-[11pt]">
        <Container className="max-w-3xl pb-16 pt-8 sm:pt-12">
          <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
            <p className="text-sm font-semibold uppercase tracking-wide text-primary">
              TapFX Booklet
            </p>
            <LinkButton href={BOOKLET_PDF} variant="secondary">
              Download PDF
            </LinkButton>
          </div>

          <header className="mt-6 rounded-[2rem] bg-night p-8 text-white print:mt-0">
            <Image
              src={LOGO.full.onDark}
              alt={BRAND.name}
              width={LOGO.full.width}
              height={LOGO.full.height}
              className="h-14 w-auto"
            />
            <h1 className="mt-8 text-balance text-3xl leading-tight sm:text-4xl">
              {BRAND.headline}
            </h1>
            <p className="mt-3 text-white/80">
              {BRAND.description} No app needed: a tap or a scan opens the right
              page.
            </p>
            <p className="mt-6 text-sm text-white/70">{BRAND.domain}</p>
          </header>

          <h2 className="mt-12 text-2xl">TapFX Cards</h2>
          <p className="mt-2 text-muted-foreground">
            Every card has an NFC chip and a dynamic QR code. You can change
            where it goes at any time.
          </p>
          <div className="mt-6 space-y-6">
            {CARDS.map((p) => (
              <BookletItem key={p.slug} product={p} />
            ))}
          </div>

          <section className="mt-12 break-inside-avoid">
            <h2 className="text-2xl">Which card is right for me?</h2>
            <div className="mt-4 overflow-x-auto rounded-2xl border border-border">
              <table className="w-full text-left text-sm">
                <thead className="bg-muted/60">
                  <tr>
                    <th className="p-3 font-semibold">Feature</th>
                    {CARDS.map((c) => (
                      <th key={c.slug} className="p-3 font-semibold">
                        {c.name.replace(" card", "")}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {CARD_COMPARISON.map((r) => (
                    <tr key={r.feature}>
                      <th scope="row" className="p-3 font-medium">
                        {r.feature}
                      </th>
                      {[r.common, r.master, r.magic].map((v, i) => (
                        <td key={i} className="p-3">
                          {v === true ? "Yes" : v === false ? "–" : v}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <h2 className="mt-12 text-2xl">More from TapFX</h2>
          <div className="mt-6 space-y-6">
            {MORE_PRODUCTS.map((p) => (
              <BookletItem key={p.slug} product={p} />
            ))}
          </div>

          <section className="mt-12 rounded-3xl bg-brand-gradient p-8 text-white break-inside-avoid">
            <h2 className="text-2xl">How to order</h2>
            <ol className="mt-4 list-decimal space-y-1.5 pl-5">
              <li>Choose your card at {BRAND.domain}</li>
              <li>Add your details, links and logo</li>
              <li>Pay online</li>
              <li>We print the card, write the NFC chip and deliver it</li>
            </ol>
            {(CONTACT.phone || CONTACT.email) && (
              <p className="mt-5 text-white/90">
                Questions?{" "}
                {[CONTACT.phone, CONTACT.email].filter(Boolean).join(" · ")}
              </p>
            )}
            <p className="mt-5 text-xs text-white/75">
              Prices include the card. Offer prices may change; the website
              always shows the current price.
            </p>
          </section>
        </Container>
      </PageMain>
      <div className="print:hidden">
        <SiteFooter />
      </div>
    </>
  );
}

function BookletItem({ product }: { product: Product }) {
  return (
    <article className="grid grid-cols-[6rem_1fr] gap-5 rounded-2xl border border-border bg-card p-5 break-inside-avoid sm:grid-cols-[8rem_1fr]">
      <ProductVisual product={product} />
      <div>
        <p className="text-xs font-semibold text-primary">{product.kind}</p>
        <h3 className="font-display text-xl">{product.name}</h3>
        <p className="mt-1 text-sm text-muted-foreground">{product.summary}</p>
        <CheckList items={product.highlights} className="mt-3 text-sm" />
        <div className="mt-3">
          <Price product={product} />
        </div>
      </div>
    </article>
  );
}

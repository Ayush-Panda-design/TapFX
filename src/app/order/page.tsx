import type { Metadata } from "next";
import { PageMain } from "@/components/motion/page-main";
import { Reveal } from "@/components/motion/reveal";
import { Suspense } from "react";
import { Price, ProductCard, ProductVisual, Section } from "@/components/marketing";
import { PageIntro } from "@/components/stands";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { Card, LinkButton } from "@/components/ui";
import { ContactButtons, hasContact } from "@/components/contact-buttons";
import { CARDS, MORE_PRODUCTS, productBySlug } from "@/lib/catalog";

export const metadata: Metadata = {
  title: "Order TapFX cards",
  description: "Order a TapFX Common, Master or Magic card, a printed menu or business card, or a vehicle contact card.",
  alternates: { canonical: "/order" },
};

/**
 * Order page: pick a product, then checkout (/checkout). The chosen product comes from ?product= (request data), so it renders in <Suspense>
 * while the rest of the page stays static.
 */
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function OrderPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <>
      <SiteHeader />
      <PageMain>
        <PageIntro eyebrow="Order" title="Order your *TapFX card*" cards>
          Choose a card, add your details and pay online. We print it, write the NFC chip and deliver it to you.
        </PageIntro>

        <Suspense fallback={null}>
          <Chosen searchParams={searchParams} />
        </Suspense>

        <Section title="TapFX Cards">
          <div className="grid gap-5 md:grid-cols-3">
            {CARDS.map((p, i) => (
              <Reveal key={p.slug} delay={i * 90}>
                <ProductCard product={p} />
              </Reveal>
            ))}
          </div>
        </Section>
        <Section muted title="More products">
          <div className="grid gap-5 md:grid-cols-3">
            {MORE_PRODUCTS.map((p, i) => (
              <Reveal key={p.slug} delay={i * 90}>
                <ProductCard product={p} />
              </Reveal>
            ))}
          </div>
        </Section>
      </PageMain>
      <SiteFooter />
    </>
  );
}

async function Chosen({ searchParams }: { searchParams: SearchParams }) {
  const { product: raw } = await searchParams;
  // Only known product slugs are used; anything else is ignored.
  const product = typeof raw === "string" ? productBySlug(raw) : undefined;
  return (
    <section className="mx-auto max-w-6xl px-4 py-4 sm:px-6">
      <Card className="grid gap-6 p-6 sm:grid-cols-[8rem_1fr] sm:p-8">
        {product ? (
          <div className="w-28 sm:w-32">
            <ProductVisual product={product} />
          </div>
        ) : null}
        <div className={product ? undefined : "sm:col-span-2"}>
          {product && (
            <>
              <p className="text-sm font-semibold text-primary">Your choice</p>
              <h2 className="mt-1 text-2xl">{product.name}</h2>
              <div className="mt-2">
                <Price product={product} />
              </div>
            </>
          )}
          {product ? (
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <LinkButton href={`/checkout?product=${product.slug}`} arrow className="h-12 px-7 text-base">
                Continue to checkout
              </LinkButton>
              <span className="text-sm text-muted-foreground">Log in with your email, add your details and pay online.</span>
            </div>
          ) : (
            <p className="mt-1 text-muted-foreground">Choose a product below to start your order.</p>
          )}
          {hasContact() && <p className="mt-5 text-sm text-muted-foreground">Prefer to order by phone or WhatsApp?</p>}
          <OrderContact productName={product?.name} />
        </div>
      </Card>
    </section>
  );
}

function OrderContact({ productName }: { productName?: string }) {
  return (
    <ContactButtons
      whatsappLabel="Order on WhatsApp"
      message={productName ? `Hello TapFX, I would like to order the ${productName}.` : "Hello TapFX, I would like to order a card."}
      subject={productName ? `Order: ${productName}` : "Order"}
    />
  );
}

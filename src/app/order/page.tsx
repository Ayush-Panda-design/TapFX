import type { Metadata } from "next";
import { Suspense } from "react";
import { PageIntro, Price, ProductCard, ProductVisual, Section } from "@/components/marketing";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { Card, LinkButton } from "@/components/ui";
import { CONTACT } from "@/lib/brand";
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
      <main className="flex-1">
        <PageIntro eyebrow="Order" title="Order your TapFX card">
          Choose a card, add your details and pay online. We print it, write the NFC chip and deliver it to you.
        </PageIntro>

        <Suspense fallback={null}>
          <Chosen searchParams={searchParams} />
        </Suspense>

        <Section title="TapFX Cards">
          <div className="grid gap-5 md:grid-cols-3">
            {CARDS.map((p) => (
              <ProductCard key={p.slug} product={p} />
            ))}
          </div>
        </Section>
        <Section muted title="More products">
          <div className="grid gap-5 md:grid-cols-3">
            {MORE_PRODUCTS.map((p) => (
              <ProductCard key={p.slug} product={p} />
            ))}
          </div>
        </Section>
      </main>
      <SiteFooter />
    </>
  );
}

async function Chosen({ searchParams }: { searchParams: SearchParams }) {
  const { product: raw } = await searchParams;
  // Only known product slugs are used; anything else is ignored.
  const product = typeof raw === "string" ? productBySlug(raw) : undefined;
  return (
    <section className="mx-auto max-w-6xl px-4 pb-4 sm:px-6">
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
              <LinkButton href={`/checkout?product=${product.slug}`} className="h-12 px-7 text-base">
                Continue to checkout
              </LinkButton>
              <span className="text-sm text-muted-foreground">Log in with your email, add your details and pay online.</span>
            </div>
          ) : (
            <p className="mt-1 text-muted-foreground">Choose a product below to start your order.</p>
          )}
          {hasContact() && <p className="mt-5 text-sm text-muted-foreground">Prefer to order by phone or WhatsApp?</p>}
          <ContactButtons productName={product?.name} />
        </div>
      </Card>
    </section>
  );
}

function hasContact() {
  return Boolean(CONTACT.whatsapp || CONTACT.phone || CONTACT.email);
}

function ContactButtons({ productName }: { productName?: string }) {
  if (!hasContact()) return null;
  const message = productName ? `Hello TapFX, I would like to order the ${productName}.` : "Hello TapFX, I would like to order a card.";
  return (
    <div className="mt-4 flex flex-wrap gap-2">
      {CONTACT.whatsapp && (
        <LinkButton href={`https://wa.me/${CONTACT.whatsapp}?text=${encodeURIComponent(message)}`}>Order on WhatsApp</LinkButton>
      )}
      {CONTACT.phone && (
        <LinkButton href={`tel:${CONTACT.phone.replace(/\s/g, "")}`} variant="secondary">
          Call {CONTACT.phone}
        </LinkButton>
      )}
      {CONTACT.email && (
        <LinkButton
          href={`mailto:${CONTACT.email}?subject=${encodeURIComponent(productName ? `Order: ${productName}` : "Order")}`}
          variant="secondary"
        >
          Email us
        </LinkButton>
      )}
    </div>
  );
}


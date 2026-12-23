import type { Metadata } from "next";
import Link from "next/link";
import { Container, CtaBand, FaqList, NfcIcon, ProductCard, ProductPhoto, Section, Steps } from "@/components/marketing";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { LinkButton } from "@/components/ui";
import { BRAND } from "@/lib/brand";
import { CARDS, FAQ, MASTER_DESIGNS, MORE_PRODUCTS } from "@/lib/catalog";

export const metadata: Metadata = {
  title: { absolute: `${BRAND.name}: NFC tap + QR cards for you and your business` },
  description:
    "TapFX Common, Master and Magic cards: one tap or scan opens your Google review page, your links or your own branded page. Digital menus, business cards and vehicle contact cards. No app needed.",
  alternates: { canonical: "/" },
};

const HOW_IT_WORKS = [
  { title: "Tap or scan", text: "A phone taps the NFC chip or scans the QR code. No app needed." },
  { title: "TapFX checks", text: "Your card's short link checks the card is active and counts the scan." },
  { title: "It opens", text: "Your review page, your links or your own page opens at once." },
  { title: "Change it any time", text: "Pick a new link in My Cards. The same card opens it on the next tap." },
];

/** Hero artwork: the Common card and two Master designs, slightly staggered. */
const HERO_CARDS = [CARDS[0].image!, MASTER_DESIGNS[0], MASTER_DESIGNS[1]];

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        <section className="overflow-hidden">
          <Container className="grid items-center gap-10 pb-12 pt-10 sm:pt-16 lg:grid-cols-[1.1fr_0.9fr]">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full bg-primary-soft px-3 py-1 text-sm font-medium text-primary">
                <NfcIcon className="size-4" /> {BRAND.tagline}
              </p>
              <h1 className="mt-5 text-balance text-4xl leading-[1.1] sm:text-6xl">{BRAND.headline}</h1>
              <p className="mt-5 max-w-xl text-lg text-muted-foreground">
                {BRAND.description} One tap or scan opens your Google reviews, all your links or your own branded page.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <LinkButton href="/cards" className="h-12 px-6 text-base">
                  TapFX Cards
                </LinkButton>
                <LinkButton href="/order" variant="secondary" className="h-12 px-6 text-base">
                  Order now
                </LinkButton>
              </div>
            </div>
            <div className="relative mx-auto grid w-full max-w-md grid-cols-3 items-center gap-3 py-4">
              <div aria-hidden className="absolute inset-0 -z-10 rounded-[2rem] bg-brand-gradient opacity-20 blur-3xl" />
              {HERO_CARDS.map((image, i) => (
                <ProductPhoto key={image.src} image={image} priority className={i === 1 ? "-translate-y-5 shadow-xl" : "shadow-xl"} />
              ))}
            </div>
          </Container>
        </section>

        <Section
          id="cards"
          muted
          title="TapFX Cards"
          intro="Every card has an NFC chip and a dynamic QR code. Pick the one that fits your business."
        >
          <div className="grid gap-5 md:grid-cols-3">
            {CARDS.map((p) => (
              <ProductCard key={p.slug} product={p} />
            ))}
          </div>
          <p className="mt-6 text-center">
            <Link href="/cards#compare" className="font-medium text-primary hover:underline">
              Compare all features →
            </Link>
          </p>
        </Section>

        <Section title="How one tap works">
          <Steps steps={HOW_IT_WORKS} />
        </Section>

        <Section muted>
          <div className="flex flex-col gap-6 rounded-3xl border border-border bg-card p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
            <div>
              <h2 className="text-2xl sm:text-3xl">TapFX Booklet</h2>
              <p className="mt-2 max-w-xl text-muted-foreground">
                See our full overview quickly: every card, its features and its price. Read it on your phone or download it as
                a PDF.
              </p>
            </div>
            <LinkButton href="/booklet" className="h-12 shrink-0 px-6 text-base">
              Open booklet
            </LinkButton>
          </div>
        </Section>

        <Section title="More from TapFX" intro="Free digital menus and business cards, and a private contact sticker for your vehicle.">
          <div className="grid gap-5 md:grid-cols-3">
            {MORE_PRODUCTS.map((p) => (
              <ProductCard key={p.slug} product={p} />
            ))}
          </div>
        </Section>

        <Section muted title="Questions">
          <FaqList items={FAQ} />
        </Section>

        <CtaBand title="Ready for your TapFX card?" text="Choose a card, add your details, and we print and deliver it to you." />
      </main>
      <SiteFooter />
    </>
  );
}

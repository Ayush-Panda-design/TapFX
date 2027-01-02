import type { Metadata } from "next";
import { Hero } from "@/components/home/hero";
import { ChangeScene, CheckScene, OpenScene, SceneColours, TapScene } from "@/components/home/scenes";
import { AiSection, BookletBand, DesignRow, MoreProducts, OpensStrip, Places } from "@/components/home/sections";
import { TapStory } from "@/components/home/tap-story";
import { Container, CtaBand, FaqList, ProductCard, Section, SectionHead } from "@/components/marketing";
import { PageMain } from "@/components/motion/page-main";
import { Reveal } from "@/components/motion/reveal";
import { Curve } from "@/components/scene";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { LinkButton } from "@/components/ui";
import { BRAND } from "@/lib/brand";
import { CARDS, FAQ } from "@/lib/catalog";

export const metadata: Metadata = {
  title: { absolute: `${BRAND.name}: NFC tap + QR cards for you and your business` },
  description:
    "TapFX Common, Master and Magic cards: one tap or scan opens your Google review page, your links or your own branded page. Digital menus, business cards and vehicle contact cards. No app needed.",
  alternates: { canonical: "/" },
};

const HOW_IT_WORKS = [
  { title: "Tap or scan", text: "A phone taps the NFC chip or scans the QR code. No app needed.", scene: <TapScene /> },
  { title: "TapFX checks", text: "Your card's short link checks the card is active and counts the scan.", scene: <CheckScene /> },
  { title: "It opens", text: "Your review page, your links or your own page opens at once.", scene: <OpenScene /> },
  { title: "Change it any time", text: "Pick a new link in My Cards. The same card opens it on the next tap.", scene: <ChangeScene /> },
];

export default function Home() {
  return (
    <>
      <SiteHeader />
      <PageMain>
        <Hero />
        <OpensStrip />

        <Section id="cards" title="TapFX Cards" intro="Every card has an NFC chip and a dynamic QR code. Pick the one that fits your business.">
          <div className="grid gap-5 md:grid-cols-3">
            {CARDS.map((p, i) => (
              <Reveal key={p.slug} delay={i * 110}>
                <ProductCard product={p} />
              </Reveal>
            ))}
          </div>
          <p className="mt-8 text-center">
            <LinkButton href="/cards#compare" variant="ghost" arrow className="text-base text-primary">
              Compare all features
            </LinkButton>
          </p>
        </Section>

        <section className="stage mx-3 rounded-[2.5rem] py-16 sm:mx-6 sm:rounded-[3.5rem] sm:py-24">
          <SceneColours />
          <Container>
            <SectionHead title="How one tap works" />
            <div className="mt-10">
              <TapStory steps={HOW_IT_WORKS} />
            </div>
          </Container>
        </section>

        <Section title="Made for the counter" intro="One card where your customers already stand.">
          <Places />
        </Section>

        <section className="relative isolate overflow-hidden bg-sand py-20 sm:py-32">
          <Curve flip />
          <Curve />
          <Container>
            <SectionHead
              title="Pick your artwork"
              intro="Master cards come in classic blue, classic gold or one of our Edition designs."
              action={
                <LinkButton href="/cards#designs" variant="secondary" arrow className="h-12 px-6">
                  See all designs
                </LinkButton>
              }
            />
          </Container>
          <div className="mt-8">
            <DesignRow />
          </div>
        </section>

        <Section>
          <AiSection />
        </Section>

        <Section muted title="More from TapFX" intro="Free digital menus and business cards, and a private contact sticker for your vehicle.">
          <MoreProducts />
        </Section>

        <div className="pt-14 sm:pt-20">
          <BookletBand />
        </div>

        <Section title="Questions">
          <FaqList items={FAQ} />
        </Section>

        <CtaBand title="Ready for your TapFX card?" text="Choose a card, add your details, and we print and deliver it to you." />
      </PageMain>
      <SiteFooter />
    </>
  );
}

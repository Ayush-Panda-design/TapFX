import type { Metadata } from "next";
import { Morph, PageMain } from "@/components/motion/page-main";
import { Reveal } from "@/components/motion/reveal";
import { Tilt } from "@/components/motion/tilt";
import { CheckIcon, CheckList, CtaBand, Price, ProductPhoto, ProductVisual, Section, Steps } from "@/components/marketing";
import { PageIntro } from "@/components/stands";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { LinkButton } from "@/components/ui";
import { CARD_COMPARISON, CARDS, MASTER_DESIGNS, type Product } from "@/lib/catalog";

export const metadata: Metadata = {
  title: "TapFX Cards: Common, Master and Magic NFC + QR cards",
  description:
    "Compare TapFX cards. Common: one tap opens your Google review page. Master: a multi-link page with AI review help. Magic: your own brand on the card. Prices and offers.",
  alternates: { canonical: "/cards" },
};

const DETAILS: Record<string, { steps: { title: string; text: string }[]; example: string }> = {
  common: {
    steps: [
      { title: "Tap or scan", text: "NFC chip or QR code" },
      { title: "Check", text: "TapFX checks the card is active" },
      { title: "Open", text: "Your saved link opens at once" },
    ],
    example:
      "A salon keeps the card at the billing counter. A customer taps it after a haircut and writes a review. For a festival offer the owner changes the link to an offer page, without printing a new card.",
  },
  master: {
    steps: [
      { title: "Tap or scan", text: "NFC chip or QR code" },
      { title: "Your page opens", text: "All your links in your logo and colours" },
      { title: "Visitor chooses", text: "Review, WhatsApp, Instagram, pay and more" },
      { title: "AI review help", text: "Pick what they liked, edit the draft, post on Google" },
    ],
    example:
      "A café puts a Master card on each counter. Guests open one page to see the Instagram, message the café, pay by UPI or write a review with AI help.",
  },
  magic: {
    steps: [
      { title: "Details", text: "Your name, logo, colours and links" },
      { title: "Design", text: "We design the card from a template" },
      { title: "Preview", text: "You check how it looks" },
      { title: "Approve", text: "Only an approved design is printed" },
      { title: "Print", text: "Printed, NFC written and delivered" },
    ],
    example:
      "A hardware shop orders a Magic card in black and gold with its own logo. A customer chooses Hindi, picks \"Service\", edits the AI draft and posts it on Google.",
  },
};

export default function CardsPage() {
  return (
    <>
      <SiteHeader />
      <PageMain>
        <PageIntro eyebrow="TapFX Cards" title="One tap. *The right page.*" cards>
          Every TapFX card has an NFC chip and a dynamic QR code. Nobody needs an app, and you can change where the card goes
          at any time.
        </PageIntro>

        <nav aria-label="Cards" className="mx-auto flex max-w-6xl flex-wrap gap-2 px-4 py-6 sm:px-6">
          {CARDS.map((c) => (
            <LinkButton key={c.slug} href={`#${c.slug}`} variant="secondary">
              {c.name}
            </LinkButton>
          ))}
          <LinkButton href="#compare" variant="ghost">
            Compare
          </LinkButton>
        </nav>

        {CARDS.map((card, i) => (
          <CardSection key={card.slug} card={card} muted={i % 2 === 0} />
        ))}

        <Section id="designs" title="Master card designs" intro="Classic blue, classic gold, or one of our Edition artworks.">
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {MASTER_DESIGNS.map((d, i) => (
              <Reveal as="li" from="zoom" delay={(i % 4) * 80} key={d.src}>
                <Tilt>
                  <div className="shine rounded-2xl shadow-lg">
                    <ProductPhoto image={d} />
                  </div>
                </Tilt>
                <p className="mt-2 text-center text-sm text-muted-foreground">{d.alt.replace(/^Master card( Edition design)?,?:? ?/, "")}</p>
              </Reveal>
            ))}
          </ul>
        </Section>

        <Section id="compare" muted title="Compare the cards">
          <div className="relative overflow-x-auto rounded-3xl border border-border bg-card">
            <table className="w-full min-w-[36rem] text-left text-sm">
              <caption className="sr-only">Features of the Common, Master and Magic cards</caption>
              <thead>
                <tr className="border-b border-border bg-muted/60">
                  <th scope="col" className="p-4 font-semibold">
                    Feature
                  </th>
                  {CARDS.map((c) => (
                    <th key={c.slug} scope="col" className="p-4 font-semibold">
                      {c.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {CARD_COMPARISON.map((row) => (
                  <tr key={row.feature}>
                    <th scope="row" className="p-4 font-medium">
                      {row.feature}
                    </th>
                    {[row.common, row.master, row.magic].map((v, i) => (
                      <td key={i} className="p-4">
                        <Cell value={v} />
                      </td>
                    ))}
                  </tr>
                ))}
                <tr className="bg-muted/30">
                  <th scope="row" className="p-4 font-medium">
                    Price
                  </th>
                  {CARDS.map((c) => (
                    <td key={c.slug} className="p-4 align-top">
                      <Price product={c} />
                      <LinkButton href={`/order?product=${c.slug}`} className="mt-3 h-9">
                        Order
                      </LinkButton>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </Section>

        <CtaBand title="Not sure which card to choose?" text="Read the TapFX Booklet for a quick overview, or ask us." href="/booklet" label="Open booklet" />
      </PageMain>
      <SiteFooter />
    </>
  );
}

function CardSection({ card, muted }: { card: Product; muted: boolean }) {
  const d = DETAILS[card.slug];
  return (
    <Section id={card.slug} muted={muted}>
      <div className="grid gap-8 lg:grid-cols-[18rem_1fr] lg:gap-12">
        <div className="mx-auto w-full max-w-64">
          <Tilt className="lg:sticky lg:top-28">
            <Morph name={`product-${card.slug}`}>
              <div className="shine rounded-2xl shadow-2xl">
                <ProductVisual product={card} />
              </div>
            </Morph>
          </Tilt>
        </div>
        <div>
          <p className="inline-block rounded-full bg-primary-soft px-4 py-1.5 text-sm font-semibold text-primary">{card.kind}</p>
          <h2 className="mt-3 text-3xl sm:text-4xl">{card.name}</h2>
          <p className="mt-3 max-w-2xl text-lg text-muted-foreground">{card.summary}</p>
          <CheckList items={card.highlights} className="mt-5" />
          <div className="mt-6 flex flex-wrap items-end gap-x-8 gap-y-4">
            <Price product={card} size="lg" />
            <LinkButton href={`/order?product=${card.slug}`} arrow className="h-12 px-8 text-base">
              Order {card.name}
            </LinkButton>
          </div>
          <h3 className="mt-10 font-semibold">How it works</h3>
          <div className="mt-3">
            <Steps steps={d.steps} />
          </div>
          <p className="mt-5 rounded-2xl border border-border bg-card p-4 text-sm text-muted-foreground">
            <span className="font-semibold text-foreground">Example: </span>
            {d.example}
          </p>
        </div>
      </div>
    </Section>
  );
}

function Cell({ value }: { value: string | boolean }) {
  if (value === true)
    return (
      <>
        <CheckIcon className="size-5 text-primary" />
        <span className="sr-only">Included</span>
      </>
    );
  if (value === false)
    return (
      <span className="text-muted-foreground" aria-label="Not included">
        –
      </span>
    );
  return <span>{value}</span>;
}

import type { Metadata } from "next";
import { PageMain } from "@/components/motion/page-main";
import { Section } from "@/components/marketing";
import { PageIntro } from "@/components/stands";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { Card, LinkButton } from "@/components/ui";
import { BRAND, CONTACT } from "@/lib/brand";

export const metadata: Metadata = {
  title: "Contact us",
  description: "Contact TapFX about orders, cards and your account.",
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  const items = [
    CONTACT.whatsapp && { label: "WhatsApp", value: `+${CONTACT.whatsapp}`, href: `https://wa.me/${CONTACT.whatsapp}` },
    CONTACT.phone && { label: "Phone", value: CONTACT.phone, href: `tel:${CONTACT.phone.replace(/\s/g, "")}` },
    CONTACT.email && { label: "Email", value: CONTACT.email, href: `mailto:${CONTACT.email}` },
    CONTACT.address && { label: "Address", value: CONTACT.address },
  ].filter(Boolean) as { label: string; value: string; href?: string }[];

  return (
    <>
      <SiteHeader />
      <PageMain>
        <PageIntro eyebrow="Contact" title={`Talk to *${BRAND.name}*`}>
          Questions about a card, an order or your account? We are happy to help.
        </PageIntro>
        <Section>
          {items.length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {items.map((i) => (
                <Card key={i.label} className="p-6">
                  <p className="text-sm font-semibold text-primary">{i.label}</p>
                  {i.href ? (
                    <a href={i.href} className="mt-1 block text-lg font-medium hover:underline">
                      {i.value}
                    </a>
                  ) : (
                    <p className="mt-1 whitespace-pre-line text-lg">{i.value}</p>
                  )}
                </Card>
              ))}
            </div>
          ) : (
            <Card className="p-6">
              <p className="text-muted-foreground">Our phone, WhatsApp and email details will be listed here very soon.</p>
            </Card>
          )}
          <div className="mt-8 flex flex-wrap gap-3">
            <LinkButton href="/order">Order a card</LinkButton>
            <LinkButton href="/report" variant="secondary">
              Report abuse
            </LinkButton>
          </div>
        </Section>
      </PageMain>
      <SiteFooter />
    </>
  );
}

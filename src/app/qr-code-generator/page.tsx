import type { Metadata } from "next";
import { PageMain } from "@/components/motion/page-main";
import { Curve } from "@/components/scene";
import { PageIntro } from "@/components/stands";
import { QrDesigner } from "@/components/qr/designer";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { Card } from "@/components/ui";
import { env } from "@/lib/env";

export const metadata: Metadata = {
  title: "Free QR code generator",
  description: "Make a QR code for a website, WiFi, contact, email, SMS, phone or location. Free, and tested to scan on phones.",
  alternates: { canonical: "/qr-code-generator" },
};

const FEATURES = [
  {
    title: "Change it after you print it",
    text: "Dynamic QR codes point to a short link you control. Fix a typo or swap the page without reprinting a single flyer.",
  },
  {
    title: "See who scans",
    text: "Scans over time, countries, devices and browsers. Bots and link-preview crawlers are filtered out so the numbers are real.",
  },
  {
    title: "Designed to scan, every time",
    text: "Every design is test-decoded as you edit it. If a style would be unreliable on a phone, you'll know before you print.",
  },
];

export default function QrCodeGenerator() {
  return (
    <>
      <SiteHeader />
      <PageMain>
        <PageIntro eyebrow="Free tool" title="Free *QR code* generator">
          Make a QR code for a website, WiFi, a contact and more. Create a free account to change it later and count scans.
        </PageIntro>

        <section id="generator" className="mx-auto max-w-6xl px-4 pb-16 pt-6 sm:px-6">
          <QrDesigner mode="public" appUrl={env.APP_URL.replace(/\/$/, "")} />
        </section>

        <section className="relative isolate bg-sand">
          <Curve flip />
          <Curve />
          <div className="mx-auto grid max-w-6xl gap-4 px-4 pb-20 pt-20 sm:px-6 sm:pb-28 sm:pt-28 md:grid-cols-3">
            {FEATURES.map((f) => (
              <Card key={f.title} className="p-6">
                <h2 className="text-lg">{f.title}</h2>
                <p className="mt-2 text-muted-foreground">{f.text}</p>
              </Card>
            ))}
          </div>
        </section>
      </PageMain>
      <SiteFooter />
    </>
  );
}

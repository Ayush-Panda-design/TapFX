import type { Metadata } from "next";
import { PhoneBand, ProfileScreen } from "@/components/home/phone";
import { Section } from "@/components/marketing";
import { InfoTable, ProductPage } from "@/components/product-page";
import { productBySlug } from "@/lib/catalog";
import { PHOTOS } from "@/lib/photos";

export const metadata: Metadata = {
  title: "Free digital business card with QR code and NFC",
  description:
    "Make a free online business card with its own QR code and link. People save your contact in one tap. Order a printed TapFX NFC + QR business card.",
  alternates: { canonical: "/business-card" },
};

const product = productBySlug("business")!;

export default function BusinessCardPage() {
  return (
    <ProductPage
      product={product}
      photo={PHOTOS.handshake}
      freeAction={{ href: "/my-cards/new/business", label: "Make your free card" }}
      title="A business card people *actually keep*"
      intro={
        <p>
          An online profile for a person or shop, with its own QR code and link. Anyone can make one for free; a printed NFC +
          QR card is optional.
        </p>
      }
      steps={[
        { title: "Build your profile", text: "Name, photo, contact details and links" },
        { title: "Get your QR and link", text: "Free, ready to download, copy and share" },
        { title: "Someone scans or taps", text: "Your profile opens on their phone" },
        { title: "They save you", text: "Your contact is saved in one tap" },
      ]}
    >
      <PhoneBand
        title="One tap, and you are in their phone"
        label="A sample business card page with a Save contact button on a phone"
        screen={<ProfileScreen />}
        items={["Save contact adds your details to their phone book", "Call, WhatsApp, email and website in one place", "Change your details any time, the QR code stays the same"]}
      />
      <Section title="Online profile or printed card">
        <InfoTable
          caption="Digital business card compared with the printed card"
          head={["", "Digital business card (E-card)", "Printed business card"]}
          rows={[
            ["What it is", "A TapFX profile page opened by QR or link", "A physical card with that QR code and an NFC chip"],
            ["Cost", "Free to create, download and share", "Ordered from TapFX at a price"],
            ["Updates", "Edit your profile any time", "The card always opens your latest profile"],
          ]}
        />
      </Section>
    </ProductPage>
  );
}

import type { Metadata } from "next";
import { Section } from "@/components/marketing";
import { InfoTable, ProductPage } from "@/components/product-page";
import { productBySlug } from "@/lib/catalog";
import { PHOTOS } from "@/lib/photos";

export const metadata: Metadata = {
  title: "Vehicle contact card: be reachable without sharing your number",
  description:
    "A TapFX QR sticker for your car, bike or scooter. Anyone can message you, call you or report an emergency, and your phone number stays hidden. One-time price, no renewal.",
  alternates: { canonical: "/vehicle-card" },
};

const product = productBySlug("vehicle")!;

export default function VehicleCardPage() {
  return (
    <ProductPage
      product={product}
      photo={PHOTOS.car}
      title="Reachable when it matters. *Private* all the time."
      intro={
        <p>
          A sticker or card on your car, bike or scooter. Anyone can scan it to message you, call you or alert you, and they
          never see your mobile number.
        </p>
      }
      steps={[
        { title: "Tap or scan", text: "The QR code on your sticker" },
        { title: "Check", text: "TapFX checks the card is switched on" },
        { title: "Scan page", text: "Your vehicle and three actions" },
        { title: "Choose", text: "Message, call owner or emergency" },
        { title: "Alert", text: "You are told at once" },
      ]}
      faq={[
        {
          q: "Will the person scanning see my phone number?",
          a: "No. Messages arrive in a private chat, and calls are connected through a masked number, so neither side sees the other's number.",
        },
        {
          q: "Is there a yearly fee?",
          a: "No. You pay once for the sticker or card. There is no renewal.",
        },
        {
          q: "Can I switch it off?",
          a: "Yes. Switch the card off from your account any time; new contact requests are refused with a clear notice.",
        },
      ]}
    >
      <Section title="What someone can do when they scan">
        <InfoTable
          caption="Actions on the vehicle scan page"
          head={["Action", "What happens"]}
          rows={[
            ["Message", "They pick a quick alert, such as \"Your vehicle is blocking mine\", or type a message. You reply in the same private chat."],
            ["Call owner", "For urgent cases. Both phones are connected through a masked relay, so the numbers stay hidden."],
            ["Report emergency", "Sends you a red SOS alert and can notify your emergency contacts."],
          ]}
        />
        <p className="mt-4 text-sm text-muted-foreground">
          Formats: car windshield, dashboard and bike stickers, and a premium NFC + QR card. NFC tap is coming soon.
        </p>
      </Section>
    </ProductPage>
  );
}

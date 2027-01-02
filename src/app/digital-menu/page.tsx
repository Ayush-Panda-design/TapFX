import type { Metadata } from "next";
import { MenuScreen, PhoneBand } from "@/components/home/phone";
import { Section } from "@/components/marketing";
import { InfoTable, ProductPage } from "@/components/product-page";
import { productBySlug } from "@/lib/catalog";
import { PHOTOS } from "@/lib/photos";

export const metadata: Metadata = {
  title: "Free digital menu with QR code for restaurants and cafés",
  description:
    "Upload a photo of your menu and get a free QR code and link. Guests see the menu on their own phone, with no app. Order a printed TapFX table card with QR and NFC.",
  alternates: { canonical: "/digital-menu" },
};

const product = productBySlug("menu")!;

export default function DigitalMenuPage() {
  return (
    <ProductPage
      product={product}
      photo={PHOTOS.restaurant}
      freeAction={{ href: "/my-cards/new/menu", label: "Make your free menu" }}
      title="Your menu on *every guest's* phone"
      intro={
        <p>
          A restaurant, café or food shop shows its menu on each guest&apos;s own phone. The guest scans a QR code: no app and no
          login. Making the menu and its QR code is free.
        </p>
      }
      stepsTitle="Free menu: from photo to QR"
      steps={[
        { title: "Log in", text: "With your email" },
        { title: "Upload", text: "A photo of each menu page" },
        { title: "Preview", text: "Put the pages in order" },
        { title: "Save", text: "Your menu page is made" },
        { title: "QR + link", text: "Free, at once" },
        { title: "Use", text: "Print it or share it" },
      ]}
      faq={[
        {
          q: "Do I need to reprint the QR when my menu changes?",
          a: "No. Upload the new photo or change a price, and the same QR code shows the new menu.",
        },
        {
          q: "What happens if my subscription ends?",
          a: "The paid features lock, but your QR code still opens the free photo menu.",
        },
        {
          q: "Can guests order from the table?",
          a: "Table ordering, with a waiter check to stop prank orders, is coming after launch.",
        },
      ]}
    >
      <PhoneBand
        title="What your guests see"
        label="A sample smart menu with dish photos and prices on a phone"
        screen={<MenuScreen />}
        items={["Dish photos, prices and veg or non-veg marks", "Search, categories and a language choice", "Sold out dishes marked from your own phone", "No app and no login"]}
      />
      <Section title="Three levels of the menu">
        <InfoTable
          caption="Menu levels: what the owner gets, what the guest can do, and the cost"
          head={["Level", "What you get", "Cost"]}
          rows={[
            ["1. Menu QR", "Upload menu photos; QR, link, download, replace and scan count. Guests see and zoom the menu.", "Free"],
            [
              "2. Smart menu",
              "AI turns the photo into items with prices, veg or non-veg marks and sold-out switches. Add dish photos, ingredients, allergens and sizes, and choose from six colour themes and four layouts. Guests browse categories, search and pick a language.",
              "Subscription",
            ],
            ["3. Table ordering", "A QR per table, with waiter, kitchen and bill screens.", "Paid plan, after launch"],
          ]}
        />
      </Section>
    </ProductPage>
  );
}

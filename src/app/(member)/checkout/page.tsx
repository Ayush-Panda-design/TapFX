import type { Metadata } from "next";
import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { DELIVERY_CHARGE, productBySlug } from "@/lib/catalog";
import { orderDefaultsFromPage, ownDigitalCards } from "@/lib/cards/digital-print";
import { DELIVERY_FIELDS, MAX_QUANTITY, ORDER_FIELDS } from "@/lib/orders/fields";
import { paymentMode } from "@/lib/payments";
import { requireUser } from "@/lib/session";
import { Alert } from "@/components/ui";
import { CheckoutForm } from "./checkout-form";

export const metadata: Metadata = { title: "Checkout" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function CheckoutPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  const sp = await searchParams;
  const raw = sp.product;
  const product = typeof raw === "string" ? productBySlug(raw) : undefined;
  if (!product) redirect("/order");
  const mode = paymentMode();

  // A printed menu or business card opens a menu or profile the customer made for free (guide pages 15 and 19).
  let cardChoice: { label: string; value: string; options: { value: string; label: string }[] } | undefined;
  let fromPage: Record<string, string> = {};
  if (product.slug === "menu" || product.slug === "business") {
    const type = product.slug;
    const own = await ownDigitalCards(user.id, type);
    if (own.length) {
      const chosen = own.find((c) => c.serial === sp.card) ?? own[0];
      const what = type === "menu" ? "menu" : "profile";
      cardChoice = {
        label: `The ${what} the printed card opens`,
        value: chosen.serial,
        options: [
          ...own.map((c) => ({ value: c.serial, label: `${c.doc?.name || "Not saved yet"} (${c.serial})` })),
          { value: "", label: type === "menu" ? "A new menu (we set it up with you)" : "A new profile, from the details below" },
        ],
      };
      if (chosen.doc) fromPage = orderDefaultsFromPage(type, chosen.doc);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold text-primary">Checkout</p>
        <h1 className="mt-1 text-3xl">{product.name}</h1>
        <p className="mt-1 text-muted-foreground">{product.summary}</p>
      </div>
      {!mode && <Alert>Online payment isn&apos;t switched on yet. Please contact us to place this order.</Alert>}
      <CheckoutForm
        product={{ slug: product.slug, name: product.name, offerPrice: product.offerPrice, price: product.price }}
        fields={ORDER_FIELDS[product.slug]}
        deliveryFields={DELIVERY_FIELDS}
        defaults={{ ...fromPage, fullName: user.name, contactNumber: user.contactNumber ?? "", quantity: "1", forCard: cardChoice?.value ?? "" }}
        cardChoice={cardChoice}
        deliveryCharge={DELIVERY_CHARGE}
        idempotencyKey={randomUUID()}
        maxQuantity={MAX_QUANTITY}
        testMode={mode === "test"}
      />
    </div>
  );
}

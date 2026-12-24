import type { Metadata } from "next";
import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { DELIVERY_CHARGE, productBySlug } from "@/lib/catalog";
import { DELIVERY_FIELDS, MAX_QUANTITY, ORDER_FIELDS } from "@/lib/orders/fields";
import { paymentMode } from "@/lib/payments";
import { requireUser } from "@/lib/session";
import { Alert } from "@/components/ui";
import { CheckoutForm } from "./checkout-form";

export const metadata: Metadata = { title: "Checkout" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function CheckoutPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  const raw = (await searchParams).product;
  const product = typeof raw === "string" ? productBySlug(raw) : undefined;
  if (!product) redirect("/order");
  const mode = paymentMode();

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
        defaults={{ fullName: user.name, contactNumber: user.contactNumber ?? "", quantity: "1" }}
        deliveryCharge={DELIVERY_CHARGE}
        idempotencyKey={randomUUID()}
        maxQuantity={MAX_QUANTITY}
        testMode={mode === "test"}
      />
    </div>
  );
}

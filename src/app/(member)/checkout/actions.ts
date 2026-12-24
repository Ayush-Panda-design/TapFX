"use server";

import { and, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, schema } from "@/db";
import { productBySlug } from "@/lib/catalog";
import { newId } from "@/lib/ids";
import { loadOwnCard } from "@/lib/cards/queries";
import { ORDER_FIELDS } from "@/lib/orders/fields";
import { quote } from "@/lib/orders/pricing";
import { orderNo } from "@/lib/orders/status";
import { parseQuantity, validateDelivery, validateFields } from "@/lib/orders/validate";
import { createPaymentLink, paymentMode } from "@/lib/payments";
import { rateLimit } from "@/lib/ratelimit";
import { requireUser } from "@/lib/session";

export type CheckoutState = { error?: string; values?: Record<string, string> } | undefined;

/**
 * Creates the order (waiting for payment) and sends the customer to the payment page. Prices come from the
 * catalogue, never from the form. Pressing "Pay" twice reuses the same order (idempotency key).
 */
export async function createOrder(_prev: CheckoutState, formData: FormData): Promise<CheckoutState> {
  const user = await requireUser();
  const values: Record<string, string> = {};
  for (const [k, v] of formData) if (typeof v === "string" && !k.startsWith("$") && v.length <= 1000) values[k] = v;
  const fail = (error: string) => ({ error, values });

  const product = productBySlug(String(formData.get("product") ?? ""));
  if (!product) return fail("Choose a product.");
  const quantity = parseQuantity(formData.get("quantity"));
  if (!quantity) return fail("Choose a quantity between 1 and 50.");
  const idem = z.string().uuid().safeParse(formData.get("idempotencyKey"));
  if (!idem.success) return fail("Please reload the page and try again.");
  const details = await validateFields(ORDER_FIELDS[product.slug], formData);
  if (!details.ok) return fail(details.error);
  const delivery = await validateDelivery(formData);
  if (!delivery.ok) return fail(delivery.error);
  // A printed menu or business card for a menu or profile the customer already has: it must be their own.
  let forCardId: string | null = null;
  const forCard = String(formData.get("forCard") ?? "").slice(0, 20);
  if (forCard && (product.slug === "menu" || product.slug === "business")) {
    const card = await loadOwnCard(user.id, forCard);
    if (!card || card.type !== product.slug || card.stoppedAt) return fail("Choose one of your own cards, or a new one.");
    forCardId = card.id;
  }
  if (!paymentMode()) return fail("Online payment isn't switched on yet. Please contact us to order.");
  if (!(await rateLimit(`checkout:${user.id}`, 20, 60 * 60 * 1000)).ok) return fail("Too many checkouts. Please try again in a while.");

  const q = quote(product, quantity);
  const [created] = await db
    .insert(schema.orders)
    .values({
      id: newId(),
      userId: user.id,
      idempotencyKey: idem.data,
      product: product.slug,
      productName: product.name,
      quantity,
      unitPrice: q.unitPrice,
      mrp: q.mrp,
      deliveryCharge: q.deliveryCharge,
      total: q.total,
      details: details.values,
      delivery: delivery.values,
      email: user.email,
      forCardId,
    })
    .onConflictDoNothing({ target: [schema.orders.userId, schema.orders.idempotencyKey] })
    .returning();
  const order =
    created ??
    (await db
      .select()
      .from(schema.orders)
      .where(and(eq(schema.orders.userId, user.id), eq(schema.orders.idempotencyKey, idem.data)))
      .limit(1)
      .then((r) => r[0]));
  if (!order) return fail("Something went wrong. Please try again.");
  if (order.status !== "pending_payment") redirect(`/orders/${order.id}`);
  if (order.paymentUrl && (order.paymentExpiresAt ?? 0) > Date.now() + 60_000) redirect(order.paymentUrl);

  let link;
  try {
    link = await createPaymentLink({
      id: order.id,
      number: order.number,
      total: order.total,
      email: order.email,
      name: delivery.values.fullName,
      contact: delivery.values.contactNumber,
      description: `TapFX order ${orderNo(order.number)}: ${order.productName} x ${order.quantity}`,
    });
  } catch (e) {
    console.error(e);
    return fail("We couldn't start the payment. Please try again in a minute.");
  }
  await db
    .update(schema.orders)
    .set({ gateway: link.gateway, gatewayRef: link.ref, paymentUrl: link.url, paymentExpiresAt: link.expiresAt, updatedAt: Date.now() })
    .where(and(eq(schema.orders.id, order.id), eq(schema.orders.status, "pending_payment")));
  redirect(link.url);
}

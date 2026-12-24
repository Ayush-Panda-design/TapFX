import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import type { OrderRow } from "@/db/schema";
import { createPaymentLink } from "@/lib/payments";
import { orderNo } from "./status";

/**
 * The payment page for an order waiting for payment: its current link if it is still good for a minute, otherwise a
 * new one, saved on the order. Throws if the gateway can't be reached.
 */
export async function paymentUrlFor(order: OrderRow, payer: { name: string; contact: string }): Promise<string> {
  if (order.paymentUrl && (order.paymentExpiresAt ?? 0) > Date.now() + 60_000) return order.paymentUrl;
  const link = await createPaymentLink({
    id: order.id,
    number: order.number,
    total: order.total,
    email: order.email,
    name: payer.name,
    contact: payer.contact,
    description: `TapFX order ${orderNo(order.number)}: ${order.productName}${order.quantity > 1 ? ` x ${order.quantity}` : ""}`,
  });
  await db
    .update(schema.orders)
    .set({ gateway: link.gateway, gatewayRef: link.ref, paymentUrl: link.url, paymentExpiresAt: link.expiresAt, updatedAt: Date.now() })
    .where(and(eq(schema.orders.id, order.id), eq(schema.orders.status, "pending_payment")));
  return link.url;
}

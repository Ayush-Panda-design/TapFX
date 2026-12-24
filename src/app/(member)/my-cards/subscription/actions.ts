"use server";

import { and, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, schema } from "@/db";
import { planById, planName } from "@/lib/catalog";
import { newId } from "@/lib/ids";
import { paymentUrlFor } from "@/lib/orders/pay";
import { paymentMode } from "@/lib/payments";
import { rateLimit } from "@/lib/ratelimit";
import { requireUser } from "@/lib/session";

export type SubscribeState = { error?: string } | undefined;

/**
 * "Owner chooses a plan" (guide page 20). The plan is bought as an order, so it is paid on the gateway's own page
 * and only markPaid gives the period. The price comes from the catalogue, never from the form.
 */
export async function subscribeAction(_prev: SubscribeState, formData: FormData): Promise<SubscribeState> {
  const user = await requireUser();
  const plan = planById(String(formData.get("plan") ?? ""));
  if (!plan) return { error: "Choose a plan." };
  const idem = z.string().uuid().safeParse(formData.get("idempotencyKey"));
  if (!idem.success) return { error: "Please reload the page and try again." };
  if (!user.contactNumber) return { error: "Add your contact number in Account details first." };
  if (!paymentMode()) return { error: "Online payment isn't switched on yet. Please contact us to subscribe." };
  if (!(await rateLimit(`checkout:${user.id}`, 20, 60 * 60 * 1000)).ok) return { error: "Too many tries. Please try again in a while." };

  const [created] = await db
    .insert(schema.orders)
    .values({
      id: newId(),
      userId: user.id,
      idempotencyKey: idem.data,
      product: plan.id,
      productName: planName(plan),
      quantity: 1,
      unitPrice: plan.offerPrice,
      mrp: plan.price,
      deliveryCharge: 0,
      total: plan.offerPrice,
      details: { plan: plan.id },
      // Nothing is delivered: the name and number are only for the payment page.
      delivery: { fullName: user.name, contactNumber: user.contactNumber },
      email: user.email,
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
  if (!order || order.product !== plan.id) return { error: "Something went wrong. Please reload and try again." };
  if (order.status !== "pending_payment") redirect(`/orders/${order.id}`);
  let url;
  try {
    url = await paymentUrlFor(order, { name: user.name, contact: user.contactNumber });
  } catch (e) {
    console.error(e);
    return { error: "We couldn't start the payment. Please try again in a minute." };
  }
  redirect(url);
}

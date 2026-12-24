"use server";

import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, schema } from "@/db";
import { markPaid } from "@/lib/orders/service";
import { paymentMode } from "@/lib/payments";
import { requireUser } from "@/lib/session";

export async function payTest(orderId: string) {
  const user = await requireUser();
  if (paymentMode() !== "test" || !z.string().uuid().safeParse(orderId).success) return;
  const [order] = await db
    .select()
    .from(schema.orders)
    .where(and(eq(schema.orders.id, orderId), eq(schema.orders.userId, user.id), eq(schema.orders.gateway, "test")))
    .limit(1);
  if (!order?.gatewayRef) return;
  await markPaid({ orderId: order.id, gatewayRef: order.gatewayRef, paymentId: `test_pay_${randomUUID()}`, amountPaidPaise: order.total * 100 });
  redirect(`/orders/${order.id}`);
}

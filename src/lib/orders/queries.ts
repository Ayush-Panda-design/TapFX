import { and, desc, eq, gt, isNull, ne, or } from "drizzle-orm";
import { connection } from "next/server";
import { db, schema } from "@/db";
import type { OrderRow } from "@/db/schema";

/** The customer's orders. Unpaid checkouts are only listed while they can still be paid. */
export async function listOwnOrders(userId: string) {
  await connection();
  const o = schema.orders;
  return db
    .select()
    .from(o)
    .where(and(eq(o.userId, userId), or(ne(o.status, "pending_payment"), gt(o.paymentExpiresAt, Date.now()))))
    .orderBy(desc(o.createdAt))
    .limit(100);
}

export async function canStillPay(order: OrderRow): Promise<boolean> {
  await connection();
  return order.status === "pending_payment" && !!order.paymentUrl && (order.paymentExpiresAt ?? 0) > Date.now();
}

/** Opening a paid order in the admin panel clears its "new" alert. */
export async function markSeenByAdmin(order: OrderRow) {
  if (order.status === "pending_payment" || order.adminSeenAt !== null) return;
  await db.update(schema.orders).set({ adminSeenAt: Date.now() }).where(and(eq(schema.orders.id, order.id), isNull(schema.orders.adminSeenAt)));
}

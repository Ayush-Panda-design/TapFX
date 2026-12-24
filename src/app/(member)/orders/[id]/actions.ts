"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/db";
import { changeStatus } from "@/lib/orders/service";
import { requireUser } from "@/lib/session";

/** Step 8 of the order flow: the customer approves a custom design, and printing can start. */
export async function approveDesign(orderId: string) {
  const user = await requireUser();
  if (!z.string().uuid().safeParse(orderId).success) return;
  const [order] = await db
    .select()
    .from(schema.orders)
    .where(and(eq(schema.orders.id, orderId), eq(schema.orders.userId, user.id)))
    .limit(1);
  if (!order || order.status !== "waiting_approval") return;
  await changeStatus(order, "printing", { byUserId: user.id, note: "Design approved by customer", from: "waiting_approval" });
  revalidatePath(`/orders/${orderId}`);
}

"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/db";
import { createCards } from "@/lib/cards/service";
import { planById } from "@/lib/catalog";
import { ADMIN_STATUSES, PLAN_STATUSES } from "@/lib/orders/status";
import { changeStatus } from "@/lib/orders/service";
import { createPagesForOrder } from "@/lib/pages/service";
import { requireRole } from "@/lib/session";

export type UpdateState = { error?: string; message?: string; values?: Record<string, string> } | undefined;

const schemaIn = z.object({
  id: z.string().uuid(),
  status: z.enum(ADMIN_STATUSES as [string, ...string[]]),
  courier: z.string().trim().max(60),
  trackingNo: z.string().trim().max(60),
  note: z.string().trim().max(300),
});

export async function updateOrder(_prev: UpdateState, formData: FormData): Promise<UpdateState> {
  const admin = await requireRole("admin");
  const raw = Object.fromEntries([...formData].filter(([, v]) => typeof v === "string")) as Record<string, string>;
  const values = { status: raw.status ?? "", courier: (raw.courier ?? "").slice(0, 60), trackingNo: (raw.trackingNo ?? "").slice(0, 60), note: (raw.note ?? "").slice(0, 300) };
  const parsed = schemaIn.safeParse(raw);
  if (!parsed.success) return { error: "Check the fields and try again.", values };
  const { id, status, courier, trackingNo, note } = parsed.data;
  const [order] = await db.select().from(schema.orders).where(eq(schema.orders.id, id)).limit(1);
  if (!order || order.status === "pending_payment") return { error: "Only paid orders can be updated.", values };
  if (planById(order.product)) {
    if (!PLAN_STATUSES.includes(status as (typeof PLAN_STATUSES)[number])) return { error: "A plan order can only be Paid, Cancelled or Refunded.", values };
    if (status === "paid" && order.status !== "paid") return { error: "An ended plan can't be started again here. The customer can buy it again.", values };
  }
  if (status === "shipped" && !trackingNo) return { error: "Add the tracking number before marking it shipped.", values };
  await changeStatus(order, status as (typeof ADMIN_STATUSES)[number], { byUserId: admin.id, note, courier: courier || null, trackingNo: trackingNo || null });
  revalidatePath(`/admin/orders/${id}`);
  revalidatePath("/admin/orders");
  return { message: "Saved." };
}

export type MakeCardState = { error?: string } | undefined;

/**
 * A printed menu or business card ordered without a menu or profile of the customer's own: TapFX makes the card
 * for them (guide pages 15 and 19). It belongs to the customer at once; a business profile is published from the
 * checkout details, a menu waits for the customer's menu photos.
 */
export async function makeOrderCardAction(_prev: MakeCardState, formData: FormData): Promise<MakeCardState> {
  const admin = await requireRole("admin");
  const id = z.string().uuid().safeParse(formData.get("id"));
  if (!id.success) return { error: "Order not found." };
  const result = await db.transaction(async (tx) => {
    const [order] = await tx.select().from(schema.orders).where(eq(schema.orders.id, id.data)).limit(1).for("update");
    if (!order || (order.product !== "menu" && order.product !== "business")) return { error: "Order not found." };
    if (["pending_payment", "cancelled", "refunded"].includes(order.status)) return { error: "That order is not paid, or was cancelled." };
    if (order.forCardId) return { error: "This order already has its card." };
    const [card] = await createCards({ type: order.product, count: 1, byUserId: admin.id, ownerUserId: order.userId, orderId: order.id, state: "active" }, tx);
    await createPagesForOrder(tx, [card], order, admin.id);
    await tx.update(schema.orders).set({ forCardId: card.id, updatedAt: Date.now() }).where(eq(schema.orders.id, order.id));
    return {};
  });
  if (result.error) return result;
  revalidatePath(`/admin/orders/${id.data}`);
  revalidatePath("/my-cards", "layout");
  return undefined;
}

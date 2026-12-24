"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/db";
import { ADMIN_STATUSES } from "@/lib/orders/status";
import { changeStatus } from "@/lib/orders/service";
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
  if (status === "shipped" && !trackingNo) return { error: "Add the tracking number before marking it shipped.", values };
  await changeStatus(order, status as (typeof ADMIN_STATUSES)[number], { byUserId: admin.id, note, courier: courier || null, trackingNo: trackingNo || null });
  revalidatePath(`/admin/orders/${id}`);
  revalidatePath("/admin/orders");
  return { message: "Saved." };
}

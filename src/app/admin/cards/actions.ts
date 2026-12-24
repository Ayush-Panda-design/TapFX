"use server";

import { and, count, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, schema } from "@/db";
import { CARD_TYPES } from "@/db/schema";
import { checkCardDestination } from "@/lib/cards/destination";
import { changeLink, createCards, restartCard, stopCard } from "@/lib/cards/service";
import { emailField } from "@/lib/email-field";
import { requireRole } from "@/lib/session";

export type CardFormState = { error?: string; message?: string; values?: Record<string, string> } | undefined;

const strings = (fd: FormData) => Object.fromEntries([...fd].filter(([, v]) => typeof v === "string").map(([k, v]) => [k, String(v).slice(0, 2000)]));

const createSchema = z.object({
  type: z.enum(CARD_TYPES),
  count: z.coerce.number().int().min(1).max(20),
  link: z.string(),
  ownerEmail: z.union([z.literal(""), emailField]),
});

/** Single cards for testing and one-offs. Bulk generation with designs and PDF arrives in step 6. */
export async function createCardsAction(_prev: CardFormState, formData: FormData): Promise<CardFormState> {
  const admin = await requireRole("admin");
  const values = strings(formData);
  const parsed = createSchema.safeParse(values);
  if (!parsed.success) return { error: "Choose a card type and a number from 1 to 20.", values };
  const { type, count: n, link, ownerEmail } = parsed.data;

  let destination: string | null = null;
  if (link.trim()) {
    const d = checkCardDestination(link);
    if (!d.ok) return { error: d.error, values };
    destination = d.url;
  }
  let ownerUserId: string | null = null;
  if (ownerEmail) {
    const [owner] = await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.email, ownerEmail)).limit(1);
    if (!owner) return { error: "No account uses that email yet. Leave it empty, or ask the owner to log in once first.", values };
    ownerUserId = owner.id;
  }
  const created = await createCards({ type, count: n, byUserId: admin.id, destination, ownerUserId, state: ownerUserId ? "active" : "new" });
  revalidatePath("/admin/cards");
  if (created.length === 1) redirect(`/admin/cards/${created[0].id}`);
  return { message: `Created ${created.length} cards: ${created[0].serial} to ${created.at(-1)!.serial}.` };
}

const UUID = z.string().uuid();

async function loadCard(id: unknown) {
  const parsed = UUID.safeParse(id);
  if (!parsed.success) return null;
  const [card] = await db.select().from(schema.cards).where(eq(schema.cards.id, parsed.data)).limit(1);
  return card ?? null;
}

export async function changeLinkAction(_prev: CardFormState, formData: FormData): Promise<CardFormState> {
  const admin = await requireRole("admin");
  const values = strings(formData);
  const card = await loadCard(values.id);
  if (!card) return { error: "Card not found." };
  const d = checkCardDestination(values.link ?? "");
  if (!d.ok) return { error: d.error, values };
  await changeLink(card, d.url, admin.id);
  revalidatePath(`/admin/cards/${card.id}`);
  return { message: "Saved. The next tap or scan opens the new link." };
}

export async function stopCardAction(_prev: CardFormState, formData: FormData): Promise<CardFormState> {
  const admin = await requireRole("admin");
  const values = strings(formData);
  const card = await loadCard(values.id);
  if (!card) return { error: "Card not found." };
  await stopCard(card, (values.reason ?? "").trim().slice(0, 200), admin.id);
  revalidatePath(`/admin/cards/${card.id}`);
  return { message: "Card stopped. A tap now shows \"This card is not active\"." };
}

export async function restartCardAction(_prev: CardFormState, formData: FormData): Promise<CardFormState> {
  const admin = await requireRole("admin");
  const card = await loadCard(formData.get("id"));
  if (!card) return { error: "Card not found." };
  await restartCard(card, admin.id);
  revalidatePath(`/admin/cards/${card.id}`);
  return { message: "Card switched on again." };
}

/**
 * A paid online order gets its cards straight away, owned by the customer and already active, with the link
 * the customer gave at checkout (guide page 9: "The link is already set for an online order").
 */
export async function createOrderCardsAction(orderId: string) {
  const admin = await requireRole("admin");
  if (!UUID.safeParse(orderId).success) return;
  const [order] = await db.select().from(schema.orders).where(eq(schema.orders.id, orderId)).limit(1);
  if (!order || order.status === "pending_payment" || order.status === "cancelled" || order.status === "refunded") return;
  if (!(CARD_TYPES as readonly string[]).includes(order.product)) return;

  // Lock the order row so two clicks cannot create the cards twice.
  await db.transaction(async (tx) => {
    await tx.execute(sql`select id from orders where id = ${order.id} for update`);
    const [{ existing }] = await tx.select({ existing: count() }).from(schema.cards).where(and(eq(schema.cards.orderId, order.id)));
    if (existing > 0) return;
    const link = order.details.link1 ? checkCardDestination(order.details.link1) : null;
    await createCards({
      type: order.product as (typeof CARD_TYPES)[number],
      count: order.quantity,
      byUserId: admin.id,
      design: order.details.design ?? order.details.format ?? null,
      destination: link?.ok ? link.url : null,
      ownerUserId: order.userId,
      orderId: order.id,
      state: "active",
    }, tx);
  });
  revalidatePath(`/admin/orders/${order.id}`);
}

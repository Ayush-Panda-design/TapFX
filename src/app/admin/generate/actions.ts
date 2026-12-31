"use server";

import { count, eq, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, schema } from "@/db";
import type { BatchDesign } from "@/db/schema";
import { normaliseLogo, tapfxLogoDataUri } from "@/lib/cards/assets";
import { cardLayout } from "@/lib/cards/layout";
import { cardLink, formatSerial } from "@/lib/cards/meta";
import { cardScans } from "@/lib/cards/pdf";
import { checkCardDestination } from "@/lib/cards/destination";
import { printable } from "@/lib/cards/print-text";
import { qrColourOk } from "@/lib/cards/qr-style";
import { createCards } from "@/lib/cards/service";
import { GENERATOR_TYPES, MAX_BATCH, templateById } from "@/lib/cards/templates";
import { newId, newShortCode } from "@/lib/ids";
import { createPagesForOrder } from "@/lib/pages/service";
import { validateFields } from "@/lib/orders/validate";
import { hexColor } from "@/lib/qr/style";
import { requireRole } from "@/lib/session";

export type GenerateState = { error?: string; values?: Record<string, string> } | undefined;


const input = z.object({
  type: z.enum(GENERATOR_TYPES),
  mode: z.enum(["single", "bulk"]),
  quantity: z.coerce.number().int().min(1).max(MAX_BATCH),
  template: z.string().max(60),
  qrShape: z.enum(["square", "rounded", "dots"]),
  qrColour: hexColor,
  qrLogo: z.enum(["none", "tapfx", "custom"]),
  link: z.string().max(2000),
  orderId: z.union([z.literal(""), z.string().uuid()]),
  magicName: z.string().trim().max(40),
  colour1: hexColor,
  colour2: hexColor,
});

/**
 * Generates a batch (guide page 24): serial numbers, random short links and the design for the print PDF.
 * With an order, the cards belong to its customer and are active at once, opening the link from checkout.
 */
export async function generateCards(_prev: GenerateState, formData: FormData): Promise<GenerateState> {
  const admin = await requireRole("admin");
  const values = Object.fromEntries([...formData].filter(([, v]) => typeof v === "string").map(([k, v]) => [k, String(v).slice(0, 2000)]));
  const fail = (error: string) => ({ error, values });
  const parsed = input.safeParse(values);
  if (!parsed.success) return fail("Check the choices and try again.");
  const v = parsed.data;

  const tpl = templateById(v.template);
  if (!tpl || tpl.type !== v.type) return fail("Choose a card design for this card type.");
  if (!qrColourOk(v.qrColour)) return fail("That QR colour is too light to scan reliably. Choose a darker colour.");

  let order: typeof schema.orders.$inferSelect | null = null;
  if (v.orderId) {
    [order] = await db.select().from(schema.orders).where(eq(schema.orders.id, v.orderId)).limit(1);
    if (!order || ["pending_payment", "cancelled", "refunded"].includes(order.status)) return fail("That order is not paid, or was cancelled.");
    if (order.product !== v.type) return fail("The card type must match the order.");
  }
  const quantity = order ? order.quantity : v.mode === "single" ? 1 : v.quantity;
  if (!order && v.mode === "bulk" && quantity < 2) return fail("For one card choose Single.");

  let destination: string | null = null;
  const rawLink = v.link.trim() || order?.details.link1 || "";
  if (rawLink) {
    const d = checkCardDestination(rawLink);
    if (!d.ok) return fail(d.error);
    destination = d.url;
  }

  // Logo: uploaded here, or the one from the order.
  let logo: string | null = null;
  const upload = formData.get("logo");
  if (upload instanceof File && upload.size > 0) {
    const r = await validateFields([{ key: "logo", label: "Logo", type: "logo" }], formData);
    if (!r.ok) return fail(r.error);
    logo = r.values.logo ? await normaliseLogo(r.values.logo) : null;
    if (!logo) return fail("That logo could not be read. Use a PNG, JPG or WebP file.");
  } else if (order?.details.logo) {
    logo = await normaliseLogo(order.details.logo);
  }
  if (v.qrLogo === "custom" && !logo) return fail("Upload the logo to put in the centre of the QR.");

  const design: BatchDesign = {
    template: tpl.id,
    qr: { shape: v.qrShape, color: v.qrColour.toLowerCase(), logo: v.qrLogo },
    ...(v.type === "magic" ? { magic: { name: v.magicName || order?.details.name?.slice(0, 40) || "", colour1: v.colour1.toLowerCase(), colour2: v.colour2.toLowerCase() } } : {}),
  };

  if (design.magic && !printable(design.magic.name)) return fail("The name on the card can only be printed in English letters. Clear it or type it in English letters; a name in another language can be part of the logo picture.");

  // QR design check (guide page 24) on a sample card before any serial number is used.
  const sampleLink = cardLink({ type: v.type, shortCode: newShortCode(8) });
  const sample = cardLayout(tpl, { link: sampleLink, serial: formatSerial(v.type, 1), design, logo, tapfxLogo: await tapfxLogoDataUri() });
  if (!(await cardScans(sample, sampleLink))) return fail("This QR design did not scan in the check on the card. Try a darker colour, no centre logo or another QR shape.");

  const batchId = newId();
  const result = await db.transaction(async (tx) => {
    if (order) {
      // One set of cards per order, even if two admins press Generate together.
      await tx.execute(sql`select id from orders where id = ${order.id} for update`);
      const [{ n }] = await tx.select({ n: count() }).from(schema.cards).where(eq(schema.cards.orderId, order.id));
      if (n > 0) return { error: "This order already has its cards." };
    }
    await tx.insert(schema.cardBatches).values({ id: batchId, type: v.type, count: quantity, firstSerial: "", lastSerial: "", design, logo, orderId: order?.id ?? null, createdBy: admin.id });
    const created = await createCards(
      { type: v.type, count: quantity, byUserId: admin.id, design: tpl.id, destination, ownerUserId: order?.userId ?? null, orderId: order?.id ?? null, batchId, state: order ? "active" : "new" },
      tx,
    );
    // An ordered Master or Magic card opens its own multi-link page from the first tap.
    if (order) await createPagesForOrder(tx, created, order, admin.id);
    await tx.update(schema.cardBatches).set({ firstSerial: created[0].serial, lastSerial: created.at(-1)!.serial }).where(eq(schema.cardBatches.id, batchId));
    return { ok: true as const };
  });
  if ("error" in result) return fail(result.error!);
  redirect(`/admin/generate/${batchId}`);
}

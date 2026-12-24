import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import type { BatchDesign, CardRow } from "@/db/schema";
import { tapfxLogoDataUri, tapfxWordmarks } from "./assets";
import { printDetailsForCard } from "./digital-print";
import type { CardContent } from "./layout";
import { templateById, templatesFor, type CardTemplate } from "./templates";

/**
 * A batch's design, or a plain default for cards made before the generator existed. Menu and business cards print
 * the TapFX design with their details (from the order, or the card's page).
 */
export async function printSetup(card: Pick<CardRow, "id" | "type" | "design" | "batchId">): Promise<{ tpl: CardTemplate; content: Omit<CardContent, "link" | "serial"> } | null> {
  const batch = card.batchId ? (await db.select().from(schema.cardBatches).where(eq(schema.cardBatches.id, card.batchId)).limit(1))[0] : undefined;
  const design: BatchDesign = batch?.design ?? {
    template: templateById(card.design ?? "")?.id ?? templatesFor(card.type)[0]?.id ?? "",
    qr: { shape: "square", color: "#000000", logo: "none" },
  };
  const tpl = templateById(design.template);
  if (!tpl) return null;
  if (card.type === "menu" || card.type === "business") {
    const info = await printDetailsForCard(card);
    if (!info) return null;
    return { tpl, content: { design: { ...design, details: info.details }, logo: info.logo, tapfxLogo: await tapfxLogoDataUri(), wordmark: await tapfxWordmarks() } };
  }
  return { tpl, content: { design, logo: batch?.logo ?? null, tapfxLogo: await tapfxLogoDataUri() } };
}

export async function loadBatch(id: string) {
  const [batch] = await db.select().from(schema.cardBatches).where(eq(schema.cardBatches.id, id)).limit(1);
  if (!batch) return null;
  const cards = await db
    .select({ id: schema.cards.id, serial: schema.cards.serial, shortCode: schema.cards.shortCode, type: schema.cards.type, state: schema.cards.state, stoppedAt: schema.cards.stoppedAt, destination: schema.cards.destination, opens: schema.cards.opens, ownerUserId: schema.cards.ownerUserId })
    .from(schema.cards)
    .where(eq(schema.cards.batchId, id))
    .orderBy(asc(schema.cards.number));
  return { batch, cards };
}

import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { activationCodesCsv, csvResponse } from "@/lib/cards/csv";
import { requireRole } from "@/lib/session";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Activation codes of the cards in a transfer that are still waiting for their customer. */
export async function GET(_req: Request, ctx: RouteContext<"/admin/transfer/[id]/codes">) {
  await requireRole("admin");
  const { id } = await ctx.params;
  if (!UUID.test(id)) return new Response("Not found", { status: 404 });
  const [t] = await db.select({ number: schema.cardTransfers.number }).from(schema.cardTransfers).where(eq(schema.cardTransfers.id, id)).limit(1);
  if (!t) return new Response("Not found", { status: 404 });
  const c = schema.cards;
  const cards = await db.select({ serial: c.serial, type: c.type, shortCode: c.shortCode, activationCode: c.activationCode }).from(c).where(eq(c.transferId, id)).orderBy(asc(c.number));
  return csvResponse(activationCodesCsv(cards), `TapFX-transfer-${t.number}-activation-codes.csv`);
}

import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { activationCodesCsv, csvResponse } from "@/lib/cards/csv";
import { requireRole } from "@/lib/session";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Activation codes of a batch's cards that nobody has activated yet, for the card pack inserts. */
export async function GET(_req: Request, ctx: RouteContext<"/admin/generate/[id]/codes">) {
  await requireRole("admin");
  const { id } = await ctx.params;
  if (!UUID.test(id)) return new Response("Not found", { status: 404 });
  const [batch] = await db.select({ number: schema.cardBatches.number }).from(schema.cardBatches).where(eq(schema.cardBatches.id, id)).limit(1);
  if (!batch) return new Response("Not found", { status: 404 });
  const c = schema.cards;
  const cards = await db.select({ serial: c.serial, type: c.type, shortCode: c.shortCode, activationCode: c.activationCode }).from(c).where(eq(c.batchId, id)).orderBy(asc(c.number));
  return csvResponse(activationCodesCsv(cards), `TapFX-batch-${batch.number}-activation-codes.csv`);
}

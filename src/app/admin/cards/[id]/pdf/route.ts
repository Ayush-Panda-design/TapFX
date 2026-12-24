import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { printSetup } from "@/lib/cards/batch";
import { cardLink } from "@/lib/cards/meta";
import { buildPrintPdf } from "@/lib/cards/pdf";
import { requireRole } from "@/lib/session";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Reprint one card, with its batch's design (admin only). */
export async function GET(_req: Request, ctx: RouteContext<"/admin/cards/[id]/pdf">) {
  await requireRole("admin");
  const { id } = await ctx.params;
  if (!UUID.test(id)) return new Response("Not found", { status: 404 });
  const [card] = await db.select().from(schema.cards).where(eq(schema.cards.id, id)).limit(1);
  const setup = card && (await printSetup(card));
  if (!card || !setup) return new Response("Not found", { status: 404 });
  const r = await buildPrintPdf(setup.tpl, [{ serial: card.serial, link: cardLink(card) }], setup.content, `TapFX card ${card.serial}`);
  if (!r.ok) return new Response("The QR did not scan in the check, so no PDF was made.", { status: 422 });
  return new Response(Buffer.from(r.pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${card.serial}.pdf"`, "Cache-Control": "private, no-store" },
  });
}

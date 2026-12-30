import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { normaliseLogo, tapfxLogoDataUri, tapfxWordmarks } from "@/lib/cards/assets";
import { detailsFromOrder } from "@/lib/cards/digital-print";
import { cardLink } from "@/lib/cards/meta";
import { buildPrintPdf } from "@/lib/cards/pdf";
import { templatesFor } from "@/lib/cards/templates";
import { requireRole } from "@/lib/session";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Print file for a menu or business card order (admin only): as many copies as ordered of the customer's card, in
 * the TapFX design with the details from checkout. Every copy has the same QR and link, so all open the same page.
 * `?table=1` numbers the tables of a menu card from 1; without it the table box is left white.
 */
export async function GET(req: Request, ctx: RouteContext<"/admin/orders/[id]/pdf">) {
  await requireRole("admin");
  const { id } = await ctx.params;
  if (!UUID.test(id)) return new Response("Not found", { status: 404 });
  const [order] = await db.select().from(schema.orders).where(eq(schema.orders.id, id)).limit(1);
  if (!order?.forCardId || ["pending_payment", "cancelled", "refunded"].includes(order.status)) return new Response("Not found", { status: 404 });
  const [card] = await db.select().from(schema.cards).where(eq(schema.cards.id, order.forCardId)).limit(1);
  const tpl = card && templatesFor(card.type)[0];
  if (!card || !tpl) return new Response("Not found", { status: 404 });
  const content = {
    design: { template: tpl.id, qr: { shape: "square" as const, color: "#000000", logo: "none" as const }, details: detailsFromOrder(order.details) },
    logo: order.details.logo ? await normaliseLogo(order.details.logo) : null,
    tapfxLogo: await tapfxLogoDataUri(),
    wordmark: await tapfxWordmarks(),
  };
  const from = card.type === "menu" ? Number(/^\d{1,3}$/.exec(new URL(req.url).searchParams.get("table") ?? "")?.[0] ?? 0) : 0;
  const copies = Array.from({ length: order.quantity }, (_, i) => ({ serial: card.serial, link: cardLink(card), ...(from ? { table: `Table ${String(from + i).padStart(2, "0")}` } : {}) }));
  const r = await buildPrintPdf(tpl, copies, content, `TapFX order ${order.number}: ${card.serial} x ${order.quantity}`);
  if (!r.ok) return new Response("The QR did not scan in the check, so no PDF was made.", { status: 422 });
  return new Response(Buffer.from(r.pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="order-${order.number}-${card.serial}.pdf"`, "Cache-Control": "private, no-store" },
  });
}

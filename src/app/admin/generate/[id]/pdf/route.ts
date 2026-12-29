import { loadBatch } from "@/lib/cards/batch";
import { buildPrintPdf } from "@/lib/cards/pdf";
import { cardLink } from "@/lib/cards/meta";
import { templateById } from "@/lib/cards/templates";
import { tapfxLogoDataUri } from "@/lib/cards/assets";
import { requireRole } from "@/lib/session";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The print-ready PDF of a whole batch (admin only). */
export async function GET(_req: Request, ctx: RouteContext<"/admin/generate/[id]/pdf">) {
  await requireRole("admin");
  const { id } = await ctx.params;
  if (!UUID.test(id)) return new Response("Not found", { status: 404 });
  const data = await loadBatch(id);
  const tpl = data && templateById(data.batch.design.template);
  if (!data || !tpl || !data.cards.length) return new Response("Not found", { status: 404 });
  const { batch, cards } = data;
  const r = await buildPrintPdf(
    tpl,
    cards.map((c) => ({ serial: c.serial, link: cardLink(c) })),
    { design: batch.design, logo: batch.logo, tapfxLogo: await tapfxLogoDataUri() },
    `TapFX cards ${batch.firstSerial} to ${batch.lastSerial}`,
  );
  if (!r.ok) return new Response(`The QR of ${r.serial} did not scan in the check, so no PDF was made. Generate the cards again with a darker colour, no centre logo or another QR shape.`, { status: 422, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  const name = batch.count > 1 ? `${batch.firstSerial}-to-${batch.lastSerial.slice(-6)}.pdf` : `${batch.firstSerial}.pdf`;
  return new Response(Buffer.from(r.pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "private, no-store" },
  });
}

import { loadBatch } from "@/lib/cards/batch";
import { CARD_TYPE_LABEL, cardLink } from "@/lib/cards/meta";
import { requireRole } from "@/lib/session";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Quote every cell; a leading = + - @ is neutralised so spreadsheets never run it as a formula. */
const cell = (s: string) => `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;

/** NFC link list: the link to write on each card's chip, by serial number. */
export async function GET(_req: Request, ctx: RouteContext<"/admin/generate/[id]/csv">) {
  await requireRole("admin");
  const { id } = await ctx.params;
  if (!UUID.test(id)) return new Response("Not found", { status: 404 });
  const data = await loadBatch(id);
  if (!data) return new Response("Not found", { status: 404 });
  const rows = [["serial_no", "type", "nfc_link"], ...data.cards.map((c) => [c.serial, CARD_TYPE_LABEL[c.type], cardLink(c)])];
  const csv = rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
  return new Response(csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="TapFX-batch-${data.batch.number}-nfc-links.csv"`, "Cache-Control": "private, no-store" },
  });
}

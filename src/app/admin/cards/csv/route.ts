import { csvResponse, toCsv } from "@/lib/cards/csv";
import { CARD_TYPE_LABEL, cardLink, cardStatus, STATUS_LABEL } from "@/lib/cards/meta";
import { indiaDate } from "@/lib/reports/period";
import { cardFilters, searchCards } from "@/lib/reports/cards";
import { requireRole } from "@/lib/session";

/** Card activity for Excel (guide page 30): every card with its owner, client, status and scans. */
export async function GET(req: Request) {
  await requireRole("admin");
  const sp = new URL(req.url).searchParams;
  const rows = await searchCards(cardFilters((k) => sp.get(k) ?? undefined), 20_000);
  const csv = toCsv([
    ["serial_no", "type", "card_link", "owner_email", "client_email", "opens", "status", "scans_30_days", "scans_total", "last_scan", "activated", "created"],
    ...rows.map((r) => [
      r.serial,
      CARD_TYPE_LABEL[r.type],
      cardLink(r),
      r.ownerEmail ?? "",
      r.clientEmail ?? "",
      r.opens === "page" ? "Multi-link page" : (r.destination ?? ""),
      STATUS_LABEL[cardStatus(r)],
      String(r.scans30),
      String(r.scans),
      r.lastScan ? indiaDate(r.lastScan) : "",
      r.activatedAt ? indiaDate(r.activatedAt) : "",
      indiaDate(r.createdAt),
    ]),
  ]);
  return csvResponse("\uFEFF" + csv, "TapFX-cards.csv");
}

import type { CardRow } from "@/db/schema";
import { formatActivationCode } from "./activation";
import { CARD_TYPE_LABEL, cardLink } from "./meta";

/** Quote every cell; a leading = + - @ is neutralised so spreadsheets never run it as a formula. A plain number like -1250 stays a number. */
const cell = (s: string) => `"${(/^[=+\-@]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;

export const toCsv = (rows: string[][]) => rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";

export function csvResponse(csv: string, filename: string) {
  return new Response(csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${filename}"`, "Cache-Control": "private, no-store" },
  });
}

/** For the card pack inserts: each card's one-time activation code (guide page 25). Activated cards have none. */
export function activationCodesCsv(cards: Pick<CardRow, "serial" | "type" | "shortCode" | "activationCode">[]) {
  return toCsv([
    ["serial_no", "type", "activation_code", "card_link"],
    ...cards.filter((c) => c.activationCode).map((c) => [c.serial, CARD_TYPE_LABEL[c.type], formatActivationCode(c.activationCode!), cardLink(c)]),
  ]);
}

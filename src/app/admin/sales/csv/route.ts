import { connection } from "next/server";
import { csvResponse, toCsv } from "@/lib/cards/csv";
import { CARD_TYPE_LABEL } from "@/lib/cards/meta";
import { EXPENSE_LABEL } from "@/lib/reports/expenses";
import { salesFilters } from "@/lib/reports/filters";
import { loadMonthReport } from "@/lib/reports/queries";
import { requireRole } from "@/lib/session";

const KIND = { order: "Online order", refund: "Refund", transfer: "Transfer sale", subscription: "Subscription" } as const;

/**
 * One month of sales and expenses for Excel (guide page 30). Money in is positive and money out negative,
 * so the sum of the amount column is the month's profit.
 */
export async function GET(req: Request) {
  await requireRole("admin");
  await connection();
  const sp = new URL(req.url).searchParams;
  const { month, type } = salesFilters(sp, Date.now());
  const { lines, expenses } = await loadMonthReport(month, type);
  const csv = toCsv([
    ["date", "kind", "reference", "buyer_or_category", "card_type", "cards", "amount_inr", "note"],
    ...lines.map((l) => [l.date, KIND[l.kind], l.ref, l.who, l.types.map((x) => CARD_TYPE_LABEL[x]).join(" + "), String(l.cards), String(l.amount), ""]),
    ...expenses.map((e) => [e.date, "Expense", "", EXPENSE_LABEL[e.category], "", "", String(-e.amount), e.note ?? ""]),
  ]);
  return csvResponse("\uFEFF" + csv, `TapFX-sales-${month}${type ? `-${type}` : ""}.csv`);
}

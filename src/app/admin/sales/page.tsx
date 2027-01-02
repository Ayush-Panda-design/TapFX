import type { Metadata } from "next";
import Link from "next/link";
import { CARD_TYPES } from "@/db/schema";
import { MonthPicker } from "@/components/reports/month-picker";
import { Stat } from "@/components/reports/stat";
import { Card, LinkButton, Select } from "@/components/ui";
import { formatRupees } from "@/lib/catalog";
import { CARD_TYPE_LABEL } from "@/lib/cards/meta";
import { EXPENSE_LABEL } from "@/lib/reports/expenses";
import { salesFilters } from "@/lib/reports/filters";
import { indiaDate, monthLong, monthOptions } from "@/lib/reports/period";
import { loadMonthReport } from "@/lib/reports/queries";
import { requestTime } from "@/lib/reports/now";
import { requireRole } from "@/lib/session";
import { DeleteExpense } from "./delete-expense";
import { ExpenseForm } from "./expense-form";

export const metadata: Metadata = { title: "Sales and expenses" };

const KIND = { order: "Online order", refund: "Refund", transfer: "Transfer sale", subscription: "Subscription" } as const;
const day = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const showDate = (d: string) => day.format(new Date(`${d}T00:00:00Z`));

/** Sales and expenses for one month (guide page 30): every line that makes up the totals, and the expense entries. */
export default async function SalesPage({ searchParams }: PageProps<"/admin/sales">) {
  await requireRole("admin");
  const sp = await searchParams;
  const now = await requestTime();
  const { month, type } = salesFilters({ get: (k) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined) }, now);
  const { lines, expenses, totals: t } = await loadMonthReport(month, type);
  const name = monthLong(month);
  const query = new URLSearchParams({ month, ...(type && { type }) });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl">Sales and expenses</h1>
          <p className="mt-1 text-muted-foreground">Every rupee in and out for {name}. Profit is sales minus expenses.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <MonthPicker month={month} options={monthOptions(now)} hidden={{ type: type ?? "" }} />
          <LinkButton href={`/admin/sales/csv?${query}`} variant="secondary">
            Download CSV
          </LinkButton>
        </div>
      </div>

      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <li>
          <Stat label="Sales" value={formatRupees(t.net)} hint={t.refunds ? `${formatRupees(t.sales)} less ${formatRupees(t.refunds)} refunded` : "No refunds"} />
        </li>
        <li>
          <Stat label="Cards sold" value={t.cardsSold.toLocaleString("en-IN")} hint="Paid orders and sold transfers" />
        </li>
        <li>
          <Stat label="Expenses" value={formatRupees(t.expenses)} hint={`${expenses.length} ${expenses.length === 1 ? "entry" : "entries"}`} />
        </li>
        <li>
          <Stat label="Profit" value={<span className={t.profit < 0 ? "text-danger" : undefined}>{formatRupees(t.profit)}</span>} hint={type ? `${CARD_TYPE_LABEL[type]} sales minus all expenses` : "Sales minus expenses"} />
        </li>
      </ul>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-5">
          <h2 className="text-lg">Sales</h2>
          <form className="flex gap-2">
            <input type="hidden" name="month" value={month} />
            <Select name="type" defaultValue={type ?? ""} className="w-auto" aria-label="Card type">
              <option value="">All card types</option>
              {CARD_TYPES.map((c) => (
                <option key={c} value={c}>
                  {CARD_TYPE_LABEL[c]}
                </option>
              ))}
            </Select>
            <button className="h-10 cursor-pointer rounded-full border border-border px-4 text-sm font-medium hover:bg-muted">Filter</button>
          </form>
        </div>
        <div className="relative mt-3 overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-y border-border bg-muted/50 text-muted-foreground">
              <tr>
                {["Date", "What", "Reference", "Buyer", "Card type", "Cards", "Amount"].map((h) => (
                  <th key={h} className={`px-4 py-2.5 font-medium ${h === "Cards" || h === "Amount" ? "text-right" : ""}`}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {lines.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                    No sales in {name}.
                  </td>
                </tr>
              )}
              {lines.map((l) => (
                <tr key={`${l.kind}-${l.id}`}>
                  <td className="px-4 py-2.5 whitespace-nowrap">{showDate(l.date)}</td>
                  <td className="px-4 py-2.5">{KIND[l.kind]}</td>
                  <td className="px-4 py-2.5 whitespace-nowrap">
                    {l.kind === "transfer" ? (
                      l.ref
                    ) : (
                      <Link href={`/admin/orders/${l.id}`} className="text-primary hover:underline">
                        {l.ref}
                      </Link>
                    )}
                  </td>
                  <td className="max-w-56 truncate px-4 py-2.5">{l.who}</td>
                  <td className="px-4 py-2.5">{l.types.map((x) => CARD_TYPE_LABEL[x]).join(", ") || "—"}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{l.cards}</td>
                  <td className={`px-4 py-2.5 text-right font-medium tabular-nums ${l.amount < 0 ? "text-danger" : ""}`}>{formatRupees(l.amount)}</td>
                </tr>
              ))}
            </tbody>
            {lines.length > 0 && (
              <tfoot className="border-t border-border bg-muted/30 font-semibold">
                <tr>
                  <td colSpan={5} className="px-4 py-2.5">
                    Total
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{t.cardsSold}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{formatRupees(t.net)}</td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <h2 className="px-5 pt-5 text-lg">Expenses</h2>
        <div className="relative mt-3 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-y border-border bg-muted/50 text-muted-foreground">
              <tr>
                {["Date", "Category", "Note", "Added by", "Amount", ""].map((h, i) => (
                  <th key={i} className={`px-4 py-2.5 font-medium ${h === "Amount" ? "text-right" : ""}`}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {expenses.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                    No expenses entered for {name}.
                  </td>
                </tr>
              )}
              {expenses.map((e) => (
                <tr key={e.id}>
                  <td className="px-4 py-2.5 whitespace-nowrap">{showDate(e.date)}</td>
                  <td className="px-4 py-2.5">{EXPENSE_LABEL[e.category]}</td>
                  <td className="max-w-64 truncate px-4 py-2.5">{e.note ?? "—"}</td>
                  <td className="max-w-48 truncate px-4 py-2.5 text-muted-foreground">{e.byEmail ?? "—"}</td>
                  <td className="px-4 py-2.5 text-right font-medium tabular-nums">{formatRupees(e.amount)}</td>
                  <td className="px-4 py-2.5 text-right">
                    <DeleteExpense id={e.id} label={`the ${EXPENSE_LABEL[e.category]} expense of ${formatRupees(e.amount)}`} />
                  </td>
                </tr>
              ))}
            </tbody>
            {expenses.length > 0 && (
              <tfoot className="border-t border-border bg-muted/30 font-semibold">
                <tr>
                  <td colSpan={4} className="px-4 py-2.5">
                    Total
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{formatRupees(t.expenses)}</td>
                  <td />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </Card>

      <Card className="scroll-mt-24 p-6">
        <h2 id="add-expense" className="scroll-mt-24 text-lg">
          Add an expense
        </h2>
        <p className="mt-1 mb-4 text-sm text-muted-foreground">Whole rupees. It counts in the month of its date.</p>
        <ExpenseForm today={indiaDate(now)} />
      </Card>

      <p className="text-sm text-muted-foreground">
        How it is counted: an online order counts on the day it was paid; a refund takes it off on the day the order was marked Refunded; a transfer counts on its date when it has a sale amount. Subscription payments will be added with the AI plans.
      </p>
    </div>
  );
}

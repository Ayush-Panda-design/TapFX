import type { Metadata } from "next";
import { and, count, eq, isNull } from "drizzle-orm";
import Link from "next/link";
import { db, schema } from "@/db";
import { CardStatusBadge } from "@/components/card-view";
import { SalesChart } from "@/components/reports/sales-chart";
import { MonthPicker } from "@/components/reports/month-picker";
import { Stat } from "@/components/reports/stat";
import { Card, LinkButton } from "@/components/ui";
import { formatRupees } from "@/lib/catalog";
import { CARD_TYPE_LABEL } from "@/lib/cards/meta";
import { addMonths, monthLong, monthOptions, monthShort, monthsUpTo, parseMonth } from "@/lib/reports/period";
import { loadAllTimeSales, loadCardStats, loadExpenses, loadSaleLines } from "@/lib/reports/queries";
import { byMonth, linesInMonth, scanRate, totals } from "@/lib/reports/sales";
import { requestTime } from "@/lib/reports/now";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Admin dashboard" };

const num = (n: number) => n.toLocaleString("en-IN");
const CHART_MONTHS = 6;

/** Dashboard (guide page 30): cards, users, scans and money for one month, plus the last six months of sales. */
export default async function AdminDashboard({ searchParams }: PageProps<"/admin">) {
  await requireRole("admin");
  const sp = await searchParams;
  const now = await requestTime();
  const month = parseMonth(typeof sp.month === "string" ? sp.month : undefined, now);
  const first = addMonths(month, -(CHART_MONTHS - 1));
  const o = schema.orders;

  const [[{ newOrders }], stats, allTime, lines, expenses] = await Promise.all([
    db.select({ newOrders: count() }).from(o).where(and(eq(o.status, "paid"), isNull(o.adminSeenAt))),
    loadCardStats(month),
    loadAllTimeSales(),
    loadSaleLines(first, month),
    loadExpenses(first, month),
  ]);
  const m = totals(linesInMonth(lines, month), expenses.filter((e) => e.date.startsWith(`${month}-`)));
  const chart = byMonth(lines, expenses, monthsUpTo(month, CHART_MONTHS)).map((d) => ({ ...d, label: monthShort(d.month) }));
  const active = stats.cards.active;
  const name = monthLong(month);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl">Dashboard</h1>
          <p className="mt-1 text-muted-foreground">Every card, every user and the money in one place.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <MonthPicker month={month} options={monthOptions(now)} />
          <LinkButton href={`/admin/sales?month=${month}#add-expense`}>Add expense</LinkButton>
        </div>
      </div>

      {newOrders > 0 && (
        <Link href="/admin/orders?status=new" className="block rounded-xl border border-primary/40 bg-primary-soft px-5 py-4 font-medium text-primary hover:bg-primary-soft/70">
          {newOrders === 1 ? "1 new order" : `${newOrders} new orders`} waiting to be opened →
        </Link>
      )}

      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <li>
          <Stat label="Cards generated" value={num(stats.cards.total)} hint={`${num(stats.cards.inMonth)} in ${name} · ${num(stats.cards.free)} free menus and business cards`} />
        </li>
        <li>
          <Stat label="Cards sold" value={num(m.cardsSold)} hint={`In ${name} · ${num(allTime.cardsSold)} since the start`} />
        </li>
        <li>
          <Stat label="Active users" value={num(stats.activeUsers)} hint="Card owners with a scan in the last 30 days" />
        </li>
        <li>
          <Stat label="Scans" value={num(stats.scans.inMonth)} hint={`In ${name}, by people (bots left out)`} />
        </li>
        <li>
          <Stat label="Total sales" value={formatRupees(allTime.net)} hint="Since the start, minus refunds" />
        </li>
        <li>
          <Stat label={`Sales, ${monthShort(month)}`} value={formatRupees(m.net)} hint={m.refunds ? `${formatRupees(m.sales)} less ${formatRupees(m.refunds)} refunded` : "Paid orders and sold transfers"} />
        </li>
        <li>
          <Stat label={`Expenses, ${monthShort(month)}`} value={formatRupees(m.expenses)} hint={<Link href={`/admin/sales?month=${month}`} className="text-primary hover:underline">See entries</Link>} />
        </li>
        <li>
          <Stat label={`Profit, ${monthShort(month)}`} value={<span className={m.profit < 0 ? "text-danger" : undefined}>{formatRupees(m.profit)}</span>} hint="Sales minus expenses" />
        </li>
      </ul>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="text-lg">Sales and expenses</h2>
          <p className="mb-4 text-sm text-muted-foreground">
            {monthShort(first)} to {name}
          </p>
          <SalesChart data={chart} />
        </Card>

        <Card className="overflow-hidden">
          <div className="flex items-baseline justify-between gap-3 px-5 pt-5">
            <h2 className="text-lg">Card activity</h2>
            <Link href="/admin/cards" className="text-sm text-primary hover:underline">
              All cards →
            </Link>
          </div>
          <p className="px-5 text-sm text-muted-foreground">Most scanned in {name}</p>
          <div className="relative mt-3 overflow-x-auto">
            <table className="w-full min-w-[440px] text-left text-sm">
              <thead className="border-y border-border bg-muted/50 text-muted-foreground">
                <tr>
                  {["Serial no.", "Owner", "Scans", "Status"].map((h) => (
                    <th key={h} className="px-4 py-2 font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {stats.top.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-muted-foreground">
                      No scans in {name}.
                    </td>
                  </tr>
                )}
                {stats.top.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-2.5 font-semibold whitespace-nowrap">
                      <Link href={`/admin/cards/${c.id}`} className="text-primary hover:underline">
                        {c.serial}
                      </Link>
                      <span className="ml-2 text-xs font-normal text-muted-foreground">{CARD_TYPE_LABEL[c.type]}</span>
                    </td>
                    <td className="max-w-48 truncate px-4 py-2.5">{c.ownerName || c.ownerEmail || <span className="text-muted-foreground">Nobody yet</span>}</td>
                    <td className="px-4 py-2.5 tabular-nums">{num(c.scans)}</td>
                    <td className="px-4 py-2.5">
                      <CardStatusBadge card={c} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      <Card className="p-5">
        <h2 className="text-lg">Scan rate</h2>
        <p className="text-sm text-muted-foreground">
          Scans per active card ({num(active)} {active === 1 ? "card is" : "cards are"} active and switched on).
        </p>
        <dl className="mt-4 grid grid-cols-3 gap-3">
          {[
            ["Last day", stats.scans.day],
            ["Last 7 days", stats.scans.week],
            ["Last 30 days", stats.scans.month30],
          ].map(([label, n]) => (
            <div key={label} className="rounded-xl bg-muted/60 p-3">
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="mt-0.5 text-xl font-semibold tabular-nums">{scanRate(n as number, active)}</dd>
              <dd className="text-xs text-muted-foreground">{num(n as number)} scans</dd>
            </div>
          ))}
        </dl>
      </Card>
    </div>
  );
}

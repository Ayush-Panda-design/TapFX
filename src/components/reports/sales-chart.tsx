"use client";

import { useState } from "react";

export type MonthBar = { month: string; label: string; sales: number; expenses: number; profit: number };

const rupees = (n: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);
const compact = (n: number) => new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 }).format(n);

/** A round number at or above n, for the top of the scale. */
function niceTop(n: number) {
  if (n <= 0) return 1000;
  const p = 10 ** Math.floor(Math.log10(n));
  return ([1, 2, 2.5, 5, 10].find((m) => m * p >= n) ?? 10) * p;
}

/** Sales and expenses per month (guide page 30). Hover or focus a month for its numbers; the table has them all. */
export function SalesChart({ data }: { data: MonthBar[] }) {
  const [active, setActive] = useState<string | null>(null);
  const top = niceTop(Math.max(...data.map((d) => Math.max(d.sales, d.expenses))));
  const ticks = [0, top / 2, top];
  const pct = (v: number) => `${(Math.max(v, 0) / top) * 100}%`;
  const shown = data.find((d) => d.month === active);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-3 rounded-sm bg-chart-sales" aria-hidden /> Sales
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-3 rounded-sm bg-chart-expenses" aria-hidden /> Expenses
        </span>
        <span className="ml-auto min-h-5 text-foreground tabular-nums" aria-live="polite">
          {shown ? `${shown.label}: sales ${rupees(shown.sales)} · expenses ${rupees(shown.expenses)} · profit ${rupees(shown.profit)}` : ""}
        </span>
      </div>

      <div className="relative h-52 pl-12">
        {ticks.map((t) => (
          <div key={t} className="absolute right-0 left-12 border-t border-border" style={{ bottom: pct(t) }}>
            <span className="absolute -top-2.5 -left-12 w-10 text-right text-xs text-muted-foreground tabular-nums">{compact(t)}</span>
          </div>
        ))}
        <div className="relative flex h-full items-end">
          {data.map((d) => (
            <button
              key={d.month}
              type="button"
              aria-label={`${d.label}: sales ${rupees(d.sales)}, expenses ${rupees(d.expenses)}, profit ${rupees(d.profit)}`}
              onMouseEnter={() => setActive(d.month)}
              onMouseLeave={() => setActive(null)}
              onFocus={() => setActive(d.month)}
              onBlur={() => setActive(null)}
              className={`flex h-full flex-1 cursor-default items-end justify-center gap-0.5 rounded-t-md outline-none focus-visible:ring-2 focus-visible:ring-ring ${active === d.month ? "bg-muted/60" : ""}`}
            >
              <span className="w-full max-w-6 rounded-t bg-chart-sales" style={{ height: pct(d.sales) }} />
              <span className="w-full max-w-6 rounded-t bg-chart-expenses" style={{ height: pct(d.expenses) }} />
            </button>
          ))}
        </div>
      </div>
      <div className="flex pl-12">
        {data.map((d) => (
          <span key={d.month} className="flex-1 pt-1.5 text-center text-xs text-muted-foreground">
            {d.label}
          </span>
        ))}
      </div>

      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-muted-foreground hover:text-foreground">Show as a table</summary>
        <table className="mt-2 w-full text-left tabular-nums">
          <thead className="text-muted-foreground">
            <tr>
              {["Month", "Sales", "Expenses", "Profit"].map((h) => (
                <th key={h} className="py-1 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {data.map((d) => (
              <tr key={d.month}>
                <td className="py-1">{d.label}</td>
                <td>{rupees(d.sales)}</td>
                <td>{rupees(d.expenses)}</td>
                <td>{rupees(d.profit)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}

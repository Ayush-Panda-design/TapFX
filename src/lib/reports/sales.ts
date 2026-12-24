import type { CardType } from "@/db/schema";
import type { MonthKey } from "./period";

/**
 * One line of the sales book (guide page 30, "How each number is counted"):
 * - order: a paid online order, on the day it was paid;
 * - refund: that order's money going back, on the day it was marked Refunded (amount and cards are negative);
 * - transfer: cards the admin transferred with a sale amount, on the transfer date;
 * - subscription: a paid AI or smart menu plan, on the day it was paid (no cards; refunds as for orders).
 */
export type SaleLine = {
  kind: "order" | "refund" | "transfer" | "subscription";
  /** YYYY-MM-DD, India time. */
  date: string;
  /** Order or transfer id, for the link. */
  id: string;
  /** "#1021" or "Transfer 3". */
  ref: string;
  who: string;
  types: CardType[];
  cards: number;
  amount: number;
};

export type ExpenseLine = { date: string; amount: number };

export type Totals = { sales: number; refunds: number; net: number; cardsSold: number; expenses: number; profit: number };

export function totals(lines: SaleLine[], expenses: ExpenseLine[]): Totals {
  let sales = 0;
  let refunds = 0;
  let cardsSold = 0;
  for (const l of lines) {
    if (l.kind === "refund") refunds -= l.amount;
    else sales += l.amount;
    cardsSold += l.cards;
  }
  const spent = expenses.reduce((s, e) => s + e.amount, 0);
  const net = sales - refunds;
  return { sales, refunds, net, cardsSold, expenses: spent, profit: net - spent };
}

const inMonth = (date: string, month: MonthKey) => date.startsWith(`${month}-`);

/** Net sales and expenses per month, for the chart. */
export function byMonth(lines: SaleLine[], expenses: ExpenseLine[], months: MonthKey[]) {
  return months.map((month) => {
    const t = totals(
      lines.filter((l) => inMonth(l.date, month)),
      expenses.filter((e) => inMonth(e.date, month)),
    );
    return { month, sales: t.net, expenses: t.expenses, profit: t.profit };
  });
}

export const linesInMonth = (lines: SaleLine[], month: MonthKey) => lines.filter((l) => inMonth(l.date, month));

/** Lines with cards of this type. A transfer of mixed types stays in, as its amount can't be split. */
export const ofType = (lines: SaleLine[], type: CardType | undefined) => (type ? lines.filter((l) => l.types.includes(type)) : lines);

/** Scans ÷ active cards (guide page 30, "Scan rate"), rounded to one decimal place. */
export const scanRate = (scans: number, activeCards: number) => (activeCards > 0 ? Math.round((scans / activeCards) * 10) / 10 : 0);

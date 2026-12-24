import type { CardType } from "@/db/schema";
import { FREE_AI_MONTHS } from "@/lib/catalog";
import { planKindFor, type PlanKind } from "./features";

/**
 * Free months, then subscription (guide page 20): a Master card has 2 free AI months from activation, a Magic card 3.
 * After that, and for the smart menu from the start, AI needs the owner's plan. The card and its page keep working
 * either way. Pure functions, so the rules are easy to test.
 */

/** The same day `months` later (31 January + 1 month is 3 March, like a calendar). */
export function addMonthsMs(ms: number, months: number): number {
  const d = new Date(ms);
  d.setUTCMonth(d.getUTCMonth() + months);
  return d.getTime();
}

/** When the card's free AI months end, or null if it has none. */
export function freeUntil(card: { type: CardType; activatedAt: number | null }): number | null {
  const months = FREE_AI_MONTHS[card.type as keyof typeof FREE_AI_MONTHS];
  return months && card.activatedAt ? addMonthsMs(card.activatedAt, months) : null;
}

export type AiState = "free" | "subscribed" | "locked" | "none";
export type AiStatus = { state: AiState; kind: PlanKind | null; freeUntil: number | null; paidUntil: number | null; until: number | null };

/** Whether a card's AI is open now. `paidUntil` is the end of the owner's plan of the card's kind. */
export function aiStatus(card: { type: CardType; activatedAt: number | null; ownerUserId: string | null }, paidUntil: number | null, now: number): AiStatus {
  const kind = planKindFor(card.type);
  if (!kind || !card.ownerUserId) return { state: "none", kind, freeUntil: null, paidUntil: null, until: null };
  const free = freeUntil(card);
  const paid = paidUntil && paidUntil > now ? paidUntil : null;
  const freeNow = free && free > now ? free : null;
  const until = Math.max(paid ?? 0, freeNow ?? 0) || null;
  return { state: paid ? "subscribed" : freeNow ? "free" : "locked", kind, freeUntil: free, paidUntil: paid, until };
}

/** A new plan period starts when the current one ends, so buying early never loses days. */
export function nextPeriod(currentEnd: number | null, now: number, months: number): { startsAt: number; endsAt: number } {
  const startsAt = currentEnd && currentEnd > now ? currentEnd : now;
  return { startsAt, endsAt: addMonthsMs(startsAt, months) };
}

/** Whole days left, rounded up (an hour left is 1 day). */
export const daysLeft = (until: number, now: number) => Math.max(0, Math.ceil((until - now) / (24 * 60 * 60 * 1000)));

export const REMINDER_DAYS = [14, 3] as const;

/** Which reminder is due for a free period ending at `end`, if any: 14 days out, then 3. */
export function reminderDue(end: number, now: number): (typeof REMINDER_DAYS)[number] | null {
  if (end <= now) return null;
  const left = daysLeft(end, now);
  if (left <= 3) return 3;
  if (left <= 14) return 14;
  return null;
}

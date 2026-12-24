import { CARD_TYPES, type CardType } from "@/db/schema";
import { parseMonth } from "./period";

/** The sales report filters from the address: month and card type. Anything else is ignored. */
export function salesFilters(sp: { get(k: string): string | null | undefined }, now: number) {
  const t = sp.get("type") ?? "";
  const type = (CARD_TYPES as readonly string[]).includes(t) ? (t as CardType) : undefined;
  return { month: parseMonth(sp.get("month") ?? undefined, now), type };
}

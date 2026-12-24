import type { CardType } from "@/db/schema";

/** Serial numbers and type names: no server settings, so client components can use them too. */

/** Serial number letter per card type: TFX-C-000021 (Common), TFX-M-000101 (Master), TFX-G-000007 (Magic)... */
export const SERIAL_PREFIX: Record<CardType, string> = { common: "C", master: "M", magic: "G", menu: "D", business: "B", vehicle: "V" };

export const CARD_TYPE_LABEL: Record<CardType, string> = {
  common: "Review (Common)",
  master: "Master",
  magic: "Magic",
  menu: "Digital menu",
  business: "Business card",
  vehicle: "Vehicle",
};

export const formatSerial = (type: CardType, n: number) => `TFX-${SERIAL_PREFIX[type]}-${String(n).padStart(6, "0")}`;

const TYPE_BY_PREFIX = Object.fromEntries(Object.entries(SERIAL_PREFIX).map(([type, p]) => [p, type])) as Record<string, CardType>;
const ONE_SERIAL = /^(?:TFX[\s-]*)?([A-Z])[\s-]*0*(\d{1,9})$/i;
/** "A to B", "A - B", "A–B", "A..B", or "A-B" when B is written in full. */
const RANGE_SPLIT = /\s+to\s+|\s*[–—]\s*|\s+-\s+|\s*\.\.\s*|-(?=\s*TFX)/i;

/** Cards picked by serial number: every card of `type` numbered from `from` to `to`. */
export type SerialPick = { type: CardType; from: number; to: number };

/**
 * Serial numbers as an admin types them (guide page 25: "by serial number or range"): one per line or separated
 * by commas, and ranges such as "TFX-M-000101 to TFX-M-000150". A range takes every card of that type numbered
 * in between: numbers are shared by all types, so a range never picks up another type's cards.
 */
export function parseSerialList(text: string): { ok: true; picks: SerialPick[] } | { ok: false; error: string } {
  const parts = text.split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean);
  if (!parts.length) return { ok: false, error: "Enter the serial numbers, for example TFX-M-000101 to TFX-M-000150." };
  if (parts.length > 1000) return { ok: false, error: "Too many entries: use ranges, for example TFX-M-000101 to TFX-M-000150." };
  const picks: SerialPick[] = [];
  for (const part of parts) {
    const ends = part.split(RANGE_SPLIT).map((s) => s.trim());
    const parsed = ends.map((e) => ONE_SERIAL.exec(e));
    if (ends.length > 2 || parsed.some((m) => !m)) return { ok: false, error: `"${part.slice(0, 40)}" is not a serial number. Write it in full, for example TFX-M-000101.` };
    const [a, b = a] = parsed as RegExpExecArray[];
    const type = TYPE_BY_PREFIX[a[1].toUpperCase()];
    if (!type || a[1].toUpperCase() !== b[1].toUpperCase()) return { ok: false, error: `"${part.slice(0, 40)}": both ends of a range must be the same card type.` };
    const from = Number(a[2]);
    const to = Number(b[2]);
    if (to < from) return { ok: false, error: `"${part.slice(0, 40)}": the range must go from the lower number to the higher.` };
    if (to - from > 100_000) return { ok: false, error: `"${part.slice(0, 40)}" is too long a range.` };
    picks.push({ type, from, to });
  }
  return { ok: true, picks };
}

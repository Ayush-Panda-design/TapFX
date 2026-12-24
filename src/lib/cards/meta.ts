import type { CardRow, CardType } from "@/db/schema";
import { env } from "@/lib/env";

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

/** Serial numbers are typed by people: accept "tfx m 101", "TFX-M-000101" or just "101". */
export function parseSerialSearch(q: string): { serial?: string; number?: number } {
  const m = /^\s*(?:tfx[\s-]*)?([a-z])?[\s-]*0*(\d{1,9})\s*$/i.exec(q);
  if (!m) return {};
  const n = Number(m[2]);
  return m[1] ? { serial: `TFX-${m[1].toUpperCase()}-${String(n).padStart(6, "0")}`, number: n } : { number: n };
}

/** The link printed in the QR and written to the NFC chip. It never changes. Vehicle cards use /v/. */
export function cardLink(card: Pick<CardRow, "type" | "shortCode">): string {
  return `${env.APP_URL.replace(/\/$/, "")}/${card.type === "vehicle" ? "v" : "c"}/${card.shortCode}`;
}

export type CardStatus = "stopped" | "not_activated" | "no_link" | "active";
export function cardStatus(card: Pick<CardRow, "state" | "stoppedAt" | "destination">): CardStatus {
  if (card.stoppedAt) return "stopped";
  if (card.state !== "active") return "not_activated";
  if (!card.destination) return "no_link";
  return "active";
}

export const STATUS_LABEL: Record<CardStatus, string> = { active: "Active", stopped: "Stopped", not_activated: "Not activated", no_link: "No link yet" };

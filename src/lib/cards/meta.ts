import type { CardRow } from "@/db/schema";
import { env } from "@/lib/env";
import { linkName } from "@/lib/pages/platforms";

export { CARD_TYPE_LABEL, SERIAL_PREFIX, formatSerial } from "./serial";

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
export function cardStatus(card: Pick<CardRow, "state" | "stoppedAt" | "destination" | "opens">): CardStatus {
  if (card.stoppedAt) return "stopped";
  if (card.state !== "active") return "not_activated";
  if (card.opens !== "page" && !card.destination) return "no_link";
  return "active";
}

/** Where the card opens, in words: "Multi-link page", "Google review" or the website's name. */
const PAGE_NAME: Partial<Record<CardRow["type"], string>> = { menu: "Digital menu", business: "Business profile" };
export const opensLabel = (card: Pick<CardRow, "opens" | "destination"> & { type?: CardRow["type"] }): string | null =>
  card.opens === "page" ? ((card.type && PAGE_NAME[card.type]) ?? "Multi-link page") : card.destination ? linkName(card.destination) : null;

/** The public address of a card's multi-link page. */
export const pageLink = (card: Pick<CardRow, "shortCode">): string => `${env.APP_URL.replace(/\/$/, "")}/p/${card.shortCode}`;

export const STATUS_LABEL: Record<CardStatus, string> = { active: "Active", stopped: "Stopped", not_activated: "Not activated", no_link: "No link yet" };

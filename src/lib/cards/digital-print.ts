/** Server only. What a printed menu or business card shows (guide pages 15 and 19). */
import { and, desc, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import type { CardRow, PrintDetails } from "@/db/schema";
import type { PageDoc } from "@/lib/pages/doc";
import { normaliseLogo } from "./assets";

const one = (s: string | undefined, max: number) => (s ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const site = (url: string | undefined) => one(url?.replace(/^https?:\/\//i, "").replace(/\/$/, ""), 80);

/** The details typed at checkout for the printed card. Text only: the renderers escape it. */
export function detailsFromOrder(d: Record<string, string>): PrintDetails {
  return { name: one(d.name, 80), title: one(d.jobTitle, 80), phone: one(d.phone, 30), email: one(d.cardEmail, 254), web: site(d.website) };
}

/** The same details from a card's published page, for a card printed without an order. */
export function detailsFromPage(doc: PageDoc): PrintDetails {
  const on = (platform: string) => doc.links.find((l) => l.on && l.platform === platform);
  const contact = on("contact");
  return {
    name: one(contact?.name || doc.name, 80),
    title: doc.menu ? "" : one(doc.tagline, 80),
    phone: one(contact?.value || on("call")?.value, 30),
    email: one(contact?.email || on("email")?.value, 254),
    web: site(on("website")?.value),
  };
}

/** The checkout fields a menu or business card order starts with, from the card's page. */
export function orderDefaultsFromPage(type: "menu" | "business", doc: PageDoc): Record<string, string> {
  const d = detailsFromPage(doc);
  return type === "menu" ? { name: one(doc.name, 80) } : { name: d.name, phone: d.phone ?? "", cardEmail: d.email ?? "", website: d.web ? `https://${d.web}` : "" };
}

const PRINTED = ["paid", "designing", "waiting_approval", "printing", "shipped", "delivered"] as const;

/** For a reprint: the details of the card's latest printed order, else of its published page. */
export async function printDetailsForCard(card: Pick<CardRow, "id">): Promise<{ details: PrintDetails; logo: string | null } | null> {
  const o = schema.orders;
  const [order] = await db
    .select({ details: o.details })
    .from(o)
    .where(and(eq(o.forCardId, card.id), inArray(o.status, [...PRINTED])))
    .orderBy(desc(o.paidAt))
    .limit(1);
  if (order) return { details: detailsFromOrder(order.details), logo: order.details.logo ? await normaliseLogo(order.details.logo) : null };
  const [page] = await db.select({ doc: schema.cardPages.published }).from(schema.cardPages).where(eq(schema.cardPages.cardId, card.id)).limit(1);
  return page?.doc ? { details: detailsFromPage(page.doc), logo: null } : null;
}

/** This person's own menu or business cards that still work, with their page name, for "which card to print". */
export async function ownDigitalCards(userId: string, type: "menu" | "business") {
  const c = schema.cards;
  const p = schema.cardPages;
  const rows = await db
    .select({ id: c.id, serial: c.serial, stoppedAt: c.stoppedAt, doc: p.published })
    .from(c)
    .leftJoin(p, eq(p.cardId, c.id))
    .where(and(eq(c.ownerUserId, userId), eq(c.type, type)))
    .orderBy(desc(c.number))
    .limit(50);
  return rows.filter((r) => !r.stoppedAt).map((r) => ({ id: r.id, serial: r.serial, doc: r.doc }));
}

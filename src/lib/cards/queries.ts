import { and, asc, count, desc, eq, gte, inArray, max, sql } from "drizzle-orm";
import { connection } from "next/server";
import { db, schema } from "@/db";
import { topDishes, topLinks } from "@/lib/pages/service";

const DAY = 24 * 60 * 60 * 1000;

/** Everything the admin card page shows. */
export async function loadCardForAdmin(id: string) {
  const [card] = await db.select().from(schema.cards).where(eq(schema.cards.id, id)).limit(1);
  if (!card) return null;
  await connection();
  const now = Date.now();
  const startOfDay = indiaMidnight(now);
  const s = schema.cardScans;
  const opened = and(eq(s.cardId, id), eq(s.outcome, "opened"), eq(s.isBot, false));
  const by = schema.users;

  const [taps, owner, client, transfer, order, events, scans, [totals], [today], [last30]] = await Promise.all([
    topLinks(id, now - 30 * DAY),
    card.ownerUserId
      ? db.select({ name: by.name, email: by.email, contactNumber: by.contactNumber }).from(by).where(eq(by.id, card.ownerUserId)).limit(1).then((r) => r[0] ?? null)
      : null,
    card.clientUserId
      ? db.select({ name: by.name, email: by.email, contactNumber: by.contactNumber }).from(by).where(eq(by.id, card.clientUserId)).limit(1).then((r) => r[0] ?? null)
      : null,
    card.transferId
      ? db
          .select({ number: schema.cardTransfers.number, toEmail: schema.cardTransfers.toEmail, transferDate: schema.cardTransfers.transferDate, saleAmount: schema.cardTransfers.saleAmount })
          .from(schema.cardTransfers)
          .where(eq(schema.cardTransfers.id, card.transferId))
          .limit(1)
          .then((r) => r[0] ?? null)
      : null,
    card.orderId
      ? db.select({ id: schema.orders.id, number: schema.orders.number }).from(schema.orders).where(eq(schema.orders.id, card.orderId)).limit(1).then((r) => r[0] ?? null)
      : null,
    db
      .select({ id: schema.cardEvents.id, action: schema.cardEvents.action, detail: schema.cardEvents.detail, at: schema.cardEvents.at, byEmail: by.email })
      .from(schema.cardEvents)
      .leftJoin(by, eq(by.id, schema.cardEvents.byUserId))
      .where(eq(schema.cardEvents.cardId, id))
      .orderBy(asc(schema.cardEvents.at), asc(schema.cardEvents.id)),
    db.select().from(s).where(eq(s.cardId, id)).orderBy(desc(s.ts)).limit(20),
    db.select({ n: count(), lastAt: max(s.ts) }).from(s).where(opened),
    db.select({ n: count() }).from(s).where(and(opened, gte(s.ts, startOfDay))),
    db.select({ n: count() }).from(s).where(and(opened, gte(s.ts, now - 30 * DAY))),
  ]);
  return { card, owner, client, transfer, order, events, scans, taps, stats: { opened: totals.n, lastAt: totals.lastAt, today: today.n, last30: last30.n } };
}

export async function cardsForOrder(orderId: string) {
  return db
    .select({ id: schema.cards.id, serial: schema.cards.serial, shortCode: schema.cards.shortCode, type: schema.cards.type, state: schema.cards.state, stoppedAt: schema.cards.stoppedAt, destination: schema.cards.destination, opens: schema.cards.opens })
    .from(schema.cards)
    .where(eq(schema.cards.orderId, orderId))
    .orderBy(asc(schema.cards.number));
}

/** When today started in India, for "Scans today". */
const indiaMidnight = (now: number) => now - ((now + 5.5 * 60 * 60 * 1000) % DAY);

/** The signed-in person's own cards, with taps that opened their link (no bots). Only their cards are read. */
export async function listOwnCards(userId: string) {
  const c = schema.cards;
  const cards = await db
    .select({ id: c.id, serial: c.serial, type: c.type, state: c.state, stoppedAt: c.stoppedAt, destination: c.destination, opens: c.opens, activatedAt: c.activatedAt, shortCode: c.shortCode })
    .from(c)
    .where(eq(c.ownerUserId, userId))
    .orderBy(desc(c.activatedAt), desc(c.number))
    .limit(500);
  if (!cards.length) return [];
  await connection();
  const now = Date.now();
  const s = schema.cardScans;
  const ids = cards.map((x) => x.id);
  const counts = await db
    .select({ cardId: s.cardId, total: count(), last30: sql<number>`count(*) filter (where ${s.ts} >= ${now - 30 * DAY})::int`, today: sql<number>`count(*) filter (where ${s.ts} >= ${indiaMidnight(now)})::int` })
    .from(s)
    .where(and(inArray(s.cardId, ids), eq(s.outcome, "opened"), eq(s.isBot, false)))
    .groupBy(s.cardId);
  const byId = new Map(counts.map((r) => [r.cardId, r]));
  return cards.map((x) => ({ ...x, scans: byId.get(x.id)?.total ?? 0, scans30: byId.get(x.id)?.last30 ?? 0, scansToday: byId.get(x.id)?.today ?? 0 }));
}

/** One of this person's own cards, by the serial number in the address. Null if it is not theirs. */
export async function loadOwnCard(userId: string, serial: string) {
  const [card] = await db
    .select()
    .from(schema.cards)
    .where(and(eq(schema.cards.serial, serial), eq(schema.cards.ownerUserId, userId)))
    .limit(1);
  return card ?? null;
}

/** Scans and link taps of one card (guide page 26, "Activity"). Call it only for a card this person may see. */
export async function cardActivity(cardId: string, isMenu = false) {
  await connection();
  const now = Date.now();
  const s = schema.cardScans;
  const people = and(eq(s.cardId, cardId), eq(s.outcome, "opened"), eq(s.isBot, false));
  const since = (ts: number) => sql<number>`count(*) filter (where ${s.ts} >= ${ts})::int`;
  const [[n], recent, links, dishes] = await Promise.all([
    db.select({ total: count(), today: since(indiaMidnight(now)), week: since(now - 7 * DAY), month: since(now - 30 * DAY) }).from(s).where(people),
    db.select({ id: s.id, ts: s.ts, device: s.device, os: s.os, country: s.country }).from(s).where(people).orderBy(desc(s.ts)).limit(20),
    topLinks(cardId, now - 30 * DAY),
    isMenu ? topDishes(cardId, now - 30 * DAY) : [],
  ]);
  return { ...n, recent, links, dishes };
}

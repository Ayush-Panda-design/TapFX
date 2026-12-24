import { and, asc, count, desc, eq, gte, inArray, max, sql } from "drizzle-orm";
import { connection } from "next/server";
import { db, schema } from "@/db";

const DAY = 24 * 60 * 60 * 1000;

/** Everything the admin card page shows. */
export async function loadCardForAdmin(id: string) {
  const [card] = await db.select().from(schema.cards).where(eq(schema.cards.id, id)).limit(1);
  if (!card) return null;
  await connection();
  const now = Date.now();
  const startOfDay = now - ((now + 5.5 * 60 * 60 * 1000) % DAY); // midnight in India
  const s = schema.cardScans;
  const opened = and(eq(s.cardId, id), eq(s.outcome, "opened"), eq(s.isBot, false));
  const by = schema.users;

  const [owner, client, transfer, order, events, scans, [totals], [today], [last30]] = await Promise.all([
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
  return { card, owner, client, transfer, order, events, scans, stats: { opened: totals.n, lastAt: totals.lastAt, today: today.n, last30: last30.n } };
}

export async function cardsForOrder(orderId: string) {
  return db
    .select({ id: schema.cards.id, serial: schema.cards.serial, shortCode: schema.cards.shortCode, type: schema.cards.type, state: schema.cards.state, stoppedAt: schema.cards.stoppedAt, destination: schema.cards.destination })
    .from(schema.cards)
    .where(eq(schema.cards.orderId, orderId))
    .orderBy(asc(schema.cards.number));
}

/** The signed-in person's own cards, with taps that opened their link (no bots). Only their cards are read. */
export async function listOwnCards(userId: string) {
  const c = schema.cards;
  const cards = await db
    .select({ id: c.id, serial: c.serial, type: c.type, state: c.state, stoppedAt: c.stoppedAt, destination: c.destination, activatedAt: c.activatedAt, shortCode: c.shortCode })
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
    .select({ cardId: s.cardId, total: count(), last30: sql<number>`count(*) filter (where ${s.ts} >= ${now - 30 * DAY})::int` })
    .from(s)
    .where(and(inArray(s.cardId, ids), eq(s.outcome, "opened"), eq(s.isBot, false)))
    .groupBy(s.cardId);
  const byId = new Map(counts.map((r) => [r.cardId, r]));
  return cards.map((x) => ({ ...x, scans: byId.get(x.id)?.total ?? 0, scans30: byId.get(x.id)?.last30 ?? 0 }));
}

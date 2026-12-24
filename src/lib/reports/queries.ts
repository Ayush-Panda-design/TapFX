import { and, asc, count, countDistinct, desc, eq, gte, inArray, isNotNull, isNull, lt, or, sql } from "drizzle-orm";
import { connection } from "next/server";
import { db, schema } from "@/db";
import type { CardType } from "@/db/schema";
import { PLANS, planById } from "@/lib/catalog";
import { orderNo } from "@/lib/orders/status";
import { addMonths, DAY, indiaDate, monthBounds, type MonthKey } from "./period";
import { ofType, totals, type SaleLine } from "./sales";

/** Admin only: every function here reads the whole business. Callers check requireRole("admin") first. */

const o = schema.orders;
const t = schema.cardTransfers;
const s = schema.cardScans;
const c = schema.cards;
/** A real visit: a person (not a bot) whose scan opened the card's link or page. */
const human = and(eq(s.outcome, "opened"), eq(s.isBot, false));

/** Sales book lines dated in the months from..to (inclusive). */
export async function loadSaleLines(from: MonthKey, to: MonthKey): Promise<SaleLine[]> {
  const [start] = monthBounds(from);
  const [, end] = monthBounds(to);
  const startDate = `${from}-01`;
  const endDate = `${addMonths(to, 1)}-01`;
  // Table-qualified on purpose: drizzle writes a bare "id" in one-table selects, which the subquery would read as e.id.
  const refundedAt = sql<number | null>`(select max(e.at) from ${schema.orderEvents} e where e.order_id = "orders"."id" and e.status = 'refunded')`.mapWith(Number);

  const [orders, transfers] = await Promise.all([
    db
      .select({ id: o.id, number: o.number, email: o.email, product: o.product, quantity: o.quantity, total: o.total, status: o.status, paidAt: o.paidAt, updatedAt: o.updatedAt, refundedAt })
      .from(o)
      .where(and(isNotNull(o.paidAt), or(and(gte(o.paidAt, start), lt(o.paidAt, end)), eq(o.status, "refunded")))),
    db
      .select({ id: t.id, number: t.number, toEmail: t.toEmail, count: t.count, saleAmount: t.saleAmount, transferDate: t.transferDate })
      .from(t)
      .where(and(sql`${t.saleAmount} > 0`, gte(t.transferDate, startDate), lt(t.transferDate, endDate))),
  ]);

  const typesByTransfer = new Map<string, CardType[]>();
  if (transfers.length) {
    const rows = await db
      .selectDistinct({ transferId: c.transferId, type: c.type })
      .from(c)
      .where(inArray(c.transferId, transfers.map((x) => x.id)));
    for (const r of rows) typesByTransfer.set(r.transferId!, [...(typesByTransfer.get(r.transferId!) ?? []), r.type]);
  }

  const lines: SaleLine[] = [];
  const within = (ms: number) => ms >= start && ms < end;
  for (const r of orders) {
    // A plan order sells no cards: it counts in sales, not in cards sold, and belongs to no card type.
    const plan = !!planById(r.product);
    const base = { id: r.id, ref: orderNo(r.number), who: r.email, types: plan ? [] : [r.product as CardType] };
    const cards = plan ? 0 : r.quantity;
    if (within(r.paidAt!)) lines.push({ ...base, kind: plan ? "subscription" : "order", date: indiaDate(r.paidAt!), cards, amount: r.total });
    if (r.status === "refunded") {
      const at = r.refundedAt ?? r.updatedAt;
      if (within(at)) lines.push({ ...base, kind: "refund", date: indiaDate(at), cards: -cards, amount: -r.total });
    }
  }
  for (const r of transfers) {
    lines.push({ kind: "transfer", id: r.id, ref: `Transfer ${r.number}`, who: r.toEmail, types: (typesByTransfer.get(r.id) ?? []).sort(), date: r.transferDate, cards: r.count, amount: r.saleAmount! });
  }
  return lines.sort((a, b) => a.date.localeCompare(b.date) || a.ref.localeCompare(b.ref));
}

/** Sales since the start: paid orders (plans included) and sold transfers, minus refunds. */
export async function loadAllTimeSales() {
  const planIds = sql`(${sql.join(PLANS.map((p) => sql`${p.id}`), sql`, `)})`;
  const [[orders], [transfers]] = await Promise.all([
    db
      .select({
        paid: sql<number>`coalesce(sum(${o.total}), 0)`.mapWith(Number),
        refunded: sql<number>`coalesce(sum(${o.total}) filter (where ${o.status} = 'refunded'), 0)`.mapWith(Number),
        cards: sql<number>`coalesce(sum(${o.quantity}) filter (where ${o.status} <> 'refunded' and ${o.product} not in ${planIds}), 0)`.mapWith(Number),
      })
      .from(o)
      .where(isNotNull(o.paidAt)),
    db
      .select({ amount: sql<number>`coalesce(sum(${t.saleAmount}), 0)`.mapWith(Number), cards: sql<number>`coalesce(sum(${t.count}), 0)`.mapWith(Number) })
      .from(t)
      .where(sql`${t.saleAmount} > 0`),
  ]);
  return { net: orders.paid - orders.refunded + transfers.amount, cardsSold: orders.cards + transfers.cards };
}

export async function loadExpenses(from: MonthKey, to: MonthKey) {
  const e = schema.expenses;
  return db
    .select({ id: e.id, date: e.date, category: e.category, amount: e.amount, note: e.note, createdAt: e.createdAt, byEmail: schema.users.email })
    .from(e)
    .leftJoin(schema.users, eq(schema.users.id, e.createdBy))
    .where(and(gte(e.date, `${from}-01`), lt(e.date, `${addMonths(to, 1)}-01`)))
    .orderBy(asc(e.date), asc(e.createdAt));
}

/** The dashboard's card and scan numbers (guide page 30). */
export async function loadCardStats(month: MonthKey) {
  await connection();
  const now = Date.now();
  const [start, end] = monthBounds(month);
  const since = (ms: number) => sql<number>`count(*) filter (where ${s.ts} >= ${ms})::int`;
  const [[cards], [scans], [users], top] = await Promise.all([
    db
      .select({
        // Cards TapFX made; free digital menus and business cards are counted on their own.
        total: sql<number>`count(*) filter (where ${c.origin} = 'generated')::int`,
        inMonth: sql<number>`count(*) filter (where ${c.origin} = 'generated' and ${c.createdAt} >= ${start} and ${c.createdAt} < ${end})::int`,
        free: sql<number>`count(*) filter (where ${c.origin} = 'free')::int`,
        active: sql<number>`count(*) filter (where ${c.state} = 'active' and ${c.stoppedAt} is null)::int`,
      })
      .from(c),
    db
      .select({ inMonth: sql<number>`count(*) filter (where ${s.ts} >= ${start} and ${s.ts} < ${end})::int`, day: since(now - DAY), week: since(now - 7 * DAY), month30: since(now - 30 * DAY) })
      .from(s)
      .where(and(human, gte(s.ts, Math.min(start, now - 30 * DAY)))),
    // Active users: card owners with at least one scan in the last 30 days.
    db
      .select({ n: countDistinct(c.ownerUserId) })
      .from(s)
      .innerJoin(c, eq(c.id, s.cardId))
      .where(and(human, gte(s.ts, now - 30 * DAY), isNotNull(c.ownerUserId))),
    topCards(start, end, 8),
  ]);
  return { cards, scans, activeUsers: users.n, top };
}

/** The cards scanned most in [start, end), with their owner (or client while they hold it). */
async function topCards(start: number, end: number, limit: number) {
  const owner = schema.users;
  const n = count();
  const rows = await db
    .select({ cardId: s.cardId, scans: n })
    .from(s)
    .where(and(human, gte(s.ts, start), lt(s.ts, end)))
    .groupBy(s.cardId)
    .orderBy(desc(n))
    .limit(limit);
  if (!rows.length) return [];
  const cards = await db
    .select({ id: c.id, serial: c.serial, type: c.type, state: c.state, stoppedAt: c.stoppedAt, destination: c.destination, opens: c.opens, ownerEmail: owner.email, ownerName: owner.name, clientUserId: c.clientUserId })
    .from(c)
    .leftJoin(owner, eq(owner.id, c.ownerUserId))
    .where(inArray(c.id, rows.map((r) => r.cardId)));
  const byId = new Map(cards.map((x) => [x.id, x]));
  return rows.flatMap((r) => (byId.has(r.cardId) ? [{ ...byId.get(r.cardId)!, scans: r.scans }] : []));
}

/** Scans per card: the last 30 days, all time and the latest one. Only for the cards asked for. */
export async function scanCounts(cardIds: string[]) {
  if (!cardIds.length) return new Map<string, { last30: number; total: number; lastAt: number | null }>();
  await connection();
  const now = Date.now();
  const rows = await db
    .select({ cardId: s.cardId, total: count(), last30: sql<number>`count(*) filter (where ${s.ts} >= ${now - 30 * DAY})::int`, lastAt: sql<number | null>`max(${s.ts})`.mapWith(Number) })
    .from(s)
    .where(and(human, inArray(s.cardId, cardIds)))
    .groupBy(s.cardId);
  return new Map(rows.map((r) => [r.cardId, { last30: r.last30, total: r.total, lastAt: r.lastAt }]));
}

/** The users screen (guide page 30): cards, scans in the last 30 days, last scan and status per person. */
export async function loadUserActivity(userIds: string[]) {
  if (!userIds.length) return new Map<string, { owned: number; held: number; scans30: number; lastScan: number | null }>();
  await connection();
  const now = Date.now();
  const [owned, held, scans] = await Promise.all([
    db.select({ userId: c.ownerUserId, n: count() }).from(c).where(inArray(c.ownerUserId, userIds)).groupBy(c.ownerUserId),
    db
      .select({ userId: c.clientUserId, n: count() })
      .from(c)
      .where(and(inArray(c.clientUserId, userIds), eq(c.state, "with_client"), isNull(c.ownerUserId)))
      .groupBy(c.clientUserId),
    db
      .select({ userId: c.ownerUserId, last30: sql<number>`count(*) filter (where ${s.ts} >= ${now - 30 * DAY})::int`, lastAt: sql<number | null>`max(${s.ts})`.mapWith(Number) })
      .from(s)
      .innerJoin(c, eq(c.id, s.cardId))
      .where(and(human, inArray(c.ownerUserId, userIds)))
      .groupBy(c.ownerUserId),
  ]);
  const out = new Map<string, { owned: number; held: number; scans30: number; lastScan: number | null }>();
  for (const id of userIds) out.set(id, { owned: 0, held: 0, scans30: 0, lastScan: null });
  for (const r of owned) out.get(r.userId!)!.owned = r.n;
  for (const r of held) out.get(r.userId!)!.held = r.n;
  for (const r of scans) Object.assign(out.get(r.userId!)!, { scans30: r.last30, lastScan: r.lastAt });
  return out;
}

/** One month of the sales book and the expenses, as the sales page and its CSV show them. */
export async function loadMonthReport(month: MonthKey, type: CardType | undefined) {
  const [lines, expenses] = await Promise.all([loadSaleLines(month, month), loadExpenses(month, month)]);
  const shown = ofType(lines, type);
  return { lines: shown, expenses, totals: totals(shown, expenses) };
}

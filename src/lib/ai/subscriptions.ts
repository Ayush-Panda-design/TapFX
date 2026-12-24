import { and, desc, eq, gt, max, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { OrderRow } from "@/db/schema";
import type { Tx } from "@/lib/cards/service";
import { newId } from "@/lib/ids";
import { planById } from "@/lib/catalog";
import type { PlanKind } from "./features";
import { nextPeriod } from "./plan";

const s = schema.subscriptions;

/** The end of this person's plan of that kind, if it runs past `now`. Periods follow on from each other, so the latest end is the one. */
export async function paidUntil(userId: string, kind: PlanKind, now: number): Promise<number | null> {
  const [row] = await db
    .select({ end: max(s.endsAt) })
    .from(s)
    .where(and(eq(s.userId, userId), eq(s.kind, kind), gt(s.endsAt, now)));
  return row?.end ?? null;
}

/** Both kinds at once, for the screens that show them side by side. */
export async function paidUntilAll(userId: string, now: number): Promise<Record<PlanKind, number | null>> {
  const [review, menu] = await Promise.all([paidUntil(userId, "review", now), paidUntil(userId, "menu", now)]);
  return { review, menu };
}

export async function subscriptionHistory(userId: string) {
  return db.select().from(s).where(eq(s.userId, userId)).orderBy(desc(s.createdAt)).limit(50);
}

/**
 * Turns a paid plan order into its period. Called only by markPaid, inside the same transaction that marks the order
 * paid, so one payment gives exactly one period (the order id is unique here too). The person's row is locked so two
 * payments at the same moment still line up one after the other.
 */
export async function grantFromOrder(tx: Tx, order: OrderRow, now: number) {
  const plan = planById(order.product);
  if (!plan) return null;
  await tx.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.id, order.userId)).for("update");
  const [last] = await tx
    .select({ end: max(s.endsAt) })
    .from(s)
    .where(and(eq(s.userId, order.userId), eq(s.kind, plan.kind)));
  const period = nextPeriod(last?.end ?? null, now, plan.months);
  const [row] = await tx
    .insert(s)
    .values({ id: newId(), userId: order.userId, kind: plan.kind, plan: plan.id, orderId: order.id, ...period, createdAt: now })
    .onConflictDoNothing({ target: s.orderId })
    .returning();
  return row ?? null;
}

/** A refunded or cancelled plan order gives its period back: it ends now (or never starts, if it was still to come). */
export async function endFromOrder(orderId: string, now: number) {
  await db
    .update(s)
    .set({ endsAt: sql`greatest(${s.startsAt}, least(${s.endsAt}, ${now}))` })
    .where(eq(s.orderId, orderId));
}

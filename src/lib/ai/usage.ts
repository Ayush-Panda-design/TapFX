import { and, count, desc, eq, gt, gte, lt, sql, sum } from "drizzle-orm";
import { db, schema } from "@/db";
import { AI_FEATURES, type AiFeature, type PlanKind } from "./features";

/** What the admin sees about AI (guide page 20, "Admin sees usage and cost"). Admin pages only. */

const u = schema.aiUsage;

export type FeatureUsage = { calls: number; ok: number; failed: number; blocked: number; inputTokens: number; outputTokens: number; costMicros: number };
const EMPTY: FeatureUsage = { calls: 0, ok: 0, failed: 0, blocked: 0, inputTokens: 0, outputTokens: 0, costMicros: 0 };

export async function usageByFeature(from: number, to: number): Promise<Record<AiFeature, FeatureUsage>> {
  const rows = await db
    .select({
      feature: u.feature,
      calls: count(),
      ok: sql<number>`count(*) filter (where ${u.status} = 'ok')`.mapWith(Number),
      failed: sql<number>`count(*) filter (where ${u.status} = 'failed')`.mapWith(Number),
      blocked: sql<number>`count(*) filter (where ${u.status} = 'blocked')`.mapWith(Number),
      inputTokens: sum(u.inputTokens).mapWith(Number),
      outputTokens: sum(u.outputTokens).mapWith(Number),
      costMicros: sum(u.costMicros).mapWith(Number),
    })
    .from(u)
    .where(and(gte(u.ts, from), lt(u.ts, to)))
    .groupBy(u.feature);
  const byId = new Map(rows.map((r) => [r.feature, r]));
  return Object.fromEntries(AI_FEATURES.map((f) => [f, { ...EMPTY, ...byId.get(f) }])) as Record<AiFeature, FeatureUsage>;
}

/** The latest calls, without any text: who (card), what, how it went and what it cost. */
export async function recentCalls(limit = 30) {
  return db
    .select({ id: u.id, ts: u.ts, feature: u.feature, status: u.status, model: u.model, inputTokens: u.inputTokens, outputTokens: u.outputTokens, costMicros: u.costMicros, note: u.note, cardId: u.cardId, serial: schema.cards.serial })
    .from(u)
    .leftJoin(schema.cards, eq(schema.cards.id, u.cardId))
    .orderBy(desc(u.ts), desc(u.id))
    .limit(limit);
}

/** How many people have a paid plan running now, per kind. */
export async function activeSubscriptions(now: number): Promise<Record<PlanKind, number>> {
  const s = schema.subscriptions;
  const rows = await db
    .select({ kind: s.kind, n: sql<number>`count(distinct ${s.userId})`.mapWith(Number) })
    .from(s)
    .where(and(lt(s.startsAt, now + 1), gt(s.endsAt, now)))
    .groupBy(s.kind);
  return { review: rows.find((r) => r.kind === "review")?.n ?? 0, menu: rows.find((r) => r.kind === "menu")?.n ?? 0 };
}

import { and, count, eq, gte } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import type { AiProfileRow, CardRow } from "@/db/schema";
import { AI_FEATURE_INFO, AI_FEATURES, planKindFor, type AiFeature } from "./features";
import { aiStatus, type AiStatus } from "./plan";
import { aiMode, askAi, type AiRequest, type AiUsage } from "./provider";
import { abusiveWord } from "./safety";
import { paidUntil } from "./subscriptions";

/**
 * "What happens behind an AI button" (guide page 20): server check (plan, switch, daily limit), the AI service, then
 * the draft on the screen for a person to edit. Every call is logged without its text, so the admin sees usage and
 * cost, and a failure never leaves anyone stuck: the screens always offer to do it by hand.
 */

export type AiCard = Pick<CardRow, "id" | "type" | "state" | "stoppedAt" | "ownerUserId" | "activatedAt">;
export type AiSetting = { enabled: boolean; dailyLimit: number };

const DAY = 24 * 60 * 60 * 1000;
const IST = 5.5 * 60 * 60 * 1000;
/** Daily limits reset at midnight in India. */
const indiaMidnight = (now: number) => now - ((now + IST) % DAY);

export async function loadAiSettings(): Promise<Record<AiFeature, AiSetting>> {
  const rows = await db.select().from(schema.aiSettings);
  const byId = new Map(rows.map((r) => [r.feature, r]));
  return Object.fromEntries(
    AI_FEATURES.map((f) => [f, { enabled: byId.get(f)?.enabled ?? true, dailyLimit: byId.get(f)?.dailyLimit ?? AI_FEATURE_INFO[f].dailyLimit }]),
  ) as Record<AiFeature, AiSetting>;
}

export async function cardAiStatus(card: Pick<CardRow, "type" | "activatedAt" | "ownerUserId">, now: number): Promise<AiStatus> {
  const kind = planKindFor(card.type);
  const paid = kind && card.ownerUserId ? await paidUntil(card.ownerUserId, kind, now) : null;
  return aiStatus(card, paid, now);
}

export type AiProfile = Pick<AiProfileRow, "businessType" | "tone" | "avoid" | "language" | "reviewHelp">;
export const DEFAULT_PROFILE: AiProfile = { businessType: "", tone: "friendly", avoid: "", language: "en", reviewHelp: true };

export async function loadAiProfile(cardId: string): Promise<AiProfile> {
  const [row] = await db.select().from(schema.aiProfiles).where(eq(schema.aiProfiles.cardId, cardId)).limit(1);
  return row ? { businessType: row.businessType, tone: row.tone, avoid: row.avoid, language: row.language, reviewHelp: row.reviewHelp } : DEFAULT_PROFILE;
}

export type GateFail = "card" | "off" | "unavailable" | "locked" | "limit";
export type Gate = { ok: true; status: AiStatus } | { ok: false; reason: GateFail };

export const GATE_MESSAGE: Record<GateFail | "failed" | "blocked", string> = {
  card: "AI is not available for this card.",
  off: "This AI feature is switched off at the moment.",
  unavailable: "AI is not available at the moment.",
  locked: "AI is locked for this card: the free months have ended. Subscribe to use it again; the card keeps working.",
  limit: "Today's AI limit for this card is used up. Please try again tomorrow.",
  failed: "The AI could not write a draft just now. Please try again, or write it yourself.",
  blocked: "Please leave out rude words and try again.",
};

/** Whether this card may use this feature now. Cheap checks first; the usage count last. */
export async function aiGate(card: AiCard, feature: AiFeature, now: number, settings?: Record<AiFeature, AiSetting>): Promise<Gate> {
  const info = AI_FEATURE_INFO[feature];
  if (!info.cards.includes(card.type) || card.state !== "active" || card.stoppedAt || !card.ownerUserId) return { ok: false, reason: "card" };
  const setting = (settings ?? (await loadAiSettings()))[feature];
  if (!setting.enabled) return { ok: false, reason: "off" };
  if (!aiMode()) return { ok: false, reason: "unavailable" };
  const status = await cardAiStatus(card, now);
  if (status.state !== "free" && status.state !== "subscribed") return { ok: false, reason: "locked" };
  const [used] = await db
    .select({ n: count() })
    .from(schema.aiUsage)
    .where(and(eq(schema.aiUsage.cardId, card.id), eq(schema.aiUsage.feature, feature), eq(schema.aiUsage.status, "ok"), gte(schema.aiUsage.ts, indiaMidnight(now))));
  if ((used?.n ?? 0) >= setting.dailyLimit) return { ok: false, reason: "limit" };
  return { ok: true, status };
}

async function logUsage(cardId: string, feature: AiFeature, status: "ok" | "failed" | "blocked", usage: AiUsage | null, note: string | null) {
  try {
    await db.insert(schema.aiUsage).values({
      cardId,
      feature,
      status,
      model: usage?.model || null,
      inputTokens: usage?.inputTokens ?? 0,
      outputTokens: usage?.outputTokens ?? 0,
      costMicros: usage?.costMicros ?? 0,
      note: note?.slice(0, 100) ?? null,
      ts: Date.now(),
    });
  } catch (e) {
    console.error("AI usage log failed", e);
  }
}

/** A blocked text: logged (the word, not the text), and the person asked to rephrase. */
export async function logBlocked(card: AiCard, feature: AiFeature, word: string) {
  await logUsage(card.id, feature, "blocked", null, `input: ${word}`);
}

/** One small question to the AI service, so the admin sees whether the key works. No card and nobody's text, so it isn't logged. */
export async function checkAi(): Promise<{ ok: boolean; message: string }> {
  const start = Date.now();
  const res = await askAi({
    system: "Reply in the given shape.",
    content: "Are you ready?",
    schema: z.object({ ready: z.boolean() }),
    maxTokens: 500,
    effort: "low",
    timeoutMs: 20_000,
    test: () => ({ ready: true }),
  });
  return res.ok ? { ok: true, message: `It works: answered in ${((Date.now() - start) / 1000).toFixed(1)} seconds.` } : { ok: false, message: `No answer: ${res.note}.` };
}

export type RunResult<T> = { ok: true; data: T } | { ok: false; message: string };

/**
 * Runs one AI feature for one card: the gate, the call, the safety check on what came back, and the log.
 * `texts` picks the strings of the answer that a person will read, to check them for abuse.
 */
export async function runAi<T>(card: AiCard, feature: AiFeature, req: AiRequest<T>, texts: (data: T) => string[]): Promise<RunResult<T>> {
  const now = Date.now();
  const gate = await aiGate(card, feature, now);
  if (!gate.ok) return { ok: false, message: GATE_MESSAGE[gate.reason] };
  const res = await askAi(req);
  if (!res.ok) {
    await logUsage(card.id, feature, "failed", res.usage, res.note);
    return { ok: false, message: GATE_MESSAGE.failed };
  }
  const word = texts(res.data).map(abusiveWord).find(Boolean);
  if (word) {
    await logUsage(card.id, feature, "blocked", res.usage, `answer: ${word}`);
    return { ok: false, message: GATE_MESSAGE.failed };
  }
  await logUsage(card.id, feature, "ok", res.usage, null);
  return { ok: true, data: res.data };
}

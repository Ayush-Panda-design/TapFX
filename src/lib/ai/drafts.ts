import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { newId } from "@/lib/ids";
import { PAGE_LIMITS as L, type MenuItem, type PageDoc } from "@/lib/pages/doc";
import { AI_LIMITS, type AiLanguage, type ReviewTopic } from "./features";
import { aiMode } from "./provider";
import {
  DESCRIBE_SYSTEM,
  describePrompt,
  describeSchema,
  MENU_READ_SYSTEM,
  menuReadSchema,
  PAIRS_SYSTEM,
  pairsPrompt,
  pairsSchema,
  REPLY_SYSTEM,
  replyPrompt,
  replySchema,
  REVIEW_HELP_SYSTEM,
  reviewDraftSchema,
  reviewHelpPrompt,
  testDescribe,
  testMenuRead,
  testPairs,
  testReply,
  testReviewDraft,
  testTranslate,
  TRANSLATE_SYSTEM,
  translatePrompt,
  translateSchema,
  type ItemText,
} from "./prompts";
import { abusiveWord } from "./safety";
import { cardAiStatus, GATE_MESSAGE, loadAiProfile, loadAiSettings, logBlocked, runAi, type AiCard, type AiProfile, type RunResult } from "./service";

/** The AI features themselves. Callers check who is asking; these check the card's plan, limits and the texts. */

const clip = (s: string, max: number) => s.replace(/\s+/g, " ").trim().slice(0, max);
/** Items per AI call. A longer menu is done in turns: each press continues where the last one stopped. */
export const MENU_BATCH = 120;

const c = schema.cards;
const p = schema.cardPages;

/** A card by its short link, with its published page: what a guest's request may use. */
export async function loadCardByCode(code: string) {
  const [row] = await db
    .select({ id: c.id, type: c.type, state: c.state, stoppedAt: c.stoppedAt, ownerUserId: c.ownerUserId, activatedAt: c.activatedAt, doc: p.published })
    .from(c)
    .leftJoin(p, eq(p.cardId, c.id))
    .where(eq(c.shortCode, code))
    .limit(1);
  return row ?? null;
}

/** The Google review button of a published page, if it has one switched on. */
export const googleReviewLink = (doc: PageDoc | null) => doc?.links.find((l) => l.platform === "google_review" && l.on) ?? null;

/**
 * What the AI adds to a public page right now: the "Help me write" screen in front of the Google review button
 * (Master and Magic), and the item list of a smart menu. Both disappear when the plan ends; the page stays.
 */
export async function pageAiFlags(card: AiCard, doc: PageDoc): Promise<{ reviewHelp: boolean; smartMenu: boolean }> {
  const review = (card.type === "master" || card.type === "magic") && !!googleReviewLink(doc);
  const smart = card.type === "menu" && !!doc.menu?.smart && !!doc.menu.items?.length;
  if ((!review && !smart) || card.state !== "active" || card.stoppedAt || !card.ownerUserId) return { reviewHelp: false, smartMenu: false };
  const status = await cardAiStatus(card, Date.now());
  const open = status.state === "free" || status.state === "subscribed";
  if (!open) return { reviewHelp: false, smartMenu: false };
  if (!review) return { reviewHelp: false, smartMenu: smart };
  const [settings, profile] = await Promise.all([loadAiSettings(), loadAiProfile(card.id)]);
  return { reviewHelp: settings.review_help.enabled && !!aiMode() && profile.reviewHelp, smartMenu: false };
}

// --- A. Help the guest write a review ---

export async function draftReview(card: AiCard, doc: PageDoc, profile: AiProfile, input: { good: ReviewTopic[]; better: ReviewTopic[]; words: string; language: AiLanguage }): Promise<RunResult<string>> {
  const words = clip(input.words, AI_LIMITS.guestWords);
  const bad = abusiveWord(words);
  if (bad) {
    await logBlocked(card, "review_help", bad);
    return { ok: false, message: GATE_MESSAGE.blocked };
  }
  const i = { business: doc.name, businessType: profile.businessType, good: input.good, better: input.better, words, language: input.language };
  const r = await runAi(
    card,
    "review_help",
    { system: REVIEW_HELP_SYSTEM, content: reviewHelpPrompt(i), schema: reviewDraftSchema, maxTokens: 4000, effort: "low", timeoutMs: 25_000, test: () => ({ draft: testReviewDraft(i) }) },
    (d) => [d.draft],
  );
  return r.ok ? { ok: true, data: r.data.draft.trim().slice(0, 1000) } : r;
}

// --- B. Help the business reply ---

export async function draftReply(card: AiCard, business: string, profile: AiProfile, input: { review: string; stars: number; tone: "friendly" | "formal"; language: AiLanguage }): Promise<RunResult<string>> {
  const i = { business, businessType: profile.businessType, review: input.review.trim().slice(0, AI_LIMITS.review), stars: input.stars, tone: input.tone, language: input.language, avoid: profile.avoid };
  const r = await runAi(
    card,
    "review_reply",
    { system: REPLY_SYSTEM, content: replyPrompt(i), schema: replySchema, maxTokens: 4000, effort: "low", timeoutMs: 40_000, test: () => ({ reply: testReply(i) }) },
    (d) => [d.reply],
  );
  return r.ok ? { ok: true, data: r.data.reply.trim().slice(0, 1500) } : r;
}

// --- Smart menu ---

/** Photo to menu: the items the AI read from one of this card's menu photos, as new items to check. */
export async function readMenuPhoto(card: AiCard, imageId: string): Promise<RunResult<MenuItem[]>> {
  const [image] = await db
    .select({ mime: schema.pageImages.mime, bytes: schema.pageImages.bytes })
    .from(schema.pageImages)
    .where(and(eq(schema.pageImages.id, imageId), eq(schema.pageImages.cardId, card.id)))
    .limit(1);
  if (!image) return { ok: false, message: "That photo is not part of this menu." };
  const mediaType = image.mime === "image/png" ? "image/png" : image.mime === "image/jpeg" ? "image/jpeg" : "image/webp";
  const r = await runAi(
    card,
    "menu_read",
    {
      system: MENU_READ_SYSTEM,
      content: [
        { type: "image", source: { type: "base64", media_type: mediaType, data: Buffer.from(image.bytes).toString("base64") } },
        { type: "text", text: "List the items on this menu photo." },
      ],
      schema: menuReadSchema,
      maxTokens: 16_000,
      effort: "medium",
      timeoutMs: 120_000,
      test: testMenuRead,
    },
    (d) => d.items.map((x) => `${x.name} ${x.category}`),
  );
  if (!r.ok) return r;
  const items = r.data.items
    .map((x): MenuItem => ({
      id: newId(),
      name: clip(x.name, L.itemName),
      category: clip(x.category, L.category) || "Menu",
      price: x.price != null && Number.isFinite(x.price) && x.price >= 0 ? Math.min(L.price, Math.round(x.price)) : null,
      veg: x.veg === "unknown" ? null : x.veg,
      available: true,
      description: "",
      pair: null,
    }))
    .filter((x) => x.name);
  return { ok: true, data: items.slice(0, L.menuItems) };
}

const toText = (items: ItemText[]) => items.slice(0, MENU_BATCH).map((x) => ({ id: x.id, name: clip(x.name, L.itemName), category: clip(x.category, L.category), description: x.description ? clip(x.description, L.itemDescription) : undefined }));

/** One short line per item, for the items given (those without one). */
export async function describeItems(card: AiCard, items: ItemText[]): Promise<RunResult<Record<string, string>>> {
  const list = toText(items);
  const ids = new Set(list.map((x) => x.id));
  const r = await runAi(
    card,
    "menu_describe",
    { system: DESCRIBE_SYSTEM, content: describePrompt(list), schema: describeSchema, maxTokens: 16_000, effort: "low", timeoutMs: 90_000, test: () => testDescribe(list) },
    (d) => d.items.map((x) => x.description),
  );
  if (!r.ok) return r;
  return { ok: true, data: Object.fromEntries(r.data.items.filter((x) => ids.has(x.id)).map((x) => [x.id, clip(x.description, L.itemDescription)])) };
}

/** The menu in Hindi: item names, descriptions and categories. */
export async function translateMenu(card: AiCard, items: ItemText[], categories: string[]): Promise<RunResult<{ items: Record<string, { name: string; description: string }>; categories: { name: string; hi: string }[] }>> {
  const list = toText(items);
  const ids = new Set(list.map((x) => x.id));
  const cats = [...new Set(categories.map((x) => clip(x, L.category)).filter(Boolean))].slice(0, 60);
  const r = await runAi(
    card,
    "menu_translate",
    { system: TRANSLATE_SYSTEM, content: translatePrompt(list, cats), schema: translateSchema, maxTokens: 16_000, effort: "low", timeoutMs: 90_000, test: () => testTranslate(list, cats) },
    (d) => [...d.items.flatMap((x) => [x.name, x.description]), ...d.categories.map((x) => x.hi)],
  );
  if (!r.ok) return r;
  return {
    ok: true,
    data: {
      items: Object.fromEntries(r.data.items.filter((x) => ids.has(x.id)).map((x) => [x.id, { name: clip(x.name, L.itemName), description: clip(x.description, L.itemDescription) }])),
      categories: r.data.categories.filter((x) => cats.includes(x.name)).map((x) => ({ name: x.name, hi: clip(x.hi, L.category) })),
    },
  };
}

/** "Goes well with": for each item, another item of the same menu (or nothing). */
export async function pairItems(card: AiCard, items: ItemText[]): Promise<RunResult<Record<string, string | null>>> {
  const list = toText(items);
  const ids = new Set(list.map((x) => x.id));
  const r = await runAi(
    card,
    "menu_pairs",
    { system: PAIRS_SYSTEM, content: pairsPrompt(list), schema: pairsSchema, maxTokens: 16_000, effort: "low", timeoutMs: 90_000, test: () => testPairs(list) },
    () => [],
  );
  if (!r.ok) return r;
  return { ok: true, data: Object.fromEntries(r.data.pairs.filter((x) => ids.has(x.id)).map((x) => [x.id, x.pair && x.pair !== x.id && ids.has(x.pair) ? x.pair : null])) };
}

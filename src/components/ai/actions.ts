"use server";

import { and, eq } from "drizzle-orm";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/db";
import { AI_LIMITS, languagesFor, REVIEW_TOPICS } from "@/lib/ai/features";
import { describeItems, draftReview, draftReply, googleReviewLink, loadCardByCode, pageAiFlags, pairItems, readMenuPhoto, translateMenu } from "@/lib/ai/drafts";
import { loadAiProfile } from "@/lib/ai/service";
import { SHORT_CODE_RE } from "@/lib/ids";
import { PAGE_LIMITS as L, type MenuItem } from "@/lib/pages/doc";
import { rateLimit } from "@/lib/ratelimit";
import { clientIp } from "@/lib/request";
import { visitorHash } from "@/lib/scans";
import { requireUser } from "@/lib/session";

/**
 * The AI buttons. Each one re-checks its input and who is asking; lib/ai checks the card's plan, the admin's switch,
 * the daily limit and the texts. They only ever return a draft: nothing is posted or saved by them.
 */

export type DraftState = { ok: true; text: string } | { ok: false; error: string };
const HOUR = 60 * 60 * 1000;
const TRY_LATER = "Too many tries. Please wait a few minutes.";

const topics = z.array(z.enum(REVIEW_TOPICS)).max(REVIEW_TOPICS.length);
const language = z.enum(["en", "hi"]);

const reviewInput = z
  .object({ code: z.string().regex(SHORT_CODE_RE), good: topics, better: topics, words: z.string().max(AI_LIMITS.guestWords), language })
  .refine((v) => !v.good.some((t) => v.better.includes(t)), "A topic can't be both good and could be better");

/** A guest on a card's page asks for a review draft (guide page 21). No login: limited per phone and per card. */
export async function reviewDraftAction(input: unknown): Promise<DraftState> {
  const v = reviewInput.safeParse(input);
  if (!v.success) return { ok: false, error: "Please choose again." };
  const card = await loadCardByCode(v.data.code);
  if (!card?.doc || !googleReviewLink(card.doc)) return { ok: false, error: "Review help is not available here." };
  if (!(await pageAiFlags(card, card.doc)).reviewHelp) return { ok: false, error: "Review help is not available here." };
  if (!languagesFor(card.type).includes(v.data.language)) return { ok: false, error: "Choose a language." };
  const h = await headers();
  const visitor = visitorHash(await clientIp(), h.get("user-agent"));
  if (!(await rateLimit(`ai-review:${card.id}:${visitor}`, 8, 10 * 60 * 1000)).ok || !(await rateLimit(`ai-review-ip:${visitor}`, 30, HOUR)).ok) return { ok: false, error: TRY_LATER };
  const r = await draftReview(card, card.doc, await loadAiProfile(card.id), v.data);
  return r.ok ? { ok: true, text: r.data } : { ok: false, error: r.message };
}

/** One of the signed-in person's own cards. Owners only: the plan is theirs. */
async function ownCard(userId: string, cardId: string) {
  const c = schema.cards;
  const [row] = await db
    .select({ id: c.id, type: c.type, state: c.state, stoppedAt: c.stoppedAt, ownerUserId: c.ownerUserId, activatedAt: c.activatedAt, serial: c.serial, draft: schema.cardPages.draft, published: schema.cardPages.published })
    .from(c)
    .leftJoin(schema.cardPages, eq(schema.cardPages.cardId, c.id))
    .where(and(eq(c.id, cardId), eq(c.ownerUserId, userId)))
    .limit(1);
  return row ?? null;
}

const replyInput = z.object({
  cardId: z.string().uuid(),
  review: z.string().trim().min(3, "Paste the customer's review first.").max(AI_LIMITS.review, "That review is too long."),
  stars: z.number().int().min(1).max(5),
  tone: z.enum(["friendly", "formal"]),
  language,
});

/** The owner pastes a review and gets a reply to edit and copy (guide page 21). It is never posted from here. */
export async function replyDraftAction(input: unknown): Promise<DraftState> {
  const user = await requireUser();
  const v = replyInput.safeParse(input);
  if (!v.success) return { ok: false, error: v.error.issues[0]?.message ?? "Check the review and try again." };
  const card = await ownCard(user.id, v.data.cardId);
  if (!card || (card.type !== "master" && card.type !== "magic")) return { ok: false, error: "Choose one of your Master or Magic cards." };
  if (!languagesFor(card.type).includes(v.data.language)) return { ok: false, error: "Choose a language." };
  if (!(await rateLimit(`ai-reply:${user.id}`, 40, HOUR)).ok) return { ok: false, error: TRY_LATER };
  const business = card.published?.name || card.draft?.name || "";
  const r = await draftReply(card, business, await loadAiProfile(card.id), v.data);
  return r.ok ? { ok: true, text: r.data } : { ok: false, error: r.message };
}

const profileInput = z.object({
  cardId: z.string().uuid(),
  businessType: z.string().trim().max(AI_LIMITS.businessType),
  tone: z.enum(["friendly", "formal"]),
  avoid: z.string().trim().max(AI_LIMITS.avoid),
  language,
  reviewHelp: z.boolean(),
});

export type SaveState = { ok: true } | { ok: false; error: string };

/** "Instructions per business" (guide page 20): business type, tone, words to avoid, language, and the page switch. */
export async function saveAiProfileAction(input: unknown): Promise<SaveState> {
  const user = await requireUser();
  const v = profileInput.safeParse(input);
  if (!v.success) return { ok: false, error: "Check the fields: some are too long." };
  const card = await ownCard(user.id, v.data.cardId);
  if (!card || (card.type !== "master" && card.type !== "magic")) return { ok: false, error: "Choose one of your Master or Magic cards." };
  const { businessType, tone, avoid, reviewHelp } = v.data;
  const set = { businessType, tone, avoid, reviewHelp, language: languagesFor(card.type).includes(v.data.language) ? v.data.language : ("en" as const), updatedAt: Date.now() };
  await db.insert(schema.aiProfiles).values({ cardId: card.id, ...set }).onConflictDoUpdate({ target: schema.aiProfiles.cardId, set });
  revalidatePath("/my-cards/ai");
  return { ok: true };
}

// --- Smart menu (guide page 16): the owner presses a button, checks what comes back, then saves the menu. ---

export type MenuItemsState = { ok: true; items: MenuItem[] } | { ok: false; error: string };
export type MenuPatchState<T> = { ok: true; data: T } | { ok: false; error: string };

const itemText = z.object({
  id: z.string().regex(/^[A-Za-z0-9-]{6,40}$/),
  name: z.string().max(L.itemName),
  category: z.string().max(L.category),
  description: z.string().max(L.itemDescription).optional(),
});
const itemsInput = z.object({ cardId: z.string().uuid(), items: z.array(itemText).min(1).max(L.menuItems) });

async function ownMenuCard(cardId: string) {
  const user = await requireUser();
  const card = await ownCard(user.id, cardId);
  if (!card || card.type !== "menu") return null;
  if (!(await rateLimit(`ai-menu:${user.id}`, 60, HOUR)).ok) return "limited" as const;
  return card;
}

export async function menuReadAction(input: unknown): Promise<MenuItemsState> {
  const v = z.object({ cardId: z.string().uuid(), imageId: z.string().uuid() }).safeParse(input);
  if (!v.success) return { ok: false, error: "Choose a menu photo." };
  const card = await ownMenuCard(v.data.cardId);
  if (card === "limited") return { ok: false, error: TRY_LATER };
  if (!card) return { ok: false, error: "This is not one of your menus." };
  const r = await readMenuPhoto(card, v.data.imageId);
  return r.ok ? { ok: true, items: r.data } : { ok: false, error: r.message };
}

export async function menuDescribeAction(input: unknown): Promise<MenuPatchState<Record<string, string>>> {
  const v = itemsInput.safeParse(input);
  if (!v.success) return { ok: false, error: "Add items first." };
  const card = await ownMenuCard(v.data.cardId);
  if (card === "limited") return { ok: false, error: TRY_LATER };
  if (!card) return { ok: false, error: "This is not one of your menus." };
  const r = await describeItems(card, v.data.items);
  return r.ok ? { ok: true, data: r.data } : { ok: false, error: r.message };
}

export async function menuTranslateAction(input: unknown): Promise<MenuPatchState<{ items: Record<string, { name: string; description: string }>; categories: { name: string; hi: string }[] }>> {
  const v = itemsInput.safeParse(input);
  if (!v.success) return { ok: false, error: "Add items first." };
  const card = await ownMenuCard(v.data.cardId);
  if (card === "limited") return { ok: false, error: TRY_LATER };
  if (!card) return { ok: false, error: "This is not one of your menus." };
  const r = await translateMenu(card, v.data.items, v.data.items.map((x) => x.category));
  return r.ok ? { ok: true, data: r.data } : { ok: false, error: r.message };
}

export async function menuPairsAction(input: unknown): Promise<MenuPatchState<Record<string, string | null>>> {
  const v = itemsInput.safeParse(input);
  if (!v.success) return { ok: false, error: "Add items first." };
  const card = await ownMenuCard(v.data.cardId);
  if (card === "limited") return { ok: false, error: TRY_LATER };
  if (!card) return { ok: false, error: "This is not one of your menus." };
  const r = await pairItems(card, v.data.items);
  return r.ok ? { ok: true, data: r.data } : { ok: false, error: r.message };
}

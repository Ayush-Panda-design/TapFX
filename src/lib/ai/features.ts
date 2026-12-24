import type { CardType } from "../../db/schema";

/**
 * The AI features (guide page 20) and who gets them. Client-safe: no server settings here. The admin can switch each
 * one off and set its daily limit (table ai_settings); these are the defaults.
 */

export const AI_FEATURES = ["review_help", "review_reply", "menu_read", "menu_describe", "menu_translate", "menu_pairs"] as const;
export type AiFeature = (typeof AI_FEATURES)[number];

/** "review": AI review help and reply (Master and Magic). "menu": the smart menu (guide page 16). */
export const PLAN_KINDS = ["review", "menu"] as const;
export type PlanKind = (typeof PLAN_KINDS)[number];

export type AiFeatureInfo = { name: string; what: string; who: "Guest" | "Owner"; cards: CardType[]; plan: PlanKind; dailyLimit: number };

export const AI_FEATURE_INFO: Record<AiFeature, AiFeatureInfo> = {
  review_help: { name: "Review writing help", what: "A short draft from the choices a guest taps", who: "Guest", cards: ["master", "magic"], plan: "review", dailyLimit: 100 },
  review_reply: { name: "Review reply helper", what: "A reply draft that matches the review and its rating", who: "Owner", cards: ["master", "magic"], plan: "review", dailyLimit: 50 },
  menu_read: { name: "Photo to menu", what: "Reads item names, prices and categories from a menu photo", who: "Owner", cards: ["menu"], plan: "menu", dailyLimit: 30 },
  menu_describe: { name: "Item descriptions", what: "One short line for each item", who: "Owner", cards: ["menu"], plan: "menu", dailyLimit: 20 },
  menu_translate: { name: "Menu translation", what: "The menu in Hindi, for guests who choose it", who: "Owner", cards: ["menu"], plan: "menu", dailyLimit: 20 },
  menu_pairs: { name: '"Goes well with"', what: "Suggests a matching dish or drink", who: "Owner", cards: ["menu"], plan: "menu", dailyLimit: 20 },
};

/** Which plan a card's AI belongs to, if it has any (Common, Business and Vehicle cards have none). */
export function planKindFor(type: CardType): PlanKind | null {
  if (type === "master" || type === "magic") return "review";
  if (type === "menu") return "menu";
  return null;
}

/** What a guest can say stood out. The same options for happy and unhappy guests (guide page 21). */
export const REVIEW_TOPICS = ["Service", "Quality", "Price", "Staff", "Cleanliness", "Waiting time"] as const;
export type ReviewTopic = (typeof REVIEW_TOPICS)[number];

/** Start with English and Hindi (guide page 11); more can be added here. */
export const AI_LANGUAGES = { en: "English", hi: "हिन्दी" } as const;
export type AiLanguage = keyof typeof AI_LANGUAGES;
/** Drafts in the user's own language are a Magic card feature (guide page 20). */
export const languagesFor = (type: CardType): AiLanguage[] => (type === "magic" ? ["en", "hi"] : ["en"]);

export const AI_LIMITS = { guestWords: 200, review: 2000, avoid: 200, businessType: 40 } as const;

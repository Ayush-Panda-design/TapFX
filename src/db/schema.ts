import { bigint, boolean, customType, index, integer, jsonb, pgSequence, pgTable, text, uniqueIndex } from "drizzle-orm/pg-core";
import type { PageDoc } from "../lib/pages/doc";
import { AI_FEATURES, PLAN_KINDS } from "../lib/ai/features";
import { EXPENSE_CATEGORIES } from "../lib/reports/expenses";

const now = () => Date.now();
/** Timestamps are epoch milliseconds (bigint), read back as JS numbers. */
const ms = (name: string) => bigint(name, { mode: "number" });
const bytea = customType<{ data: Buffer; driverData: Buffer }>({ dataType: () => "bytea" });

export const users = pgTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  /** What the account may do. "admin" also needs the email to be listed in ADMIN_EMAILS (see lib/roles.ts). */
  role: text("role", { enum: ["admin", "client", "customer"] }).notNull().default("customer"),
  /** E.164, e.g. +919876543210. Asked for right after the first login. */
  contactNumber: text("contact_number"),
  /** Admin second step (authenticator app). The secret only counts once totpEnabledAt is set. */
  totpSecret: text("totp_secret"),
  totpEnabledAt: ms("totp_enabled_at"),
  /** Last accepted 30-second step, so a code can't be used twice. */
  totpLastStep: ms("totp_last_step"),
  /** Legacy: login is by emailed code now. Kept so the previous release can still be rolled back to. */
  passwordHash: text("password_hash"),
  /** Set when the user proves control of the inbox (first login with an emailed code). */
  emailVerifiedAt: ms("email_verified_at"),
  createdAt: ms("created_at").notNull().$defaultFn(now),
});

/** Legacy (verification and reset links), unused since login by code; kept for rollback. Only the SHA-256 of the token is stored, so a leaked DB cannot be used to take over accounts. */
export const authTokens = pgTable(
  "auth_tokens",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    type: text("type", { enum: ["verify", "reset"] }).notNull(),
    expiresAt: ms("expires_at").notNull(),
    usedAt: ms("used_at"),
    createdAt: ms("created_at").notNull().$defaultFn(now),
  },
  (t) => [index("auth_tokens_user_idx").on(t.userId, t.type)],
);

/**
 * One row per "send me a code" request. The id is the SHA-256 of a cookie in the browser that asked, so a code
 * only works there, and wrong guesses made elsewhere can't use up someone's attempts.
 */
export const loginCodes = pgTable(
  "login_codes",
  {
    id: text("id").primaryKey(),
    email: text("email").notNull(),
    codeHash: text("code_hash").notNull(),
    attempts: integer("attempts").notNull().default(0),
    expiresAt: ms("expires_at").notNull(),
    usedAt: ms("used_at"),
    createdAt: ms("created_at").notNull().$defaultFn(now),
  },
  (t) => [index("login_codes_expires_idx").on(t.expiresAt)],
);

/** Session ids are SHA-256 hashes of the cookie token, so a leaked DB cannot be used to hijack sessions. */
export const sessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    expiresAt: ms("expires_at").notNull(),
    /** When the admin second step was passed in this session. */
    mfaAt: ms("mfa_at"),
    createdAt: ms("created_at").notNull().$defaultFn(now),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const qrCodes = pgTable(
  "qr_codes",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    /** "dynamic": encodes a short link that redirects (editable, tracked). "static": encodes the data directly. */
    kind: text("kind", { enum: ["static", "dynamic"] }).notNull(),
    contentType: text("content_type").notNull(),
    /** The validated content (url/wifi/vcard/...). */
    content: jsonb("content").notNull(),
    /** The validated style (shapes, colours, logo). */
    style: jsonb("style").notNull(),
    shortCode: text("short_code"),
    /** Dynamic only: current redirect destination. */
    destination: text("destination"),
    status: text("status", { enum: ["active", "paused"] }).notNull().default("active"),
    createdAt: ms("created_at").notNull().$defaultFn(now),
    updatedAt: ms("updated_at").notNull().$defaultFn(now),
  },
  (t) => [uniqueIndex("qr_short_code_idx").on(t.shortCode), index("qr_user_idx").on(t.userId, t.createdAt)],
);

export const scanEvents = pgTable(
  "scan_events",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    qrId: text("qr_id").notNull().references(() => qrCodes.id, { onDelete: "cascade" }),
    ts: ms("ts").notNull(),
    country: text("country"),
    device: text("device").notNull(),
    os: text("os").notNull(),
    browser: text("browser").notNull(),
    referrer: text("referrer"),
    /** Salted, daily-rotating hash: enables unique counts without ever storing a raw IP. */
    visitor: text("visitor").notNull(),
    isBot: boolean("is_bot").notNull().default(false),
  },
  (t) => [index("scan_qr_ts_idx").on(t.qrId, t.ts)],
);

/** Fixed-window rate limiter (works on any host with no Redis). */
export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  windowStart: ms("window_start").notNull(),
  count: integer("count").notNull(),
});

export const abuseReports = pgTable("abuse_reports", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  shortCode: text("short_code").notNull(),
  reason: text("reason").notNull(),
  details: text("details"),
  createdAt: ms("created_at").notNull().$defaultFn(now),
});

export const ORDER_STATUSES = [
  "pending_payment",
  "paid",
  "designing",
  "waiting_approval",
  "printing",
  "shipped",
  "delivered",
  "cancelled",
  "refunded",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

/**
 * One product per order (guide page 22). Prices are copied in at the moment of ordering, in whole rupees.
 * An order only counts once it is paid: "pending_payment" rows are checkouts that were started.
 */
export const orders = pgTable(
  "orders",
  {
    id: text("id").primaryKey(),
    /** Short number shown to people, e.g. #1021. */
    number: integer("number").notNull().generatedAlwaysAsIdentity({ startWith: 1001 }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** From the checkout form, so a double submit can't create two orders. */
    idempotencyKey: text("idempotency_key").notNull(),
    status: text("status", { enum: ORDER_STATUSES }).notNull().default("pending_payment"),
    product: text("product").notNull(),
    productName: text("product_name").notNull(),
    quantity: integer("quantity").notNull(),
    unitPrice: integer("unit_price").notNull(),
    mrp: integer("mrp").notNull(),
    deliveryCharge: integer("delivery_charge").notNull(),
    total: integer("total").notNull(),
    /** Card details (name, links, design, logo as a data: URI...). Keys depend on the product. */
    details: jsonb("details").$type<Record<string, string>>().notNull(),
    delivery: jsonb("delivery").$type<Record<string, string>>().notNull(),
    email: text("email").notNull(),
    gateway: text("gateway", { enum: ["razorpay", "test"] }),
    /** The gateway's id for the payment link. */
    gatewayRef: text("gateway_ref"),
    paymentUrl: text("payment_url"),
    paymentExpiresAt: ms("payment_expires_at"),
    paymentId: text("payment_id"),
    paidAt: ms("paid_at"),
    courier: text("courier"),
    trackingNo: text("tracking_no"),
    /** Set when an admin first opens the order; unseen paid orders are the admin alert. */
    adminSeenAt: ms("admin_seen_at"),
    /** Printed copies of a card the customer already has (a free digital menu or business card): its id. No FK, as cards refer to orders. */
    forCardId: text("for_card_id"),
    createdAt: ms("created_at").notNull().$defaultFn(now),
    updatedAt: ms("updated_at").notNull().$defaultFn(now),
  },
  (t) => [
    uniqueIndex("orders_number_idx").on(t.number),
    uniqueIndex("orders_idempotency_idx").on(t.userId, t.idempotencyKey),
    uniqueIndex("orders_gateway_ref_idx").on(t.gatewayRef),
    uniqueIndex("orders_payment_id_idx").on(t.paymentId),
    index("orders_user_idx").on(t.userId, t.createdAt),
    index("orders_status_idx").on(t.status, t.createdAt),
  ],
);

/** History of each order: every status change, who made it and an optional note. */
export const orderEvents = pgTable(
  "order_events",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    orderId: text("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    status: text("status", { enum: ORDER_STATUSES }).notNull(),
    note: text("note"),
    byUserId: text("by_user_id"),
    at: ms("at").notNull().$defaultFn(now),
  },
  (t) => [index("order_events_order_idx").on(t.orderId, t.at)],
);

export type User = typeof users.$inferSelect;
export type QrRow = typeof qrCodes.$inferSelect;
export type OrderRow = typeof orders.$inferSelect;

// ---------------------------------------------------------------------------------------------------
// Cards (roadmap step 5, guide pages 23 and 31): every printed card has a serial number and a random short
// link. The QR and the NFC chip carry the same link; where it goes is saved here, so it can change at any time.
// ---------------------------------------------------------------------------------------------------

/** Card numbers, shared by all card types: TFX-M-000101, TFX-C-000102, ... */
export const cardNumberSeq = pgSequence("card_number_seq", { startWith: 1, increment: 1 });

export const CARD_TYPES = ["common", "master", "magic", "menu", "business", "vehicle"] as const;
export type CardType = (typeof CARD_TYPES)[number];
/** new: generated, nobody owns it yet. with_client: transferred to a client (step 7). active: owned by a customer. */
export const CARD_STATES = ["new", "with_client", "active"] as const;
export type CardState = (typeof CARD_STATES)[number];

/** One run of the card generator (guide page 24): the design and QR style used, for the print PDF. */
export type BatchDesign = {
  /** Card design template id (see lib/cards/templates.ts). */
  template: string;
  qr: { shape: "square" | "rounded" | "dots"; color: string; logo: "none" | "tapfx" | "custom" };
  /** Magic (custom) cards: what is printed on the generated design. */
  magic?: { name: string; colour1: string; colour2: string };
  /** Menu and business cards: the details printed on the TapFX design (guide pages 15 and 19). */
  details?: PrintDetails;
};

export type PrintDetails = { name: string; title?: string; phone?: string; email?: string; web?: string };

export const cardBatches = pgTable(
  "card_batches",
  {
    id: text("id").primaryKey(),
    number: integer("number").notNull().generatedAlwaysAsIdentity({ startWith: 1 }),
    type: text("type", { enum: CARD_TYPES }).notNull(),
    count: integer("count").notNull(),
    firstSerial: text("first_serial").notNull(),
    lastSerial: text("last_serial").notNull(),
    design: jsonb("design").$type<BatchDesign>().notNull(),
    /** A customer logo (data: URI) for the QR centre or the Magic design. Stored once per batch, not per card. */
    logo: text("logo"),
    orderId: text("order_id").references(() => orders.id, { onDelete: "set null" }),
    createdBy: text("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: ms("created_at").notNull().$defaultFn(now),
  },
  (t) => [uniqueIndex("card_batches_number_idx").on(t.number), index("card_batches_created_idx").on(t.createdAt), index("card_batches_order_idx").on(t.orderId)],
);
export type BatchRow = typeof cardBatches.$inferSelect;

/** Cards moved by serial number (guide page 25): to a client for their customers, or straight to a customer. */
export const cardTransfers = pgTable(
  "card_transfers",
  {
    id: text("id").primaryKey(),
    number: integer("number").notNull().generatedAlwaysAsIdentity({ startWith: 1 }),
    toUserId: text("to_user_id").references(() => users.id, { onDelete: "set null" }),
    /** Kept as typed, so the record survives if the account is deleted. */
    toEmail: text("to_email").notNull(),
    toRole: text("to_role", { enum: ["client", "customer"] }).notNull(),
    contactNumber: text("contact_number"),
    /** What the cards were sold for, in rupees, if they were sold. */
    saleAmount: integer("sale_amount"),
    /** Date of the sale or handover, YYYY-MM-DD (India time). */
    transferDate: text("transfer_date").notNull(),
    note: text("note"),
    count: integer("count").notNull(),
    firstSerial: text("first_serial").notNull(),
    lastSerial: text("last_serial").notNull(),
    createdBy: text("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: ms("created_at").notNull().$defaultFn(now),
  },
  (t) => [uniqueIndex("card_transfers_number_idx").on(t.number), index("card_transfers_to_idx").on(t.toUserId, t.createdAt), index("card_transfers_created_idx").on(t.createdAt)],
);
export type TransferRow = typeof cardTransfers.$inferSelect;

export const cards = pgTable(
  "cards",
  {
    id: text("id").primaryKey(),
    number: integer("number").notNull(),
    /** Printed on the card, e.g. TFX-M-000101. */
    serial: text("serial").notNull(),
    /** Random, so nobody can guess the next card's link. */
    shortCode: text("short_code").notNull(),
    type: text("type", { enum: CARD_TYPES }).notNull(),
    design: text("design"),
    state: text("state", { enum: CARD_STATES }).notNull().default("new"),
    ownerUserId: text("owner_user_id").references(() => users.id, { onDelete: "set null" }),
    clientUserId: text("client_user_id").references(() => users.id, { onDelete: "set null" }),
    orderId: text("order_id").references(() => orders.id, { onDelete: "set null" }),
    batchId: text("batch_id").references(() => cardBatches.id, { onDelete: "set null" }),
    /** The latest transfer to a client or customer. */
    transferId: text("transfer_id").references(() => cardTransfers.id, { onDelete: "set null" }),
    /** One-time code in the card pack (guide page 25), so a stranger cannot claim the card. Cleared once used. */
    activationCode: text("activation_code"),
    /** Wrong activation codes tried; at ACTIVATION_MAX_FAILS the card waits for a new code from the admin. */
    activationFails: integer("activation_fails").notNull().default(0),
    /** Where a tap or scan goes while the card is active and opens one link. */
    destination: text("destination"),
    /** "page": the card opens its multi-link page (Master and Magic). Only set once that page is published. */
    opens: text("opens", { enum: ["link", "page"] }).notNull().default("link"),
    /** "free": a digital menu or business card the owner made themselves (guide pages 14 and 18), not printed by TapFX. */
    origin: text("origin", { enum: ["generated", "free"] }).notNull().default("generated"),
    /** Set when the admin stops the card; it then shows "This card is not active". */
    stoppedAt: ms("stopped_at"),
    stopReason: text("stop_reason"),
    activatedAt: ms("activated_at"),
    createdBy: text("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: ms("created_at").notNull().$defaultFn(now),
    updatedAt: ms("updated_at").notNull().$defaultFn(now),
  },
  (t) => [
    uniqueIndex("cards_number_idx").on(t.number),
    uniqueIndex("cards_serial_idx").on(t.serial),
    uniqueIndex("cards_short_code_idx").on(t.shortCode),
    index("cards_owner_idx").on(t.ownerUserId, t.createdAt),
    index("cards_client_idx").on(t.clientUserId, t.createdAt),
    index("cards_order_idx").on(t.orderId),
    index("cards_batch_idx").on(t.batchId, t.number),
    index("cards_transfer_idx").on(t.transferId, t.number),
  ],
);
export type CardRow = typeof cards.$inferSelect;

/** Every tap or scan, with what the visitor saw. Raw IPs are never stored (see lib/scans.ts). */
export const CARD_SCAN_OUTCOMES = ["opened", "not_activated", "stopped", "no_link"] as const;
export const cardScans = pgTable(
  "card_scans",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    cardId: text("card_id").notNull().references(() => cards.id, { onDelete: "cascade" }),
    ts: ms("ts").notNull(),
    outcome: text("outcome", { enum: CARD_SCAN_OUTCOMES }).notNull(),
    country: text("country"),
    device: text("device").notNull(),
    os: text("os").notNull(),
    browser: text("browser").notNull(),
    referrer: text("referrer"),
    visitor: text("visitor").notNull(),
    isBot: boolean("is_bot").notNull().default(false),
  },
  (t) => [index("card_scans_card_ts_idx").on(t.cardId, t.ts)],
);

/** History of every change to a card (guide page 23: "keep a history of every change"). */
export const CARD_ACTIONS = ["created", "link_changed", "stopped", "restarted", "activated", "transferred", "new_activation_code", "page_published", "opens_page"] as const;
export const cardEvents = pgTable(
  "card_events",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    cardId: text("card_id").notNull().references(() => cards.id, { onDelete: "cascade" }),
    action: text("action", { enum: CARD_ACTIONS }).notNull(),
    /** e.g. the old and new link, or the stop reason. */
    detail: jsonb("detail").$type<Record<string, string | null>>().notNull().default({}),
    byUserId: text("by_user_id").references(() => users.id, { onDelete: "set null" }),
    at: ms("at").notNull().$defaultFn(now),
  },
  (t) => [index("card_events_card_idx").on(t.cardId, t.at)],
);

// ---------------------------------------------------------------------------------------------------
// Multi-link pages (roadmap step 8, guide pages 26 to 29): Master and Magic cards open one page with all of the
// business's links, in its own logo and colours. Owners edit a draft; visitors only ever see what was published.
// ---------------------------------------------------------------------------------------------------

export const cardPages = pgTable("card_pages", {
  cardId: text("card_id")
    .primaryKey()
    .references(() => cards.id, { onDelete: "cascade" }),
  draft: jsonb("draft").$type<PageDoc>().notNull(),
  /** What visitors see: only finished, switched-on links. Null until the first Publish. */
  published: jsonb("published").$type<PageDoc>(),
  publishedAt: ms("published_at"),
  /** "Powered by TapFX" at the bottom. On by default; only the admin can switch it off. */
  poweredBy: boolean("powered_by").notNull().default(true),
  /** Goes up with every save, so two people editing the same page can't overwrite each other unseen. */
  version: integer("version").notNull().default(1),
  updatedBy: text("updated_by").references(() => users.id, { onDelete: "set null" }),
  updatedAt: ms("updated_at").notNull().$defaultFn(now),
});
export type CardPageRow = typeof cardPages.$inferSelect;

/** Logos, cover pictures and own icons, already resized and re-encoded. The id never gets new content. */
export const pageImages = pgTable(
  "page_images",
  {
    id: text("id").primaryKey(),
    /** Null for the icons of platforms the admin added. */
    cardId: text("card_id").references(() => cards.id, { onDelete: "cascade" }),
    mime: text("mime").notNull(),
    bytes: bytea("bytes").notNull(),
    createdAt: ms("created_at").notNull().$defaultFn(now),
  },
  (t) => [index("page_images_card_idx").on(t.cardId)],
);

/** Every tap on a button of a multi-link page: which link, date and time. Nothing about the visitor is kept. */
export const pageTaps = pgTable(
  "page_taps",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    cardId: text("card_id").notNull().references(() => cards.id, { onDelete: "cascade" }),
    linkId: text("link_id").notNull(),
    platform: text("platform").notNull(),
    ts: ms("ts").notNull(),
  },
  (t) => [index("page_taps_card_ts_idx").on(t.cardId, t.ts)],
);

/**
 * The admin's changes to the platform list (guide page 29: "Admin can add or hide a platform (name, icon file,
 * link format) without a developer"). Built-in platforms are in lib/pages/platforms.ts; a row with the same id
 * hides one or replaces its icon, and other rows are platforms the admin added.
 */
export const linkPlatforms = pgTable("link_platforms", {
  id: text("id").primaryKey(),
  /** Added platforms only. */
  name: text("name"),
  /** Added platforms only: https://example.com/{value} */
  urlFormat: text("url_format"),
  iconImageId: text("icon_image_id").references(() => pageImages.id, { onDelete: "set null" }),
  hidden: boolean("hidden").notNull().default(false),
  createdAt: ms("created_at").notNull().$defaultFn(now),
});
export type LinkPlatformRow = typeof linkPlatforms.$inferSelect;

// ---------------------------------------------------------------------------------------------------
// Reports (roadmap step 9, guide page 30): sales come from paid orders and sold transfers; the admin enters
// the month's expenses by hand, so profit is sales minus expenses.
// ---------------------------------------------------------------------------------------------------

export { EXPENSE_CATEGORIES, type ExpenseCategory } from "../lib/reports/expenses";

export const expenses = pgTable(
  "expenses",
  {
    id: text("id").primaryKey(),
    /** The day the money was spent, YYYY-MM-DD (India time). */
    date: text("date").notNull(),
    category: text("category", { enum: EXPENSE_CATEGORIES }).notNull(),
    /** Whole rupees, like order totals. */
    amount: integer("amount").notNull(),
    note: text("note"),
    createdBy: text("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: ms("created_at").notNull().$defaultFn(now),
  },
  (t) => [index("expenses_date_idx").on(t.date)],
);
export type ExpenseRow = typeof expenses.$inferSelect;

// ---------------------------------------------------------------------------------------------------
// AI features and subscriptions (roadmap step 11, guide pages 10, 11, 16, 20 and 21). The AI only writes drafts
// that a person edits and copies; nothing is ever posted by itself. A Master or Magic card gets free AI months
// from activation; after that, and for the smart menu, the owner needs a subscription.
// ---------------------------------------------------------------------------------------------------

export { AI_FEATURES, type AiFeature, PLAN_KINDS, type PlanKind } from "../lib/ai/features";

/** A paid plan period. Bought as an order (so payment and reports work as for cards); one order gives one period. */
export const subscriptions = pgTable(
  "subscriptions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: PLAN_KINDS }).notNull(),
    /** The catalogue plan that was bought, e.g. "review-12m". */
    plan: text("plan").notNull(),
    orderId: text("order_id").references(() => orders.id, { onDelete: "set null" }),
    startsAt: ms("starts_at").notNull(),
    endsAt: ms("ends_at").notNull(),
    createdAt: ms("created_at").notNull().$defaultFn(now),
  },
  (t) => [uniqueIndex("subscriptions_order_idx").on(t.orderId), index("subscriptions_user_idx").on(t.userId, t.kind, t.endsAt)],
);
export type SubscriptionRow = typeof subscriptions.$inferSelect;

/** The admin's switch and daily limit per AI feature (guide page 20). A missing row means the default in lib/ai/features.ts. */
export const aiSettings = pgTable("ai_settings", {
  feature: text("feature", { enum: AI_FEATURES }).primaryKey(),
  enabled: boolean("enabled").notNull(),
  /** Drafts per card per day (India time). */
  dailyLimit: integer("daily_limit").notNull(),
  updatedBy: text("updated_by").references(() => users.id, { onDelete: "set null" }),
  updatedAt: ms("updated_at").notNull().$defaultFn(now),
});

/** "Instructions per business" (guide page 20): what the AI should know when it writes for this card. */
export const aiProfiles = pgTable("ai_profiles", {
  cardId: text("card_id")
    .primaryKey()
    .references(() => cards.id, { onDelete: "cascade" }),
  /** e.g. "cafe", "salon": a few words, typed by the owner. */
  businessType: text("business_type").notNull().default(""),
  tone: text("tone", { enum: ["friendly", "formal"] }).notNull().default("friendly"),
  /** Words to avoid, comma separated. */
  avoid: text("avoid").notNull().default(""),
  /** The owner's own replies (Magic cards can choose Hindi). */
  language: text("language", { enum: ["en", "hi"] }).notNull().default("en"),
  /** The owner's switch for "Help me write" on their page. */
  reviewHelp: boolean("review_help").notNull().default(true),
  updatedAt: ms("updated_at").notNull().$defaultFn(now),
});
export type AiProfileRow = typeof aiProfiles.$inferSelect;

/** One row per AI call, for limits, cost and the safety log (guide page 20: "admin sees usage and cost"). Texts are not kept. */
export const aiUsage = pgTable(
  "ai_usage",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    cardId: text("card_id").references(() => cards.id, { onDelete: "cascade" }),
    feature: text("feature", { enum: AI_FEATURES }).notNull(),
    /** ok: a draft was shown. failed: the AI service did not answer. blocked: abusive text was stopped. */
    status: text("status", { enum: ["ok", "failed", "blocked"] }).notNull(),
    model: text("model"),
    inputTokens: integer("input_tokens").notNull().default(0),
    outputTokens: integer("output_tokens").notNull().default(0),
    /** US dollars × 1,000,000 (the AI service bills in dollars). */
    costMicros: integer("cost_micros").notNull().default(0),
    /** Why it failed or was blocked, in a few words. */
    note: text("note"),
    ts: ms("ts").notNull(),
  },
  (t) => [index("ai_usage_card_idx").on(t.cardId, t.feature, t.ts), index("ai_usage_ts_idx").on(t.ts)],
);

/** Reminder emails already sent before the free AI months end (14 and 3 days before), so each goes once. */
export const aiReminders = pgTable(
  "ai_reminders",
  {
    cardId: text("card_id")
      .notNull()
      .references(() => cards.id, { onDelete: "cascade" }),
    days: integer("days").notNull(),
    /** The end of the free period it was about: a card that changes hands gets a new one. */
    periodEnd: ms("period_end").notNull(),
    sentAt: ms("sent_at").notNull().$defaultFn(now),
  },
  (t) => [uniqueIndex("ai_reminders_idx").on(t.cardId, t.days, t.periodEnd)],
);

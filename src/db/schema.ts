import { bigint, boolean, index, integer, jsonb, pgTable, text, uniqueIndex } from "drizzle-orm/pg-core";

const now = () => Date.now();
/** Timestamps are epoch milliseconds (bigint), read back as JS numbers. */
const ms = (name: string) => bigint(name, { mode: "number" });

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

export type User = typeof users.$inferSelect;
export type QrRow = typeof qrCodes.$inferSelect;

import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { and, eq, gt, isNull, lt, sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { db, schema } from "@/db";
import { BRAND } from "./brand";
import { sendEmail } from "./email";
import { env } from "./env";

const COOKIE = "login_id";
const COOKIE_PATH = "/login";
const TTL_MINUTES = 10;
const MAX_ATTEMPTS = 5;

const rowId = (token: string) => createHash("sha256").update(token).digest("hex");
/** Keyed, because a plain hash of 6 digits could be reversed by trying them all. */
const hashCode = (id: string, code: string) => createHmac("sha256", env.IP_HASH_SALT).update(`login:${id}:${code}`).digest("hex");

/** Emails a new code and remembers the request in this browser. Returns false if the email could not be sent. */
export async function startLogin(email: string): Promise<boolean> {
  const token = randomBytes(32).toString("base64url");
  const id = rowId(token);
  const code = String(randomInt(1_000_000)).padStart(6, "0");
  const now = Date.now();
  const expiresAt = now + TTL_MINUTES * 60_000;

  await db.delete(schema.loginCodes).where(lt(schema.loginCodes.expiresAt, now));
  await db.insert(schema.loginCodes).values({ id, email, codeHash: hashCode(id, code), expiresAt });
  const sent = await sendEmail({
    to: email,
    subject: `${code} is your ${BRAND.name} login code`,
    text: `Your ${BRAND.name} login code is ${code}\n\nIt works once and expires in ${TTL_MINUTES} minutes. Never share it: ${BRAND.name} will not ask you for it.\n\nIf you didn't try to log in, ignore this email.`,
  });
  if (!sent) return false;

  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax",
    path: COOKIE_PATH,
    expires: new Date(expiresAt),
  });
  return true;
}

const pending = (id: string, now: number) =>
  and(eq(schema.loginCodes.id, id), isNull(schema.loginCodes.usedAt), gt(schema.loginCodes.expiresAt, now));

/** The email this browser is waiting for a code for, or null. */
export async function pendingLoginEmail(): Promise<string | null> {
  await connection();
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const [row] = await db.select({ email: schema.loginCodes.email }).from(schema.loginCodes).where(pending(rowId(token), Date.now())).limit(1);
  return row?.email ?? null;
}

export type CodeResult = { ok: true; email: string } | { ok: false; reason: "wrong" | "expired" };

export async function finishLogin(code: string): Promise<CodeResult> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return { ok: false, reason: "expired" };
  const id = rowId(token);
  const now = Date.now();

  // Count the attempt before comparing, in one statement, so parallel guesses can't exceed the limit.
  const [row] = await db
    .update(schema.loginCodes)
    .set({ attempts: sql`${schema.loginCodes.attempts} + 1` })
    .where(and(pending(id, now), lt(schema.loginCodes.attempts, MAX_ATTEMPTS)))
    .returning();
  if (!row) return { ok: false, reason: "expired" };
  if (!timingSafeEqual(Buffer.from(row.codeHash), Buffer.from(hashCode(id, code)))) return { ok: false, reason: "wrong" };

  const used = await db.update(schema.loginCodes).set({ usedAt: now }).where(pending(id, now)).returning({ id: schema.loginCodes.id });
  if (used.length === 0) return { ok: false, reason: "expired" };
  jar.delete({ name: COOKIE, path: COOKIE_PATH });
  return { ok: true, email: row.email };
}

/** "Use a different email": forget the pending request in this browser. */
export async function cancelLogin() {
  (await cookies()).delete({ name: COOKIE, path: COOKIE_PATH });
}

const NEXT_COOKIE = "login_next";

/** Remembers where to go after logging in (e.g. back to checkout). */
export async function setLoginNext(next: string | null) {
  const jar = await cookies();
  if (!next) return jar.delete({ name: NEXT_COOKIE, path: COOKIE_PATH });
  jar.set(NEXT_COOKIE, next, { httpOnly: true, secure: env.NODE_ENV === "production", sameSite: "lax", path: COOKIE_PATH, maxAge: 30 * 60 });
}

export async function takeLoginNext(): Promise<string | null> {
  const jar = await cookies();
  const v = jar.get(NEXT_COOKIE)?.value ?? null;
  if (v) jar.delete({ name: NEXT_COOKIE, path: COOKIE_PATH });
  return v;
}

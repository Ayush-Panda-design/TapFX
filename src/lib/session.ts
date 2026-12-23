import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { and, eq, gt, isNotNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { env } from "./env";
import { effectiveRole, homeFor, type Role } from "./roles";

const COOKIE = "sid";
const TTL_MS = 30 * 24 * 60 * 60 * 1000;
const REFRESH_AFTER_MS = 15 * 24 * 60 * 60 * 1000;
/** Admin sessions are short: time to do the second step, then half a day. They are never extended. */
const ADMIN_PENDING_TTL_MS = 15 * 60 * 1000;
const ADMIN_TTL_MS = 12 * 60 * 60 * 1000;

const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");

export async function createSession(userId: string, kind: "standard" | "admin-pending" | "admin" = "standard") {
  const token = randomBytes(32).toString("base64url");
  const now = Date.now();
  const expiresAt = now + (kind === "admin" ? ADMIN_TTL_MS : kind === "admin-pending" ? ADMIN_PENDING_TTL_MS : TTL_MS);
  await db.insert(schema.sessions).values({ id: hashToken(token), userId, expiresAt, mfaAt: kind === "admin" ? now : null });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: new Date(expiresAt),
  });
}

/** Signs a user out everywhere (used when an unconfirmed account is first claimed). */
export async function destroyAllSessions(userId: string) {
  await db.delete(schema.sessions).where(eq(schema.sessions.userId, userId));
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db.delete(schema.sessions).where(eq(schema.sessions.id, hashToken(token)));
  jar.delete(COOKIE);
}

export type SessionUser = { id: string; email: string; name: string; contactNumber: string | null; role: Role };
export type Session = { user: SessionUser; /** An admin who has not done the second step yet. */ needsSecondStep: boolean };

/** The raw session. Only the login steps should use this: everything else wants getUser, requireUser or requireRole. */
export async function getSession(): Promise<Session | null> {
  // Session validity depends on the current time, so this must never run during prerender/prefetch.
  await connection();
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const id = hashToken(token);
  const u = schema.users;
  const [row] = await db
    .select({
      expiresAt: schema.sessions.expiresAt,
      mfaAt: schema.sessions.mfaAt,
      id: u.id,
      email: u.email,
      name: u.name,
      contactNumber: u.contactNumber,
      role: u.role,
    })
    .from(schema.sessions)
    .innerJoin(u, eq(u.id, schema.sessions.userId))
    .where(and(eq(schema.sessions.id, id), gt(schema.sessions.expiresAt, Date.now()), isNotNull(u.emailVerifiedAt)))
    .limit(1);
  if (!row) return null;

  const role = effectiveRole(row.email, row.role);
  // Sliding expiry: extend active sessions. (Cookie is only re-set inside actions/route handlers.)
  if (role !== "admin" && row.mfaAt === null && row.expiresAt - Date.now() < TTL_MS - REFRESH_AFTER_MS) {
    await db.update(schema.sessions).set({ expiresAt: Date.now() + TTL_MS }).where(eq(schema.sessions.id, id));
  }
  return {
    user: { id: row.id, email: row.email, name: row.name, contactNumber: row.contactNumber, role },
    needsSecondStep: role === "admin" && row.mfaAt === null,
  };
}

/** Returns the fully signed-in user or null. Safe to call from any server component / action. */
export async function getUser(): Promise<SessionUser | null> {
  const session = await getSession();
  return session && !session.needsSecondStep ? session.user : null;
}

/** Signed in, but the name or contact number may still be missing. Only the account details page needs this. */
export async function requireLogin(): Promise<SessionUser> {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.needsSecondStep) redirect("/login/verify");
  return session.user;
}

export const profileComplete = (user: SessionUser) => user.name !== "" && user.contactNumber !== null;

/** Any role, with the account details filled in. */
export async function requireUser(): Promise<SessionUser> {
  const user = await requireLogin();
  if (!profileComplete(user)) redirect("/account");
  return user;
}

/**
 * Use at the top of every page and action in a role's area (layouts don't re-run on navigation, so a check
 * there is not enough). Other roles are sent to their own area.
 */
export async function requireRole(role: Role): Promise<SessionUser> {
  const user = await requireUser();
  if (user.role !== role) redirect(homeFor(user.role));
  return user;
}

"use server";

import { and, eq, isNull, lt, or } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, schema } from "@/db";
import { emailField } from "@/lib/email-field";
import { newId } from "@/lib/ids";
import { cancelLogin, finishLogin, setLoginNext, startLogin, takeLoginNext } from "@/lib/login-code";
import { normalizePhone } from "@/lib/phone";
import { rateLimit } from "@/lib/ratelimit";
import { safeNext } from "@/lib/safe-next";
import { clientIp } from "@/lib/request";
import { effectiveRole, homeFor, isAdminEmail } from "@/lib/roles";
import { createSession, destroyAllSessions, destroySession, getSession, requireLogin } from "@/lib/session";
import { matchTotp } from "@/lib/totp";

/** values: what was typed, so a failed submit can show it again (React clears the form after an action). */
export type FormState = { error?: string; values?: Record<string, string> } | undefined;

const MIN = 60_000;

/** Step 1: email. Login and sign-up are the same step, so the answer never reveals whether an account exists. */
export async function requestCode(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = emailField.safeParse(formData.get("email"));
  if (!parsed.success) return { error: "Enter a valid email address", values: { email: String(formData.get("email") ?? "").slice(0, 254) } };
  const email = parsed.data;

  const ip = await clientIp();
  const [byIp, byEmail] = await Promise.all([rateLimit(`code-ip:${ip}`, 10, 15 * MIN), rateLimit(`code-email:${email}`, 5, 60 * MIN)]);
  if (!byIp.ok || !byEmail.ok) return { error: "Too many codes asked for. Please wait a few minutes and try again." };

  if (!(await startLogin(email))) return { error: "We couldn't send the email just now. Please try again in a few minutes." };
  await setLoginNext(safeNext(formData.get("next")));
  redirect("/login");
}

/** Step 2: the emailed code. Creates the account on first login (every new account is a customer). */
export async function verifyCode(_prev: FormState, formData: FormData): Promise<FormState> {
  const code = String(formData.get("code") ?? "").replace(/\s/g, "");
  if (!/^\d{6}$/.test(code)) return { error: "Enter the 6-digit code from the email" };
  if (!(await rateLimit(`code-check:${await clientIp()}`, 30, 15 * MIN)).ok) return { error: "Too many attempts. Please try again later." };

  const result = await finishLogin(code);
  if (!result.ok) {
    return {
      error:
        result.reason === "wrong"
          ? "That code isn't right. Check the latest email from us and try again."
          : "This code has expired or was tried too many times. Ask for a new one.",
    };
  }

  const { email } = result;
  const now = Date.now();
  let [user] = await db.select().from(schema.users).where(eq(schema.users.email, email)).limit(1);
  if (!user) {
    [user] = await db
      .insert(schema.users)
      .values({ id: newId(), email, name: "", role: "customer", emailVerifiedAt: now })
      .onConflictDoUpdate({ target: schema.users.email, set: { emailVerifiedAt: now } })
      .returning();
  } else if (user.emailVerifiedAt === null) {
    // First proof that this person controls the inbox (accounts made by the admin, or from the old sign-up form).
    await db.update(schema.users).set({ emailVerifiedAt: now }).where(eq(schema.users.id, user.id));
    await destroyAllSessions(user.id);
  }

  if (isAdminEmail(email)) {
    await createSession(user.id, "admin-pending");
    redirect("/login/verify");
  }
  await createSession(user.id);
  const role = effectiveRole(user.email, user.role);
  const next = safeNext(await takeLoginNext());
  if (!(user.name && user.contactNumber)) redirect(next ? `/account?next=${encodeURIComponent(next)}` : "/account");
  redirect(next ?? homeFor(role));
}

export async function useDifferentEmail() {
  await cancelLogin();
  await setLoginNext(null);
  redirect("/login");
}

/** Admin second step: a code from an authenticator app. The first successful code also finishes the app setup. */
export async function verifySecondStep(_prev: FormState, formData: FormData): Promise<FormState> {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!session.needsSecondStep) redirect(homeFor(session.user.role));
  const { id } = session.user;

  const code = String(formData.get("code") ?? "").replace(/\s/g, "");
  if (!/^\d{6}$/.test(code)) return { error: "Enter the 6-digit code from your authenticator app" };
  if (!(await rateLimit(`totp:${id}`, 8, 15 * MIN)).ok) return { error: "Too many attempts. Please wait 15 minutes." };

  const [row] = await db
    .select({ secret: schema.users.totpSecret, lastStep: schema.users.totpLastStep })
    .from(schema.users)
    .where(eq(schema.users.id, id))
    .limit(1);
  const step = row?.secret ? matchTotp(row.secret, code) : null;
  if (step === null) return { error: "That code isn't right. Use the current code shown in the app." };

  // Accept each code only once, even if two requests race.
  const u = schema.users;
  const accepted = await db
    .update(u)
    .set({ totpLastStep: step, totpEnabledAt: row!.lastStep === null ? Date.now() : undefined })
    .where(and(eq(u.id, id), or(isNull(u.totpLastStep), lt(u.totpLastStep, step))))
    .returning({ id: u.id });
  if (accepted.length === 0) return { error: "That code was already used. Wait for the next one." };

  await destroySession();
  await createSession(id, "admin");
  redirect(session.user.name && session.user.contactNumber ? "/admin" : "/account");
}

const profileSchema = z.object({
  name: z.string().trim().min(1, "Enter your name").max(80, "Use at most 80 characters"),
  contactNumber: z.string().max(30),
});

/** "Save the contact number with every account" (guide page 31). */
export async function saveProfile(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireLogin();
  const values = { name: String(formData.get("name") ?? "").slice(0, 80), contactNumber: String(formData.get("contactNumber") ?? "").slice(0, 30) };
  const parsed = profileSchema.safeParse(values);
  if (!parsed.success) return { error: parsed.error.issues[0].message, values };
  const contactNumber = normalizePhone(parsed.data.contactNumber);
  if (!contactNumber) return { error: "Enter a valid mobile number, for example 98765 43210", values };

  await db.update(schema.users).set({ name: parsed.data.name, contactNumber }).where(eq(schema.users.id, user.id));
  redirect(safeNext(formData.get("next")) ?? homeFor(user.role));
}

export async function logout() {
  await destroySession();
  redirect("/");
}

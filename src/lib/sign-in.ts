import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { newId } from "./ids";
import { effectiveRole, homeFor, isAdminEmail } from "./roles";
import { safeNext } from "./safe-next";
import { createSession, destroyAllSessions } from "./session";

/**
 * The one way in, once an email is proven: by the emailed code or by Google. Finds or creates the account (every
 * new account is a customer; roles never come from the login method), starts the session and redirects. Admins
 * still have to do the authenticator step.
 */
export async function signInVerifiedEmail(email: string, opts: { name?: string; next: unknown }): Promise<never> {
  const now = Date.now();
  let [user] = await db.select().from(schema.users).where(eq(schema.users.email, email)).limit(1);
  if (!user) {
    [user] = await db
      .insert(schema.users)
      .values({ id: newId(), email, name: opts.name ?? "", role: "customer", emailVerifiedAt: now })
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
  const next = safeNext(opts.next);
  if (!(user.name && user.contactNumber)) redirect(next ? `/account?next=${encodeURIComponent(next)}` : "/account");
  redirect(next ?? homeFor(role));
}

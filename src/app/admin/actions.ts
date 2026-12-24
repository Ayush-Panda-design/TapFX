"use server";

import { and, eq, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/db";
import { emailField } from "@/lib/email-field";
import { newId } from "@/lib/ids";
import { normalizePhone } from "@/lib/phone";
import { isAdminEmail } from "@/lib/roles";
import { requireRole } from "@/lib/session";

export type AdminState = { error?: string; message?: string; values?: Record<string, string> } | undefined;

const clientSchema = z.object({
  email: emailField,
  name: z.string().trim().min(1, "Enter the client's name").max(80),
  contactNumber: z.string().max(30),
});

/** Only the admin creates client logins (guide page 25). The client then logs in with an emailed code. */
export async function addClient(_prev: AdminState, formData: FormData): Promise<AdminState> {
  await requireRole("admin");
  const values = Object.fromEntries(["email", "name", "contactNumber"].map((k) => [k, String(formData.get(k) ?? "").slice(0, 254)]));
  const fail = (error: string) => ({ error, values });
  const parsed = clientSchema.safeParse(values);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const { email, name } = parsed.data;
  const contactNumber = normalizePhone(parsed.data.contactNumber);
  if (!contactNumber) return fail("Enter a valid mobile number, for example 98765 43210");
  if (isAdminEmail(email)) return fail("That email is an admin.");

  const [existing] = await db.select({ role: schema.users.role }).from(schema.users).where(eq(schema.users.email, email)).limit(1);
  if (existing) {
    return fail(existing.role === "client" ? "That email is already a client." : "That email already has a customer account. Change its role in the list below.");
  }
  try {
    await db.insert(schema.users).values({ id: newId(), email, name, contactNumber, role: "client" });
  } catch {
    return fail("That email already has an account.");
  }
  revalidatePath("/admin", "layout");
  return { message: `${email} is now a client. They log in at /login with that email.` };
}

const roleSchema = z.object({ userId: z.string().uuid(), role: z.enum(["client", "customer"]) });

export async function setRole(formData: FormData) {
  await requireRole("admin");
  const parsed = roleSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return;
  await db
    .update(schema.users)
    .set({ role: parsed.data.role })
    .where(and(eq(schema.users.id, parsed.data.userId), ne(schema.users.role, parsed.data.role)));
  revalidatePath("/admin", "layout");
}

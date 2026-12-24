"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/db";
import { parseSerialList } from "@/lib/cards/serial";
import { transferCards } from "@/lib/cards/service";
import { emailField } from "@/lib/email-field";
import { newId } from "@/lib/ids";
import { normalizePhone } from "@/lib/phone";
import { effectiveRole, isAdminEmail } from "@/lib/roles";
import { requireRole } from "@/lib/session";

export type TransferState =
  | { error?: string; values?: Record<string, string>; done?: { id: string; number: number; count: number; range: string; to: string; role: "client" | "customer" } }
  | undefined;

const input = z.object({
  serials: z.string().max(20_000),
  kind: z.enum(["client", "customer"]),
  email: emailField,
  contactNumber: z.string().max(30),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  saleAmount: z.string().trim().max(12),
  note: z.string().trim().max(200),
});

/** Transfer cards by serial number or range (guide page 25), saved with email, contact number, date and sale amount. */
export async function transferCardsAction(_prev: TransferState, formData: FormData): Promise<TransferState> {
  const admin = await requireRole("admin");
  const values = Object.fromEntries(["serials", "kind", "email", "contactNumber", "date", "saleAmount", "note"].map((k) => [k, String(formData.get(k) ?? "").slice(0, 20_000)]));
  const fail = (error: string) => ({ error, values });
  const parsed = input.safeParse(values);
  if (!parsed.success) return fail(parsed.error.issues.find((i) => i.path[0] === "email") ? "Enter a valid email address." : "Check the form and try again.");
  const v = parsed.data;

  const picks = parseSerialList(v.serials);
  if (!picks.ok) return fail(picks.error);
  const date = new Date(`${v.date}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== v.date) return fail("Enter a valid date.");
  let saleAmount: number | null = null;
  if (v.saleAmount) {
    const amount = Number(v.saleAmount.replace(/[,₹\s]/g, ""));
    if (!Number.isFinite(amount) || amount < 0 || amount > 100_000_000) return fail("Enter the sale amount in rupees, for example 4500.");
    saleAmount = Math.round(amount);
  }
  let contactNumber: string | null = null;
  if (v.contactNumber.trim()) {
    contactNumber = normalizePhone(v.contactNumber);
    if (!contactNumber) return fail("Enter a valid mobile number, for example 98765 43210.");
  }

  // The recipient: an existing client, or a customer (their account is made now if they have none yet).
  if (isAdminEmail(v.email)) return fail("That email is an admin. Cards go to a client or a customer.");
  let [user] = await db.select().from(schema.users).where(eq(schema.users.email, v.email)).limit(1);
  const role = user ? effectiveRole(user.email, user.role) : null;
  if (v.kind === "client" && role !== "client") return fail("No client uses that email. Add the client on the Admin page first.");
  if (v.kind === "customer" && role === "client") return fail("That email is a client. Choose Client, or use the customer's own email.");
  if (!user) {
    [user] = await db.insert(schema.users).values({ id: newId(), email: v.email, name: "", role: "customer", contactNumber }).onConflictDoNothing().returning();
    if (!user) [user] = await db.select().from(schema.users).where(eq(schema.users.email, v.email)).limit(1);
  }

  const r = await transferCards({
    picks: picks.picks,
    to: { userId: user.id, email: user.email, role: v.kind },
    contactNumber: contactNumber ?? user.contactNumber,
    saleAmount,
    transferDate: v.date,
    note: v.note || null,
    byUserId: admin.id,
  });
  if (!r.ok) return fail(r.error);
  revalidatePath("/admin/transfer");
  return { done: { id: r.id, number: r.number, count: r.count, range: r.count > 1 ? `${r.firstSerial} to ${r.lastSerial}` : r.firstSerial, to: user.email, role: v.kind } };
}

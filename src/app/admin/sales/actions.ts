"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { connection } from "next/server";
import { z } from "zod";
import { db, schema } from "@/db";
import { newId } from "@/lib/ids";
import { expenseSchema } from "@/lib/reports/expense-schema";
import { indiaDate } from "@/lib/reports/period";
import { requireRole } from "@/lib/session";

/** `savedId` is new for every saved expense, so the form starts empty again. */
export type ExpenseState = { error?: string; message?: string; savedId?: string; values?: Record<string, string> } | undefined;

/** The admin enters each expense by hand (guide page 30). Only the admin; the form is checked again here. */
export async function addExpense(_prev: ExpenseState, formData: FormData): Promise<ExpenseState> {
  const me = await requireRole("admin");
  const values = Object.fromEntries(["date", "category", "amount", "note"].map((k) => [k, String(formData.get(k) ?? "").slice(0, 300)]));
  await connection();
  const parsed = expenseSchema(indiaDate(Date.now())).safeParse(values);
  if (!parsed.success) return { error: parsed.error.issues[0].message, values };
  const { date, category, amount, note } = parsed.data;
  const id = newId();
  await db.insert(schema.expenses).values({ id, date, category, amount, note: note || null, createdBy: me.id });
  revalidatePath("/admin", "layout");
  return { message: `Saved: ₹${amount.toLocaleString("en-IN")} on ${date}.`, savedId: id, values: { date, category } };
}

const idSchema = z.object({ id: z.string().uuid() });

export async function deleteExpense(formData: FormData) {
  await requireRole("admin");
  const parsed = idSchema.safeParse({ id: formData.get("id") });
  if (!parsed.success) return;
  await db.delete(schema.expenses).where(eq(schema.expenses.id, parsed.data.id));
  revalidatePath("/admin", "layout");
}

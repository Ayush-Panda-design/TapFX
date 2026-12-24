"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/db";
import { checkCardDestination } from "@/lib/cards/destination";
import { changeLink, renewActivationCode, restartCard, stopCard } from "@/lib/cards/service";
import { requireRole } from "@/lib/session";

export type CardFormState = { error?: string; message?: string; values?: Record<string, string> } | undefined;

const strings = (fd: FormData) => Object.fromEntries([...fd].filter(([, v]) => typeof v === "string").map(([k, v]) => [k, String(v).slice(0, 2000)]));

const UUID = z.string().uuid();

async function loadCard(id: unknown) {
  const parsed = UUID.safeParse(id);
  if (!parsed.success) return null;
  const [card] = await db.select().from(schema.cards).where(eq(schema.cards.id, parsed.data)).limit(1);
  return card ?? null;
}

export async function changeLinkAction(_prev: CardFormState, formData: FormData): Promise<CardFormState> {
  const admin = await requireRole("admin");
  const values = strings(formData);
  const card = await loadCard(values.id);
  if (!card) return { error: "Card not found." };
  const d = checkCardDestination(values.link ?? "");
  if (!d.ok) return { error: d.error, values };
  await changeLink(card, d.url, admin.id);
  revalidatePath(`/admin/cards/${card.id}`);
  return { message: "Saved. The next tap or scan opens the new link." };
}

export async function stopCardAction(_prev: CardFormState, formData: FormData): Promise<CardFormState> {
  const admin = await requireRole("admin");
  const values = strings(formData);
  const card = await loadCard(values.id);
  if (!card) return { error: "Card not found." };
  await stopCard(card, (values.reason ?? "").trim().slice(0, 200), admin.id);
  revalidatePath(`/admin/cards/${card.id}`);
  return { message: "Card stopped. A tap now shows \"This card is not active\"." };
}

export async function restartCardAction(_prev: CardFormState, formData: FormData): Promise<CardFormState> {
  const admin = await requireRole("admin");
  const card = await loadCard(formData.get("id"));
  if (!card) return { error: "Card not found." };
  await restartCard(card, admin.id);
  revalidatePath(`/admin/cards/${card.id}`);
  return { message: "Card switched on again." };
}

/** A new one-time activation code, e.g. for a lost card pack or after too many wrong tries. */
export async function renewCodeAction(_prev: CardFormState, formData: FormData): Promise<CardFormState> {
  const admin = await requireRole("admin");
  const card = await loadCard(formData.get("id"));
  if (!card) return { error: "Card not found." };
  const code = await renewActivationCode(card, admin.id);
  if (!code) return { error: "This card is already activated, so it has no activation code." };
  revalidatePath(`/admin/cards/${card.id}`);
  return { message: "New activation code made. The old one no longer works." };
}

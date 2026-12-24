"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/db";
import { checkCardDestination } from "@/lib/cards/destination";
import { changeLink } from "@/lib/cards/service";
import { requireUser } from "@/lib/session";

export type OwnCardState = { error?: string; message?: string; values?: Record<string, string> } | undefined;

const input = z.object({ id: z.string().uuid(), link: z.string().max(2000) });

/** The owner changes where their own card opens (guide page 23: "Owner (own card)"). */
export async function changeOwnLinkAction(_prev: OwnCardState, formData: FormData): Promise<OwnCardState> {
  const user = await requireUser();
  const values = { id: String(formData.get("id") ?? ""), link: String(formData.get("link") ?? "").slice(0, 2000) };
  const parsed = input.safeParse(values);
  if (!parsed.success) return { error: "Card not found.", values };
  const c = schema.cards;
  const mine = eq(c.ownerUserId, user.id);
  const [card] = await db.select().from(c).where(and(eq(c.id, parsed.data.id), mine)).limit(1);
  if (!card) return { error: "Card not found." };
  const d = checkCardDestination(parsed.data.link);
  if (!d.ok) return { error: d.error, values };
  if (!(await changeLink(card, d.url, user.id, mine))) return { error: "Card not found." };
  revalidatePath("/my-cards", "layout");
  return { message: "Saved. The next tap or scan opens the new link." };
}

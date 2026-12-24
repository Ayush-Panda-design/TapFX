"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/db";
import { checkCardDestination } from "@/lib/cards/destination";
import { changeLink } from "@/lib/cards/service";
import { requireRole } from "@/lib/session";

export type ClientCardState = { error?: string; message?: string; values?: Record<string, string> } | undefined;

const input = z.object({ id: z.string().uuid(), link: z.string().max(2000) });

/**
 * A client prepares a transferred card's link (guide page 25). It goes live when the customer activates the card;
 * after that the card is the customer's and the client can no longer change it.
 */
export async function prepareLinkAction(_prev: ClientCardState, formData: FormData): Promise<ClientCardState> {
  const user = await requireRole("client");
  const values = { id: String(formData.get("id") ?? ""), link: String(formData.get("link") ?? "").slice(0, 2000) };
  const parsed = input.safeParse(values);
  if (!parsed.success) return { error: "Card not found.", values };
  const c = schema.cards;
  const stillMine = and(eq(c.clientUserId, user.id), eq(c.state, "with_client"), isNull(c.ownerUserId));
  const [card] = await db.select().from(c).where(and(eq(c.id, parsed.data.id), stillMine)).limit(1);
  if (!card) return { error: "This card is no longer with you: its customer has activated it." };
  const d = checkCardDestination(parsed.data.link);
  if (!d.ok) return { error: d.error, values };
  if (!(await changeLink(card, d.url, user.id, stillMine))) return { error: "This card is no longer with you: its customer has activated it." };
  revalidatePath("/client");
  revalidatePath(`/client/cards/${card.id}`);
  return { message: "Saved. It opens this link once your customer activates the card." };
}

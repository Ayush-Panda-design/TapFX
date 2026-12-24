"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, schema } from "@/db";
import { activateCard } from "@/lib/cards/service";
import { SHORT_CODE_RE } from "@/lib/ids";
import { rateLimit } from "@/lib/ratelimit";
import { requireUser } from "@/lib/session";

export type ActivateState = { error?: string } | undefined;

const MIN = 60 * 1000;

/** The customer enters the pack's code; the card becomes theirs (guide page 25, steps 7 and 8). */
export async function activateAction(shortCode: string, _prev: ActivateState, formData: FormData): Promise<ActivateState> {
  const user = await requireUser();
  if (user.role !== "customer") return { error: "Activate cards with the customer's own email, not a TapFX admin or client login." };
  if (!SHORT_CODE_RE.test(shortCode)) return { error: "Card not found." };
  const typed = z.string().max(40).safeParse(formData.get("code"));
  if (!typed.success || !typed.data.trim()) return { error: "Enter the activation code from the card pack." };
  // Besides the per-card lock, a cap per person, so nobody can try codes across many cards.
  if (!(await rateLimit(`activate:${user.id}`, 20, 60 * MIN)).ok) return { error: "Too many tries. Please wait an hour, or contact TapFX support." };

  const [card] = await db.select({ id: schema.cards.id }).from(schema.cards).where(eq(schema.cards.shortCode, shortCode)).limit(1);
  if (!card) return { error: "Card not found." };
  const r = await activateCard(card.id, user, typed.data);
  if (r.ok) redirect(`/my-cards?activated=${encodeURIComponent(r.serial)}`);
  switch (r.reason) {
    case "yours":
      redirect("/my-cards");
    case "wrong_code":
      return { error: `That code doesn't match this card. Check the code in the card pack (${r.left} ${r.left === 1 ? "try" : "tries"} left).` };
    case "locked":
      return { error: "Too many wrong codes, so this card is locked. Contact TapFX support for a new code." };
    case "taken":
      return { error: "This card is already activated by its owner." };
    case "stopped":
      return { error: "This card is not active. Please contact TapFX support." };
    case "no_code":
      return { error: "This card can't be activated online yet. Please contact TapFX support." };
    default:
      return { error: "Card not found." };
  }
}

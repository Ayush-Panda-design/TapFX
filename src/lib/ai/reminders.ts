import { and, eq, gt, inArray, isNotNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { BRAND } from "@/lib/brand";
import { CARD_TYPE_LABEL } from "@/lib/cards/meta";
import { FREE_AI_MONTHS } from "@/lib/catalog";
import { sendEmail } from "@/lib/email";
import { env } from "@/lib/env";
import { daysLeft, freeUntil, reminderDue } from "./plan";

const DAY = 24 * 60 * 60 * 1000;
import { paidUntil } from "./subscriptions";

const day = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });

/** "Reminders 14 and 3 days before the end" of the free AI months (guide page 20). Run once a day. */
export async function sendAiReminders(now: number): Promise<{ checked: number; sent: number }> {
  const c = schema.cards;
  const longest = Math.max(...Object.values(FREE_AI_MONTHS));
  const cards = await db
    .select({ id: c.id, serial: c.serial, type: c.type, activatedAt: c.activatedAt, ownerUserId: c.ownerUserId, stoppedAt: c.stoppedAt, email: schema.users.email, name: schema.users.name })
    .from(c)
    .innerJoin(schema.users, eq(schema.users.id, c.ownerUserId))
    .where(and(inArray(c.type, ["master", "magic"]), eq(c.state, "active"), isNotNull(c.activatedAt), gt(c.activatedAt, now - (longest * 31 + 1) * DAY)));
  const site = env.APP_URL.replace(/\/$/, "");
  let sent = 0;
  for (const card of cards) {
    if (!card.ownerUserId || card.stoppedAt) continue;
    const end = freeUntil(card);
    const due = end ? reminderDue(end, now) : null;
    if (!end || !due) continue;
    // Already subscribed past the free months: nothing to remind.
    const paid = await paidUntil(card.ownerUserId, "review", now);
    if (paid && paid > end) continue;
    const [claimed] = await db.insert(schema.aiReminders).values({ cardId: card.id, days: due, periodEnd: end, sentAt: now }).onConflictDoNothing().returning();
    if (!claimed) continue;
    await sendEmail({
      to: card.email,
      subject: `${BRAND.name}: free AI for ${card.serial} ends in ${daysLeft(end, now)} days`,
      text: `Hi ${card.name.split(" ")[0]},\n\nThe free AI months of your ${CARD_TYPE_LABEL[card.type]} card ${card.serial} end on ${day.format(end)}. After that, review help and the reply helper lock; your card and page keep working as before.\n\nTo keep the AI, choose a plan: ${site}/my-cards/subscription\n\n${BRAND.name}`,
    });
    sent++;
  }
  return { checked: cards.length, sent };
}

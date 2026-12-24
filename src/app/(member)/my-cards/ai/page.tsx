import type { Metadata } from "next";
import Link from "next/link";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { AiProfileForm, ReplyHelper } from "@/components/ai/owner-tools";
import { Card, LinkButton } from "@/components/ui";
import { languagesFor } from "@/lib/ai/features";
import { daysLeft } from "@/lib/ai/plan";
import { aiMode } from "@/lib/ai/provider";
import { cardAiStatus, GATE_MESSAGE, loadAiProfile, loadAiSettings } from "@/lib/ai/service";
import { CARD_TYPE_LABEL } from "@/lib/cards/meta";
import { listOwnCards } from "@/lib/cards/queries";
import { requestTime } from "@/lib/reports/now";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "AI tools" };

const day = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });

/** "AI tools" in the owner dashboard (guide pages 10 and 21): the reply helper and how the AI writes, per card. */
export default async function AiToolsPage({ searchParams }: PageProps<"/my-cards/ai">) {
  const user = await requireUser();
  const [now, sp, cards] = await Promise.all([requestTime(), searchParams, listOwnCards(user.id)]);
  const reviewCards = cards.filter((c) => (c.type === "master" || c.type === "magic") && !c.stoppedAt);
  const menuCards = cards.filter((c) => c.type === "menu" && !c.stoppedAt);
  const card = reviewCards.find((c) => c.serial === sp.card) ?? reviewCards[0];

  return (
    <div className="space-y-6">
      <div>
        <Link href="/my-cards" className="text-sm text-muted-foreground hover:text-foreground">
          ← My cards
        </Link>
        <h1 className="mt-2 text-3xl">AI tools</h1>
        <p className="mt-1 max-w-2xl text-muted-foreground">
          The AI writes a first draft; you always check it before it is used. Nothing is ever posted by itself.{" "}
          <Link href="/my-cards/subscription" className="text-primary hover:underline">
            Subscription
          </Link>
        </p>
      </div>

      {reviewCards.length === 0 ? (
        <Card className="p-8 text-center">
          <h2 className="text-lg">Review help comes with Master and Magic cards</h2>
          <p className="mx-auto mt-1 max-w-md text-muted-foreground">Your customers get help writing a Google review, and you get help replying. Master cards include 2 free months, Magic cards 3.</p>
          <LinkButton href="/order" className="mt-4">
            Order a card
          </LinkButton>
        </Card>
      ) : (
        card && <CardTools card={card} cards={reviewCards} userId={user.id} now={now} />
      )}

      {menuCards.length > 0 && (
        <Card className="p-6">
          <h2 className="text-lg">Smart menu</h2>
          <p className="text-sm text-muted-foreground">AI turns your menu photos into items you can edit, translate and price from your phone.</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {menuCards.map((c) => (
              <li key={c.id}>
                <LinkButton href={`/my-cards/${c.serial}/menu-items`} variant="secondary">
                  {c.serial}
                </LinkButton>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

async function CardTools({ card, cards, userId, now }: { card: Awaited<ReturnType<typeof listOwnCards>>[number]; cards: { id: string; serial: string; type: string }[]; userId: string; now: number }) {
  const [status, profile, settings, [page]] = await Promise.all([
    cardAiStatus({ ...card, ownerUserId: userId }, now),
    loadAiProfile(card.id),
    loadAiSettings(),
    db.select({ doc: schema.cardPages.published }).from(schema.cardPages).where(eq(schema.cardPages.cardId, card.id)).limit(1),
  ]);
  const open = status.state === "free" || status.state === "subscribed";
  const reason = !aiMode() ? GATE_MESSAGE.unavailable : !settings.review_reply.enabled ? GATE_MESSAGE.off : !open ? GATE_MESSAGE.locked : undefined;
  const languages = languagesFor(card.type);
  const soon = open && status.until && daysLeft(status.until, now) <= 14;

  return (
    <>
      {cards.length > 1 && (
        <nav aria-label="Cards" className="flex flex-wrap gap-2">
          {cards.map((c) => (
            <LinkButton key={c.id} href={`/my-cards/ai?card=${c.serial}`} variant={c.id === card.id ? "primary" : "secondary"}>
              {c.serial}
            </LinkButton>
          ))}
        </nav>
      )}
      <Card className="flex flex-wrap items-center justify-between gap-3 p-5">
        <div>
          <p className="font-semibold">
            {card.serial} · {CARD_TYPE_LABEL[card.type]}
            {page?.doc?.name ? ` · ${page.doc.name}` : ""}
          </p>
          <p className={`text-sm ${open ? (soon ? "text-danger" : "text-success") : "text-muted-foreground"}`}>
            {status.state === "subscribed" && status.until
              ? `AI plan active until ${day.format(status.until)}`
              : status.state === "free" && status.until
                ? `Free AI until ${day.format(status.until)} (${daysLeft(status.until, now)} days left)`
                : "AI is locked: the free months have ended. Your card and page keep working."}
          </p>
        </div>
        {(!open || soon || status.state === "free") && (
          <LinkButton href="/my-cards/subscription" variant={open ? "secondary" : "primary"}>
            {open ? "See plans" : "Subscribe"}
          </LinkButton>
        )}
      </Card>
      <div className="grid gap-4 lg:grid-cols-2">
        <ReplyHelper key={card.id} cardId={card.id} profile={profile} languages={languages} open={!reason} lockedReason={reason} />
        <AiProfileForm key={`p-${card.id}`} cardId={card.id} profile={profile} languages={languages} />
      </div>
    </>
  );
}

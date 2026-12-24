import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { db, schema } from "@/db";
import { ContactButtons, hasContact } from "@/components/contact-buttons";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { Card, LinkButton } from "@/components/ui";
import { ACTIVATION_MAX_FAILS } from "@/lib/cards/activation";
import { CARD_TYPE_LABEL } from "@/lib/cards/meta";
import { SHORT_CODE_RE } from "@/lib/ids";
import { getSession, profileComplete } from "@/lib/session";
import { ActivateForm } from "./activate-form";

export const metadata: Metadata = { title: "Activate your TapFX card", robots: { index: false, follow: false } };

/**
 * Where a card that nobody has activated yet sends a tap (guide page 25, steps 5 to 8): "Log in to activate",
 * then the code from the card pack, and the card is the customer's.
 */
export default function ActivatePage({ params }: { params: Promise<{ code: string }> }) {
  return (
    <>
      <SiteHeader />
      <main className="grid flex-1 place-items-center px-4 py-16">
        <Card className="w-full max-w-md p-8 text-center">
          <Suspense fallback={<div className="h-48 animate-pulse rounded-xl bg-muted" aria-label="Loading" />}>
            <Activate params={params} />
          </Suspense>
        </Card>
      </main>
      <SiteFooter />
    </>
  );
}

function Support({ message }: { message: string }) {
  return hasContact() ? (
    <ContactButtons center message={message} subject="Activating my TapFX card" />
  ) : (
    <div className="mt-6">
      <LinkButton href="/contact">Contact support</LinkButton>
    </div>
  );
}

async function Activate({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!SHORT_CODE_RE.test(code)) notFound();
  const c = schema.cards;
  const [card] = await db
    .select({ serial: c.serial, type: c.type, state: c.state, ownerUserId: c.ownerUserId, clientUserId: c.clientUserId, stoppedAt: c.stoppedAt, hasCode: c.activationCode, fails: c.activationFails, id: c.id })
    .from(c)
    .where(eq(c.shortCode, code))
    .limit(1);
  if (!card) notFound();
  const session = await getSession();
  const user = session && !session.needsSecondStep ? session.user : null;
  const here = `/activate/${code}`;

  if (card.stoppedAt) {
    return (
      <>
        <h1 className="text-2xl">This card is not active</h1>
        <p className="mt-2 text-muted-foreground">This TapFX card has been switched off. If it&apos;s yours, please contact TapFX support and we&apos;ll help you.</p>
        <Support message={`Hello TapFX, my card ${card.serial} says it is not active. Can you help?`} />
      </>
    );
  }
  if (card.ownerUserId || card.state === "active") {
    if (user && card.ownerUserId === user.id) redirect("/my-cards");
    return (
      <>
        <h1 className="text-2xl">This card is already activated</h1>
        <p className="mt-2 text-muted-foreground">It belongs to its owner. If you think that&apos;s a mistake, please contact TapFX support.</p>
      </>
    );
  }

  const heading = (
    <>
      <p className="text-sm font-semibold text-primary">
        {CARD_TYPE_LABEL[card.type]} card · {card.serial}
      </p>
      <h1 className="mt-1 text-2xl">This card is not activated yet</h1>
    </>
  );
  if (!user) {
    return (
      <>
        {heading}
        <p className="mt-2 text-muted-foreground">If this TapFX card is yours, log in with your email to activate it. Keep the activation code from the card pack ready.</p>
        <div className="mt-6">
          <LinkButton href={`/login?next=${encodeURIComponent(here)}`}>Log in to activate</LinkButton>
        </div>
      </>
    );
  }
  if (!profileComplete(user)) redirect(`/account?next=${encodeURIComponent(here)}`);
  if (user.role !== "customer") {
    return (
      <>
        {heading}
        <p className="mt-2 text-muted-foreground">
          {user.role === "client" && card.clientUserId === user.id
            ? "This card is with you. Hand it to your customer: they activate it with their own email and the code from the card pack."
            : "You're logged in with a TapFX admin or client account. The customer activates the card with their own email."}
        </p>
        {user.role === "client" && card.clientUserId === user.id && (
          <div className="mt-6">
            <LinkButton href={`/client/cards/${card.id}`} variant="secondary">
              Prepare this card
            </LinkButton>
          </div>
        )}
      </>
    );
  }
  if (!card.hasCode || card.fails >= ACTIVATION_MAX_FAILS) {
    return (
      <>
        {heading}
        <p className="mt-2 text-muted-foreground">
          {card.hasCode ? "Too many wrong codes were tried, so this card is locked." : "This card can't be activated online yet."} Please contact TapFX support and we&apos;ll help you.
        </p>
        <Support message={`Hello TapFX, I'd like to activate my card ${card.serial}.`} />
      </>
    );
  }
  return (
    <>
      {heading}
      <p className="mt-2 text-muted-foreground">
        You&apos;re logged in as <span className="font-medium text-foreground">{user.email}</span>. Enter the code from the card pack to make this card yours.
      </p>
      <ActivateForm shortCode={code} />
    </>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { formatWhen } from "@/components/order-view";
import { Card } from "@/components/ui";
import { formatActivationCode } from "@/lib/cards/activation";
import { CARD_TYPE_LABEL, cardLink } from "@/lib/cards/meta";
import { OpenPageAgainForm } from "@/components/link-page/open-page-form";
import { LinkButton } from "@/components/ui";
import { hasLinkPage } from "@/lib/pages/doc";
import { hasPublishedPage } from "@/lib/pages/service";
import { requireRole } from "@/lib/session";
import { PrepareLinkForm } from "./link-form";

export const metadata: Metadata = { title: "Card" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** One card transferred to this client. Only their own cards can be opened (guide page 25: "Client cannot see other cards"). */
export default async function ClientCardPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireRole("client");
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const c = schema.cards;
  const [card] = await db.select().from(c).where(and(eq(c.id, id), eq(c.clientUserId, user.id))).limit(1);
  if (!card) notFound();
  const waiting = card.state === "with_client" && !card.ownerUserId;
  const multi = hasLinkPage(card.type);
  const published = multi && waiting ? await hasPublishedPage(card.id) : false;

  return (
    <div className="space-y-6">
      <div>
        <Link href="/client" className="text-sm text-muted-foreground hover:text-foreground">
          ← My cards to hand over
        </Link>
        <h1 className="mt-2 text-3xl">{card.serial}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {CARD_TYPE_LABEL[card.type]} · {waiting ? "waiting for its customer" : card.activatedAt ? `activated ${formatWhen(card.activatedAt)}` : "no longer with you"}
        </p>
      </div>
      {waiting ? (
        <>
          <Card className="space-y-3 p-6">
            <h2 className="text-lg">Opens</h2>
            <p className="text-sm text-muted-foreground">Where a tap or scan goes once your customer activates the card. Until then it shows &ldquo;Log in to activate&rdquo;.</p>
            {card.stoppedAt && <p className="text-sm text-danger">TapFX has stopped this card. Please contact TapFX before you hand it over.</p>}
            {multi && (
              <div className="space-y-3 rounded-xl bg-muted/60 p-4">
                <p className="text-sm">
                  {card.opens === "page" ? (
                    <>
                      <span className="font-medium">Multi-link page.</span> It goes live when your customer activates the card.
                    </>
                  ) : (
                    "A Master or Magic card can open a page with all of your customer's links, in their logo and colours."
                  )}
                </p>
                <div className="flex flex-wrap gap-2">
                  <LinkButton href={`/client/cards/${card.id}/page`}>{published ? "Edit multi-link page" : "Set up multi-link page"}</LinkButton>
                </div>
                {card.opens !== "page" && published && <OpenPageAgainForm id={card.id} />}
              </div>
            )}
            {multi && <p className="text-sm font-medium">Or one link instead</p>}
            <PrepareLinkForm id={card.id} link={card.destination ?? ""} />
          </Card>
          <Card className="space-y-3 p-6">
            <h2 className="text-lg">Hand it over</h2>
            <ol className="list-decimal space-y-1 pl-5 text-sm">
              <li>Give your customer the card with its activation code.</li>
              <li>They tap or scan the card and log in with their own email.</li>
              <li>They enter the code. The card becomes theirs and opens the link above.</li>
            </ol>
            <p className="text-sm">
              Activation code:{" "}
              {card.activationCode ? <span className="font-mono text-base font-semibold tracking-wider">{formatActivationCode(card.activationCode)}</span> : <span className="text-muted-foreground">ask TapFX</span>}
            </p>
            <p className="font-mono text-xs break-all text-muted-foreground">{cardLink(card)}</p>
          </Card>
        </>
      ) : (
        <Card className="p-6">
          <p className="text-sm">This card belongs to its customer now, so only they can change it.</p>
        </Card>
      )}
    </div>
  );
}

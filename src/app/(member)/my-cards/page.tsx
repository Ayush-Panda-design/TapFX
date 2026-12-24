import type { Metadata } from "next";
import Link from "next/link";
import { CardStatusBadge } from "@/components/card-view";
import { formatWhen } from "@/components/order-view";
import { Alert, Card, LinkButton } from "@/components/ui";
import { CARD_TYPE_LABEL } from "@/lib/cards/meta";
import { listOwnCards } from "@/lib/cards/queries";
import { homeFor } from "@/lib/roles";
import { requireUser } from "@/lib/session";
import { OwnLinkForm } from "./own-link-form";

export const metadata: Metadata = { title: "My cards" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** The cards this person owns (guide page 26). Full activity and the multi-link page come in step 8. */
export default async function MyCardsPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  const [cards, sp] = await Promise.all([listOwnCards(user.id), searchParams]);
  const activated = typeof sp.activated === "string" ? cards.find((c) => c.serial === sp.activated) : undefined;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl">My cards</h1>
          <p className="mt-1 text-muted-foreground">
            <Link href={homeFor(user.role)} className="text-primary hover:underline">
              ← Back to my account
            </Link>
          </p>
        </div>
        <LinkButton href="/order">Order a card</LinkButton>
      </div>
      {activated && <Alert kind="success">{activated.serial} is yours now. Every tap and scan opens your link{activated.destination ? "" : " as soon as you add one below"}.</Alert>}

      {cards.length === 0 ? (
        <Card className="p-10 text-center">
          <h2 className="text-lg">No cards yet</h2>
          <p className="mx-auto mt-1 max-w-md text-muted-foreground">
            Got a TapFX card? Tap it on your phone or scan its QR, log in, and enter the activation code from the card pack. Cards you order online appear here by themselves.
          </p>
        </Card>
      ) : (
        <ul className="space-y-3">
          {cards.map((c) => (
            <li key={c.id}>
              <Card className="space-y-3 p-5">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <h2 className="text-lg font-semibold">{c.serial}</h2>
                  <span className="text-sm text-muted-foreground">{CARD_TYPE_LABEL[c.type]}</span>
                  <CardStatusBadge card={c} />
                  <span className="ml-auto text-sm text-muted-foreground tabular-nums">
                    {c.scans} {c.scans === 1 ? "tap" : "taps"} · {c.scans30} in 30 days
                  </span>
                </div>
                {c.stoppedAt ? (
                  <p className="text-sm text-danger">TapFX has switched this card off. Please contact support.</p>
                ) : (
                  <OwnLinkForm id={c.id} link={c.destination ?? ""} serial={c.serial} />
                )}
                <p className="text-xs text-muted-foreground">
                  {c.destination && (
                    <>
                      <a href={c.destination} target="_blank" rel="noopener noreferrer nofollow" className="text-primary hover:underline">
                        Test link
                      </a>
                      {" · "}
                    </>
                  )}
                  {c.activatedAt && <>Yours since {formatWhen(c.activatedAt)}</>}
                </p>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

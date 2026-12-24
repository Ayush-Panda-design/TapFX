import type { Metadata } from "next";
import Link from "next/link";
import { CardStatusBadge } from "@/components/card-view";
import { Alert, Card, LinkButton } from "@/components/ui";
import { CARD_TYPE_LABEL, opensLabel } from "@/lib/cards/meta";
import { listOwnCards } from "@/lib/cards/queries";
import { hasLinkPage } from "@/lib/pages/doc";
import { homeFor } from "@/lib/roles";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "My cards" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const fmt = new Intl.NumberFormat("en-IN");

/** www.tapfx.in/my-cards (guide page 26): the cards this person owns and their activity. Only their cards are read. */
export default async function MyCardsPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  const [cards, sp] = await Promise.all([listOwnCards(user.id), searchParams]);
  const activated = typeof sp.activated === "string" ? cards.find((c) => c.serial === sp.activated) : undefined;
  const sum = (k: "scansToday" | "scans30") => cards.reduce((a, c) => a + c[k], 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl">My cards</h1>
          <p className="mt-1 text-muted-foreground">
            <Link href={homeFor(user.role)} className="text-primary hover:underline">
              ← Back to my account
            </Link>
            {" · "}
            <Link href="/orders" className="text-primary hover:underline">
              My orders
            </Link>
            {" · "}
            <Link href="/my-cards/ai" className="text-primary hover:underline">
              AI tools
            </Link>
            {" · "}
            <Link href="/my-cards/subscription" className="text-primary hover:underline">
              Subscription
            </Link>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <LinkButton href="/my-cards/new/menu" variant="secondary">
            + Free digital menu
          </LinkButton>
          <LinkButton href="/my-cards/new/business" variant="secondary">
            + Free business card
          </LinkButton>
          <LinkButton href="/order">Order a card</LinkButton>
        </div>
      </div>
      {activated && (
        <Alert kind="success">
          {activated.serial} is yours now.{" "}
          {activated.opens === "page" || activated.destination ? "Every tap and scan opens it already." : hasLinkPage(activated.type) ? "Set up its multi-link page to start." : "Add the link it should open to start."}{" "}
          <Link href={`/my-cards/${activated.serial}`} className="font-medium underline">
            Open the card
          </Link>
        </Alert>
      )}

      <ul className="grid gap-4 sm:grid-cols-3">
        {[
          ["My cards", cards.length],
          ["Scans today", sum("scansToday")],
          ["Scans this month", sum("scans30")],
        ].map(([label, n]) => (
          <li key={label}>
            <Card className="p-5">
              <p className="text-sm text-muted-foreground">{label}</p>
              <p className="mt-1 text-3xl font-semibold tabular-nums">{fmt.format(Number(n))}</p>
            </Card>
          </li>
        ))}
      </ul>

      {cards.length === 0 ? (
        <Card className="p-10 text-center">
          <h2 className="text-lg">No cards yet</h2>
          <p className="mx-auto mt-1 max-w-md text-muted-foreground">
            Got a TapFX card? Tap it on your phone or scan its QR, log in, and enter the activation code from the card pack. Cards you order online appear here by themselves.
          </p>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-border bg-muted/50 text-muted-foreground">
                <tr>
                  {["Serial no.", "Type", "Opens", "Scans", "Action"].map((h) => (
                    <th key={h} className="px-4 py-2.5 font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {cards.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-3 font-semibold whitespace-nowrap">
                      <Link href={`/my-cards/${c.serial}`} className="text-primary hover:underline">
                        {c.serial}
                      </Link>
                    </td>
                    <td className="px-4 py-3">{CARD_TYPE_LABEL[c.type]}</td>
                    <td className="max-w-56 px-4 py-3">
                      <span className="block truncate">{opensLabel(c) ?? <span className="text-muted-foreground">Nothing yet</span>}</span>
                      <CardStatusBadge card={c} />
                    </td>
                    <td className="px-4 py-3 tabular-nums">{fmt.format(c.scans)}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <Link href={(c.type === "menu" || c.type === "business") && !c.stoppedAt ? `/my-cards/${c.serial}/edit` : hasLinkPage(c.type) && !c.stoppedAt ? `/my-cards/${c.serial}/page` : `/my-cards/${c.serial}`} className="font-medium text-primary hover:underline">
                        Edit
                      </Link>
                      {" · "}
                      <Link href={`/my-cards/${c.serial}#activity`} className="font-medium text-primary hover:underline">
                        Activity
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}

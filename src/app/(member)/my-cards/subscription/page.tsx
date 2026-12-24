import type { Metadata } from "next";
import Link from "next/link";
import { Card } from "@/components/ui";
import { daysLeft, freeUntil } from "@/lib/ai/plan";
import { paidUntilAll, subscriptionHistory } from "@/lib/ai/subscriptions";
import { CARD_TYPE_LABEL } from "@/lib/cards/meta";
import { listOwnCards } from "@/lib/cards/queries";
import { formatRupees, PLAN_INFO, planById, planName, PLANS, type Plan } from "@/lib/catalog";
import { requestTime } from "@/lib/reports/now";
import { requireUser } from "@/lib/session";
import { SubscribeButton } from "./subscribe-button";

export const metadata: Metadata = { title: "Subscription" };

const day = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });

/** Free months, then subscription (guide page 20): what is open, until when, and the plans to choose from. */
export default async function SubscriptionPage() {
  const user = await requireUser();
  const now = await requestTime();
  const [paid, cards, history] = await Promise.all([paidUntilAll(user.id, now), listOwnCards(user.id), subscriptionHistory(user.id)]);
  const reviewCards = cards.filter((c) => c.type === "master" || c.type === "magic");
  const menuCards = cards.filter((c) => c.type === "menu");

  const kinds: { kind: Plan["kind"]; has: number }[] = [
    { kind: "review", has: reviewCards.length },
    { kind: "menu", has: menuCards.length },
  ];

  return (
    <div className="space-y-6">
      <div>
        <Link href="/my-cards" className="text-sm text-muted-foreground hover:text-foreground">
          ← My cards
        </Link>
        <h1 className="mt-2 text-3xl">Subscription</h1>
        <p className="mt-1 max-w-2xl text-muted-foreground">
          AI features need a plan once the free months end. Without one, AI simply locks: your cards, pages and menus keep working as before.{" "}
          <Link href="/my-cards/ai" className="text-primary hover:underline">
            AI tools
          </Link>
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {kinds.map(({ kind, has }) => {
          const info = PLAN_INFO[kind];
          const until = paid[kind];
          const plans = PLANS.filter((p) => p.kind === kind);
          return (
            <Card key={kind} className="flex flex-col gap-4 p-6">
              <div>
                <h2 className="text-xl">{info.name}</h2>
                <p className="text-sm text-muted-foreground">For your {info.cards.toLowerCase()}</p>
              </div>
              <p className={`rounded-xl px-3 py-2 text-sm font-medium ${until ? "bg-success-soft text-success" : "bg-muted text-muted-foreground"}`}>
                {until ? `Active until ${day.format(until)} (${daysLeft(until, now)} days left)` : "No plan yet"}
              </p>
              <ul className="space-y-1 text-sm">
                {info.features.map((f) => (
                  <li key={f}>✓ {f}</li>
                ))}
              </ul>
              {has === 0 && <p className="text-sm text-muted-foreground">You have no {info.cards.toLowerCase()} yet. The plan is only useful once you have one.</p>}
              <div className="mt-auto grid gap-3 sm:grid-cols-2">
                {plans.map((p, i) => (
                  <div key={p.id} className="rounded-xl border border-border p-3">
                    <p className="text-sm font-semibold">{p.months === 1 ? "1 month" : `${p.months} months`}</p>
                    <p className="mt-1 text-lg font-semibold tabular-nums">
                      {formatRupees(p.offerPrice)}{" "}
                      {p.price > p.offerPrice && <span className="text-sm font-normal text-muted-foreground line-through">{formatRupees(p.price)}</span>}
                    </p>
                    <div className="mt-2">
                      <SubscribeButton plan={p.id} label={until ? "Add this" : "Subscribe"} variant={i === plans.length - 1 ? "primary" : "secondary"} />
                    </div>
                  </div>
                ))}
              </div>
              {until && <p className="text-xs text-muted-foreground">A new period starts when the current one ends, so you never lose days.</p>}
            </Card>
          );
        })}
      </div>

      {reviewCards.length > 0 && (
        <Card className="p-6">
          <h2 className="text-lg">Free AI months</h2>
          <p className="text-sm text-muted-foreground">Master cards get 2 free months and Magic cards 3, from the day they became yours. We email you 14 and 3 days before they end.</p>
          <ul className="mt-3 divide-y divide-border text-sm">
            {reviewCards.map((c) => {
              const end = freeUntil(c);
              return (
                <li key={c.id} className="flex flex-wrap justify-between gap-2 py-2">
                  <Link href={`/my-cards/${c.serial}`} className="font-medium text-primary hover:underline">
                    {c.serial} · {CARD_TYPE_LABEL[c.type]}
                  </Link>
                  <span className={end && end > now ? "" : "text-muted-foreground"}>{end ? (end > now ? `Free until ${day.format(end)}` : `Free months ended ${day.format(end)}`) : "Not activated yet"}</span>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      {history.length > 0 && (
        <Card className="p-6">
          <h2 className="text-lg">Your plans</h2>
          <ul className="mt-3 divide-y divide-border text-sm">
            {history.map((s) => {
              const plan = planById(s.plan);
              return (
                <li key={s.id} className="flex flex-wrap justify-between gap-2 py-2">
                  <span>{plan ? planName(plan) : s.plan}</span>
                  <span className="text-muted-foreground tabular-nums">
                    {s.endsAt <= s.startsAt ? "Cancelled" : `${day.format(s.startsAt)} to ${day.format(s.endsAt)}`}
                    {s.orderId && (
                      <>
                        {" · "}
                        <Link href={`/orders/${s.orderId}`} className="text-primary hover:underline">
                          Order
                        </Link>
                      </>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </div>
  );
}

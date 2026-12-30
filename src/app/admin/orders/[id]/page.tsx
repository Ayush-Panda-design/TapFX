import type { Metadata } from "next";
import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { History, OrderDetails, Progress, StatusBadge, formatWhen } from "@/components/order-view";
import { CardStatusBadge } from "@/components/card-view";
import { Alert, Button, Card, Input, LinkButton } from "@/components/ui";
import { planById } from "@/lib/catalog";
import { cardLink, opensLabel } from "@/lib/cards/meta";
import { printDomainWarning } from "@/lib/cards/print-domain";
import { cardsForOrder } from "@/lib/cards/queries";
import { GENERATOR_TYPES } from "@/lib/cards/templates";
import { markSeenByAdmin } from "@/lib/orders/queries";
import { orderNo } from "@/lib/orders/status";
import { requireRole } from "@/lib/session";
import { MakeCardForm } from "./make-card-form";
import { UpdateOrderForm } from "./update-form";

export const metadata: Metadata = { title: "Order" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function AdminOrderPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("admin");
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const [order] = await db.select().from(schema.orders).where(eq(schema.orders.id, id)).limit(1);
  if (!order) notFound();
  await markSeenByAdmin(order);
  const cards = await cardsForOrder(order.id);
  // A menu or business card order prints one card of the customer's (guide pages 15 and 19), as many copies as ordered.
  const digital = order.product === "menu" || order.product === "business";
  const [printCard] = order.forCardId ? await db.select().from(schema.cards).where(eq(schema.cards.id, order.forCardId)).limit(1) : [];
  const domainWarning = printDomainWarning();
  const plan = !!planById(order.product);
  const [sub] = plan ? await db.select().from(schema.subscriptions).where(eq(schema.subscriptions.orderId, order.id)).limit(1) : [];
  const events = await db
    .select({ status: schema.orderEvents.status, note: schema.orderEvents.note, at: schema.orderEvents.at })
    .from(schema.orderEvents)
    .where(eq(schema.orderEvents.orderId, id))
    .orderBy(asc(schema.orderEvents.at));

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin/orders" className="text-sm text-muted-foreground hover:text-foreground">
          ← Orders
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-3xl">Order {orderNo(order.number)}</h1>
          <StatusBadge status={order.status} />
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Placed {formatWhen(order.createdAt)}
          {order.paidAt && <> · paid {formatWhen(order.paidAt)}</>}
          {order.paymentId && <> · payment {order.paymentId}</>}
          {order.gateway === "test" && <> · test payment</>}
        </p>
      </div>
      <Progress order={order} />
      {order.status !== "pending_payment" && (
        <Card className="p-6">
          <h2 className="text-lg">Update order</h2>
          <p className="mt-1 mb-4 text-sm text-muted-foreground">
            The customer gets an email at every status change. Refunds are made in the Razorpay dashboard; then mark the order Refunded here.
          </p>
          <UpdateOrderForm id={order.id} plan={plan} status={order.status} courier={order.courier ?? ""} trackingNo={order.trackingNo ?? ""} />
        </Card>
      )}
      {plan && (
        <Card className="p-6">
          <h2 className="text-lg">Plan</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {sub ? (sub.endsAt <= sub.startsAt ? "Ended before it started (cancelled or refunded)." : `Active from ${formatWhen(sub.startsAt)} to ${formatWhen(sub.endsAt)}. Nothing to deliver.`) : "Starts when the payment is confirmed. Nothing to deliver."}{" "}
            Cancelling or refunding the order ends the plan at once.
          </p>
        </Card>
      )}
      {!plan && order.status !== "pending_payment" && order.status !== "cancelled" && order.status !== "refunded" && (
        <Card className="p-6">
          <h2 className="text-lg">Cards</h2>
          {digital ? (
            printCard ? (
              <div className="mt-2 space-y-3 text-sm">
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span>Prints</span>
                  <Link href={`/admin/cards/${printCard.id}`} className="font-semibold text-primary hover:underline">
                    {printCard.serial}
                  </Link>
                  <span className="font-mono text-xs text-muted-foreground">{cardLink(printCard)}</span>
                  <CardStatusBadge card={printCard} />
                  <span className="text-muted-foreground">{opensLabel(printCard) ?? "Not saved by the customer yet"}</span>
                </p>
                <p className="text-muted-foreground">
                  {order.quantity === 1 ? "One card" : `${order.quantity} copies`} in the TapFX design, with the details from checkout. Every copy has the same QR and link, and opens the customer&apos;s {order.product === "menu" ? "menu" : "profile"}; write the
                  same link to each NFC chip.
                </p>
                {domainWarning && <Alert>{domainWarning}</Alert>}
                <div className="flex flex-wrap items-end gap-3">
                  <LinkButton href={`/admin/orders/${order.id}/pdf`} variant="secondary">
                    Download print PDF
                  </LinkButton>
                  {order.product === "menu" && (
                    <form action={`/admin/orders/${order.id}/pdf`} className="flex items-end gap-2">
                      <label className="space-y-1">
                        <span className="block text-xs text-muted-foreground">First table number</span>
                        <Input name="table" type="number" min={1} max={999} defaultValue={1} required className="w-24!" />
                      </label>
                      <Button type="submit" variant="secondary">
                        Download with table numbers
                      </Button>
                    </form>
                  )}
                </div>
                {order.product === "menu" && <p className="text-xs text-muted-foreground">Every copy carries the same QR and opens this menu. The table number is only printed on the card.</p>}
              </div>
            ) : (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-muted-foreground">
                  The customer has no {order.product === "menu" ? "menu" : "profile"} for this card yet. Make the card: it is theirs at once{order.product === "menu" ? ", and opens their menu when they upload it." : ", with a profile made from the checkout details."}
                </p>
                <MakeCardForm id={order.id} label="Make the card" />
              </div>
            )
          ) : cards.length === 0 && !(GENERATOR_TYPES as readonly string[]).includes(order.product) ? (
            <p className="mt-2 text-sm text-muted-foreground">{order.productName} cards are made once their digital page is set up, in a later step.</p>
          ) : cards.length === 0 ? (
            <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">
                Generate {order.quantity === 1 ? "the card" : `the ${order.quantity} cards`} for this order, with the design the customer chose. They belong to the customer and are active at once
                {order.details.link1 ? ", opening the link from checkout." : "."}
              </p>
              <LinkButton href={`/admin/generate?order=${order.id}`}>Generate {order.quantity === 1 ? "card" : `${order.quantity} cards`}</LinkButton>
            </div>
          ) : (
            <ul className="mt-3 divide-y divide-border text-sm">
              {cards.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
                  <Link href={`/admin/cards/${c.id}`} className="font-semibold text-primary hover:underline">
                    {c.serial}
                  </Link>
                  <span className="font-mono text-xs text-muted-foreground">{cardLink(c)}</span>
                  <CardStatusBadge card={c} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
      <OrderDetails order={order} />
      <History events={events} />
    </div>
  );
}

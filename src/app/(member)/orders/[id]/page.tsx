import type { Metadata } from "next";
import Link from "next/link";
import { and, asc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { History, OrderDetails, Progress, StatusBadge } from "@/components/order-view";
import { Alert, Button, Card, LinkButton } from "@/components/ui";
import { formatRupees, planById } from "@/lib/catalog";
import { canStillPay } from "@/lib/orders/queries";
import { orderNo } from "@/lib/orders/status";
import { requireUser } from "@/lib/session";
import { approveDesign } from "./actions";

export const metadata: Metadata = { title: "Order" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  // Owner-scoped: someone else's order is "not found".
  const [order] = await db
    .select()
    .from(schema.orders)
    .where(and(eq(schema.orders.id, id), eq(schema.orders.userId, user.id)))
    .limit(1);
  if (!order) notFound();
  const events = await db
    .select({ status: schema.orderEvents.status, note: schema.orderEvents.note, at: schema.orderEvents.at })
    .from(schema.orderEvents)
    .where(eq(schema.orderEvents.orderId, order.id))
    .orderBy(asc(schema.orderEvents.at));
  const canPay = await canStillPay(order);

  return (
    <div className="space-y-6">
      <div>
        <Link href="/orders" className="text-sm text-muted-foreground hover:text-foreground">
          ← My orders
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-3xl">Order {orderNo(order.number)}</h1>
          <StatusBadge status={order.status} />
        </div>
      </div>

      {order.status === "paid" && <Alert kind="success">Thank you! Your payment was received.{" "}{planById(order.product) ? <>Your plan is active now. <Link href="/my-cards/subscription" className="font-medium underline">See it</Link></> : <>We&apos;ll email you at each step.</>}</Alert>}
      {order.status === "pending_payment" && (
        <Card className="flex flex-wrap items-center justify-between gap-3 p-5">
          <p>{canPay ? "This order isn't paid yet." : "This checkout has expired. Start a new order to pay."}</p>
          {canPay ? <LinkButton href={order.paymentUrl!}>Pay {formatRupees(order.total)}</LinkButton> : <LinkButton href={planById(order.product) ? "/my-cards/subscription" : `/order?product=${order.product}`}>{planById(order.product) ? "Subscription" : "Order again"}</LinkButton>}
        </Card>
      )}
      {order.status === "waiting_approval" && (
        <Card className="flex flex-wrap items-center justify-between gap-3 border-primary/40 p-5">
          <p>Your design is ready. Approve it and we&apos;ll print your card. To ask for changes, reply to our email.</p>
          <form action={approveDesign.bind(null, order.id)}>
            <Button type="submit">Approve design</Button>
          </form>
        </Card>
      )}

      <Progress order={order} />
      <OrderDetails order={order} />
      <History events={events} />
    </div>
  );
}

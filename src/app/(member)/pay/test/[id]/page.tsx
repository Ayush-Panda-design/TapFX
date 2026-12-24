import type { Metadata } from "next";
import { and, eq } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";
import { db, schema } from "@/db";
import { Button, Card, LinkButton } from "@/components/ui";
import { formatRupees } from "@/lib/catalog";
import { orderNo } from "@/lib/orders/status";
import { paymentMode } from "@/lib/payments";
import { requireUser } from "@/lib/session";
import { payTest } from "./actions";

export const metadata: Metadata = { title: "Test payment" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Stand-in for the payment gateway, for local and preview testing only. */
export default async function TestPayPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  if (paymentMode() !== "test" || !UUID.test(id)) notFound();
  const [order] = await db
    .select()
    .from(schema.orders)
    .where(and(eq(schema.orders.id, id), eq(schema.orders.userId, user.id)))
    .limit(1);
  if (!order || order.gateway !== "test") notFound();
  if (order.status !== "pending_payment") redirect(`/orders/${order.id}`);

  return (
    <Card className="mx-auto max-w-md space-y-4 p-8 text-center">
      <p className="text-sm font-semibold text-primary">Test payment gateway</p>
      <h1 className="text-2xl">Order {orderNo(order.number)}</h1>
      <p className="text-4xl font-semibold tabular-nums">{formatRupees(order.total)}</p>
      <p className="text-sm text-muted-foreground">
        This page only exists on test sites. On the live site customers pay on Razorpay instead. No money is taken here.
      </p>
      <form action={payTest.bind(null, order.id)}>
        <Button type="submit" className="h-12 w-full text-base">
          Pay {formatRupees(order.total)} (test)
        </Button>
      </form>
      <LinkButton href={`/orders/${order.id}`} variant="ghost" className="w-full">
        Cancel
      </LinkButton>
    </Card>
  );
}

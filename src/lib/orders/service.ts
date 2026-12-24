import { and, eq } from "drizzle-orm";
import { after } from "next/server";
import { db, schema } from "@/db";
import type { OrderRow, OrderStatus } from "@/db/schema";
import { BRAND } from "@/lib/brand";
import { formatRupees, planById } from "@/lib/catalog";
import { sendEmail } from "@/lib/email";
import { env } from "@/lib/env";
import { endFromOrder, grantFromOrder } from "@/lib/ai/subscriptions";
import { adminEmailList } from "@/lib/roles";
import { STATUS_LABEL, orderNo } from "./status";

const site = () => env.APP_URL.replace(/\/$/, "");

/**
 * Turns a checkout into a paid order. Called from the return page, the webhook and the test gateway; it can
 * run several times for one payment (and at the same moment) but the order is paid, and the emails sent,
 * exactly once: only the call that moves the row from "pending_payment" to "paid" wins.
 */
export async function markPaid(input: { orderId: string; gatewayRef: string; paymentId: string; amountPaidPaise: number }): Promise<OrderRow | null> {
  const [order] = await db.select().from(schema.orders).where(eq(schema.orders.id, input.orderId)).limit(1);
  if (!order || order.gatewayRef !== input.gatewayRef) return null;
  if (input.amountPaidPaise < order.total * 100) {
    console.error(`Order ${orderNo(order.number)}: paid ${input.amountPaidPaise} paise, expected ${order.total * 100}`);
    return null;
  }
  const now = Date.now();
  // One transaction: the order is paid, its history written and, for a plan, its period given, or none of them.
  const result = await db.transaction(async (tx) => {
    const [paid] = await tx
      .update(schema.orders)
      .set({ status: "paid", paymentId: input.paymentId, paidAt: now, updatedAt: now })
      .where(and(eq(schema.orders.id, order.id), eq(schema.orders.status, "pending_payment"), eq(schema.orders.gatewayRef, input.gatewayRef)))
      .returning();
    if (!paid) return null;
    await tx.insert(schema.orderEvents).values({ orderId: paid.id, status: "paid", note: "Payment received", at: now });
    const period = await grantFromOrder(tx, paid, now);
    return { paid, period };
  });
  if (!result) return null;
  after(() => sendPaidEmails(result.paid, result.period?.endsAt ?? null));
  return result.paid;
}

async function sendPaidEmails(order: OrderRow, planEnds: number | null) {
  const summary = `${order.productName} x ${order.quantity}, ${formatRupees(order.total)}`;
  if (planEnds) {
    const until = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" }).format(planEnds);
    await sendEmail({
      to: order.email,
      subject: `${BRAND.name} ${order.productName}: active`,
      text: `Thank you! We received your payment for order ${orderNo(order.number)}.\n\n${summary}\n\nYour plan is active until ${until}. The AI features are open again on your cards.\n\nSee your plan: ${site()}/my-cards/subscription`,
    });
    for (const to of adminEmailList()) await sendEmail({ to, subject: `New subscription ${orderNo(order.number)}: ${order.productName}`, text: `${summary}\nCustomer: ${order.email}\nActive until ${until}.` });
    return;
  }
  await sendEmail({
    to: order.email,
    subject: `${BRAND.name} order ${orderNo(order.number)} confirmed`,
    text: `Thank you! We received your payment for order ${orderNo(order.number)}.\n\n${summary}\n\nTrack your order: ${site()}/orders/${order.id}\n\nWe will email you when it ships.`,
  });
  for (const to of adminEmailList()) {
    await sendEmail({
      to,
      subject: `New order ${orderNo(order.number)}: ${order.productName} x ${order.quantity}`,
      text: `A new paid order arrived.\n\n${summary}\nCustomer: ${order.email}\n\nOpen it: ${site()}/admin/orders/${order.id}`,
    });
  }
}

/** Records a status change and tells the customer. Returns false if the order was not in an expected state. */
export async function changeStatus(
  order: OrderRow,
  status: OrderStatus,
  opts: { byUserId: string; note?: string; courier?: string | null; trackingNo?: string | null; from?: OrderStatus },
): Promise<boolean> {
  const now = Date.now();
  const where = opts.from ? and(eq(schema.orders.id, order.id), eq(schema.orders.status, opts.from)) : eq(schema.orders.id, order.id);
  const set: Partial<OrderRow> = { status, updatedAt: now };
  if (opts.courier !== undefined) set.courier = opts.courier;
  if (opts.trackingNo !== undefined) set.trackingNo = opts.trackingNo;
  const [row] = await db.update(schema.orders).set(set).where(where).returning();
  if (!row) return false;
  if ((status === "refunded" || status === "cancelled") && planById(row.product)) await endFromOrder(row.id, now);
  if (status !== order.status || opts.note) {
    await db.insert(schema.orderEvents).values({ orderId: order.id, status, note: opts.note || null, byUserId: opts.byUserId, at: now });
  }
  if (status !== order.status) {
    const tracking = row.trackingNo ? `\nTracking number: ${row.trackingNo}${row.courier ? ` (${row.courier})` : ""}` : "";
    const ask = status === "waiting_approval" ? "\nPlease check the design and approve it so we can print your card." : "";
    after(() =>
      sendEmail({
        to: row.email,
        subject: `${BRAND.name} order ${orderNo(row.number)}: ${STATUS_LABEL[status]}`,
        text: `Your order ${orderNo(row.number)} is now: ${STATUS_LABEL[status]}.${ask}${tracking}\n\nSee your order: ${site()}/orders/${row.id}`,
      }),
    );
  }
  return true;
}

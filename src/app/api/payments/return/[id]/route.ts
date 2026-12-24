import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, schema } from "@/db";
import { env } from "@/lib/env";
import { markPaid } from "@/lib/orders/service";
import { fetchRazorpayLink } from "@/lib/payments";
import { rateLimit } from "@/lib/ratelimit";
import { clientIp } from "@/lib/request";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Razorpay sends the customer here after paying. The query string is not trusted: the order is only marked
 * paid after asking Razorpay itself. The webhook does the same, for customers who close the tab.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const site = env.APP_URL.replace(/\/$/, "");
  if (!UUID.test(id)) return NextResponse.redirect(`${site}/orders`);

  const [order] = await db.select().from(schema.orders).where(eq(schema.orders.id, id)).limit(1);
  if (order?.status === "pending_payment" && order.gateway === "razorpay" && order.gatewayRef && (await rateLimit(`pay-return:${await clientIp()}`, 20, 60_000)).ok) {
    try {
      const link = await fetchRazorpayLink(order.gatewayRef);
      if (link.paid && link.paymentId) {
        await markPaid({ orderId: order.id, gatewayRef: order.gatewayRef, paymentId: link.paymentId, amountPaidPaise: link.amountPaidPaise });
      }
    } catch (e) {
      console.error(e); // the webhook will still mark it paid
    }
  }
  return NextResponse.redirect(`${site}/orders/${id}`, 303);
}

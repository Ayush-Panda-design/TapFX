import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { markPaid } from "@/lib/orders/service";
import { verifyWebhook } from "@/lib/payments";

type PaidEvent = {
  event?: string;
  payload?: {
    payment_link?: { entity?: { id?: string; amount_paid?: number; status?: string } };
    payment?: { entity?: { id?: string; status?: string } };
  };
};

/** Razorpay calls this when a payment link is paid. Set it up in the Razorpay dashboard with the event payment_link.paid. */
export async function POST(req: Request) {
  const raw = await req.text();
  if (!verifyWebhook(raw, req.headers.get("x-razorpay-signature"))) return new Response("Invalid signature", { status: 401 });

  let body: PaidEvent;
  try {
    body = JSON.parse(raw);
  } catch {
    return new Response("Bad JSON", { status: 400 });
  }
  const link = body.payload?.payment_link?.entity;
  const paymentId = body.payload?.payment?.entity?.id;
  if (body.event === "payment_link.paid" && link?.id && link.status === "paid" && paymentId) {
    const [order] = await db.select({ id: schema.orders.id }).from(schema.orders).where(eq(schema.orders.gatewayRef, link.id)).limit(1);
    if (order) await markPaid({ orderId: order.id, gatewayRef: link.id, paymentId, amountPaidPaise: link.amount_paid ?? 0 });
  }
  return new Response("ok"); // any other event: acknowledged and ignored
}

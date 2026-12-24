import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "./env";

/**
 * Online payment through Razorpay payment links: the customer pays on Razorpay's own page, so card and UPI
 * details never touch this site, and no payment script runs here.
 *
 * Without Razorpay keys, development and preview deployments use a built-in test gateway (a "Pay" button
 * on /pay/test). It is never available on the live site.
 */
export type PaymentMode = "razorpay" | "test" | null;

export function paymentMode(): PaymentMode {
  if (env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET) return "razorpay";
  if (env.NODE_ENV !== "production" || process.env.VERCEL_ENV === "preview") return "test";
  return null;
}

const API = "https://api.razorpay.com/v1";
const LINK_TTL_MS = 30 * 60 * 1000;
const base = () => env.APP_URL.replace(/\/$/, "");

async function razorpay<T>(path: string, init?: RequestInit): Promise<T> {
  const auth = Buffer.from(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`).toString("base64");
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(15_000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Razorpay ${path} failed (${res.status}): ${(await res.text()).slice(0, 300)}`);
  return res.json() as Promise<T>;
}

export type PaymentLink = { gateway: "razorpay" | "test"; ref: string; url: string; expiresAt: number };

export async function createPaymentLink(order: {
  id: string;
  number: number;
  total: number;
  email: string;
  name: string;
  contact: string;
  description: string;
}): Promise<PaymentLink> {
  const mode = paymentMode();
  if (!mode) throw new Error("Online payment is not set up");
  const expiresAt = Date.now() + LINK_TTL_MS;
  if (mode === "test") return { gateway: "test", ref: `test_${order.id}`, url: `${base()}/pay/test/${order.id}`, expiresAt };

  const link = await razorpay<{ id: string; short_url: string }>("/payment_links", {
    method: "POST",
    body: JSON.stringify({
      amount: order.total * 100,
      currency: "INR",
      // Must be unique per link, and a checkout may need a new link after the old one expires.
      reference_id: `${order.number}-${Date.now().toString(36)}`,
      description: order.description.slice(0, 2048),
      customer: { name: order.name, email: order.email, contact: order.contact },
      notify: { sms: false, email: false },
      reminder_enable: false,
      notes: { order_number: String(order.number) },
      callback_url: `${base()}/api/payments/return/${order.id}`,
      callback_method: "get",
      expire_by: Math.floor(expiresAt / 1000),
    }),
  });
  return { gateway: "razorpay", ref: link.id, url: link.short_url, expiresAt };
}

export type LinkState = { paid: boolean; amountPaidPaise: number; paymentId: string | null };

/** Asks Razorpay directly whether a link was paid. Used after the customer comes back, so a forged return URL proves nothing. */
export async function fetchRazorpayLink(ref: string): Promise<LinkState> {
  const link = await razorpay<{ status: string; amount_paid: number; payments?: { payment_id?: string; id?: string; status?: string }[] | null }>(
    `/payment_links/${encodeURIComponent(ref)}`,
  );
  const captured = link.payments?.find((p) => p.status === "captured") ?? link.payments?.[0];
  return { paid: link.status === "paid", amountPaidPaise: link.amount_paid, paymentId: captured?.payment_id ?? captured?.id ?? null };
}

/** Razorpay webhook: HMAC-SHA256 of the raw body with the webhook secret, in the X-Razorpay-Signature header. */
export function verifyWebhook(rawBody: string, signature: string | null): boolean {
  if (!env.RAZORPAY_WEBHOOK_SECRET || !signature) return false;
  const expected = createHmac("sha256", env.RAZORPAY_WEBHOOK_SECRET).update(rawBody).digest("hex");
  return expected.length === signature.length && timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
}

import type { OrderStatus } from "@/db/schema";
import { planById } from "@/lib/catalog";

export const STATUS_LABEL: Record<OrderStatus, string> = {
  pending_payment: "Awaiting payment",
  paid: "Paid",
  designing: "Designing",
  waiting_approval: "Waiting approval",
  printing: "Printing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
  refunded: "Refunded",
};

/** The path an order normally takes after payment (guide page 22). */
export function progressFor(product: string): OrderStatus[] {
  if (planById(product)) return ["paid"];
  return product === "magic"
    ? ["paid", "designing", "waiting_approval", "printing", "shipped", "delivered"]
    : ["paid", "designing", "printing", "shipped", "delivered"];
}

/** Statuses the admin can move a paid order to. Refunds themselves are made in the payment gateway. */
export const ADMIN_STATUSES: OrderStatus[] = ["paid", "designing", "waiting_approval", "printing", "shipped", "delivered", "cancelled", "refunded"];

/** A plan order has nothing to make or deliver: it is only paid, cancelled or refunded. */
export const PLAN_STATUSES: OrderStatus[] = ["paid", "cancelled", "refunded"];
export const statusesFor = (product: string): OrderStatus[] => (planById(product) ? PLAN_STATUSES : ADMIN_STATUSES);

export const orderNo = (n: number) => `#${n}`;

import type { Metadata } from "next";
import Link from "next/link";
import { StatusBadge, formatWhen } from "@/components/order-view";
import { Card, LinkButton } from "@/components/ui";
import { formatRupees } from "@/lib/catalog";
import { listOwnOrders } from "@/lib/orders/queries";
import { orderNo } from "@/lib/orders/status";
import { homeFor } from "@/lib/roles";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "My orders" };

export default async function OrdersPage() {
  const user = await requireUser();
  const rows = await listOwnOrders(user.id);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl">My orders</h1>
          <p className="mt-1 text-muted-foreground">
            <Link href={homeFor(user.role)} className="text-primary hover:underline">
              ← Back to my account
            </Link>
          </p>
        </div>
        <LinkButton href="/order">Order a card</LinkButton>
      </div>
      {rows.length === 0 ? (
        <Card className="p-10 text-center">
          <h2 className="text-lg">No orders yet</h2>
          <p className="mt-1 text-muted-foreground">When you order a TapFX card, you can follow it here until it reaches you.</p>
        </Card>
      ) : (
        <ul className="space-y-3">
          {rows.map((r) => (
            <li key={r.id}>
              <Link href={`/orders/${r.id}`} className="group block">
                <Card className="flex flex-wrap items-center gap-x-6 gap-y-2 p-4 group-hover:border-primary/50">
                  <span className="font-semibold">{orderNo(r.number)}</span>
                  <span className="flex-1">
                    {r.productName} × {r.quantity}
                  </span>
                  <span className="tabular-nums">{formatRupees(r.total)}</span>
                  <span className="text-sm text-muted-foreground">{formatWhen(r.createdAt)}</span>
                  <StatusBadge status={r.status} />
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

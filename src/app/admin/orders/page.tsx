import type { Metadata } from "next";
import Link from "next/link";
import { and, desc, eq, ilike, isNull, ne, or, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import type { OrderStatus } from "@/db/schema";
import { StatusBadge, formatWhen } from "@/components/order-view";
import { Card, Input, LinkButton, Select } from "@/components/ui";
import { formatRupees } from "@/lib/catalog";
import { ADMIN_STATUSES, STATUS_LABEL, orderNo } from "@/lib/orders/status";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Orders" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

/** Every online order (guide page 24). Unpaid checkouts are hidden unless asked for. */
export default async function AdminOrdersPage({ searchParams }: { searchParams: SearchParams }) {
  await requireRole("admin");
  const sp = await searchParams;
  const status = one(sp.status);
  const q = one(sp.q).trim().slice(0, 100);
  const o = schema.orders;

  const where: SQL[] = [];
  if ((ADMIN_STATUSES as string[]).includes(status) || status === "pending_payment") where.push(eq(o.status, status as OrderStatus));
  else if (status === "new") where.push(eq(o.status, "paid"), isNull(o.adminSeenAt));
  else where.push(ne(o.status, "pending_payment"));
  if (q) {
    const n = Number(q.replace(/^#/, ""));
    const text = or(ilike(o.email, `%${q.replace(/[%_\\]/g, "\\$&")}%`), ilike(o.productName, `%${q.replace(/[%_\\]/g, "\\$&")}%`))!;
    where.push(Number.isInteger(n) && n > 0 ? or(eq(o.number, n), text)! : text);
  }
  const rows = await db
    .select({ id: o.id, number: o.number, email: o.email, contact: o.delivery, productName: o.productName, quantity: o.quantity, total: o.total, status: o.status, createdAt: o.createdAt, seen: o.adminSeenAt })
    .from(o)
    .where(and(...where))
    .orderBy(desc(o.createdAt))
    .limit(200);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href="/admin" className="text-sm text-muted-foreground hover:text-foreground">
            ← Admin
          </Link>
          <h1 className="mt-2 text-3xl">Orders</h1>
        </div>
        <LinkButton href="/admin/orders?status=new" variant="secondary">
          New orders
        </LinkButton>
      </div>

      <form className="flex flex-wrap gap-2">
        <Input name="q" defaultValue={q} placeholder="Order number, email or product" className="max-w-xs" />
        <Select name="status" defaultValue={status} className="w-auto">
          <option value="">All paid orders</option>
          <option value="new">New (not opened)</option>
          {ADMIN_STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABEL[s]}
            </option>
          ))}
          <option value="pending_payment">{STATUS_LABEL.pending_payment}</option>
        </Select>
        <button className="h-10 cursor-pointer rounded-full border border-border px-4 text-sm font-medium hover:bg-muted">Search</button>
      </form>

      <Card className="overflow-hidden">
        <div className="relative overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-border bg-muted/50 text-muted-foreground">
              <tr>
                {["Order", "Customer email", "Contact", "Card", "Qty", "Total", "Status", "Date"].map((h) => (
                  <th key={h} className="px-4 py-2.5 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-muted-foreground">
                    No orders found.
                  </td>
                </tr>
              )}
              {rows.map((r) => (
                <tr key={r.id} className={r.status === "paid" && !r.seen ? "bg-primary-soft/40" : undefined}>
                  <td className="px-4 py-3 font-semibold">
                    <Link href={`/admin/orders/${r.id}`} className="text-primary hover:underline">
                      {orderNo(r.number)}
                    </Link>
                    {r.status === "paid" && !r.seen && <span className="ml-2 text-xs font-medium text-primary">new</span>}
                  </td>
                  <td className="px-4 py-3">{r.email}</td>
                  <td className="px-4 py-3 tabular-nums">{r.contact.contactNumber}</td>
                  <td className="px-4 py-3">{r.productName}</td>
                  <td className="px-4 py-3 tabular-nums">{r.quantity}</td>
                  <td className="px-4 py-3 tabular-nums">{formatRupees(r.total)}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={r.status} />
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">{formatWhen(r.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

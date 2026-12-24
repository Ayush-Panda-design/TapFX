import type { Metadata } from "next";
import { and, count, desc, eq, isNull } from "drizzle-orm";
import Link from "next/link";
import { db, schema } from "@/db";
import { AreaHeading } from "@/components/area-shell";
import { Button, Card, LinkButton } from "@/components/ui";
import { effectiveRole } from "@/lib/roles";
import { requireRole } from "@/lib/session";
import { setRole } from "./actions";
import { AddClientForm } from "./add-client-form";

export const metadata: Metadata = { title: "Admin" };

const ROLE_LABEL = { admin: "Admin", client: "Client", customer: "Customer" } as const;
const date = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
const SHOWN = 200;

export default async function AdminPage() {
  const me = await requireRole("admin");
  const u = schema.users;
  const o = schema.orders;
  const [[{ total }], [{ newOrders }], rows] = await Promise.all([
    db.select({ total: count() }).from(u),
    db.select({ newOrders: count() }).from(o).where(and(eq(o.status, "paid"), isNull(o.adminSeenAt))),
    db
      .select({ id: u.id, email: u.email, name: u.name, contactNumber: u.contactNumber, role: u.role, verifiedAt: u.emailVerifiedAt, createdAt: u.createdAt })
      .from(u)
      .orderBy(desc(u.createdAt))
      .limit(SHOWN),
  ]);
  const users = rows.map((r) => ({ ...r, role: effectiveRole(r.email, r.role) }));
  const byRole = (role: string) => users.filter((r) => r.role === role).length;

  return (
    <div className="space-y-8">
      <AreaHeading title="Admin" intro={`Signed in as ${me.email}.`} action={
          <div className="flex flex-wrap gap-2">
            <LinkButton href="/admin/orders">Orders</LinkButton>
            <LinkButton href="/admin/generate" variant="secondary">
              Generate cards
            </LinkButton>
            <LinkButton href="/admin/transfer" variant="secondary">
              Transfer cards
            </LinkButton>
            <LinkButton href="/admin/cards" variant="secondary">
              All cards
            </LinkButton>
            <LinkButton href="/admin/platforms" variant="secondary">
              Link platforms
            </LinkButton>
          </div>
        } />

      {newOrders > 0 && (
        <Link href="/admin/orders?status=new" className="block rounded-xl border border-primary/40 bg-primary-soft px-5 py-4 font-medium text-primary hover:bg-primary-soft/70">
          {newOrders === 1 ? "1 new order" : `${newOrders} new orders`} waiting to be opened →
        </Link>
      )}

      <ul className="grid gap-4 sm:grid-cols-3">
        {[
          ["Users", total],
          ["Clients", byRole("client")],
          ["Customers", byRole("customer")],
        ].map(([label, n]) => (
          <li key={label}>
            <Card className="p-5">
              <p className="text-sm text-muted-foreground">{label}</p>
              <p className="mt-1 text-3xl font-semibold tabular-nums">{n}</p>
            </Card>
          </li>
        ))}
      </ul>

      <Card className="p-6">
        <h2 className="text-lg">Add a client</h2>
        <p className="mt-1 mb-4 text-sm text-muted-foreground">A TapFX staff member or a person who takes cards in bulk. Only the admin can create client logins.</p>
        <AddClientForm />
      </Card>

      <Card className="overflow-hidden">
        <h2 className="px-6 pt-6 text-lg">Users</h2>
        {total > SHOWN && <p className="px-6 text-sm text-muted-foreground">Newest {SHOWN} of {total}.</p>}
        <div className="relative mt-4 overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-y border-border bg-muted/50 text-muted-foreground">
              <tr>
                {["Email", "Name", "Contact", "Role", "Joined", ""].map((h) => (
                  <th key={h} className="px-4 py-2.5 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {users.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3">
                    {r.email}
                    {r.verifiedAt === null && <span className="ml-2 text-xs text-muted-foreground">(not logged in yet)</span>}
                  </td>
                  <td className="px-4 py-3">{r.name || "—"}</td>
                  <td className="px-4 py-3 tabular-nums">{r.contactNumber ?? "—"}</td>
                  <td className="px-4 py-3">{ROLE_LABEL[r.role]}</td>
                  <td className="px-4 py-3 whitespace-nowrap">{date.format(r.createdAt)}</td>
                  <td className="px-4 py-3 text-right">
                    {r.role !== "admin" && (
                      <form action={setRole}>
                        <input type="hidden" name="userId" value={r.id} />
                        <input type="hidden" name="role" value={r.role === "client" ? "customer" : "client"} />
                        <Button type="submit" variant="secondary" className="h-8 px-3 text-xs">
                          Make {r.role === "client" ? "customer" : "client"}
                        </Button>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

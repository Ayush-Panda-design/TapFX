import type { Metadata } from "next";
import Link from "next/link";
import { asc, desc, eq } from "drizzle-orm";
import { connection } from "next/server";
import { db, schema } from "@/db";
import { formatWhen } from "@/components/order-view";
import { Card } from "@/components/ui";
import { formatRupees } from "@/lib/catalog";
import { requireRole } from "@/lib/session";
import { TransferForm } from "./transfer-form";

export const metadata: Metadata = { title: "Transfer cards" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Today in India, for the date field. */
async function todayInIndia() {
  await connection();
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(Date.now());
}

/** Transfer cards by serial number to a client or a customer (guide page 25). */
export default async function TransferPage({ searchParams }: { searchParams: SearchParams }) {
  await requireRole("admin");
  const sp = await searchParams;
  const serials = typeof sp.serials === "string" ? sp.serials.slice(0, 2000) : "";
  const t = schema.cardTransfers;
  const [clients, transfers, today] = await Promise.all([
    db.select({ email: schema.users.email, name: schema.users.name }).from(schema.users).where(eq(schema.users.role, "client")).orderBy(asc(schema.users.email)).limit(500),
    db.select().from(t).orderBy(desc(t.number)).limit(30),
    todayInIndia(),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin" className="text-sm text-muted-foreground hover:text-foreground">
          ← Admin
        </Link>
        <h1 className="mt-2 text-3xl">Transfer cards</h1>
        <p className="mt-1 max-w-2xl text-muted-foreground">
          Move cards by serial number. A client prepares each card&apos;s link and hands it over; the customer activates it with the code in the card pack, and the card moves to them.
        </p>
      </div>
      <Card className="p-6">
        <TransferForm serials={serials} today={today} clients={clients} />
      </Card>

      <Card className="overflow-hidden">
        <h2 className="px-6 pt-6 text-lg">Recent transfers</h2>
        {transfers.length === 0 ? (
          <p className="px-6 pt-2 pb-6 text-sm text-muted-foreground">No transfers yet.</p>
        ) : (
          <div className="relative mt-4 overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-y border-border bg-muted/50 text-muted-foreground">
                <tr>
                  {["No.", "Date", "To", "Cards", "Sale", ""].map((h) => (
                    <th key={h} className="px-4 py-2.5 font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {transfers.map((x) => (
                  <tr key={x.id}>
                    <td className="px-4 py-2.5 font-semibold">{x.number}</td>
                    <td className="px-4 py-2.5 whitespace-nowrap">{x.transferDate}</td>
                    <td className="px-4 py-2.5">
                      {x.toEmail} <span className="text-muted-foreground">({x.toRole})</span>
                      {x.contactNumber && <span className="block text-xs text-muted-foreground">{x.contactNumber}</span>}
                    </td>
                    <td className="px-4 py-2.5">
                      {x.count} · {x.firstSerial}
                      {x.count > 1 && <> to {x.lastSerial}</>}
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap">{x.saleAmount !== null ? formatRupees(x.saleAmount) : "–"}</td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">
                      {x.toRole === "client" && (
                        <a href={`/admin/transfer/${x.id}/codes`} className="text-primary hover:underline">
                          Activation codes
                        </a>
                      )}
                      <span className="block text-xs text-muted-foreground">{formatWhen(x.createdAt)}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { and, asc, desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { AreaHeading } from "@/components/area-shell";
import { formatWhen } from "@/components/order-view";
import { Card } from "@/components/ui";
import { CARD_TYPE_LABEL } from "@/lib/cards/meta";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Client area" };

/**
 * Cards transferred to this client (guide page 25): they prepare each card's link and hand it over; once the
 * customer activates a card it leaves this list. Only this client's cards are ever read.
 */
export default async function ClientPage() {
  const user = await requireRole("client");
  const c = schema.cards;
  const fields = { id: c.id, serial: c.serial, type: c.type, destination: c.destination, opens: c.opens, stoppedAt: c.stoppedAt, activatedAt: c.activatedAt };
  const [waiting, activated] = await Promise.all([
    db.select(fields).from(c).where(and(eq(c.clientUserId, user.id), eq(c.state, "with_client"))).orderBy(asc(c.number)).limit(1000),
    db.select(fields).from(c).where(and(eq(c.clientUserId, user.id), eq(c.state, "active"))).orderBy(desc(c.activatedAt)).limit(200),
  ]);

  return (
    <div className="space-y-6">
      <AreaHeading title="Client area" intro={`Hi ${user.name.split(" ")[0]}, prepare each card's link here, then hand the card to your customer.`} />
      <ul className="grid gap-4 sm:grid-cols-2">
        {[
          ["To hand over", waiting.length],
          ["Activated by customers", activated.length],
        ].map(([label, n]) => (
          <li key={label}>
            <Card className="p-5">
              <p className="text-sm text-muted-foreground">{label}</p>
              <p className="mt-1 text-3xl font-semibold tabular-nums">{n}</p>
            </Card>
          </li>
        ))}
      </ul>

      {waiting.length === 0 ? (
        <Card className="p-8 text-center">
          <h2 className="text-lg">No cards to hand over</h2>
          <p className="mx-auto mt-1 max-w-md text-muted-foreground">When TapFX transfers cards to you, they appear here. You can then set each card&apos;s link before you hand it to your customer.</p>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <h2 className="px-6 pt-6 text-lg">Cards to hand over</h2>
          <div className="relative mt-4 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="border-y border-border bg-muted/50 text-muted-foreground">
                <tr>
                  {["Serial no.", "Type", "Opens after activation"].map((h) => (
                    <th key={h} className="px-4 py-2.5 font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {waiting.map((x) => (
                  <tr key={x.id}>
                    <td className="px-4 py-2.5 font-semibold whitespace-nowrap">
                      <Link href={`/client/cards/${x.id}`} className="text-primary hover:underline">
                        {x.serial}
                      </Link>
                    </td>
                    <td className="px-4 py-2.5">{CARD_TYPE_LABEL[x.type]}</td>
                    <td className="max-w-72 truncate px-4 py-2.5">
                      {x.stoppedAt ? <span className="text-danger">Stopped by TapFX</span> : x.opens === "page" ? "Multi-link page" : (x.destination ?? <span className="text-muted-foreground">No link yet</span>)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {activated.length > 0 && (
        <Card className="p-6">
          <h2 className="text-lg">Activated by customers</h2>
          <ul className="mt-3 divide-y divide-border text-sm">
            {activated.map((x) => (
              <li key={x.id} className="flex flex-wrap gap-x-4 py-2">
                <span className="font-semibold">{x.serial}</span>
                <span>{CARD_TYPE_LABEL[x.type]}</span>
                {x.activatedAt && <span className="ml-auto text-muted-foreground">{formatWhen(x.activatedAt)}</span>}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

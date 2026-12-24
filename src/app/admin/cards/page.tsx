import type { Metadata } from "next";
import Link from "next/link";
import { and, desc, eq, ilike, isNotNull, isNull, ne, or, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import { CARD_TYPES } from "@/db/schema";
import { Card, Input, Select } from "@/components/ui";
import { CardStatusBadge } from "@/components/card-view";
import { formatWhen } from "@/components/order-view";
import { CARD_TYPE_LABEL, parseSerialSearch } from "@/lib/cards/meta";
import { requireRole } from "@/lib/session";
import { CreateCardsForm } from "./create-form";

export const metadata: Metadata = { title: "Cards" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
const like = (q: string) => `%${q.replace(/[%_\\]/g, "\\$&")}%`;

/** All cards (guide page 24: "Search by serial number, type, owner email, contact number or status"). */
export default async function AdminCardsPage({ searchParams }: { searchParams: SearchParams }) {
  await requireRole("admin");
  const sp = await searchParams;
  const q = one(sp.q).trim().slice(0, 100);
  const type = one(sp.type);
  const status = one(sp.status);
  const c = schema.cards;
  const owner = schema.users;

  const where: SQL[] = [];
  if ((CARD_TYPES as readonly string[]).includes(type)) where.push(eq(c.type, type as (typeof CARD_TYPES)[number]));
  if (status === "stopped") where.push(isNotNull(c.stoppedAt));
  else if (status === "active") where.push(eq(c.state, "active"), isNull(c.stoppedAt));
  else if (status === "not_activated") where.push(ne(c.state, "active"), isNull(c.stoppedAt));
  if (q) {
    const s = parseSerialSearch(q);
    const text = or(eq(c.shortCode, q), ilike(owner.email, like(q)), ilike(owner.contactNumber, like(q.replace(/\s/g, ""))), ilike(c.destination, like(q)))!;
    where.push(s.serial ? or(eq(c.serial, s.serial), text)! : s.number ? or(eq(c.number, s.number), text)! : text);
  }
  const rows = await db
    .select({ id: c.id, serial: c.serial, type: c.type, state: c.state, stoppedAt: c.stoppedAt, destination: c.destination, createdAt: c.createdAt, ownerEmail: owner.email })
    .from(c)
    .leftJoin(owner, eq(owner.id, c.ownerUserId))
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(c.number))
    .limit(200);

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin" className="text-sm text-muted-foreground hover:text-foreground">
          ← Admin
        </Link>
        <h1 className="mt-2 text-3xl">Cards</h1>
        <p className="mt-1 text-muted-foreground">Every printed card: its serial number, short link, where it opens and whether it is on.</p>
      </div>

      <Card className="p-6">
        <h2 className="text-lg">Create cards</h2>
        <p className="mt-1 mb-4 text-sm text-muted-foreground">For test cards and one-offs. Cards for an online order are created from the order page.</p>
        <CreateCardsForm types={CARD_TYPES.map((t) => ({ value: t, label: CARD_TYPE_LABEL[t] }))} />
      </Card>

      <form className="flex flex-wrap gap-2">
        <Input name="q" defaultValue={q} placeholder="Serial no., short code, owner email or phone" className="max-w-xs" />
        <Select name="type" defaultValue={type} className="w-auto">
          <option value="">All types</option>
          {CARD_TYPES.map((t) => (
            <option key={t} value={t}>
              {CARD_TYPE_LABEL[t]}
            </option>
          ))}
        </Select>
        <Select name="status" defaultValue={status} className="w-auto">
          <option value="">Any status</option>
          <option value="active">Active</option>
          <option value="not_activated">Not activated</option>
          <option value="stopped">Stopped</option>
        </Select>
        <button className="h-10 cursor-pointer rounded-xl border border-border px-4 text-sm font-medium hover:bg-muted">Search</button>
      </form>

      <Card className="overflow-hidden">
        <div className="relative overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-border bg-muted/50 text-muted-foreground">
              <tr>
                {["Serial no.", "Type", "Owner", "Opens", "Status", "Created"].map((h) => (
                  <th key={h} className="px-4 py-2.5 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                    No cards found.
                  </td>
                </tr>
              )}
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 font-semibold whitespace-nowrap">
                    <Link href={`/admin/cards/${r.id}`} className="text-primary hover:underline">
                      {r.serial}
                    </Link>
                  </td>
                  <td className="px-4 py-3">{CARD_TYPE_LABEL[r.type]}</td>
                  <td className="px-4 py-3">{r.ownerEmail ?? <span className="text-muted-foreground">Nobody yet</span>}</td>
                  <td className="max-w-64 truncate px-4 py-3">{r.destination ?? <span className="text-muted-foreground">No link</span>}</td>
                  <td className="px-4 py-3">
                    <CardStatusBadge card={r} />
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

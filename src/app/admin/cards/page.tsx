import type { Metadata } from "next";
import Link from "next/link";
import { CARD_TYPES } from "@/db/schema";
import { Card, Input, LinkButton, Select } from "@/components/ui";
import { CardStatusBadge } from "@/components/card-view";
import { formatWhen } from "@/components/order-view";
import { CARD_TYPE_LABEL } from "@/lib/cards/meta";
import { cardFilters, listClients, searchCards } from "@/lib/reports/cards";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Cards" };

const SHOWN = 200;

/** All cards (guide pages 24 and 30): search by serial number, type, owner, client or status; scans and export. */
export default async function AdminCardsPage({ searchParams }: PageProps<"/admin/cards">) {
  await requireRole("admin");
  const sp = await searchParams;
  const f = cardFilters((k) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined));
  const [rows, clients] = await Promise.all([searchCards(f, SHOWN), listClients()]);
  const query = new URLSearchParams(Object.entries(f).filter((e): e is [string, string] => typeof e[1] === "string" && e[1] !== ""));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl">All cards</h1>
          <p className="mt-1 text-muted-foreground">Every printed card: its serial number, where it opens, who has it and how often it is scanned.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <LinkButton href={`/admin/cards/csv?${query}`} variant="secondary">
            Download CSV
          </LinkButton>
          <LinkButton href="/admin/generate">Generate cards</LinkButton>
        </div>
      </div>

      <form className="flex flex-wrap gap-2">
        <Input name="q" defaultValue={f.q} placeholder="Serial no., short code, owner email or phone" className="max-w-xs" />
        <Select name="type" defaultValue={f.type ?? ""} className="w-auto" aria-label="Card type">
          <option value="">All types</option>
          {CARD_TYPES.map((t) => (
            <option key={t} value={t}>
              {CARD_TYPE_LABEL[t]}
            </option>
          ))}
        </Select>
        <Select name="status" defaultValue={f.status ?? ""} className="w-auto" aria-label="Status">
          <option value="">Any status</option>
          <option value="active">Active</option>
          <option value="with_client">With client</option>
          <option value="not_activated">Not activated</option>
          <option value="stopped">Stopped</option>
        </Select>
        {clients.length > 0 && (
          <Select name="client" defaultValue={f.client ?? ""} className="w-auto max-w-56" aria-label="Client">
            <option value="">Any client</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name || c.email}
              </option>
            ))}
          </Select>
        )}
        <button className="h-10 cursor-pointer rounded-full border border-border px-4 text-sm font-medium hover:bg-muted">Search</button>
      </form>

      <Card className="overflow-hidden">
        {rows.length === SHOWN && <p className="px-6 pt-4 text-sm text-muted-foreground">Newest {SHOWN} shown. Narrow the search, or download the CSV for all of them.</p>}
        <div className="relative overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="border-b border-border bg-muted/50 text-muted-foreground">
              <tr>
                {["Serial no.", "Type", "Owner", "Opens", "Scans, 30 days", "Status", "Created"].map((h) => (
                  <th key={h} className="px-4 py-2.5 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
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
                  <td className="max-w-56 px-4 py-3">
                    <span className="block truncate">{r.ownerEmail ?? <span className="text-muted-foreground">Nobody yet</span>}</span>
                    {r.clientEmail && <span className="block truncate text-xs text-muted-foreground">Client: {r.clientName || r.clientEmail}</span>}
                  </td>
                  <td className="max-w-64 truncate px-4 py-3">{r.opens === "page" ? "Multi-link page" : (r.destination ?? <span className="text-muted-foreground">No link</span>)}</td>
                  <td className="px-4 py-3 tabular-nums">
                    {r.scans30.toLocaleString("en-IN")}
                    {r.scans > r.scans30 && <span className="ml-1 text-xs text-muted-foreground">({r.scans.toLocaleString("en-IN")} total)</span>}
                  </td>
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

import { aliasedTable, and, asc, desc, eq, ilike, isNotNull, isNull, ne, or, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import { CARD_TYPES, type CardType } from "@/db/schema";
import { parseSerialSearch } from "@/lib/cards/meta";
import { scanCounts } from "./queries";

export const CARD_STATUS_FILTERS = ["active", "with_client", "not_activated", "stopped"] as const;
export type CardFilters = { q: string; type?: CardType; status?: (typeof CARD_STATUS_FILTERS)[number]; client?: string };

const like = (q: string) => `%${q.replace(/[%_\\]/g, "\\$&")}%`;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The all-cards filters from the address (guide page 30: by card type, client and status). */
export function cardFilters(get: (k: string) => string | undefined): CardFilters {
  const type = get("type") ?? "";
  const status = get("status") ?? "";
  const client = get("client") ?? "";
  return {
    q: (get("q") ?? "").trim().slice(0, 100),
    type: (CARD_TYPES as readonly string[]).includes(type) ? (type as CardType) : undefined,
    status: (CARD_STATUS_FILTERS as readonly string[]).includes(status) ? (status as CardFilters["status"]) : undefined,
    client: UUID.test(client) ? client : undefined,
  };
}

/** Every card matching the filters, newest first, with its owner, client and scans. Admin only. */
export async function searchCards(f: CardFilters, limit: number) {
  const c = schema.cards;
  const owner = schema.users;
  const client = aliasedTable(schema.users, "client");
  const where: SQL[] = [];
  if (f.type) where.push(eq(c.type, f.type));
  if (f.client) where.push(eq(c.clientUserId, f.client));
  if (f.status === "stopped") where.push(isNotNull(c.stoppedAt));
  else if (f.status === "active") where.push(eq(c.state, "active"), isNull(c.stoppedAt));
  else if (f.status === "with_client") where.push(eq(c.state, "with_client"), isNull(c.stoppedAt));
  else if (f.status === "not_activated") where.push(ne(c.state, "active"), isNull(c.stoppedAt));
  if (f.q) {
    const s = parseSerialSearch(f.q);
    const text = or(eq(c.shortCode, f.q), ilike(owner.email, like(f.q)), ilike(owner.contactNumber, like(f.q.replace(/\s/g, ""))), ilike(c.destination, like(f.q)))!;
    where.push(s.serial ? or(eq(c.serial, s.serial), text)! : s.number ? or(eq(c.number, s.number), text)! : text);
  }
  const rows = await db
    .select({
      id: c.id,
      serial: c.serial,
      shortCode: c.shortCode,
      type: c.type,
      state: c.state,
      stoppedAt: c.stoppedAt,
      destination: c.destination,
      opens: c.opens,
      createdAt: c.createdAt,
      activatedAt: c.activatedAt,
      ownerEmail: owner.email,
      clientEmail: client.email,
      clientName: client.name,
    })
    .from(c)
    .leftJoin(owner, eq(owner.id, c.ownerUserId))
    .leftJoin(client, eq(client.id, c.clientUserId))
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(c.number))
    .limit(limit);
  const scans = await scanCounts(rows.map((r) => r.id));
  return rows.map((r) => ({ ...r, scans30: scans.get(r.id)?.last30 ?? 0, scans: scans.get(r.id)?.total ?? 0, lastScan: scans.get(r.id)?.lastAt ?? null }));
}

/** Clients, for the filter. */
export async function listClients() {
  const u = schema.users;
  return db.select({ id: u.id, email: u.email, name: u.name }).from(u).where(eq(u.role, "client")).orderBy(asc(u.name), asc(u.email)).limit(500);
}

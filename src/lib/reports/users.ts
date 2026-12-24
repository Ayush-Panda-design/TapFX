import { and, desc, eq, ilike, or, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import { effectiveRole } from "@/lib/roles";
import { loadUserActivity } from "./queries";
import { userStatus } from "./status";

export type RoleFilter = "" | "admin" | "client" | "customer";
const like = (q: string) => `%${q.replace(/[%_\\]/g, "\\$&")}%`;

/** The users screen and its CSV (guide page 30). Admin only: the caller checks requireRole("admin"). */
export async function loadUsersReport(opts: { role: RoleFilter; q: string; limit: number }) {
  const u = schema.users;
  const where: SQL[] = [];
  // Admins come from ADMIN_EMAILS, so the role column alone can't find them: filter those after the query.
  if (opts.role === "client" || opts.role === "customer") where.push(eq(u.role, opts.role));
  if (opts.q) where.push(or(ilike(u.email, like(opts.q)), ilike(u.name, like(opts.q)), ilike(u.contactNumber, like(opts.q.replace(/\s/g, ""))))!);
  const rows = await db
    .select({ id: u.id, email: u.email, name: u.name, contactNumber: u.contactNumber, role: u.role, verifiedAt: u.emailVerifiedAt, createdAt: u.createdAt })
    .from(u)
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(u.createdAt))
    .limit(opts.limit);
  const people = rows
    .map((r) => ({ ...r, role: effectiveRole(r.email, r.role) }))
    .filter((r) => !opts.role || r.role === opts.role);
  const activity = await loadUserActivity(people.map((p) => p.id));
  return people.map((p) => {
    const a = activity.get(p.id)!;
    return { ...p, cards: p.role === "client" ? a.held + a.owned : a.owned, scans30: a.scans30, lastScan: a.lastScan, status: userStatus(p.role, a) };
  });
}

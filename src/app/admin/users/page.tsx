import type { Metadata } from "next";
import { Button, Card, Input, LinkButton, Select } from "@/components/ui";
import { daysAgo } from "@/lib/reports/period";
import { USER_STATUS_LABEL } from "@/lib/reports/status";
import { loadUsersReport, type RoleFilter } from "@/lib/reports/users";
import { requestTime } from "@/lib/reports/now";
import { requireRole } from "@/lib/session";
import { setRole } from "../actions";
import { AddClientForm } from "../add-client-form";

export const metadata: Metadata = { title: "Users" };

const ROLE_LABEL = { admin: "Admin", client: "Client", customer: "Customer" } as const;
const SHOWN = 300;
const date = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
const TONE = { active: "bg-success-soft text-success", inactive: "bg-muted text-muted-foreground", with_client: "bg-primary-soft text-primary", no_cards: "bg-muted text-muted-foreground", admin: "bg-muted text-foreground" } as const;

/** Users screen (guide page 30): who has cards, how much they are scanned and when last. */
export default async function AdminUsersPage({ searchParams }: PageProps<"/admin/users">) {
  await requireRole("admin");
  const sp = await searchParams;
  const roleIn = typeof sp.role === "string" ? sp.role : "";
  const role: RoleFilter = roleIn === "admin" || roleIn === "client" || roleIn === "customer" ? roleIn : "";
  const q = (typeof sp.q === "string" ? sp.q : "").trim().slice(0, 100);
  const users = await loadUsersReport({ role, q, limit: SHOWN });
  const now = await requestTime();
  const params = new URLSearchParams({ ...(role && { role }), ...(q && { q }) }).toString();
  const csv = `/admin/users/csv${params ? `?${params}` : ""}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl">{role === "client" ? "Clients" : "Users"}</h1>
          <p className="mt-1 text-muted-foreground">
            {role === "client" ? "People who take cards in bulk for their customers." : "Everyone with a login, their cards and how much those cards are scanned."}
          </p>
        </div>
        <LinkButton href={csv} variant="secondary">
          Download CSV
        </LinkButton>
      </div>

      <form className="flex flex-wrap gap-2">
        <Input name="q" defaultValue={q} placeholder="Email, name or phone" className="max-w-xs" />
        <Select name="role" defaultValue={role} className="w-auto">
          <option value="">Every role</option>
          <option value="customer">Customers</option>
          <option value="client">Clients</option>
          <option value="admin">Admins</option>
        </Select>
        <button className="h-10 cursor-pointer rounded-full border border-border px-4 text-sm font-medium hover:bg-muted">Search</button>
      </form>

      <Card className="overflow-hidden">
        {users.length === SHOWN && <p className="px-6 pt-4 text-sm text-muted-foreground">Newest {SHOWN} shown. Search to find others, or download the CSV.</p>}
        <div className="relative overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead className="border-b border-border bg-muted/50 text-muted-foreground">
              <tr>
                {["Email", "Contact", "Role", "Cards", "Scans, 30 days", "Last scan", "Status", "Joined", ""].map((h) => (
                  <th key={h} className="px-4 py-2.5 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {users.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-muted-foreground">
                    Nobody found.
                  </td>
                </tr>
              )}
              {users.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3">
                    <span className="block">{r.email}</span>
                    <span className="text-xs text-muted-foreground">{r.verifiedAt === null ? "Not logged in yet" : r.name}</span>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap tabular-nums">{r.contactNumber ?? "—"}</td>
                  <td className="px-4 py-3">{ROLE_LABEL[r.role]}</td>
                  <td className="px-4 py-3 tabular-nums">{r.cards}</td>
                  <td className="px-4 py-3 tabular-nums">{r.scans30.toLocaleString("en-IN")}</td>
                  <td className="px-4 py-3 whitespace-nowrap">{r.lastScan ? daysAgo(r.lastScan, now) : "—"}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-block rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap ${TONE[r.status]}`}>{USER_STATUS_LABEL[r.status]}</span>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">{date.format(r.createdAt)}</td>
                  <td className="px-4 py-3 text-right">
                    {r.role !== "admin" && (
                      <form action={setRole}>
                        <input type="hidden" name="userId" value={r.id} />
                        <input type="hidden" name="role" value={r.role === "client" ? "customer" : "client"} />
                        <Button type="submit" variant="secondary" className="h-8 px-3 text-xs whitespace-nowrap">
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

      <Card className="p-6">
        <h2 className="text-lg">Add a client</h2>
        <p className="mt-1 mb-4 text-sm text-muted-foreground">A TapFX staff member or a person who takes cards in bulk. Only the admin can create client logins.</p>
        <AddClientForm />
      </Card>

      <p className="text-sm text-muted-foreground">
        Active: owns a card that was scanned in the last 30 days. Inactive: owns cards, none scanned in 30 days. With client: holds cards not yet passed on.
      </p>
    </div>
  );
}

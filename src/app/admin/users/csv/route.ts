import { csvResponse, toCsv } from "@/lib/cards/csv";
import { indiaDate } from "@/lib/reports/period";
import { USER_STATUS_LABEL } from "@/lib/reports/status";
import { loadUsersReport, type RoleFilter } from "@/lib/reports/users";
import { requireRole } from "@/lib/session";

/** Users screen as a spreadsheet (guide page 30, "Filters and export"). */
export async function GET(req: Request) {
  await requireRole("admin");
  const sp = new URL(req.url).searchParams;
  const r = sp.get("role") ?? "";
  const role: RoleFilter = r === "admin" || r === "client" || r === "customer" ? r : "";
  const q = (sp.get("q") ?? "").trim().slice(0, 100);
  const users = await loadUsersReport({ role, q, limit: 20_000 });
  const csv = toCsv([
    ["email", "name", "contact", "role", "cards", "scans_30_days", "last_scan", "status", "joined"],
    ...users.map((u) => [u.email, u.name, u.contactNumber ?? "", u.role, String(u.cards), String(u.scans30), u.lastScan ? indiaDate(u.lastScan) : "", USER_STATUS_LABEL[u.status], indiaDate(u.createdAt)]),
  ]);
  return csvResponse("\uFEFF" + csv, `TapFX-users${role ? `-${role}` : ""}.csv`);
}

import { env } from "./env";

export type Role = "admin" | "client" | "customer";

const HOME: Record<Role, string> = { admin: "/admin", client: "/client", customer: "/dashboard" };

/** The one private area each role may open. */
export const homeFor = (role: Role) => HOME[role];

const admins = new Set(
  env.ADMIN_EMAILS.split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean),
);

export const isAdminEmail = (email: string) => admins.has(email.toLowerCase());

/** ADMIN_EMAILS decides who is an admin; the stored role only decides between client and customer. */
export function effectiveRole(email: string, stored: Role): Role {
  if (isAdminEmail(email)) return "admin";
  return stored === "admin" ? "customer" : stored;
}

/** Everyone who gets admin alerts (new orders). */
export const adminEmailList = () => [...admins];

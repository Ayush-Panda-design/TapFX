/** Status on the users screen (guide page 30). Client-safe. */
export type UserStatus = "admin" | "active" | "inactive" | "with_client" | "no_cards";

export const USER_STATUS_LABEL: Record<UserStatus, string> = {
  admin: "Admin",
  active: "Active",
  inactive: "Inactive",
  with_client: "With client",
  no_cards: "No cards",
};

/** Active: owns a card scanned in the last 30 days. Inactive: owns cards, none scanned. With client: holds unsold cards. */
export function userStatus(role: "admin" | "client" | "customer", a: { owned: number; held: number; scans30: number }): UserStatus {
  if (role === "admin") return "admin";
  if (a.owned > 0) return a.scans30 > 0 ? "active" : "inactive";
  if (a.held > 0) return "with_client";
  return "no_cards";
}

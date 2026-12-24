/** Where to go after logging in. Only private pages of this site that are worth returning to are allowed. */
export function safeNext(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length > 300) return null;
  return /^\/(checkout|orders)(?:[/?]|$)/.test(raw) && !raw.includes("//") && !raw.includes("\\") ? raw : null;
}

import { env } from "@/lib/env";

/**
 * A printed QR keeps the address it was made with for ever. Warn while the site still runs on a temporary address,
 * so nobody prints cards that point at it.
 */
export function printDomainWarning(): string | null {
  const host = new URL(env.APP_URL).hostname;
  if (host === "localhost" || host === "127.0.0.1" || host.endsWith(".localhost")) return `These QR codes point to ${host}, a test address on this computer. Do not print them.`;
  if (host.endsWith(".vercel.app")) return `These QR codes point to ${host}. A printed code can never change its address: set APP_URL to the real domain (for example tapfx.in) before printing real cards.`;
  return null;
}

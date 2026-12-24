import { cleanUrl } from "@/lib/orders/validate";
import { assertDestinationAllowed } from "@/lib/safe-url";

/** A card's link: https only, no loops to our own short links, no private addresses (in production). */
export function checkCardDestination(raw: string): { ok: true; url: string } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, error: "Enter a link." };
  if (trimmed.length > 2000) return { ok: false, error: "That link is too long." };
  const url = cleanUrl(trimmed);
  if (!url) return { ok: false, error: "Enter a full web link, for example https://g.page/r/..." };
  try {
    assertDestinationAllowed(url);
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "That link is not allowed." };
  }
  return { ok: true, url };
}

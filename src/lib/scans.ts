import { createHash } from "node:crypto";
import { db, schema } from "@/db";
import { env } from "./env";
import { parseUserAgent } from "./ua";

export type ScanInput = {
  qrId: string;
  ip: string;
  userAgent: string | null;
  referrer: string | null;
  country: string | null;
};

/**
 * Privacy-friendly visitor id: salted hash of (day, ip, user-agent). It rotates daily and the raw IP is
 * never stored, so we can count unique scanners per day without keeping personal data.
 */
export function visitorHash(ip: string, ua: string | null, now = new Date()): string {
  const day = now.toISOString().slice(0, 10);
  return createHash("sha256").update(`${env.IP_HASH_SALT}|${day}|${ip}|${ua ?? ""}`).digest("hex").slice(0, 24);
}

function referrerHost(ref: string | null): string | null {
  if (!ref) return null;
  try {
    return new URL(ref).hostname.slice(0, 100) || null;
  } catch {
    return null;
  }
}

/** The privacy-safe fields stored for every scan (QR codes and cards). */
function scanFields(s: Omit<ScanInput, "qrId">) {
  const ua = parseUserAgent(s.userAgent);
  return {
    ts: Date.now(),
    country: s.country && /^[A-Za-z]{2}$/.test(s.country) ? s.country.toUpperCase() : null,
    device: ua.device,
    os: ua.os,
    browser: ua.browser,
    referrer: referrerHost(s.referrer),
    visitor: visitorHash(s.ip, s.userAgent),
    isBot: ua.isBot,
  };
}

/** A tap or scan of a TapFX card. Runs after the response is sent, so it never slows the visitor down. */
export async function recordCardScan(s: Omit<ScanInput, "qrId"> & { cardId: string; outcome: (typeof schema.CARD_SCAN_OUTCOMES)[number] }): Promise<void> {
  try {
    await db.insert(schema.cardScans).values({ cardId: s.cardId, outcome: s.outcome, ...scanFields(s) });
  } catch (err) {
    console.error("card scan record failed", err);
  }
}

/** Runs after the redirect response is sent (via `after()`), so it never slows down a scan. */
export async function recordScan(s: ScanInput): Promise<void> {
  try {
    await db.insert(schema.scanEvents).values({ qrId: s.qrId, ...scanFields(s) });
  } catch (err) {
    // Analytics must never break a redirect.
    console.error("scan record failed", err);
  }
}

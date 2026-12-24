import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { emailField } from "./email-field";

/**
 * "Continue with Google" (OpenID Connect, authorization code flow with PKCE). Pure helpers, so the checks are easy
 * to test; the routes in src/app/api/auth/google/ do the redirects and cookies. Google only ever tells us a verified
 * email and a name: the account, its role and the admin's second step work exactly as with the emailed code.
 */

export const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
export const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const ISSUERS = ["https://accounts.google.com", "accounts.google.com"];

export const redirectUri = (appUrl: string) => `${appUrl.replace(/\/$/, "")}/api/auth/google/callback`;

const b64url = (b: Buffer) => b.toString("base64url");

/** What this browser must hold to finish the sign-in: kept in a short-lived httpOnly cookie. */
export type GoogleState = { state: string; verifier: string; nonce: string; next: string | null };

export function newGoogleState(next: string | null): GoogleState {
  return { state: b64url(randomBytes(24)), verifier: b64url(randomBytes(48)), nonce: b64url(randomBytes(24)), next };
}

export const encodeState = (s: GoogleState) => Buffer.from(JSON.stringify(s)).toString("base64url");

export function decodeState(raw: string | undefined): GoogleState | null {
  if (!raw || raw.length > 2000) return null;
  try {
    const v = JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
    if (typeof v?.state !== "string" || typeof v.verifier !== "string" || typeof v.nonce !== "string") return null;
    return { state: v.state, verifier: v.verifier, nonce: v.nonce, next: typeof v.next === "string" ? v.next : null };
  } catch {
    return null;
  }
}

export function sameText(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function authUrl(s: GoogleState, clientId: string, appUrl: string): string {
  const p = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri(appUrl),
    response_type: "code",
    scope: "openid email profile",
    state: s.state,
    nonce: s.nonce,
    code_challenge: b64url(createHash("sha256").update(s.verifier).digest()),
    code_challenge_method: "S256",
    prompt: "select_account",
  });
  return `${GOOGLE_AUTH_URL}?${p}`;
}

export type GoogleIdentity = { email: string; name: string };

/**
 * The claims of the ID token Google's token endpoint returned to us directly over TLS (OpenID Connect Core 3.1.3.7
 * lets the server rely on TLS instead of the signature here). Still checked: issuer, audience, expiry, nonce, and that
 * Google has verified the email.
 */
export function checkIdToken(idToken: unknown, expect: { clientId: string; nonce: string; now: number }): GoogleIdentity | null {
  if (typeof idToken !== "string") return null;
  const parts = idToken.split(".");
  if (parts.length !== 3) return null;
  let c: Record<string, unknown>;
  try {
    c = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
  } catch {
    return null;
  }
  if (!ISSUERS.includes(String(c.iss))) return null;
  const aud = Array.isArray(c.aud) ? c.aud : [c.aud];
  if (!aud.includes(expect.clientId)) return null;
  if (typeof c.exp !== "number" || c.exp * 1000 < expect.now - 60_000) return null;
  if (typeof c.nonce !== "string" || !sameText(c.nonce, expect.nonce)) return null;
  if (c.email_verified !== true && c.email_verified !== "true") return null;
  const email = emailField.safeParse(c.email);
  if (!email.success) return null;
  const name = typeof c.name === "string" ? c.name.replace(/[\u0000-\u001f]/g, "").trim().slice(0, 80) : "";
  return { email: email.data, name };
}

export const GOOGLE_COOKIE = "google_login";

export const googleEnabled = (e: { GOOGLE_CLIENT_ID?: string; GOOGLE_CLIENT_SECRET?: string }) => Boolean(e.GOOGLE_CLIENT_ID && e.GOOGLE_CLIENT_SECRET);

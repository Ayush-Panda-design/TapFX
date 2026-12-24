import { cookies } from "next/headers";
import { connection } from "next/server";
import { redirect, unstable_rethrow } from "next/navigation";
import { env } from "@/lib/env";
import { GOOGLE_COOKIE, GOOGLE_TOKEN_URL, checkIdToken, decodeState, googleEnabled, redirectUri, sameText } from "@/lib/google-auth";
import { rateLimit } from "@/lib/ratelimit";
import { clientIp } from "@/lib/request";
import { signInVerifiedEmail } from "@/lib/sign-in";

const failed = () => redirect("/login?error=google");

/** Google sends the person back here. Every check must pass before anyone is signed in. */
export async function GET(req: Request) {
  await connection(); // never prerender: every visit needs its own state and cookie
  if (!googleEnabled(env)) redirect("/login");
  const jar = await cookies();
  const saved = decodeState(jar.get(GOOGLE_COOKIE)?.value);
  jar.delete({ name: GOOGLE_COOKIE, path: "/api/auth/google" });

  const params = new URL(req.url).searchParams;
  if (params.get("error") === "access_denied") redirect("/login");
  const code = params.get("code");
  const state = params.get("state");
  // The state must be the one this browser started with, so nobody can sign you in to their own account.
  if (!saved || !code || !state || code.length > 2000 || !sameText(state, saved.state)) failed();
  if (!(await rateLimit(`google:${await clientIp()}`, 20, 15 * 60_000)).ok) failed();

  let idToken: unknown;
  try {
    const res = await fetch(GOOGLE_TOKEN_URL, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code: code!,
        client_id: env.GOOGLE_CLIENT_ID!,
        client_secret: env.GOOGLE_CLIENT_SECRET!,
        redirect_uri: redirectUri(env.APP_URL),
        grant_type: "authorization_code",
        code_verifier: saved!.verifier,
      }),
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
    });
    if (!res.ok) failed();
    idToken = ((await res.json()) as { id_token?: unknown }).id_token;
  } catch (e) {
    unstable_rethrow(e); // let redirect() through
    failed();
  }

  const who = checkIdToken(idToken, { clientId: env.GOOGLE_CLIENT_ID!, nonce: saved!.nonce, now: Date.now() });
  if (!who) failed();
  return signInVerifiedEmail(who!.email, { name: who!.name, next: saved!.next });
}

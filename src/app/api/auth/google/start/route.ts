import { cookies } from "next/headers";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { env } from "@/lib/env";
import { GOOGLE_COOKIE, authUrl, encodeState, googleEnabled, newGoogleState } from "@/lib/google-auth";
import { safeNext } from "@/lib/safe-next";

/** "Continue with Google": remember a fresh state, nonce and PKCE verifier in this browser, then go to Google. */
export async function GET(req: Request) {
  await connection(); // never prerender: every visit needs its own state and cookie
  if (!googleEnabled(env)) redirect("/login");
  const state = newGoogleState(safeNext(new URL(req.url).searchParams.get("next")));
  (await cookies()).set(GOOGLE_COOKIE, encodeState(state), {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/auth/google",
    maxAge: 10 * 60,
  });
  redirect(authUrl(state, env.GOOGLE_CLIENT_ID!, env.APP_URL));
}

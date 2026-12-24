import { describe, expect, it } from "vitest";
import { authUrl, checkIdToken, decodeState, encodeState, newGoogleState, redirectUri } from "./google-auth";

const CLIENT = "client-123.apps.googleusercontent.com";
const NOW = 1_800_000_000_000;
const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
const token = (claims: Record<string, unknown>) =>
  `${b64({ alg: "RS256" })}.${b64({ iss: "https://accounts.google.com", aud: CLIENT, exp: NOW / 1000 + 600, nonce: "n1", email: "Asha@Example.com", email_verified: true, name: "Asha", ...claims })}.sig`;
const expect_ = { clientId: CLIENT, nonce: "n1", now: NOW };

describe("Google sign-in", () => {
  it("accepts a good ID token and lower-cases the email", () => {
    expect(checkIdToken(token({}), expect_)).toEqual({ email: "asha@example.com", name: "Asha" });
  });

  it("refuses an unverified email, another app, a wrong nonce, an old token or another issuer", () => {
    expect(checkIdToken(token({ email_verified: false }), expect_)).toBeNull();
    expect(checkIdToken(token({ aud: "someone-else" }), expect_)).toBeNull();
    expect(checkIdToken(token({ nonce: "n2" }), expect_)).toBeNull();
    expect(checkIdToken(token({ exp: NOW / 1000 - 3600 }), expect_)).toBeNull();
    expect(checkIdToken(token({ iss: "https://evil.example" }), expect_)).toBeNull();
    expect(checkIdToken(token({ email: "not an email" }), expect_)).toBeNull();
    expect(checkIdToken("garbage", expect_)).toBeNull();
    expect(checkIdToken(undefined, expect_)).toBeNull();
  });

  it("cleans the name Google sends", () => {
    expect(checkIdToken(token({ name: "  A\u0000sha\n" + "x".repeat(200) }), expect_)?.name.length).toBe(80);
  });

  it("keeps the state cookie round-trip and rejects junk", () => {
    const s = newGoogleState("/checkout");
    expect(decodeState(encodeState(s))).toEqual(s);
    expect(decodeState("not-base64-json")).toBeNull();
    expect(decodeState(undefined)).toBeNull();
  });

  it("asks Google for PKCE, a nonce and the exact redirect URL", () => {
    const s = newGoogleState(null);
    const url = new URL(authUrl(s, CLIENT, "https://tap-fx.vercel.app/"));
    expect(url.origin).toBe("https://accounts.google.com");
    expect(url.searchParams.get("redirect_uri")).toBe("https://tap-fx.vercel.app/api/auth/google/callback");
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
    expect(url.searchParams.get("code_challenge")).not.toBe(s.verifier);
    expect(url.searchParams.get("state")).toBe(s.state);
    expect(url.searchParams.get("nonce")).toBe(s.nonce);
    expect(redirectUri("http://localhost:3000")).toBe("http://localhost:3000/api/auth/google/callback");
  });
});

import { beforeAll, describe, expect, it, vi } from "vitest";

// env.ts validates process.env at import time, so provide values before importing modules that use it.
beforeAll(() => {
  vi.stubEnv("DATABASE_URL", "postgres://test:test@localhost:5432/test");
  vi.stubEnv("APP_URL", "https://qr.example.com");
  vi.stubEnv("IP_HASH_SALT", "test-salt-test-salt-test-salt-1234");
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("ADMIN_EMAILS", "boss@example.com, second@example.com");
});

describe("authenticator codes", () => {
  it("matches the RFC 6238 test vectors", async () => {
    const { base32Encode, totpAt } = await import("./totp");
    const secret = base32Encode(Buffer.from("12345678901234567890"));
    expect(secret).toBe("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
    for (const [seconds, code] of [[59, "287082"], [1111111109, "081804"], [1234567890, "005924"], [20000000000, "353130"]] as const) {
      expect(totpAt(secret, Math.floor(seconds / 30))).toBe(code);
    }
  });

  it("allows one step of clock drift and nothing more", async () => {
    const { matchTotp, newTotpSecret, totpAt } = await import("./totp");
    const secret = newTotpSecret();
    const now = 1_800_000_000_000;
    const step = now / 30_000;
    expect(matchTotp(secret, totpAt(secret, step), now)).toBe(step);
    expect(matchTotp(secret, totpAt(secret, step - 1), now)).not.toBeNull();
    expect(matchTotp(secret, totpAt(secret, step - 5), now)).toBeNull();
    for (const bad of ["", "12345", "1234567", "abcdef"]) expect(matchTotp(secret, bad, now)).toBeNull();
  });
});

describe("roles", () => {
  it("only ADMIN_EMAILS makes an admin, whatever the database says", async () => {
    const { effectiveRole } = await import("./roles");
    expect(effectiveRole("Boss@Example.com", "customer")).toBe("admin");
    expect(effectiveRole("other@example.com", "admin")).toBe("customer");
    expect(effectiveRole("other@example.com", "client")).toBe("client");
  });
});

describe("contact numbers", () => {
  it("normalises to E.164 and rejects the rest", async () => {
    const { normalizePhone } = await import("./phone");
    for (const ok of ["9876543210", "98765 43210", "+91 98765-43210", "919876543210", "09876543210", "00919876543210"]) {
      expect(normalizePhone(ok), ok).toBe("+919876543210");
    }
    expect(normalizePhone("+1 (415) 555-0100")).toBe("+14155550100");
    for (const bad of ["", "12345", "1234567890", "+911234567890", "+91987654321", "hello", "+0123456789"]) expect(normalizePhone(bad), bad).toBeNull();
  });
});

describe("short codes", () => {
  it("are 7 base62 chars and effectively unique", async () => {
    const { newShortCode, SHORT_CODE_RE } = await import("./ids");
    const seen = new Set<string>();
    for (let i = 0; i < 5000; i++) {
      const c = newShortCode();
      expect(c).toMatch(/^[0-9A-Za-z]{7}$/);
      expect(SHORT_CODE_RE.test(c)).toBe(true);
      seen.add(c);
    }
    expect(seen.size).toBe(5000);
  });

  it("validator rejects injection-style codes", async () => {
    const { SHORT_CODE_RE } = await import("./ids");
    for (const bad of ["a'b", "../x", "abc", "a".repeat(13), "ab cd1", "ab;cd12", ""]) {
      expect(SHORT_CODE_RE.test(bad)).toBe(false);
    }
  });
});

describe("destination safety (production)", () => {
  it("blocks loops and internal addresses", async () => {
    const { assertDestinationAllowed } = await import("./safe-url");
    expect(() => assertDestinationAllowed("https://qr.example.com/r/AbC1234")).toThrow(/another short link/);
    for (const bad of [
      "http://localhost:3000/x",
      "http://127.0.0.1/admin",
      "http://10.0.0.5/",
      "http://192.168.1.1/",
      "http://172.16.0.9/",
      "http://169.254.169.254/latest/meta-data",
      "http://[::1]/",
      "http://printer.local/",
    ]) {
      expect(() => assertDestinationAllowed(bad), bad).toThrow();
    }
  });

  it("allows normal public sites", async () => {
    const { assertDestinationAllowed } = await import("./safe-url");
    expect(() => assertDestinationAllowed("https://example.com/menu")).not.toThrow();
    expect(() => assertDestinationAllowed("https://qr.example.com/pricing")).not.toThrow();
  });
});

describe("user-agent parsing", () => {
  it("classifies devices, OS and browsers", async () => {
    const { parseUserAgent } = await import("./ua");
    const iphone = parseUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1");
    expect(iphone).toMatchObject({ device: "mobile", os: "iOS", browser: "Safari", isBot: false });
    const win = parseUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36 Edg/120.0");
    expect(win).toMatchObject({ device: "desktop", os: "Windows", browser: "Edge" });
    const pad = parseUserAgent("Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1");
    expect(pad.device).toBe("tablet");
  });

  it("flags bots, previews and empty agents", async () => {
    const { parseUserAgent } = await import("./ua");
    for (const ua of ["facebookexternalhit/1.1", "Googlebot/2.1", "curl/8.0", "WhatsApp/2.23", "Slackbot-LinkExpanding 1.0", "", null]) {
      expect(parseUserAgent(ua).isBot, String(ua)).toBe(true);
    }
  });
});

describe("visitor hashing (privacy)", () => {
  it("is stable within a day, differs across days and never contains the IP", async () => {
    const { visitorHash } = await import("./scans");
    const d1 = new Date("2026-01-01T10:00:00Z");
    const d2 = new Date("2026-01-02T10:00:00Z");
    const a = visitorHash("203.0.113.7", "UA", d1);
    expect(a).toBe(visitorHash("203.0.113.7", "UA", new Date("2026-01-01T23:00:00Z")));
    expect(a).not.toBe(visitorHash("203.0.113.7", "UA", d2));
    expect(a).not.toBe(visitorHash("203.0.113.8", "UA", d1));
    expect(a).not.toContain("203");
    expect(a).toMatch(/^[0-9a-f]{24}$/);
  });
});

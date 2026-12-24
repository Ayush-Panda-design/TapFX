import { beforeAll, describe, expect, it, vi } from "vitest";

beforeAll(() => {
  vi.stubEnv("DATABASE_URL", "postgres://test:test@localhost:5432/test");
  vi.stubEnv("APP_URL", "https://tapfx.example.com");
  vi.stubEnv("IP_HASH_SALT", "test-salt-test-salt-test-salt-1234");
  vi.stubEnv("NODE_ENV", "production");
});

describe("card serial numbers and links", () => {
  it("formats serials like the guide (TFX-M-000101)", async () => {
    const { formatSerial } = await import("./meta");
    expect(formatSerial("master", 101)).toBe("TFX-M-000101");
    expect(formatSerial("common", 21)).toBe("TFX-C-000021");
    expect(formatSerial("magic", 7)).toBe("TFX-G-000007");
    expect(formatSerial("vehicle", 1)).toBe("TFX-V-000001");
  });

  it("finds a card from however a serial is typed", async () => {
    const { parseSerialSearch } = await import("./meta");
    expect(parseSerialSearch("TFX-M-000101")).toEqual({ serial: "TFX-M-000101", number: 101 });
    expect(parseSerialSearch("tfx m 101")).toEqual({ serial: "TFX-M-000101", number: 101 });
    expect(parseSerialSearch("101")).toEqual({ number: 101 });
    expect(parseSerialSearch("someone@example.com")).toEqual({});
  });

  it("prints /c/ links, and /v/ for vehicle cards", async () => {
    const { cardLink } = await import("./meta");
    expect(cardLink({ type: "master", shortCode: "Ab12Cd34" })).toBe("https://tapfx.example.com/c/Ab12Cd34");
    expect(cardLink({ type: "vehicle", shortCode: "Ab12Cd34" })).toBe("https://tapfx.example.com/v/Ab12Cd34");
  });

  it("decides what a tap shows", async () => {
    const { cardStatus } = await import("./meta");
    const link = "https://g.page/r/x";
    expect(cardStatus({ state: "active", stoppedAt: null, destination: link, opens: "link" })).toBe("active");
    expect(cardStatus({ state: "active", stoppedAt: 1, destination: link, opens: "link" })).toBe("stopped");
    expect(cardStatus({ state: "new", stoppedAt: 1, destination: link, opens: "link" })).toBe("stopped");
    expect(cardStatus({ state: "new", stoppedAt: null, destination: link, opens: "link" })).toBe("not_activated");
    expect(cardStatus({ state: "with_client", stoppedAt: null, destination: link, opens: "link" })).toBe("not_activated");
    expect(cardStatus({ state: "active", stoppedAt: null, destination: null, opens: "link" })).toBe("no_link");
    // A published multi-link page needs no single link.
    expect(cardStatus({ state: "active", stoppedAt: null, destination: null, opens: "page" })).toBe("active");
    expect(cardStatus({ state: "with_client", stoppedAt: null, destination: null, opens: "page" })).toBe("not_activated");
  });
});

describe("card links", () => {
  it("accepts normal links and refuses unsafe ones", async () => {
    const { checkCardDestination } = await import("./destination");
    expect(checkCardDestination("g.page/r/abc/review")).toEqual({ ok: true, url: "https://g.page/r/abc/review" });
    for (const bad of ["", "javascript:alert(1)", "https://tapfx.example.com/c/Ab12Cd34", "https://tapfx.example.com/v/x", "https://tapfx.example.com/r/abc", "https://192.168.1.1/admin", "https://localhost/x"]) {
      expect(checkCardDestination(bad).ok, bad).toBe(false);
    }
  });

  it("short codes are 8 random characters", async () => {
    const { newShortCode, SHORT_CODE_RE } = await import("@/lib/ids");
    const codes = new Set(Array.from({ length: 2000 }, () => newShortCode(8)));
    expect(codes.size).toBe(2000);
    for (const c of codes) expect(SHORT_CODE_RE.test(c) && c.length === 8).toBe(true);
  });
});

describe("printed card QR", () => {
  it("decodes to the card's short link at print and phone sizes", async () => {
    const { Resvg } = await import("@resvg/resvg-js");
    const { renderSvg } = await import("@/lib/qr/render");
    const { decodePixels } = await import("@/lib/qr/scan");
    const { cardLink } = await import("./meta");
    const link = cardLink({ type: "master", shortCode: "Ab12Cd34" });
    const svg = renderSvg(link, { ecc: "M" });
    for (const px of [240, 600, 1200]) {
      const img = new Resvg(svg, { fitTo: { mode: "width", value: px } }).render();
      expect(decodePixels(new Uint8ClampedArray(img.pixels), img.width, img.height)).toBe(link);
    }
  });
});

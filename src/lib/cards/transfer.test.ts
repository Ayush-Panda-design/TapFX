import { describe, expect, it } from "vitest";
import { activationCodeMatches, formatActivationCode, newActivationCode, normaliseActivationCode } from "./activation";
import { parseSerialList } from "./serial";
import { safeNext } from "@/lib/safe-next";

describe("serial numbers for a transfer", () => {
  it("reads single serials, lists and ranges", () => {
    expect(parseSerialList("TFX-M-000101")).toEqual({ ok: true, picks: [{ type: "master", from: 101, to: 101 }] });
    expect(parseSerialList("TFX-M-000101 to TFX-M-000150")).toEqual({ ok: true, picks: [{ type: "master", from: 101, to: 150 }] });
    expect(parseSerialList("tfx m 101 - tfx m 150")).toEqual({ ok: true, picks: [{ type: "master", from: 101, to: 150 }] });
    expect(parseSerialList("TFX-M-000101-TFX-M-000150")).toEqual({ ok: true, picks: [{ type: "master", from: 101, to: 150 }] });
    expect(parseSerialList("TFX-C-000003, TFX-G-000054–TFX-G-000056\nTFX-V-7")).toEqual({
      ok: true,
      picks: [
        { type: "common", from: 3, to: 3 },
        { type: "magic", from: 54, to: 56 },
        { type: "vehicle", from: 7, to: 7 },
      ],
    });
  });

  it("refuses what it cannot read for sure", () => {
    for (const bad of ["", "101", "101 to 150", "TFX-M-000150 to TFX-M-000101", "TFX-M-000101 to TFX-C-000150", "TFX-X-000001", "TFX-M-1 to TFX-M-999999"]) {
      expect(parseSerialList(bad).ok, bad).toBe(false);
    }
  });
});

describe("activation codes", () => {
  it("are 8 characters without look-alikes, and match however they are typed", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 2000; i++) {
      const code = newActivationCode();
      expect(code).toMatch(/^[2-9A-HJKMNP-Z]{8}$/);
      seen.add(code);
    }
    expect(seen.size).toBe(2000);
    const code = "K7QM4XRT";
    expect(formatActivationCode(code)).toBe("K7QM-4XRT");
    expect(normaliseActivationCode(" k7qm-4xrt ")).toBe(code);
    expect(activationCodeMatches(code, "k7qm 4xrt")).toBe(true);
    expect(activationCodeMatches(code, "K7QM-4XRA")).toBe(false);
    expect(activationCodeMatches(code, "K7QM")).toBe(false);
    expect(activationCodeMatches(null, "K7QM4XRT")).toBe(false);
  });
});

describe("after logging in", () => {
  it("returns to a card's activation page or My Cards, and nowhere else", () => {
    expect(safeNext("/activate/Ab12Cd34")).toBe("/activate/Ab12Cd34");
    expect(safeNext("/my-cards")).toBe("/my-cards");
    expect(safeNext("/activate/../admin")).toBeNull();
    expect(safeNext("/activate//evil.example")).toBeNull();
    expect(safeNext("https://evil.example/activate/Ab12Cd34")).toBeNull();
  });
});

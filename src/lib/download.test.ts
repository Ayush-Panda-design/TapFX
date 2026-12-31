import { describe, expect, it } from "vitest";
import { pdfDownload } from "./download";

const LIMIT = 4.5 * 1024 * 1024; // Vercel's limit for a reply that is not streamed

describe("pdfDownload", () => {
  it("sends a file over Vercel's limit in small pieces, complete and in order", async () => {
    const pdf = Uint8Array.from({ length: 6_000_001 }, (_, i) => i % 251);
    const res = pdfDownload(pdf, "TFX-C-000001-to-000500.pdf");
    const pieces: Uint8Array[] = [];
    const reader = res.body!.getReader();
    for (let r = await reader.read(); !r.done; r = await reader.read()) pieces.push(r.value);
    expect(pdf.length).toBeGreaterThan(LIMIT);
    expect(Math.max(...pieces.map((p) => p.length))).toBeLessThanOrEqual(256 * 1024);
    expect(Buffer.concat(pieces).equals(Buffer.from(pdf))).toBe(true);
  });

  it("downloads under its name and is never cached", async () => {
    const res = pdfDownload(new Uint8Array([1, 2, 3]), "a.pdf");
    expect(res.headers.get("content-type")).toBe("application/pdf");
    expect(res.headers.get("content-disposition")).toBe('attachment; filename="a.pdf"');
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]));
  });
});

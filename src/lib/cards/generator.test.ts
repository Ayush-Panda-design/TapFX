import { beforeAll, describe, expect, it, vi } from "vitest";

beforeAll(() => {
  vi.stubEnv("DATABASE_URL", "postgres://test:test@localhost:5432/test");
  vi.stubEnv("APP_URL", "https://tapfx.in");
  vi.stubEnv("IP_HASH_SALT", "test-salt-test-salt-test-salt-1234");
});

const design = (template: string, qr: Partial<{ shape: "square" | "rounded" | "dots"; color: string; logo: "none" | "tapfx" | "custom" }> = {}) => ({
  template,
  qr: { shape: "square" as const, color: "#000000", logo: "none" as const, ...qr },
  magic: { name: "Sunrise Cafe", colour1: "#ffb703", colour2: "#023047" },
});

describe("card templates", () => {
  it("the QR and serial number sit in the safe zone, clear of the cut", async () => {
    const { CARD_TEMPLATES } = await import("./templates");
    const { cardLayout, fitText } = await import("./layout");
    const SAFE = 2.5; // mm inside the cut line: cutting can drift by about 1 mm
    for (const t of CARD_TEMPLATES) {
      const l = cardLayout(t, { link: "https://tapfx.in/c/Ab12Cd34", serial: "TFX-M-000101", design: design(t.id), logo: null, tapfxLogo: null });
      const { x: tx, y: ty, w: tw, h: th } = l.trim;
      const inside = (x: number, y: number, w: number, h: number, safe: number) =>
        x >= tx + safe && y >= ty + safe && x + w <= tx + tw - safe && y + h <= ty + th - safe;
      const b = l.qrBox;
      expect(inside(b.x, b.y, b.w, b.h, 0), `${t.id} white box`).toBe(true);
      const qr = l.items.find((i) => i.t === "qr");
      const serial = l.items.find((i) => i.t === "text" && i.text === "TFX-M-000101");
      if (qr?.t !== "qr" || serial?.t !== "text") throw new Error("missing QR or serial");
      expect(inside(qr.x, qr.y, qr.size, qr.size, SAFE), `${t.id} QR`).toBe(true);
      // The edition artwork has small QR areas (about 1 cm); they decode in the scan check below, and the admin
      // pages ask for a scan test of a printed proof under SMALL_QR_MM.
      expect(qr.size, `${t.id} QR size`).toBeGreaterThanOrEqual(9.5);
      const sw = serial.text.length * 0.6 * serial.size;
      expect(inside(serial.x - sw / 2, serial.y - serial.size, sw, serial.size, SAFE), `${t.id} serial`).toBe(true);
      expect(serial.y, `${t.id} serial inside white box`).toBeLessThanOrEqual(b.y + b.h);
      expect(fitText("x", 3, 10)).toBe(3);
    }
  });

  it("each generator type has at least one design", async () => {
    const { GENERATOR_TYPES, templatesFor } = await import("./templates");
    for (const type of GENERATOR_TYPES) expect(templatesFor(type).length, type).toBeGreaterThan(0);
  });
});

describe("QR design check", () => {
  it("refuses colours too light to scan", async () => {
    const { qrColourOk, QR_COLOURS } = await import("./qr-style");
    for (const c of QR_COLOURS) expect(qrColourOk(c.value), c.label).toBe(true);
    for (const light of ["#ffff00", "#cccccc", "#9ec5ff", "#ffffff"]) expect(qrColourOk(light), light).toBe(false);
    expect(qrColourOk("red")).toBe(false);
  });

  it("every offered QR shape and colour decodes, with and without a centre logo", async () => {
    const { qrScans } = await import("./pdf");
    const { tapfxLogoDataUri } = await import("./assets");
    const logo = await tapfxLogoDataUri();
    for (const shape of ["square", "rounded", "dots"] as const)
      for (const color of ["#000000", "#0b1f5c", "#0047ff"])
        for (const withLogo of [false, true]) {
          const ok = await qrScans("https://tapfx.in/c/Ab12Cd34", { shape, color, logo: withLogo ? "tapfx" : "none" }, withLogo ? logo : null);
          expect(ok, `${shape} ${color} logo=${withLogo}`).toBe(true);
        }
  }, 60_000);
});

describe("printed card scan check", () => {
  it("the QR reads on every template, in every offered shape", async () => {
    const { CARD_TEMPLATES } = await import("./templates");
    const { cardLayout } = await import("./layout");
    const { cardScans } = await import("./pdf");
    const { tapfxLogoDataUri } = await import("./assets");
    const tapfx = await tapfxLogoDataUri();
    for (const t of CARD_TEMPLATES)
      for (const shape of ["square", "rounded", "dots"] as const) {
        const link = `https://tapfx.in/${t.type === "vehicle" ? "v" : "c"}/Ab12Cd34`;
        const l = cardLayout(t, { link, serial: "TFX-M-000101", design: design(t.id, { shape, color: "#0b1f5c", logo: shape === "dots" ? "tapfx" : "none" }), logo: tapfx, tapfxLogo: tapfx });
        expect(await cardScans(l, link), `${t.id} ${shape}`).toBe(true);
      }
  }, 120_000);
});

describe("print PDF", () => {
  it("one page per card at card size plus bleed, with trim and bleed boxes", async () => {
    const { PDFDocument } = await import("pdf-lib");
    const { buildPrintPdf } = await import("./pdf");
    const { templateById } = await import("./templates");
    const cards = Array.from({ length: 3 }, (_, i) => ({ serial: `TFX-M-00010${i}`, link: `https://tapfx.in/c/Ab12Cd3${i}` }));
    const r = await buildPrintPdf(templateById("master-classic-blue")!, cards, { design: design("master-classic-blue", { shape: "rounded" }), logo: null, tapfxLogo: null }, "test");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const doc = await PDFDocument.load(r.pdf);
    expect(doc.getPageCount()).toBe(3);
    const p = doc.getPage(0);
    const mm = (pt: number) => Math.round((pt * 25.4) / 72 * 10) / 10;
    expect([mm(p.getWidth()), mm(p.getHeight())]).toEqual([60, 91.6]);
    const t = p.getTrimBox();
    expect([mm(t.x), mm(t.y), mm(t.width), mm(t.height)]).toEqual([3, 3, 54, 85.6]);
  }, 60_000);

  it("draws the Magic design from the customer's details, escaping text in the preview", async () => {
    const { cardLayout } = await import("./layout");
    const { layoutToSvg } = await import("./preview");
    const { templateById } = await import("./templates");
    const d = design("magic-custom");
    d.magic.name = `<script>alert("x")</script>`;
    const svg = layoutToSvg(cardLayout(templateById("magic-custom")!, { link: "https://tapfx.in/c/Ab12Cd34", serial: "TFX-G-000001", design: d, logo: null, tapfxLogo: null }));
    expect(svg).not.toContain("<script>");
    expect(svg).toContain("&lt;script&gt;");
    expect(svg).toContain('fill="#ffb703"');
  });
});

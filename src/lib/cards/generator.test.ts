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
      // The purple menu card keeps its white panel for the code alone: the serial is printed under it.
      if (t.id === "menu-purple") expect(serial.y - serial.size, `${t.id} serial below the code`).toBeGreaterThan(l.qrBox.y + l.qrBox.h);
      else expect(serial.y, `${t.id} serial inside white box`).toBeLessThanOrEqual(b.y + b.h);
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

describe("a customer's own logo", () => {
  it("always fits the centre of the QR, even a picture that makes a large PNG", async () => {
    const { randomBytes } = await import("node:crypto");
    const sharp = (await import("sharp")).default;
    const { normaliseLogo } = await import("./assets");
    const { MAX_LOGO_BYTES } = await import("@/lib/qr/style");
    const { CARD_TEMPLATES } = await import("./templates");
    const { cardLayout } = await import("./layout");
    const { cardScans } = await import("./pdf");
    for (const [width, height] of [[900, 900], [1200, 400]]) {
      // Random dots: no PNG is larger for its number of pixels.
      const png = await sharp(randomBytes(width * height * 3), { raw: { width, height, channels: 3 } }).png().toBuffer();
      const logo = await normaliseLogo(`data:image/png;base64,${png.toString("base64")}`);
      expect(logo).toBeTruthy();
      const size = await sharp(Buffer.from(logo!.split(",")[1], "base64")).metadata();
      expect(Buffer.from(logo!.split(",")[1], "base64").length).toBeLessThanOrEqual(MAX_LOGO_BYTES);
      expect(size.width! / size.height!).toBeCloseTo(width / height, 1);
      for (const t of CARD_TEMPLATES) {
        const link = `https://tapfx.in/${t.type === "vehicle" ? "v" : "c"}/Ab12Cd34`;
        const l = cardLayout(t, { link, serial: "TFX-M-000101", design: design(t.id, { shape: "dots", logo: "custom" }), logo, tapfxLogo: null });
        expect(await cardScans(l, link), `${t.id} ${width}x${height}`).toBe(true);
      }
    }
  }, 120_000);

  it("keeps a simple logo at its full 600 pixels", async () => {
    const sharp = (await import("sharp")).default;
    const { normaliseLogo } = await import("./assets");
    const png = await sharp({ create: { width: 1500, height: 750, channels: 4, background: "#0047ff" } }).png().toBuffer();
    const logo = await normaliseLogo(`data:image/png;base64,${png.toString("base64")}`);
    expect((await sharp(Buffer.from(logo!.split(",")[1], "base64")).metadata()).width).toBe(600);
  });
});

describe("scan check on a server without fonts", () => {
  it("draws no text, and still covers the place of every letter", async () => {
    const { CARD_TEMPLATES } = await import("./templates");
    const { cardLayout } = await import("./layout");
    const { cardCheckSvg } = await import("./pdf");
    for (const t of CARD_TEMPLATES) {
      const make = (serial: string) => cardLayout(t, { link: "https://tapfx.in/c/Ab12Cd34", serial, design: design(t.id), logo: null, tapfxLogo: null });
      const svg = await cardCheckSvg(make("TFX-M-000101"));
      expect(svg, t.id).not.toContain("<text");
      const blocks = (s: string) => s.split("<rect").length;
      expect(blocks(svg) - blocks(await cardCheckSvg(make(""))), `${t.id} serial number`).toBe("TFX-M-000101".length);
    }
  }, 60_000);
});

describe("scan check false alarms", () => {
  // Good codes that ZXing misses when the picture is perfectly level; one of them used to block a whole batch.
  const MISSED = ["https://tap-fx.vercel.app/c/PI4Q4UhK", "https://tap-fx.vercel.app/c/TYYmTNyI", "https://tap-fx.vercel.app/c/j8Xpm495", "https://tapfx.in/c/UjV0PPyJ", "https://tapfx.in/c/fcfZthxQ"];

  it("passes good square codes", async () => {
    const { qrScans, cardScans } = await import("./pdf");
    const { cardLayout } = await import("./layout");
    const { templateById } = await import("./templates");
    for (const link of MISSED) expect(await qrScans(link, { shape: "square", color: "#000000", logo: "none" }, null), link).toBe(true);
    const link = "https://tap-fx.vercel.app/c/n45Au0rG";
    const l = cardLayout(templateById("edition-night-guardian")!, { link, serial: "TFX-M-000004", design: design("edition-night-guardian"), logo: null, tapfxLogo: null });
    expect(await cardScans(l, link)).toBe(true);
  }, 60_000);

  it("still refuses a code that is covered, too pale or a different link", async () => {
    const { cardScans } = await import("./pdf");
    const { cardLayout } = await import("./layout");
    const { CARD_TEMPLATES } = await import("./templates");
    const link = "https://tapfx.in/c/Ab12Cd34";
    for (const t of CARD_TEMPLATES) {
      const make = (color = "#000000") => cardLayout(t, { link, serial: "TFX-M-000101", design: design(t.id, { color }), logo: null, tapfxLogo: null });
      const covered = make();
      const qr = covered.items.find((i) => i.t === "qr");
      if (qr?.t !== "qr") throw new Error("missing QR");
      covered.items.push({ t: "rect", x: qr.x + qr.size * 0.25, y: qr.y + qr.size * 0.25, w: qr.size * 0.5, h: qr.size * 0.5, r: 0, fill: "#ffffff" });
      expect(await cardScans(covered, link), `${t.id} covered`).toBe(false);
      expect(await cardScans(make("#fafafa"), link), `${t.id} pale`).toBe(false);
      expect(await cardScans(make(), "https://tapfx.in/c/Ab12Cd35"), `${t.id} other link`).toBe(false);
    }
  }, 120_000);
});

describe("letters the print file has", () => {
  it("knows exactly which letters the PDF fonts can draw", async () => {
    const { PDFDocument, StandardFonts } = await import("pdf-lib");
    const { printable } = await import("./print-text");
    const doc = await PDFDocument.create();
    const fonts = [await doc.embedFont(StandardFonts.HelveticaBold), await doc.embedFont(StandardFonts.Helvetica)];
    const wrong: string[] = [];
    for (let c = 0x20; c < 0x2200; c++) {
      if (c >= 0x7f && c < 0xa0) continue; // control characters
      const ch = String.fromCodePoint(c);
      const draws = fonts.every((f) => { try { f.encodeText(ch); return true; } catch { return false; } });
      if (draws !== printable(ch)) wrong.push(`U+${c.toString(16)}`);
    }
    expect(wrong).toEqual([]);
    expect(printable("Café Zürich – “Sunrise” & Sons")).toBe(true);
    for (const s of ["शर्मा ढाबा", "ଓଡ଼ିଆ", "Sunrise ☕", "₹99"]) expect(printable(s), s).toBe(false);
  });

  it("makes no print file with a name it cannot draw, and says why", async () => {
    const { buildPrintPdf } = await import("./pdf");
    const { templateById } = await import("./templates");
    const cards = [{ serial: "TFX-M-000101", link: "https://tapfx.in/c/Ab12Cd34" }];
    const r = await buildPrintPdf(templateById("menu-purple")!, cards, { design: { ...design("menu-purple"), details: { name: "शर्मा ढाबा" } }, logo: null, tapfxLogo: null }, "test");
    expect(r).toEqual({ ok: false, error: expect.stringContaining("शर्मा ढाबा") });
  }, 30_000);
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

  it("business cards print the TapFX front, then the details side, for every copy", async () => {
    const { PDFDocument } = await import("pdf-lib");
    const { buildPrintPdf } = await import("./pdf");
    const { templateById } = await import("./templates");
    const tpl = templateById("business-classic")!;
    const details = { name: "Asha Rao", title: "Owner", phone: "+91 98765 43210", email: "asha@example.com", web: "example.com" };
    const copies = Array.from({ length: 2 }, () => ({ serial: "TFX-B-000007", link: "https://tapfx.in/c/Ab12Cd34" }));
    const r = await buildPrintPdf(tpl, copies, { design: { ...design(tpl.id), details }, logo: null, tapfxLogo: null }, "test");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const doc = await PDFDocument.load(r.pdf);
    expect(doc.getPageCount()).toBe(4);
    const mm = (pt: number) => Math.round(((pt * 25.4) / 72) * 10) / 10;
    expect([mm(doc.getPage(1).getWidth()), mm(doc.getPage(1).getHeight())]).toEqual([91.6, 60]);
  }, 60_000);

  it("prints the menu and business details as text, escaped in the preview", async () => {
    const { cardLayout } = await import("./layout");
    const { layoutToSvg } = await import("./preview");
    const { templateById } = await import("./templates");
    const evil = `<img src=x onerror="alert(1)">`;
    for (const id of ["menu-purple", "menu-table", "business-classic"]) {
      const l = cardLayout(templateById(id)!, { link: "https://tapfx.in/c/Ab12Cd34", serial: "TFX-D-000001", design: { ...design(id), details: { name: evil, title: evil, phone: evil } }, logo: null, tapfxLogo: null });
      const svg = layoutToSvg(l);
      expect(svg, id).not.toContain("<img");
      // The purple card puts a long name on two lines.
      expect(l.items.flatMap((i) => (i.t === "text" ? [i.text] : [])).join(" "), id).toContain(evil);
    }
  });

  it("prints the purple menu card with the code 3 to 4 cm wide, 4 squares of white and the table number", async () => {
    const { cardLayout } = await import("./layout");
    const { templatesFor } = await import("./templates");
    const tpl = templatesFor("menu")[0];
    expect(tpl.id).toBe("menu-purple");
    for (const link of ["https://tapfx.in/c/Ab12Cd34", "https://tap-fx.vercel.app/c/Ab12Cd34"]) {
      const l = cardLayout(tpl, { link, serial: "TFX-D-000001", table: "Table 07", design: { ...design(tpl.id), details: { name: "Sample Cafe" } }, logo: null, tapfxLogo: null });
      const qr = l.items.find((i) => i.t === "qr")!;
      if (qr.t !== "qr") throw new Error("no code");
      const square = qr.size / qr.parts.total;
      const code = qr.size - 2 * square;
      expect(code).toBeGreaterThanOrEqual(30);
      expect(code).toBeLessThanOrEqual(40);
      expect((l.qrBox.w - code) / 2 / square).toBeGreaterThanOrEqual(3.99);
      const texts = l.items.flatMap((i) => (i.t === "text" ? [i.text] : []));
      expect(texts).toEqual(expect.arrayContaining(["Sample Cafe", "Menu Card", "Order now", "Table 07", "Powered by TapFX · www.tapfx.in"]));
      // Everything stays 3 mm inside the cut line.
      for (const i of l.items) if (i.t === "text") expect(i.y).toBeLessThanOrEqual(l.trim.y + l.trim.h - 3);
    }
  });

  it("numbers each copy of a menu card", async () => {
    const { PDFDocument } = await import("pdf-lib");
    const { buildPrintPdf } = await import("./pdf");
    const { templateById } = await import("./templates");
    const copies = [1, 2].map((n) => ({ serial: "TFX-D-000001", link: "https://tapfx.in/c/Ab12Cd34", table: `Table 0${n}` }));
    const r = await buildPrintPdf(templateById("menu-purple")!, copies, { design: { ...design("menu-purple"), details: { name: "Sample Cafe" } }, logo: null, tapfxLogo: null }, "test");
    expect(r.ok).toBe(true);
    if (r.ok) expect((await PDFDocument.load(r.pdf)).getPageCount()).toBe(2);
  }, 60_000);

  it("reads the printed details from checkout and from the card's page", async () => {
    const { detailsFromOrder, detailsFromPage, orderDefaultsFromPage } = await import("./digital-print");
    const { businessDoc } = await import("@/lib/pages/simple");
    expect(detailsFromOrder({ name: "  Asha   Rao ", jobTitle: "Owner", phone: "+91 98765 43210", website: "https://www.example.com/" })).toEqual({
      name: "Asha Rao",
      title: "Owner",
      phone: "+91 98765 43210",
      email: "",
      web: "www.example.com",
    });
    let n = 0;
    const doc = businessDoc(null, { photo: null, name: "Asha Rao", business: "Asha's Cafe", about: "", phone: "+919876543210", email: "asha@example.com", whatsapp: true }, () => `link-${++n}-abc`);
    expect(detailsFromPage(doc)).toMatchObject({ name: "Asha Rao", title: "Asha's Cafe", phone: "+919876543210", email: "asha@example.com" });
    expect(orderDefaultsFromPage("business", doc)).toEqual({ name: "Asha Rao", phone: "+919876543210", cardEmail: "asha@example.com", website: "" });
  });
});

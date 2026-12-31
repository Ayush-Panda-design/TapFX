/** Server only: builds print PDFs with pdf-lib and sharp. */
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage, type PDFPage } from "pdf-lib";
import sharp, { type Sharp } from "sharp";
import type { BatchDesign } from "@/db/schema";
import { renderSvg } from "@/lib/qr/render";
import { decodePixels } from "@/lib/qr/scan";
import { artworkDataUri, dataUriBytes, printArtwork } from "./assets";
import { BOLD_WIDTH, cardLayout, type CardContent, type CardLayout, type Item, tapfxFrontLayout } from "./layout";
import { layoutToSvg } from "./preview";
import { printable } from "./print-text";
import { qrStyleFor } from "./qr-style";
import { BLEED_MM } from "./templates";
import type { CardTemplate } from "./templates";

const PT = 72 / 25.4; // points per mm
const color = (hex: string) => rgb(parseInt(hex.slice(1, 3), 16) / 255, parseInt(hex.slice(3, 5), 16) / 255, parseInt(hex.slice(5, 7), 16) / 255);

function roundRectPath(x: number, y: number, w: number, h: number, r: number): string {
  r = Math.min(r, w / 2, h / 2);
  if (r <= 0) return `M${x} ${y}h${w}v${h}h${-w}Z`;
  return `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}Z`;
}

/** How the code is held to the camera, straight first: size (1 = the usual one) and tilt in degrees. */
const VIEWS = [
  { size: 1, tilt: 0 },
  { size: 1, tilt: 15 },
  { size: 1, tilt: 30 },
  { size: 1.5, tilt: 15 },
] as const;

/**
 * True when the drawing reads back exactly in one of the views. One straight attempt is not enough: ZXing misses about
 * 1 in 25 good square codes when the picture is perfectly level, and reads them once tilted, as a hand-held phone
 * always is. A code that reads in no view is really bad.
 */
async function readsInSomeView(link: string, draw: (size: number) => Promise<Sharp>): Promise<boolean> {
  for (const { size, tilt } of VIEWS) {
    let img = await draw(size);
    // A separate step, because sharp rotates before it crops.
    if (tilt) img = sharp(await img.png().toBuffer()).rotate(tilt, { background: "#ffffff" });
    const { data, info } = await img.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    if (decodePixels(new Uint8Array(data.buffer, data.byteOffset, data.length), info.width, info.height) === link) return true;
  }
  return false;
}

/**
 * Scan check for print (guide page 24: "test that every QR scans"): renders the same code at phone-camera
 * resolution and decodes it with ZXing. Returns false if it does not read back exactly.
 */
export async function qrScans(link: string, design: BatchDesign["qr"], logo: string | null): Promise<boolean> {
  const svg = Buffer.from(renderSvg(link, { ...qrStyleFor(design, logo), margin: 4 }));
  return readsInSomeView(link, async (size) => sharp(svg, { density: 72 * 6 * size }).flatten({ background: "#ffffff" }));
}

/** Every letter as a solid block of about its printed size (capitals are 0.72 of the font size high). */
function lettersAsBlocks(items: Item[]): Item[] {
  return items.flatMap((it): Item[] => {
    if (it.t !== "text") return [it];
    const letters = [...it.text];
    const step = it.size * BOLD_WIDTH;
    const h = it.size * 0.72;
    const left = it.x - (it.align === "start" ? 0 : it.align === "end" ? 1 : 0.5) * letters.length * step;
    return letters.flatMap((ch, i): Item[] => (ch === " " ? [] : [{ t: "rect", x: left + i * step, y: it.y - h, w: step * 0.8, h, r: 0, fill: it.fill }]));
  });
}

/**
 * The drawing the card check looks at. It must not contain text: a picture made on the server can only use the fonts
 * installed there, and Vercel has none. It drew the serial number as huge empty boxes across the QR, so no card
 * passed the check on the live site.
 */
export async function cardCheckSvg(l: CardLayout): Promise<string> {
  const hrefs = new Map<string, string>();
  for (const it of l.items) if (it.t === "art") hrefs.set(it.src, await artworkDataUri(it.src));
  return layoutToSvg({ ...l, items: lettersAsBlocks(l.items) }, { showTrim: false, artHref: (src) => hrefs.get(src) ?? src });
}

/**
 * The same check on the whole printed card: the card is rasterised at 10 px per mm (about 250 dpi) and only the
 * area around the QR is read, as a phone would. Catches artwork or frames that crowd the code.
 */
export async function cardScans(l: CardLayout, link: string): Promise<boolean> {
  const svg = Buffer.from(await cardCheckSvg(l));
  const b = l.qrBox;
  const m = 2;
  return readsInSomeView(link, async (size) => {
    const px = 10 * size;
    const left = Math.max(0, Math.floor((b.x - m) * px));
    const top = Math.max(0, Math.floor((b.y - m) * px));
    const img = sharp(svg, { density: 72 * px }).flatten({ background: "#ffffff" });
    const { width = 0, height = 0 } = await img.clone().metadata();
    return img.extract({ left, top, width: Math.min(width - left, Math.ceil((b.w + 2 * m) * px)), height: Math.min(height - top, Math.ceil((b.h + 2 * m) * px)) });
  });
}

type Images = Map<string, PDFImage>;

async function drawCard(doc: PDFDocument, l: CardLayout, fonts: { bold: PDFFont; regular: PDFFont }, images: Images) {
  const page: PDFPage = doc.addPage([l.w * PT, l.h * PT]);
  const H = l.h;
  // Printers cut on the TrimBox; artwork runs on to the BleedBox (3 mm each side).
  page.setBleedBox(0, 0, l.w * PT, l.h * PT);
  page.setTrimBox(l.trim.x * PT, l.trim.y * PT, l.trim.w * PT, l.trim.h * PT);

  const img = async (key: string, load: () => Promise<PDFImage>) => {
    let i = images.get(key);
    if (!i) images.set(key, (i = await load()));
    return i;
  };
  const contain = (iw: number, ih: number, x: number, y: number, w: number, h: number) => {
    const s = Math.min(w / iw, h / ih);
    return { x: x + (w - iw * s) / 2, y: y + (h - ih * s) / 2, w: iw * s, h: ih * s };
  };

  for (const it of l.items) {
    if (it.t === "art") {
      const art = await printArtwork(it.src, it.crop, BLEED_MM, it.w);
      const image = await img(`art:${it.src}`, () => doc.embedJpg(art.bytes));
      // Pixels per mm, across and down; the extended edges land exactly on the bleed.
      const kx = art.width / it.w;
      const ky = art.height / it.h;
      const x = it.x - art.ext / kx;
      const y = it.y - art.ext / ky;
      const w = (art.width + 2 * art.ext) / kx;
      const h = (art.height + 2 * art.ext) / ky;
      page.drawImage(image, { x: x * PT, y: (H - y - h) * PT, width: w * PT, height: h * PT });
    } else if (it.t === "rect") {
      page.drawSvgPath(roundRectPath(0, 0, it.w * PT, it.h * PT, it.r * PT), { x: it.x * PT, y: (H - it.y) * PT, color: color(it.fill) });
    } else if (it.t === "logo") {
      const image = await img(it.href, () => doc.embedPng(dataUriBytes(it.href)));
      const r = contain(image.width, image.height, it.x, it.y, it.w, it.h);
      page.drawImage(image, { x: r.x * PT, y: (H - r.y - r.h) * PT, width: r.w * PT, height: r.h * PT });
    } else if (it.t === "text") {
      const font = it.bold ? fonts.bold : fonts.regular;
      const size = it.size * PT;
      const width = font.widthOfTextAtSize(it.text, size);
      const x = it.x * PT - (it.align === "start" ? 0 : it.align === "end" ? width : width / 2);
      page.drawText(it.text, { x, y: (H - it.y) * PT, size, font, color: color(it.fill) });
    } else {
      // The QR, as vectors: sharp at any print size.
      const q = it.parts;
      const scale = (it.size * PT) / q.total;
      const at = { x: it.x * PT, y: (H - it.y) * PT, scale };
      page.drawSvgPath(`M0 0h${q.total}v${q.total}h-${q.total}Z`, { ...at, color: color(q.bg) });
      if (q.dots) page.drawSvgPath(q.dots, { ...at, color: color(q.fg) });
      for (const fr of q.frames) {
        page.drawSvgPath(fr.outer, { ...at, color: color(q.eyeColor) });
        page.drawSvgPath(fr.inner, { ...at, color: color(q.bg) });
      }
      page.drawSvgPath(q.balls, { ...at, color: color(q.eyeColor) });
      if (q.logo) {
        const lg = q.logo;
        page.drawSvgPath(roundRectPath(lg.x - 0.6, lg.y - 0.6, lg.side + 1.2, lg.side + 1.2, 1), { ...at, color: color(q.bg) });
        const image = await img(lg.href, () => doc.embedPng(dataUriBytes(lg.href)));
        const r = contain(image.width, image.height, lg.x, lg.y, lg.side, lg.side);
        page.drawImage(image, { x: at.x + r.x * scale, y: at.y - (r.y + r.h) * scale, width: r.w * scale, height: r.h * scale });
      }
    }
  }
}

export type PrintCard = { serial: string; link: string; table?: string };

/**
 * One print-ready PDF for a batch: one page per card at finished size plus 3 mm bleed, the QR in vectors and the
 * serial number under it. Every QR is decoded before the file is made; a failure, or a name the print font cannot
 * draw, stops the download with the reason in `error`.
 */
export async function buildPrintPdf(
  tpl: CardTemplate,
  cards: PrintCard[],
  content: Omit<CardContent, "link" | "serial">,
  title: string,
): Promise<{ ok: true; pdf: Uint8Array } | { ok: false; error: string }> {
  const first = cards[0] && cardLayout(tpl, { ...content, ...cards[0] });
  const bad = first?.items.find((it) => it.t === "text" && !printable(it.text));
  if (bad?.t === "text") return { ok: false, error: `No print file was made: "${bad.text}" is not in English letters, and the print file has no other letters. Print it from a logo picture with that name instead.` };
  const noScan = (serial: string) => ({ ok: false as const, error: `No print file was made: the QR of ${serial} did not scan in the check. Generate the cards again with a darker colour, no centre logo or another QR shape.` });

  const qrLogo = content.design.qr.logo === "tapfx" ? content.tapfxLogo : content.design.qr.logo === "custom" ? content.logo : null;
  for (const c of cards) if (!(await qrScans(c.link, content.design.qr, qrLogo))) return noScan(c.serial);
  // And the first card as printed, artwork and all (the design is the same on every card).
  if (first && !(await cardScans(first, cards[0].link))) return noScan(cards[0].serial);

  const doc = await PDFDocument.create();
  doc.setTitle(title);
  doc.setCreator("TapFX card generator");
  doc.setProducer("TapFX");
  const fonts = { bold: await doc.embedFont(StandardFonts.HelveticaBold), regular: await doc.embedFont(StandardFonts.Helvetica) };
  const images: Images = new Map();
  // Two-sided cards: the TapFX front, then the card's own side, for each card (the order a duplex printer wants).
  const front = tpl.tapfxFront ? tapfxFrontLayout(tpl, content) : null;
  for (const c of cards) {
    if (front) await drawCard(doc, front, fonts, images);
    await drawCard(doc, cardLayout(tpl, { ...content, link: c.link, serial: c.serial, table: c.table }), fonts, images);
  }
  return { ok: true, pdf: await doc.save() };
}

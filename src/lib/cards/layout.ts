import type { BatchDesign } from "@/db/schema";
import { BRAND } from "@/lib/brand";
import { qrParts, type QrParts } from "@/lib/qr/render";
import { qrStyleFor, textOn } from "./qr-style";
import { BLEED_MM, type CardTemplate } from "./templates";

/**
 * One printed card, laid out in millimetres from the top-left corner of the page (bleed included). The live preview
 * (preview.ts) and the print PDF (pdf.ts) both draw this, so what the admin sees is what gets printed.
 */
export type Item =
  /** Template artwork: fills the cut line (x, y, w, h); `crop` is the part of the source image shown, in its pixels. */
  | { t: "art"; src: string; x: number; y: number; w: number; h: number; iw: number; ih: number; crop: { left: number; top: number; width: number; height: number } }
  | { t: "rect"; x: number; y: number; w: number; h: number; r: number; fill: string }
  | { t: "logo"; href: string; x: number; y: number; w: number; h: number }
  | { t: "qr"; x: number; y: number; size: number; parts: QrParts }
  | { t: "text"; x: number; y: number; size: number; text: string; fill: string; bold: boolean };

export type CardLayout = { w: number; h: number; trim: { x: number; y: number; w: number; h: number }; items: Item[]; qrBox: { x: number; y: number; w: number; h: number }; qrSize: number };

/** Below this (mm), a printed proof should be test-scanned before a big print run. */
export const SMALL_QR_MM = 12;

export type CardContent = {
  link: string;
  serial: string;
  design: BatchDesign;
  /** data: URI used for the QR centre ("custom") and the Magic design. */
  logo: string | null;
  /** data: URI of the TapFX icon, for "logo in centre". */
  tapfxLogo: string | null;
};

/** Average glyph width of Helvetica Bold, as a share of the font size; used to fit text in both renderers. */
const BOLD_WIDTH = 0.6;
/** Font size (mm) that fits `text` in `maxW`, starting from `size`. */
export const fitText = (text: string, size: number, maxW: number) => Math.min(size, maxW / Math.max(1, text.length * BOLD_WIDTH));

export function cardLayout(tpl: CardTemplate, c: CardContent): CardLayout {
  const w = tpl.trim.w + 2 * BLEED_MM;
  const h = tpl.trim.h + 2 * BLEED_MM;
  const trim = { x: BLEED_MM, y: BLEED_MM, w: tpl.trim.w, h: tpl.trim.h };
  const items: Item[] = [];
  let box: CardLayout["qrBox"];

  if (tpl.image) {
    // The artwork is the finished card: it fills the cut line (centred, cropped if its shape differs) and the
    // printers' bleed is made from its mirrored edges, so nothing important moves towards the cut.
    const { width: iw, height: ih, src } = tpl.image;
    const s = Math.max(trim.w / iw, trim.h / ih);
    const crop = { left: (iw - trim.w / s) / 2, top: (ih - trim.h / s) / 2, width: trim.w / s, height: trim.h / s };
    items.push({ t: "art", src, ...trim, iw, ih, crop });
    const [fx, fy, fw, fh] = tpl.qrBox;
    box = { x: trim.x + (fx * iw - crop.left) * s, y: trim.y + (fy * ih - crop.top) * s, w: fw * iw * s, h: fh * ih * s };
  } else {
    box = magicDesign(items, w, h, trim, c);
  }

  // QR and serial number inside the white area.
  const logo = c.design.qr.logo === "tapfx" ? c.tapfxLogo : c.design.qr.logo === "custom" ? c.logo : null;
  const parts = qrParts(c.link, qrStyleFor(c.design.qr, logo));
  const pad = Math.min(box.w, box.h) * 0.06;
  const serialSize = 1.6;
  const avail = box.h - 2 * pad - serialSize - 0.5;
  const size = Math.min(box.w - 2 * pad, avail);
  const qx = box.x + (box.w - size) / 2;
  const qy = box.y + pad + (avail - size) / 2;
  items.push({ t: "qr", x: qx, y: qy, size, parts });
  items.push({ t: "text", x: box.x + box.w / 2, y: qy + size + 0.4 + serialSize * 0.8, size: serialSize, text: c.serial, fill: "#222222", bold: true });
  return { w, h, trim, items, qrBox: box, qrSize: size };
}

/** Magic (custom) card: the customer's colours, their logo on a white panel, the QR panel and "Powered by TapFX". */
function magicDesign(items: Item[], w: number, h: number, trim: CardLayout["trim"], c: CardContent): CardLayout["qrBox"] {
  const m = c.design.magic ?? { name: "", colour1: "#0047ff", colour2: "#0b1f5c" };
  const cx = w / 2;
  items.push({ t: "rect", x: 0, y: 0, w, h, r: 0, fill: m.colour1 });
  items.push({ t: "rect", x: 0, y: trim.y + trim.h * 0.78, w, h: h - (trim.y + trim.h * 0.78), r: 0, fill: m.colour2 });
  const top = trim.y + 5;
  let y = top;
  if (c.logo) {
    items.push({ t: "rect", x: cx - 21, y, w: 42, h: 17, r: 3, fill: "#ffffff" });
    items.push({ t: "logo", href: c.logo, x: cx - 19, y: y + 2, w: 38, h: 13 });
    y += 17 + 4.5;
    if (m.name) items.push({ t: "text", x: cx, y, size: fitText(m.name, 3.4, trim.w - 8), text: m.name, fill: textOn(m.colour1), bold: true });
  } else if (m.name) {
    y += 10;
    items.push({ t: "text", x: cx, y, size: fitText(m.name, 5.5, trim.w - 8), text: m.name, fill: textOn(m.colour1), bold: true });
  }
  const panel = { x: cx - 16.5, y: trim.y + 30.5, w: 33, h: 36 };
  items.push({ t: "rect", ...panel, r: 3, fill: "#ffffff" });
  const below = textOn(m.colour2);
  items.push({ t: "text", x: cx, y: trim.y + 71.5, size: 2.3, text: "Scan or tap your phone", fill: below, bold: true });
  items.push({ t: "text", x: cx, y: trim.y + 77, size: 2, text: BRAND.poweredBy, fill: below, bold: true });
  items.push({ t: "text", x: cx, y: trim.y + 80.2, size: 1.8, text: BRAND.domain, fill: below, bold: false });
  return panel;
}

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
  /** `x` is the middle of the text, or its start with align "start" and its end with "end". */
  | { t: "text"; x: number; y: number; size: number; text: string; fill: string; bold: boolean; align?: "start" | "end" };

export type CardLayout = { w: number; h: number; trim: { x: number; y: number; w: number; h: number }; items: Item[]; qrBox: { x: number; y: number; w: number; h: number }; qrSize: number };

/** Below this (mm), a printed proof should be test-scanned before a big print run. */
export const SMALL_QR_MM = 12;

export type CardContent = {
  link: string;
  serial: string;
  /** Menu cards: what the table box says, e.g. "Table 07". Without it the box is left white to write in. */
  table?: string;
  design: BatchDesign;
  /** data: URI used for the QR centre ("custom") and the Magic design. */
  logo: string | null;
  /** data: URI of the TapFX icon, for "logo in centre". */
  tapfxLogo: string | null;
  /** data: URIs of the TapFX logo with its name, for the TapFX designs (menu and business cards). */
  wordmark?: { light: string; dark: string } | null;
};

/** Average glyph width of Helvetica Bold, as a share of the font size; used to fit text in both renderers. */
export const BOLD_WIDTH = 0.6;
/** Font size (mm) that fits `text` in `maxW`, starting from `size`. */
export const fitText = (text: string, size: number, maxW: number) => Math.min(size, maxW / Math.max(1, text.length * BOLD_WIDTH));

export function cardLayout(tpl: CardTemplate, c: CardContent): CardLayout {
  const w = tpl.trim.w + 2 * BLEED_MM;
  const h = tpl.trim.h + 2 * BLEED_MM;
  const trim = { x: BLEED_MM, y: BLEED_MM, w: tpl.trim.w, h: tpl.trim.h };
  const items: Item[] = [];
  let box: CardLayout["qrBox"];

  if (tpl.id === "menu-purple") {
    const d = purpleMenuDesign(items, w, h, trim, c);
    // Nothing but the code on its white panel, with the full margin of 4 squares (the drawing already has 1).
    const parts = qrParts(c.link, qrStyleFor(c.design.qr, null));
    const size = (d.w / (parts.total + 6)) * parts.total;
    items.push({ t: "qr", x: d.x + (d.w - size) / 2, y: d.y + (d.h - size) / 2, size, parts });
    return { w, h, trim, items, qrBox: d, qrSize: size };
  }

  if (tpl.image) {
    // The artwork is the finished card: it fills the cut line (centred, cropped if its shape differs) and the
    // printers' bleed is made from its mirrored edges, so nothing important moves towards the cut.
    const { width: iw, height: ih, src } = tpl.image;
    const s = Math.max(trim.w / iw, trim.h / ih);
    const crop = { left: (iw - trim.w / s) / 2, top: (ih - trim.h / s) / 2, width: trim.w / s, height: trim.h / s };
    items.push({ t: "art", src, ...trim, iw, ih, crop });
    const [fx, fy, fw, fh] = tpl.qrBox;
    box = { x: trim.x + (fx * iw - crop.left) * s, y: trim.y + (fy * ih - crop.top) * s, w: fw * iw * s, h: fh * ih * s };
  } else if (tpl.type === "menu") {
    box = menuDesign(items, w, h, trim, c);
  } else if (tpl.type === "business") {
    box = businessDesign(items, w, h, trim, c);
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

const BLUE = "#0047ff";
const NAVY = "#0b1f5c";
/** Size of the TapFX logo with its name (1200 x 330 pixels). */
const WORDMARK = 1200 / 330;

/** Corner marks around the QR, as in the TapFX designs. */
function corners(items: Item[], b: CardLayout["qrBox"], fill: string, len: number, th: number) {
  for (const [x, y, dx, dy] of [[b.x, b.y, 1, 1], [b.x + b.w, b.y, -1, 1], [b.x, b.y + b.h, 1, -1], [b.x + b.w, b.y + b.h, -1, -1]] as const) {
    items.push({ t: "rect", x: dx > 0 ? x : x - len, y: dy > 0 ? y : y - th, w: len, h: th, r: 0, fill });
    items.push({ t: "rect", x: dx > 0 ? x : x - th, y: dy > 0 ? y : y - len, w: th, h: len, r: 0, fill });
  }
}

/** The TapFX logo with its name, or the name in text where the logo file is not loaded (tests, sample previews). */
function wordmark(items: Item[], c: Pick<CardContent, "wordmark">, dark: boolean, cx: number, y: number, h: number) {
  const src = dark ? c.wordmark?.dark : c.wordmark?.light;
  if (src) items.push({ t: "logo", href: src, x: cx - (h * WORDMARK) / 2, y, w: h * WORDMARK, h });
  else items.push({ t: "text", x: cx, y: y + h * 0.75, size: h * 0.8, text: "TapFX", fill: dark ? "#ffffff" : BLUE, bold: true });
}

/**
 * Menu card front (guide page 15): TapFX logo, the restaurant's name, "Digital menu", the QR, "Scan or tap to see
 * the menu", then a dark band with "Tap here" and the table box. "TapFX" branding stays; the name and logo change.
 */
function menuDesign(items: Item[], w: number, h: number, trim: CardLayout["trim"], c: CardContent): CardLayout["qrBox"] {
  const cx = w / 2;
  const name = c.design.details?.name || "Your restaurant";
  const dark = trim.y + 67;
  items.push({ t: "rect", x: 0, y: 0, w, h, r: 0, fill: "#ffffff" });
  if (c.logo) {
    wordmark(items, c, false, cx, trim.y + 3.2, 4.2);
    items.push({ t: "logo", href: c.logo, x: cx - 15, y: trim.y + 8.6, w: 30, h: 8 });
    items.push({ t: "text", x: cx, y: trim.y + 20.6, size: fitText(name, 3.1, trim.w - 8), text: name, fill: "#111111", bold: true });
    items.push({ t: "text", x: cx, y: trim.y + 24, size: 2, text: "Digital menu", fill: BLUE, bold: false });
  } else {
    wordmark(items, c, false, cx, trim.y + 3.8, 6);
    items.push({ t: "text", x: cx, y: trim.y + 17, size: fitText(name, 3.6, trim.w - 8), text: name, fill: "#111111", bold: true });
    items.push({ t: "text", x: cx, y: trim.y + 21.4, size: 2.2, text: "Digital menu", fill: BLUE, bold: false });
  }
  const box = { x: cx - 15.5, y: trim.y + 27, w: 31, h: 33 };
  corners(items, { x: box.x - 1.2, y: box.y - 1.2, w: box.w + 2.4, h: box.h + 2.4 }, BLUE, 4, 0.6);
  items.push({ t: "text", x: cx, y: trim.y + 64.4, size: 2, text: "Scan or tap to see the menu", fill: "#111111", bold: true });
  // The dark band, under a blue edge.
  items.push({ t: "rect", x: 0, y: dark - 1.3, w, h: 1.3, r: 0, fill: BLUE });
  items.push({ t: "rect", x: 0, y: dark, w, h: h - dark, r: 0, fill: "#000000" });
  // "Tap here", with a phone outline for the NFC area.
  const px = trim.x + 5;
  const py = dark + 4;
  items.push({ t: "rect", x: px, y: py, w: 4.6, h: 7.4, r: 0.9, fill: "#ffffff" });
  items.push({ t: "rect", x: px + 0.55, y: py + 0.55, w: 3.5, h: 6.3, r: 0.5, fill: "#000000" });
  items.push({ t: "text", x: px + 6.6, y: py + 3.4, size: 2.5, text: "Tap here", fill: "#ffffff", bold: true, align: "start" });
  items.push({ t: "text", x: px + 6.6, y: py + 6.2, size: 1.7, text: "NFC", fill: "#5b8cff", bold: false, align: "start" });
  // Table box: the number is written or printed here.
  const tw = 16;
  const tx = trim.x + trim.w - 4.5 - tw;
  items.push({ t: "text", x: tx + tw / 2, y: dark + 3.6, size: 1.6, text: "Table", fill: "#cccccc", bold: false });
  items.push({ t: "rect", x: tx - 0.3, y: dark + 4.5, w: tw + 0.6, h: 7.6, r: 1.4, fill: BLUE });
  items.push({ t: "rect", x: tx, y: dark + 4.8, w: tw, h: 7, r: 1.2, fill: "#ffffff" });
  items.push({ t: "text", x: cx, y: trim.y + 82.4, size: 1.6, text: BRAND.domain, fill: "#cccccc", bold: false });
  return box;
}

export const MENU_PURPLE = "#7b11ed";

/** Splits a name at the space nearest its middle; a name without spaces stays whole. */
function twoLines(name: string): string[] {
  const spaces = [...name].flatMap((ch, i) => (ch === " " ? [i] : []));
  if (!spaces.length) return [name];
  const at = spaces.reduce((a, b) => (Math.abs(b - name.length / 2) < Math.abs(a - name.length / 2) ? b : a));
  return [name.slice(0, at), name.slice(at + 1)];
}

/**
 * The purple Menu Card (client menu plan, section 1): the restaurant's logo and name in a white pill, "Menu Card",
 * "Order now", the QR on white with the code itself 3 to 4 cm wide, the table number, and "Powered by TapFX".
 */
function purpleMenuDesign(items: Item[], w: number, h: number, trim: CardLayout["trim"], c: CardContent): CardLayout["qrBox"] {
  const cx = w / 2;
  const name = c.design.details?.name || "Your restaurant";
  const white = "#ffffff";
  items.push({ t: "rect", x: 0, y: 0, w, h, r: 0, fill: MENU_PURPLE });
  const pill = { x: cx - 20, y: trim.y + 4, w: 40, h: 8 };
  items.push({ t: "rect", ...pill, r: 2, fill: white });
  if (c.logo) items.push({ t: "logo", href: c.logo, x: pill.x + 1.5, y: pill.y + 1, w: 10, h: 6 });
  const room = c.logo ? pill.w - 14.5 : pill.w - 4;
  // A long name goes on two lines rather than getting too small to read.
  const lines = fitText(name, 3.2, room) < 2.2 ? twoLines(name) : [name];
  const size = Math.min(...lines.map((l) => fitText(l, lines.length > 1 ? 2.6 : 3.2, room)));
  lines.forEach((text, i) => {
    const y = pill.y + pill.h / 2 + size * 0.35 + (i - (lines.length - 1) / 2) * size * 1.2;
    items.push({ t: "text", x: c.logo ? pill.x + 13 : cx, y, size, text, fill: MENU_PURPLE, bold: true, ...(c.logo ? { align: "start" as const } : {}) });
  });
  items.push({ t: "text", x: cx, y: trim.y + 18.6, size: 6.2, text: "Menu Card", fill: white, bold: true });
  items.push({ t: "text", x: cx, y: trim.y + 22.9, size: 2.8, text: "Order now", fill: white, bold: true });
  items.push({ t: "text", x: cx, y: trim.y + 26.6, size: 2.8, text: "Tap or scan the QR", fill: white, bold: true });
  const panel = { x: cx - 20, y: trim.y + 29, w: 40, h: 40 };
  items.push({ t: "rect", ...panel, r: 2, fill: white });
  items.push({ t: "rect", x: cx - 11, y: trim.y + 71.2, w: 22, h: 6, r: 1.8, fill: white });
  if (c.table) items.push({ t: "text", x: cx, y: trim.y + 75.4, size: fitText(c.table, 3.4, 20), text: c.table, fill: MENU_PURPLE, bold: true });
  items.push({ t: "text", x: cx, y: trim.y + 80, size: 1.8, text: `${BRAND.poweredBy} · ${BRAND.domain}`, fill: white, bold: false });
  items.push({ t: "text", x: cx, y: trim.y + 82.4, size: 1.5, text: c.serial, fill: white, bold: false });
  return panel;
}

/**
 * Business card, details side (guide page 19): the name, job title, phone, email and website on the left, the QR
 * "Scan to save contact" on the right, "Tap to connect" and the TapFX blue edge. 85.6 x 54 mm.
 */
function businessDesign(items: Item[], w: number, h: number, trim: CardLayout["trim"], c: CardContent): CardLayout["qrBox"] {
  const d = c.design.details ?? { name: "Your Name" };
  const left = trim.x + 5;
  items.push({ t: "rect", x: 0, y: 0, w, h, r: 0, fill: "#ffffff" });
  // The blue edge along the bottom, darker on the left.
  const edge = trim.y + trim.h - 3;
  items.push({ t: "rect", x: 0, y: edge, w, h: h - edge, r: 0, fill: NAVY });
  items.push({ t: "rect", x: w * 0.42, y: edge, w: w * 0.58, h: h - edge, r: 0, fill: BLUE });
  // The customer's logo top left, or the TapFX icon.
  const icon = c.logo ?? c.tapfxLogo;
  if (icon) items.push({ t: "logo", href: icon, x: left, y: trim.y + 4, w: c.logo ? 16 : 7.5, h: 7 });
  const box = { x: trim.x + trim.w - 29.5, y: trim.y + 11.5, w: 24.5, h: 26.5 };
  items.push({ t: "text", x: box.x + box.w + 1, y: trim.y + 7.4, size: 1.9, text: "Tap to connect", fill: "#111111", bold: true, align: "end" });
  const textW = box.x - 4 - left;
  items.push({ t: "text", x: left, y: trim.y + 20.5, size: fitText(d.name, 4.4, textW), text: d.name, fill: "#111111", bold: true, align: "start" });
  if (d.title) items.push({ t: "text", x: left, y: trim.y + 24.6, size: fitText(d.title, 2.3, textW), text: d.title, fill: BLUE, bold: false, align: "start" });
  let y = trim.y + 32;
  for (const [label, value] of [["Phone", d.phone], ["Email", d.email], ["Web", d.web]] as const) {
    if (!value) continue;
    items.push({ t: "text", x: left, y, size: 1.8, text: label, fill: "#777777", bold: false, align: "start" });
    items.push({ t: "text", x: left + 8.5, y, size: fitText(value, 2.1, textW - 8.5), text: value, fill: "#111111", bold: false, align: "start" });
    y += 4.3;
  }
  corners(items, { x: box.x - 1, y: box.y - 1, w: box.w + 2, h: box.h + 2 }, BLUE, 3.5, 0.55);
  items.push({ t: "text", x: box.x + box.w / 2, y: box.y + box.h + 3.4, size: 1.8, text: "Scan to save contact", fill: "#111111", bold: true });
  return box;
}

/** The TapFX front of a two-sided card (guide page 19): the logo on black, with the blue edge. */
export function tapfxFrontLayout(tpl: CardTemplate, c: Pick<CardContent, "wordmark">): CardLayout {
  const w = tpl.trim.w + 2 * BLEED_MM;
  const h = tpl.trim.h + 2 * BLEED_MM;
  const trim = { x: BLEED_MM, y: BLEED_MM, w: tpl.trim.w, h: tpl.trim.h };
  const items: Item[] = [{ t: "rect", x: 0, y: 0, w, h, r: 0, fill: "#000000" }];
  const edge = trim.y + trim.h - 3;
  items.push({ t: "rect", x: 0, y: edge, w, h: h - edge, r: 0, fill: NAVY });
  items.push({ t: "rect", x: w * 0.42, y: edge, w: w * 0.58, h: h - edge, r: 0, fill: BLUE });
  const lh = Math.min(15, (trim.w - 16) / WORDMARK);
  wordmark(items, c, true, w / 2, trim.y + (trim.h - 3 - lh) / 2, lh);
  return { w, h, trim, items, qrBox: { x: 0, y: 0, w: 0, h: 0 }, qrSize: 0 };
}

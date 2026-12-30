import type { CardType } from "@/db/schema";

/**
 * Card design templates for the generator (guide page 24). Each one is artwork with a white "Scan here" area where
 * the card's QR and serial number are printed. The artwork today is the product images from public/products
 * (about 340 dpi at card size). For the best print, replace them with the original print files (CR80, 300 dpi or
 * more) and update qrBox; `npm test` checks every QR area stays inside the card.
 */
export type CardTemplate = {
  id: string;
  type: CardType;
  label: string;
  /** Artwork served from public/, or null for a design drawn from the customer's logo and colours (Magic). */
  image: { src: string; width: number; height: number } | null;
  /** The white area for the QR, as fractions of the artwork: [x, y, width, height]. Measured from the artwork. */
  qrBox: [number, number, number, number];
  /** Finished size in mm, before bleed. Cards are CR80 (54 x 85.6 mm, portrait). */
  trim: { w: number; h: number };
  /** Printed on both sides: the PDF has the TapFX front, then this side, for each card. */
  tapfxFront?: boolean;
};

const CR80 = { w: 54, h: 85.6 };
const art = (name: string, width: number, height: number) => ({ src: `/products/${name}.webp`, width, height });

export const BLEED_MM = 3;
/** Most cards in one batch (one print PDF). */
export const MAX_BATCH = 500;

export const CARD_TEMPLATES: CardTemplate[] = [
  { id: "common-review", type: "common", label: "Google review", image: art("common-review", 720, 1077), qrBox: [0.075, 0.5051, 0.4167, 0.234], trim: CR80 },
  { id: "master-classic-blue", type: "master", label: "Classic blue", image: art("master-classic-blue", 720, 1083), qrBox: [0.05, 0.3767, 0.45, 0.301], trim: CR80 },
  { id: "master-classic-gold", type: "master", label: "Classic gold", image: art("master-classic-gold", 720, 1082), qrBox: [0.05, 0.3734, 0.4444, 0.2957], trim: CR80 },
  { id: "edition-japan-day", type: "master", label: "Edition: Japan, day", image: art("edition-japan-day", 720, 1060), qrBox: [0.1444, 0.6792, 0.2778, 0.1585], trim: CR80 },
  { id: "edition-japan-red-moon", type: "master", label: "Edition: Japan, red moon", image: art("edition-japan-red-moon", 720, 1080), qrBox: [0.125, 0.6352, 0.275, 0.1759], trim: CR80 },
  { id: "edition-japan-dusk", type: "master", label: "Edition: Japan, dusk", image: art("edition-japan-dusk", 720, 1015), qrBox: [0.1306, 0.5911, 0.275, 0.1931], trim: CR80 },
  { id: "edition-night-guardian", type: "master", label: "Edition: Night guardian", image: art("edition-night-guardian", 720, 1109), qrBox: [0.1028, 0.5933, 0.2778, 0.1713], trim: CR80 },
  { id: "edition-blue-sky", type: "master", label: "Edition: Blue sky", image: art("edition-blue-sky", 720, 1400), qrBox: [0.1083, 0.66, 0.3222, 0.1571], trim: CR80 },
  { id: "edition-ink-pagoda", type: "master", label: "Edition: Ink pagoda", image: art("edition-ink-pagoda", 720, 1381), qrBox: [0.1, 0.6633, 0.3361, 0.1492], trim: CR80 },
  // Magic cards are custom: this design is drawn from the customer's logo and two colours. A designer can refine it.
  { id: "magic-custom", type: "magic", label: "Custom: logo and colours", image: null, qrBox: [0.25, 0.39, 0.5, 0.42], trim: CR80 },
  // Drawn TapFX designs with the customer's details (guide pages 15 and 19).
  // The first of a type is what new prints use.
  { id: "menu-purple", type: "menu", label: "Menu Card: purple, name, QR and table number", image: null, qrBox: [0.13, 0.34, 0.74, 0.47], trim: CR80 },
  { id: "menu-table", type: "menu", label: "Menu card: name, QR, tap area, table box", image: null, qrBox: [0.2, 0.28, 0.6, 0.38], trim: CR80 },
  { id: "business-classic", type: "business", label: "Business card", image: null, qrBox: [0.6, 0.2, 0.3, 0.5], trim: { w: 85.6, h: 54 }, tapfxFront: true },
  { id: "vehicle-sticker", type: "vehicle", label: "Vehicle sticker", image: art("vehicle-sticker", 720, 480), qrBox: [0.6611, 0.2917, 0.225, 0.3458], trim: { w: 105, h: 70 } },
];

export const GENERATOR_TYPES = ["common", "master", "magic", "vehicle"] as const satisfies readonly CardType[];
export type GeneratorType = (typeof GENERATOR_TYPES)[number];

/**
 * True when the artwork is a different shape from the card, so trimming to card size cuts some of it off.
 * Real print files at the card's shape fix this.
 */
export function artworkCropped(t: CardTemplate): boolean {
  if (!t.image) return false;
  const art = t.image.height / t.image.width;
  const page = t.trim.h / t.trim.w;
  return Math.abs(art / page - 1) > 0.12;
}

export const templateById = (id: string) => CARD_TEMPLATES.find((t) => t.id === id);
export const templatesFor = (type: CardType) => CARD_TEMPLATES.filter((t) => t.type === type);

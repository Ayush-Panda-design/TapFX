import type { CardType } from "@/db/schema";
import { contrastRatio, textOn } from "@/lib/cards/qr-style";
import type { Allergen, Choice, DishBadge, MenuTheme, MenuView, Spice } from "./menu";

/** A multi-link page (guide pages 27 and 28). No server settings here, so the editor can use all of it. */

/**
 * Cards that open a page of their own: the multi-link page (Master, Magic), the business profile (Business, guide
 * page 18) and the photo menu (Menu, guide page 14). A Common card opens one link (guide page 8).
 */
export const hasLinkPage = (type: CardType) => type === "master" || type === "magic" || type === "business" || type === "menu";

export const PAGE_THEMES = ["light", "dark", "custom", "logo"] as const;
export const BUTTON_SHAPES = ["pill", "rounded", "square"] as const;
export const BUTTON_FILLS = ["filled", "outline"] as const;
export const PAGE_LAYOUTS = ["list", "grid"] as const;
export const LOGO_SHAPES = ["round", "square"] as const;
/** "Font from a short list" (guide page 27). The files are set up in lib/pages/fonts.ts. */
export const PAGE_FONTS = ["poppins", "nunito", "playfair", "oswald", "baloo"] as const;
export type PageFont = (typeof PAGE_FONTS)[number];
export const FONT_LABEL: Record<PageFont, string> = { poppins: "Modern", nunito: "Friendly", playfair: "Elegant", oswald: "Bold", baloo: "Playful" };

export type PageColours = {
  bg: string;
  /** Second background colour for a gradient; null for a plain background. */
  bg2: string | null;
  text: string;
  button: string;
  buttonText: string;
};

export type PageLink = {
  id: string;
  /** A built-in platform, or the id of one the admin added. */
  platform: string;
  /** Number, username, link, email or UPI ID, depending on the platform. */
  value: string;
  /** Payee name (UPI) or the person's name (Save contact). */
  name?: string;
  /** Save contact only. */
  email?: string;
  label: string;
  on: boolean;
  /** Custom link only: the owner's own icon (page_images id). */
  icon?: string | null;
};

/** One dish or drink of the smart menu (guide page 16). */
export type MenuItem = {
  id: string;
  name: string;
  category: string;
  /** Whole rupees; null when the menu shows no price. */
  price: number | null;
  /** The green or red mark; null when it is not said. */
  veg: "veg" | "nonveg" | null;
  /** Off: "Sold out". */
  available: boolean;
  description: string;
  /** "Goes well with": another item's id. */
  pair: string | null;
  /** The Hindi version, for guests who choose it. */
  hi?: { name: string; description: string };
  /** The dish's own photo (page_images id). */
  image?: string | null;
  ingredients?: string;
  /** What the owner ticked. Missing or empty, guests are told to ask staff; never that there are none. */
  allergens?: Allergen[];
  spice?: Spice;
  badges?: DishBadge[];
  /** Half, Full...: each with its own price, instead of `price`. */
  sizes?: Choice[];
  /** Extras, each adding to the price. */
  addons?: Choice[];
};

/**
 * The menu (guide pages 14 and 16): the photos in order and the owner's on/off switch, free; with the smart menu plan,
 * also a list of items that guests see instead of the photos.
 */
export type MenuPart = {
  /** page_images ids, in the order guests see them. */
  pages: string[];
  /** Switched off: guests see "This menu is not available" with the business contact. */
  off: boolean;
  /** Guests see the item list instead of the photos (only while the owner's smart menu plan is active). */
  smart?: boolean;
  items?: MenuItem[];
  /** Category names in Hindi. */
  categoriesHi?: { name: string; hi: string }[];
  /** How the item list looks. Missing: "text", in the page's own colours. */
  view?: MenuView;
  theme?: MenuTheme;
};

/** Categories in the order their first item appears. */
export const menuCategories = (items: MenuItem[]) => [...new Set(items.map((x) => x.category))];

export type PageDoc = {
  name: string;
  tagline: string;
  about: string;
  /** page_images ids. */
  logo: string | null;
  logoShape: (typeof LOGO_SHAPES)[number];
  cover: string | null;
  theme: (typeof PAGE_THEMES)[number];
  colours: PageColours;
  shape: (typeof BUTTON_SHAPES)[number];
  fill: (typeof BUTTON_FILLS)[number];
  layout: (typeof PAGE_LAYOUTS)[number];
  font: PageFont;
  /** The one link shown first and larger ("highlight one link at the top"). */
  highlight: string | null;
  links: PageLink[];
  /** Menu cards only. */
  menu?: MenuPart;
};

export const PAGE_LIMITS = { name: 60, tagline: 80, about: 300, label: 40, value: 500, person: 60, links: 30, menuPages: 12, menuItems: 300, itemName: 80, itemDescription: 140, ingredients: 240, choice: 30, sizes: 6, addons: 12, category: 40, price: 100_000 } as const;

export const THEME_COLOURS: Record<"light" | "dark", PageColours> = {
  light: { bg: "#ffffff", bg2: null, text: "#111827", button: "#0047ff", buttonText: "#ffffff" },
  dark: { bg: "#111318", bg2: null, text: "#ffffff", button: "#ffb020", buttonText: "#111111" },
};

/** Ready colour sets, one tap each. All of them pass the reading check below (tested). */
export const READY_COLOURS: { name: string; colours: PageColours }[] = [
  { name: "Rose", colours: { bg: "#fff3ee", bg2: null, text: "#33121f", button: "#9d2449", buttonText: "#ffffff" } },
  { name: "Forest", colours: { bg: "#0f5b3c", bg2: null, text: "#ffffff", button: "#ffffff", buttonText: "#0f5b3c" } },
  { name: "Ocean", colours: { bg: "#010c88", bg2: "#0047ff", text: "#ffffff", button: "#ffffff", buttonText: "#010c88" } },
  { name: "Sand", colours: { bg: "#fbf3e4", bg2: "#f3dfc1", text: "#3b2a1a", button: "#7a4a1e", buttonText: "#ffffff" } },
  { name: "Plum", colours: { bg: "#2a0f3d", bg2: "#5b1f6e", text: "#ffffff", button: "#ffd166", buttonText: "#2a0f3d" } },
  { name: "Mint", colours: { bg: "#ecfdf5", bg2: null, text: "#064e3b", button: "#047857", buttonText: "#ffffff" } },
];

export const EMPTY_PAGE: PageDoc = {
  name: "",
  tagline: "",
  about: "",
  logo: null,
  logoShape: "round",
  cover: null,
  theme: "light",
  colours: THEME_COLOURS.light,
  shape: "pill",
  fill: "filled",
  layout: "list",
  font: "poppins",
  highlight: null,
  links: [],
};

const MIN_CONTRAST = 4.5;

/** "Warn when colours are hard to read" (guide page 28). Empty when everything is easy to read. */
export function readingProblems({ colours: c, fill }: Pick<PageDoc, "colours" | "fill">): string[] {
  const backs = c.bg2 ? [c.bg, c.bg2] : [c.bg];
  const out: string[] = [];
  if (backs.some((b) => contrastRatio(c.text, b) < MIN_CONTRAST)) out.push("The text is hard to read on this background.");
  if (fill === "filled" && contrastRatio(c.buttonText, c.button) < MIN_CONTRAST) out.push("The button text is hard to read on the buttons.");
  if (fill === "outline" && backs.some((b) => contrastRatio(c.button, b) < MIN_CONTRAST)) out.push("The outline buttons are hard to see on this background.");
  return out;
}

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (c: number[]) => `#${c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("")}`;
const mix = (a: string, b: string, t: number) => {
  const [x, y] = [rgb(a), rgb(b)];
  return toHex(x.map((v, i) => v + (y[i] - v) * t));
};

/** A readable page around one brand colour: a very light tint behind, the brand colour on the buttons. */
export function coloursFromBrand(brand: string): PageColours {
  const bg = mix("#ffffff", brand, 0.07);
  // A pale brand colour can't carry a button on a pale page, so darken it until it stands out.
  let button = brand.toLowerCase();
  for (let i = 0; i < 12 && contrastRatio(button, bg) < 3; i++) button = mix(button, "#000000", 0.15);
  return { bg, bg2: null, text: mix("#111111", brand, 0.12), button, buttonText: textOn(button) };
}

/**
 * The main colour of a logo, from its pixels (RGBA): the most common clearly coloured shade. Transparent, near-white,
 * near-black and grey pixels only count if there is nothing else. Null for an empty picture.
 */
export function mainColour(pixels: Uint8ClampedArray | number[]): string | null {
  const buckets = new Map<number, { n: number; r: number; g: number; b: number }>();
  let grey = 0;
  let greySum = 0;
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    const [r, g, b, a] = [pixels[i], pixels[i + 1], pixels[i + 2], pixels[i + 3]];
    if (a < 128) continue;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    if (max - min < 40) {
      if (max < 200) {
        grey++;
        greySum += max;
      }
      continue;
    }
    const key = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
    const e = buckets.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
    e.n++;
    e.r += r;
    e.g += g;
    e.b += b;
    buckets.set(key, e);
  }
  let best: { n: number; r: number; g: number; b: number } | null = null;
  for (const e of buckets.values()) if (!best || e.n > best.n) best = e;
  if (best) return toHex([best.r / best.n, best.g / best.n, best.b / best.n]);
  if (grey) return toHex([greySum / grey, greySum / grey, greySum / grey]);
  return null;
}

/** Links in the order visitors see them: the highlighted one first. */
export function visibleOrder(doc: Pick<PageDoc, "links" | "highlight">): PageLink[] {
  const top = doc.links.find((l) => l.id === doc.highlight);
  return top ? [top, ...doc.links.filter((l) => l !== top)] : doc.links;
}

export const pageImageUrl = (id: string) => `/p/img/${id}`;
/** The same picture as a small square, for lists of dishes. */
export const pageThumbUrl = (id: string) => `/p/img/${id}?s=320`;

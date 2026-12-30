import type { MenuItem, PageColours, PageDoc } from "./doc";

/** The smart menu's choices (client menu plan, sections 3, 21 and 22). Client-safe: no server settings. */

/** Only the owner ticks these; the AI never fills them in. */
export const ALLERGENS = ["milk", "gluten", "peanut", "nuts", "soy", "egg", "fish", "shellfish", "sesame", "mustard"] as const;
export type Allergen = (typeof ALLERGENS)[number];
export const ALLERGEN_LABEL: Record<Allergen, { en: string; hi: string }> = {
  milk: { en: "Milk", hi: "दूध" },
  gluten: { en: "Wheat (gluten)", hi: "गेहूँ (ग्लूटेन)" },
  peanut: { en: "Peanut", hi: "मूँगफली" },
  nuts: { en: "Tree nuts", hi: "मेवे" },
  soy: { en: "Soy", hi: "सोया" },
  egg: { en: "Egg", hi: "अंडा" },
  fish: { en: "Fish", hi: "मछली" },
  shellfish: { en: "Shellfish", hi: "झींगा, केकड़ा" },
  sesame: { en: "Sesame", hi: "तिल" },
  mustard: { en: "Mustard", hi: "सरसों" },
};

export const SPICE_LEVELS = ["none", "mild", "medium", "hot"] as const;
export type Spice = (typeof SPICE_LEVELS)[number];
export const SPICE_LABEL: Record<Spice, { en: string; hi: string }> = {
  none: { en: "Not spicy", hi: "तीखा नहीं" },
  mild: { en: "Mild", hi: "हल्का तीखा" },
  medium: { en: "Medium spicy", hi: "मध्यम तीखा" },
  hot: { en: "Very spicy", hi: "बहुत तीखा" },
};

export const DISH_BADGES = ["bestseller", "new", "chef", "jain"] as const;
export type DishBadge = (typeof DISH_BADGES)[number];
export const BADGE_LABEL: Record<DishBadge, { en: string; hi: string }> = {
  bestseller: { en: "Bestseller", hi: "सबसे पसंदीदा" },
  new: { en: "New", hi: "नया" },
  chef: { en: "Chef's choice", hi: "शेफ़ की पसंद" },
  jain: { en: "Jain", hi: "जैन" },
};

/** "text" is how every menu looked before dishes had photos, so it is what a menu without a choice gets. */
export const MENU_VIEWS = ["list", "grid", "large", "text"] as const;
export type MenuView = (typeof MENU_VIEWS)[number];
export const VIEW_LABEL: Record<MenuView, string> = { list: "List with small photo", grid: "Two columns", large: "Large photos", text: "Text only" };

export const MENU_THEMES = ["purple", "luxury", "white", "green", "pink", "orange"] as const;
export type MenuTheme = (typeof MENU_THEMES)[number];
/** The colours around the dishes, and `accent`: the same theme's colour for words on the white dish cards. */
export const MENU_THEME: Record<MenuTheme, { name: string; best: string; accent: string; colours: PageColours }> = {
  purple: { name: "Purple Signature", best: "Restaurants", accent: "#6a0fd0", colours: { bg: "#7b11ed", bg2: null, text: "#ffffff", button: "#ffffff", buttonText: "#6a0fd0" } },
  luxury: { name: "Dark Luxury", best: "Fine dining", accent: "#7a5a12", colours: { bg: "#161616", bg2: null, text: "#dfbc67", button: "#dfbc67", buttonText: "#161616" } },
  white: { name: "Clean White", best: "Any shop", accent: "#111111", colours: { bg: "#f6f6f6", bg2: null, text: "#111111", button: "#111111", buttonText: "#ffffff" } },
  green: { name: "Cafe Green", best: "Cafes", accent: "#1f5b42", colours: { bg: "#1f5b42", bg2: null, text: "#fdf2db", button: "#fdf2db", buttonText: "#1f5b42" } },
  pink: { name: "Sweet Pink", best: "Sweets, bakery", accent: "#b52f60", colours: { bg: "#c02f66", bg2: null, text: "#ffffff", button: "#ffffff", buttonText: "#b52f60" } },
  orange: { name: "Festival Orange", best: "Festive days", accent: "#b34305", colours: { bg: "#bf4a07", bg2: null, text: "#ffffff", button: "#fff6d8", buttonText: "#a83f05" } },
};

export type Choice = { name: string; price: number };

/** What the price line says: the dish's price, or the cheapest size as a "from" price. A size without a price yet doesn't count. */
export function dishPrice(x: Pick<MenuItem, "price" | "sizes">): { from: boolean; amount: number } | null {
  const prices = (x.sizes ?? []).map((s) => s.price).filter((p) => p > 0);
  if (prices.length) {
    const low = Math.min(...prices);
    return { from: prices.some((p) => p !== low), amount: low };
  }
  return x.price == null ? null : { from: false, amount: x.price };
}

/** How page_taps marks a dish that a guest opened, where a button has its platform's id. Platform ids never start with "#". */
export const DISH_TAP = "#dish";

/** What a tap on a live page counts as: one of its buttons, or a dish on its menu. Anything else is not counted. */
export function tapTarget(doc: Pick<PageDoc, "links" | "menu">, id: string): { linkId: string; platform: string } | null {
  const link = doc.links.find((l) => l.id === id);
  if (link) return { linkId: link.id, platform: link.platform };
  const dish = doc.menu?.off ? undefined : doc.menu?.items?.find((x) => x.id === id);
  return dish ? { linkId: dish.id, platform: DISH_TAP } : null;
}

/** Whether a dish has more to show than its line on the menu. */
export const hasDetails = (x: MenuItem) => !!(x.image || x.ingredients || x.allergens || x.spice || x.sizes?.length || x.addons?.length);

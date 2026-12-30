/**
 * What TapFX sells on the public website (guide pages 6 to 12, 14, 18 and 32).
 *
 * The guide says prices, offer prices, card designs and content are "set in admin". Until the admin panel
 * exists (it needs logins and roles, roadmap step 3), this file is where they live. When the admin panel
 * arrives these values move to the database and this file becomes its seed.
 *
 * PRICES BELOW ARE PLACEHOLDERS, except the vehicle card (the guide suggests 200 to 251).
 * Replace them with the real prices before launch.
 */

export type ProductImage = { src: string; alt: string; width: number; height: number };

export type Product = {
  slug: "common" | "master" | "magic" | "menu" | "business" | "vehicle";
  name: string;
  /** Short label shown under the name, e.g. "Review card". */
  kind: string;
  summary: string;
  /** Price in rupees (MRP) and the current offer price. */
  price: number;
  offerPrice: number;
  /** What the price buys, e.g. "per card" or "printed card; the online menu is free". */
  priceNote: string;
  /** Product photo. The Magic card has none: each one is custom, so it is drawn as a mock-up instead. */
  image?: ProductImage;
  /** Page that explains it in full. */
  href: string;
  highlights: string[];
};

const img = (name: string, alt: string, width: number, height: number): ProductImage => ({
  src: `/products/${name}.webp`,
  alt,
  width,
  height,
});

export const CARDS: Product[] = [
  {
    slug: "common",
    name: "Common card",
    kind: "Review card",
    summary: "One tap opens one link. Most businesses use it for Google reviews.",
    price: 799,
    offerPrice: 499,
    priceNote: "per card",
    image: img("common-review", "TapFX Common card: Google review card with NFC and QR", 720, 1077),
    href: "/cards#common",
    highlights: [
      "NFC tap + dynamic QR code",
      "Opens one link: Google reviews, WhatsApp, Instagram or any website",
      "Change the link any time without a new card",
      "Ready design, no app needed",
    ],
  },
  {
    slug: "master",
    name: "Master card",
    kind: "Multi-link QR card",
    summary: "One tap opens your own page with all your links, plus AI help for Google reviews.",
    price: 1299,
    offerPrice: 899,
    priceNote: "per card",
    image: img("master-classic-blue", "TapFX Master card in classic blue with NFC and QR", 720, 1083),
    href: "/cards#master",
    highlights: [
      "Multi-link page with your logo and colours",
      "Classic blue, classic gold or Edition artwork",
      "AI review help and reply helper, free for 2 months",
      "Card activity in My Cards",
    ],
  },
  {
    slug: "magic",
    name: "Magic card",
    kind: "Custom brand card",
    summary: "A card designed in your business's own name, logo and colours, with AI in your customers' language.",
    price: 1999,
    offerPrice: 1499,
    priceNote: "per card",
    href: "/cards#magic",
    highlights: [
      "Your own brand on the card and on its page",
      "You see a preview and approve it before printing",
      "Everything in Master, plus AI drafts in your customers' language",
      "AI features free for 3 months",
    ],
  },
];

export const MORE_PRODUCTS: Product[] = [
  {
    slug: "menu",
    name: "Digital menu card",
    kind: "Menu on every guest's phone",
    summary: "Upload a photo of your menu and get a QR code and link, free. Order a printed table card if you want one.",
    price: 599,
    offerPrice: 399,
    priceNote: "printed card; the online menu and its QR are free",
    image: img("menu-card-purple", "Purple TapFX Menu Card for restaurant tables, with the restaurant's name, a QR area and the table number", 720, 1142),
    href: "/digital-menu",
    highlights: [
      "Free menu QR and link, ready in minutes",
      "Change the menu any time; the same QR shows it",
      "Smart menu with AI by subscription",
      "Printed table card with QR and NFC",
    ],
  },
  {
    slug: "business",
    name: "Digital business card",
    kind: "Profile people can save",
    summary: "An online profile with its own QR and link. Visitors save your contact in one tap. Free to create.",
    price: 799,
    offerPrice: 499,
    priceNote: "printed card; the online profile is free",
    image: img("business-card", "TapFX digital business card with QR and NFC", 720, 454),
    href: "/business-card",
    highlights: [
      "Free profile page with QR and link",
      "Save contact in one tap",
      "Download, copy and share it anywhere",
      "Printed NFC + QR card to order",
    ],
  },
  {
    slug: "vehicle",
    name: "Vehicle contact card",
    kind: "Reach the owner, privately",
    summary: "A sticker for your car, bike or scooter. People can message or call you without seeing your number.",
    price: 251,
    offerPrice: 200,
    priceNote: "one-time, no renewal",
    image: img("vehicle-sticker", "TapFX vehicle contact sticker with QR code", 720, 480),
    href: "/vehicle-card",
    highlights: [
      "Message, call owner or report an emergency",
      "Your phone number is never shown",
      "No app and no login for the person scanning",
      "One-time price, no renewal",
    ],
  },
];

export const ALL_PRODUCTS: Product[] = [...CARDS, ...MORE_PRODUCTS];

export function productBySlug(slug: string): Product | undefined {
  return ALL_PRODUCTS.find((p) => p.slug === slug);
}

/** Master card designs (guide page 12). Admin will be able to add or switch off Edition designs. */
export const MASTER_DESIGNS: ProductImage[] = [
  img("master-classic-blue", "Master card, classic blue", 720, 1083),
  img("master-classic-gold", "Master card, classic gold", 720, 1082),
  img("edition-japan-day", "Master card Edition design: Japan, day", 720, 1060),
  img("edition-japan-red-moon", "Master card Edition design: Japan, red moon", 720, 1080),
  img("edition-japan-dusk", "Master card Edition design: Japan, dusk", 720, 1015),
  img("edition-night-guardian", "Master card Edition design: Night guardian", 720, 1109),
  img("edition-blue-sky", "Master card Edition design: Blue sky", 720, 1400),
  img("edition-ink-pagoda", "Master card Edition design: Ink pagoda", 720, 1381),
];

/** Feature comparison of the three cards (guide page 8). */
export const CARD_COMPARISON: { feature: string; common: string | boolean; master: string | boolean; magic: string | boolean }[] = [
  { feature: "NFC tap + dynamic QR", common: true, master: true, magic: true },
  { feature: "Opens", common: "One link", master: "Multi-link page", magic: "Multi-link page" },
  { feature: "Design", common: "Ready design", master: "Classic or Edition", magic: "Your own brand" },
  { feature: "Change the link later", common: true, master: true, magic: true },
  { feature: "Own logo and colours on the page", common: false, master: true, magic: true },
  { feature: "AI review help and reply", common: false, master: true, magic: true },
  { feature: "AI drafts in your customers' language", common: false, master: false, magic: true },
  { feature: "Free AI months", common: false, master: "2 months", magic: "3 months" },
  { feature: "Card activity in My Cards", common: true, master: true, magic: true },
];

export const FAQ: { q: string; a: string }[] = [
  {
    q: "Do my customers need an app?",
    a: "No. Phones open TapFX cards with the camera (QR) or a tap (NFC). Nothing needs to be installed.",
  },
  {
    q: "Can I change where my card goes after it is printed?",
    a: "Yes. Every TapFX card uses a dynamic QR code and a TapFX short link, so you can change the link from My Cards and the same card opens the new one.",
  },
  {
    q: "Which phones support NFC tap?",
    a: "Most Android phones and iPhone XR or newer can read NFC with a tap. Any phone with a camera can scan the QR code on the same card.",
  },
  {
    q: "Does the AI post reviews for my customers?",
    a: "Never. The AI only suggests a draft. Your customer edits it, picks the stars and posts it on Google themselves, or writes their own.",
  },
  {
    q: "What happens when the free AI months end?",
    a: "The AI features lock until you subscribe. Your card and your page keep working as before.",
  },
];

export function formatRupees(amount: number): string {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(amount);
}

/** Delivery charge per order in rupees (0 = free delivery). PLACEHOLDER: set the real charge before launch. */
export const DELIVERY_CHARGE = 0;

/**
 * Subscriptions (guide pages 16 and 20). "AI plan, free months, subscription price" are set in admin later; until
 * then they live here. One plan covers all of the owner's cards of that kind. PRICES ARE PLACEHOLDERS.
 */
export type PlanId = "review-1m" | "review-12m" | "menu-1m" | "menu-12m";
export type Plan = { id: PlanId; kind: "review" | "menu"; months: number; price: number; offerPrice: number };

export const PLANS: Plan[] = [
  { id: "review-1m", kind: "review", months: 1, price: 299, offerPrice: 199 },
  { id: "review-12m", kind: "review", months: 12, price: 2999, offerPrice: 1999 },
  { id: "menu-1m", kind: "menu", months: 1, price: 499, offerPrice: 299 },
  { id: "menu-12m", kind: "menu", months: 12, price: 4999, offerPrice: 2999 },
];

export const PLAN_INFO: Record<Plan["kind"], { name: string; cards: string; features: string[] }> = {
  review: {
    name: "AI review plan",
    cards: "Master and Magic cards",
    features: ["Review writing help for your customers", "Review reply helper in AI tools", "Drafts in your customers' language (Magic cards)"],
  },
  menu: {
    name: "Smart menu plan",
    cards: "Digital menu cards",
    features: ["AI turns your menu photo into items and prices", "Prices, sold out, veg and non-veg from your phone", "Dish photos, ingredients, allergens, sizes and extras", "Six colour themes and four layouts", "Menu in Hindi, item descriptions and \"Goes well with\""],
  },
};

/** Free AI months from the day a card is activated (guide page 20). Other cards get none. */
export const FREE_AI_MONTHS: Partial<Record<Product["slug"], number>> = { master: 2, magic: 3 };

export const planById = (id: string): Plan | undefined => PLANS.find((p) => p.id === id);
export const planName = (p: Plan) => `${PLAN_INFO[p.kind].name}, ${p.months === 1 ? "1 month" : `${p.months} months`}`;

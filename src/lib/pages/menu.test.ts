import sharp from "sharp";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { contrastRatio } from "@/lib/cards/qr-style";
import { EMPTY_PAGE, PAGE_LIMITS as L, readingProblems, type MenuItem, type MenuPart, type PageDoc } from "./doc";
import { pageDocSchema } from "./doc-schema";
import { DISH_TAP, dishPrice, hasDetails, MENU_THEME, MENU_THEMES, tapTarget } from "./menu";

beforeAll(() => {
  vi.stubEnv("DATABASE_URL", "postgres://test:test@localhost:5432/test");
  vi.stubEnv("APP_URL", "https://tapfx.in");
  vi.stubEnv("IP_HASH_SALT", "test-salt-test-salt-test-salt-1234");
});

const PHOTO = "33333333-3333-4333-8333-333333333333";
const dish = (p: Partial<MenuItem> = {}): MenuItem => ({ id: "dish-0001", name: "Paneer Tikka", category: "Starters", price: 220, veg: "veg", available: true, description: "", pair: null, ...p });
const page = (menu: Partial<MenuPart>): PageDoc => ({ ...EMPTY_PAGE, name: "Sample Cafe", menu: { pages: [], off: false, smart: true, ...menu } });
const check = (menu: Record<string, unknown>) => pageDocSchema.safeParse(page(menu as Partial<MenuPart>));

describe("dish details (client menu plan, section 3)", () => {
  it("keeps menus saved before dish details exactly as they were", () => {
    const old = page({ items: [dish()] });
    const r = pageDocSchema.safeParse(old);
    expect(r.success && r.data).toEqual(old);
  });

  it("saves photo, ingredients, allergens, spice, labels, sizes and extras", () => {
    const full = dish({ image: PHOTO, ingredients: "Paneer, curd", allergens: ["milk"], spice: "medium", badges: ["bestseller"], sizes: [{ name: "Half", price: 120 }, { name: "Full", price: 220 }], addons: [{ name: "Extra cheese", price: 30 }] });
    const doc = page({ items: [full], view: "grid", theme: "purple" });
    const r = pageDocSchema.safeParse(doc);
    expect(r.success && r.data).toEqual(doc);
  });

  it("refuses made-up allergens, looks, picture addresses and prices", () => {
    expect(check({ items: [{ ...dish(), allergens: ["none"] }] }).success).toBe(false);
    expect(check({ items: [{ ...dish(), image: "https://example.com/x.png" }] }).success).toBe(false);
    expect(check({ items: [{ ...dish(), sizes: [{ name: "Half", price: -5 }] }] }).success).toBe(false);
    expect(check({ items: [{ ...dish(), sizes: [{ name: " ", price: 5 }] }] }).success).toBe(false);
    expect(check({ items: [{ ...dish(), sizes: [{ name: "Half", price: 0 }] }] }).success).toBe(false);
    expect(check({ items: [{ ...dish(), addons: [{ name: "Green chutney", price: 0 }] }] }).success).toBe(true);
    expect(check({ items: [{ ...dish(), sizes: Array.from({ length: L.sizes + 1 }, () => ({ name: "A", price: 1 })) }] }).success).toBe(false);
    expect(check({ items: [dish()], theme: "red;background:url(x)" }).success).toBe(false);
    expect(check({ items: [dish()], view: "table" }).success).toBe(false);
  });

  it("shows the cheapest size as a from price", () => {
    expect(dishPrice({ price: 220 })).toEqual({ from: false, amount: 220 });
    expect(dishPrice({ price: null })).toBeNull();
    expect(dishPrice({ price: 999, sizes: [{ name: "Full", price: 220 }, { name: "Half", price: 120 }] })).toEqual({ from: true, amount: 120 });
    expect(dishPrice({ price: 999, sizes: [{ name: "Full", price: 220 }] })).toEqual({ from: false, amount: 220 });
    expect(dishPrice({ price: 180, sizes: [{ name: "Half", price: 0 }] })).toEqual({ from: false, amount: 180 });
    expect(hasDetails(dish())).toBe(false);
    expect(hasDetails(dish({ ingredients: "Paneer" }))).toBe(true);
  });
});

describe("what guests tap", () => {
  const doc = { ...page({ items: [dish()] }), links: [{ id: "link-0001", platform: "whatsapp", value: "9876543210", label: "WhatsApp", on: true }] };
  it("counts the page's buttons and the menu's dishes apart, and nothing else", () => {
    expect(tapTarget(doc, "link-0001")).toEqual({ linkId: "link-0001", platform: "whatsapp" });
    expect(tapTarget(doc, "dish-0001")).toEqual({ linkId: "dish-0001", platform: DISH_TAP });
    expect(tapTarget(doc, "made-up")).toBeNull();
    expect(tapTarget({ ...doc, menu: { ...doc.menu!, off: true } }, "dish-0001")).toBeNull();
    expect(tapTarget({ ...doc, menu: undefined }, "dish-0001")).toBeNull();
  });
});

describe("menu colours", () => {
  it("are all easy to read, on the page and on the white dish cards", () => {
    for (const t of MENU_THEMES) {
      expect(readingProblems({ colours: MENU_THEME[t].colours, fill: "filled" }), t).toEqual([]);
      expect(contrastRatio(MENU_THEME[t].accent, "#ffffff"), t).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("dish photos", () => {
  it("are kept at 1200 pixels at most, with a 320 pixel square for lists", async () => {
    const { processPageImage, thumbnail } = await import("./images");
    const photo = await sharp({ create: { width: 2000, height: 1500, channels: 3, background: "#aa5522" } }).jpeg().toBuffer();
    const kept = await processPageImage(photo, "dish");
    const big = await sharp(kept!).metadata();
    expect([big.format, big.width, big.height]).toEqual(["webp", 1200, 900]);
    const small = await sharp(await thumbnail(kept!, 320)).metadata();
    expect([small.format, small.width, small.height]).toEqual(["webp", 320, 320]);
  });
});

describe("the guest view", () => {
  const html = async (items: MenuItem[], props: object = {}) => {
    const { createElement } = await import("react");
    const { renderToStaticMarkup } = await import("react-dom/server");
    const { SmartMenu } = await import("@/components/link-page/smart-menu");
    return renderToStaticMarkup(createElement(SmartMenu, { items, ...props }));
  };

  it("keeps the plain list for menus without a chosen look", async () => {
    const out = await html([dish()]);
    expect(out).toContain("divide-y");
    expect(out).not.toContain("<img");
    expect(out).toContain("₹220");
  });

  it("shows photos small, a name tile without one, and always the allergy note", async () => {
    const out = await html([dish({ image: PHOTO }), dish({ id: "dish-0002", name: "Lime Soda" })], { view: "list" });
    expect(out).toContain(`/p/img/${PHOTO}?s=320`);
    expect(out).toContain("line-clamp-3");
    expect(out).toContain("Please tell staff about any allergy");
  });
});

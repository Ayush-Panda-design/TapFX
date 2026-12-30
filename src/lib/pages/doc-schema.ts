import { z } from "zod";
import { hexColor } from "@/lib/qr/style";
import { BUTTON_FILLS, BUTTON_SHAPES, LOGO_SHAPES, PAGE_FONTS, PAGE_LAYOUTS, PAGE_LIMITS as L, PAGE_THEMES, type PageDoc } from "./doc";
import { ALLERGENS, DISH_BADGES, MENU_THEMES, MENU_VIEWS, SPICE_LEVELS } from "./menu";

/**
 * The shape of a page sent by the editor. Links may still be unfinished in a draft; publishing checks each of them
 * (see checkLink). Colours are strict #rrggbb because they go into style attributes.
 */
const imageId = z.string().uuid().nullable();
const hex = hexColor.transform((c) => c.toLowerCase());
const line = (max: number) => z.string().max(max).transform((s) => s.replace(/\s+/g, " ").trim());

const itemId = z.string().regex(/^[A-Za-z0-9-]{6,40}$/);
const price = z.number().int().min(0).max(L.price);
const choices = (max: number, least: number) => z.array(z.object({ name: line(L.choice).pipe(z.string().min(1, "Every size and extra needs a name")), price: price.min(least) })).max(max);
const menuItem = z.object({
  id: itemId,
  name: line(L.itemName).pipe(z.string().min(1, "Every item needs a name")),
  category: line(L.category).transform((s) => s || "Menu"),
  price: price.nullable(),
  veg: z.enum(["veg", "nonveg"]).nullable(),
  available: z.boolean(),
  description: line(L.itemDescription),
  pair: itemId.nullable(),
  hi: z.object({ name: line(L.itemName), description: line(L.itemDescription) }).optional(),
  image: imageId.optional(),
  ingredients: line(L.ingredients).optional(),
  allergens: z.array(z.enum(ALLERGENS)).max(ALLERGENS.length).optional(),
  spice: z.enum(SPICE_LEVELS).optional(),
  badges: z.array(z.enum(DISH_BADGES)).max(DISH_BADGES.length).optional(),
  // A size is what the guest pays, so it needs a price; an extra may be free.
  sizes: choices(L.sizes, 1).optional(),
  addons: choices(L.addons, 0).optional(),
});

export const pageDocSchema: z.ZodType<PageDoc, unknown> = z
  .object({
    name: line(L.name),
    tagline: line(L.tagline),
    about: z.string().max(L.about).transform((s) => s.trim()),
    logo: imageId,
    logoShape: z.enum(LOGO_SHAPES),
    cover: imageId,
    theme: z.enum(PAGE_THEMES),
    colours: z.object({ bg: hex, bg2: hex.nullable(), text: hex, button: hex, buttonText: hex }),
    shape: z.enum(BUTTON_SHAPES),
    fill: z.enum(BUTTON_FILLS),
    layout: z.enum(PAGE_LAYOUTS),
    font: z.enum(PAGE_FONTS),
    highlight: z.string().max(40).nullable(),
    links: z
      .array(
        z.object({
          id: z.string().regex(/^[A-Za-z0-9-]{6,40}$/),
          platform: z.string().regex(/^[a-z0-9_-]{1,40}$/),
          value: z.string().max(L.value).transform((s) => s.trim()),
          name: line(L.person).optional(),
          email: z.string().max(254).transform((s) => s.trim()).optional(),
          label: line(L.label),
          on: z.boolean(),
          icon: imageId.optional(),
        }),
      )
      .max(L.links),
    menu: z
      .object({
        pages: z.array(z.string().uuid()).max(L.menuPages),
        off: z.boolean(),
        smart: z.boolean().optional(),
        items: z.array(menuItem).max(L.menuItems).optional(),
        categoriesHi: z.array(z.object({ name: line(L.category), hi: line(L.category) })).max(L.menuItems).optional(),
        view: z.enum(MENU_VIEWS).optional(),
        theme: z.enum(MENU_THEMES).optional(),
      })
      .optional(),
  })
  .refine((d) => new Set(d.links.map((l) => l.id)).size === d.links.length, "Two links have the same id")
  .refine((d) => !d.menu || new Set(d.menu.pages).size === d.menu.pages.length, "A menu page is there twice")
  .refine((d) => !d.menu?.items || new Set(d.menu.items.map((x) => x.id)).size === d.menu.items.length, "Two menu items have the same id")
  .transform((d) => ({ ...d, highlight: d.links.some((l) => l.id === d.highlight) ? d.highlight : null, ...(d.menu ? { menu: tidyMenu(d.menu) } : {}) }));

/** "Goes well with" may only point at another item that is still on the menu. */
function tidyMenu<M extends { items?: { id: string; pair: string | null }[] }>(menu: M): M {
  if (!menu.items) return menu;
  const ids = new Set(menu.items.map((x) => x.id));
  return { ...menu, items: menu.items.map((x) => (x.pair && (x.pair === x.id || !ids.has(x.pair)) ? { ...x, pair: null } : x)) };
}

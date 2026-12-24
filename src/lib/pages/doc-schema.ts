import { z } from "zod";
import { hexColor } from "@/lib/qr/style";
import { BUTTON_FILLS, BUTTON_SHAPES, LOGO_SHAPES, PAGE_FONTS, PAGE_LAYOUTS, PAGE_LIMITS as L, PAGE_THEMES, type PageDoc } from "./doc";

/**
 * The shape of a page sent by the editor. Links may still be unfinished in a draft; publishing checks each of them
 * (see checkLink). Colours are strict #rrggbb because they go into style attributes.
 */
const imageId = z.string().uuid().nullable();
const hex = hexColor.transform((c) => c.toLowerCase());
const line = (max: number) => z.string().max(max).transform((s) => s.replace(/\s+/g, " ").trim());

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
    menu: z.object({ pages: z.array(z.string().uuid()).max(L.menuPages), off: z.boolean() }).optional(),
  })
  .refine((d) => new Set(d.links.map((l) => l.id)).size === d.links.length, "Two links have the same id")
  .refine((d) => !d.menu || new Set(d.menu.pages).size === d.menu.pages.length, "A menu page is there twice")
  .transform((d) => ({ ...d, highlight: d.links.some((l) => l.id === d.highlight) ? d.highlight : null }));

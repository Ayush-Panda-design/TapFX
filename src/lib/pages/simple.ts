import { EMPTY_PAGE, PAGE_LIMITS as L, type PageDoc, type PageLink } from "./doc";

/**
 * The simple forms for a free menu (guide page 14) and a business card (guide page 18), turned into a page. The
 * owner can later open the full editor for colours and more buttons; these forms only touch their own fields, so
 * anything added there is kept. Client-safe: no server settings.
 */

const one = (s: string, max: number) => s.replace(/\s+/g, " ").trim().slice(0, max);

/** Sets the first link of `platform` (adding it if missing); an empty value switches it off. */
function setLink(links: PageLink[], platform: string, label: string, patch: Partial<PageLink> & { value: string }, newId: () => string): PageLink[] {
  const i = links.findIndex((l) => l.platform === platform);
  const on = patch.value.trim() !== "";
  if (i < 0) return on ? [...links, { id: newId(), platform, label, on, ...patch }] : links;
  return links.map((l, j) => (j === i ? { ...l, ...patch, on } : l));
}

const value = (doc: PageDoc, platform: string) => {
  const l = doc.links.find((x) => x.platform === platform);
  return l?.on ? l.value : "";
};

export type MenuForm = { name: string; phone: string; whatsapp: boolean; map: string; logo: string | null; pages: string[]; off: boolean };

export function menuForm(doc: PageDoc): MenuForm {
  const phone = value(doc, "call");
  return { name: doc.name, phone, whatsapp: !phone || value(doc, "whatsapp") !== "", map: value(doc, "location"), logo: doc.logo, pages: doc.menu?.pages ?? [], off: doc.menu?.off ?? false };
}

export function menuDoc(base: PageDoc | null, f: MenuForm, newId: () => string): PageDoc {
  const doc = base ?? { ...EMPTY_PAGE, tagline: "Menu" };
  let links = setLink(doc.links, "call", "Call us", { value: f.phone }, newId);
  links = setLink(links, "whatsapp", "WhatsApp", { value: f.whatsapp ? f.phone : "" }, newId);
  links = setLink(links, "location", "Find us", { value: f.map }, newId);
  return { ...doc, name: one(f.name, L.name), logo: f.logo, links, menu: { ...doc.menu, pages: f.pages.slice(0, L.menuPages), off: f.off } };
}

export type BusinessForm = { photo: string | null; name: string; business: string; about: string; phone: string; email: string; whatsapp: boolean };

export function businessForm(doc: PageDoc): BusinessForm {
  const contact = doc.links.find((l) => l.platform === "contact");
  const phone = contact?.value ?? value(doc, "call");
  return { photo: doc.logo, name: doc.name, business: doc.tagline, about: doc.about, phone, email: contact?.email ?? value(doc, "email"), whatsapp: !phone || value(doc, "whatsapp") !== "" };
}

/** Name and business on top, "Save contact" first and larger, then Call, WhatsApp and Email (guide page 19). */
export function businessDoc(base: PageDoc | null, f: BusinessForm, newId: () => string): PageDoc {
  const doc = base ?? EMPTY_PAGE;
  const name = one(f.name, L.name);
  const email = f.email.trim();
  let links = setLink(doc.links, "contact", "Save contact", { value: f.phone, name: name.slice(0, L.person), email }, newId);
  links = setLink(links, "call", "Call", { value: f.phone }, newId);
  links = setLink(links, "whatsapp", "WhatsApp", { value: f.whatsapp ? f.phone : "" }, newId);
  links = setLink(links, "email", "Email", { value: email }, newId);
  const contact = links.find((l) => l.platform === "contact" && l.on);
  return { ...doc, logo: f.photo, name, tagline: one(f.business, L.tagline), about: f.about.trim().slice(0, L.about), links, highlight: doc.highlight ?? contact?.id ?? null };
}

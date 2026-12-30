import { and, asc, count, desc, eq, inArray, isNotNull, isNull, lt, ne, notInArray, or, sql, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import type { CardRow, OrderRow } from "@/db/schema";
import { dataUriBytes } from "@/lib/cards/assets";
import type { Tx } from "@/lib/cards/service";
import { newId } from "@/lib/ids";
import { assertDestinationAllowed } from "@/lib/safe-url";
import type { SessionUser } from "@/lib/session";
import { coloursFromBrand, EMPTY_PAGE, hasLinkPage, PAGE_LIMITS, type PageDoc, type PageLink } from "./doc";
import { processPageImage, type ImageKind } from "./images";
import { DISH_TAP } from "./menu";
import { businessDoc } from "./simple";
import { BUILT_IN, checkLink, linkHref, recognise, type Platform } from "./platforms";

const c = schema.cards;
const p = schema.cardPages;
const img = schema.pageImages;

/**
 * Who may edit a card's page (guide page 28): the admin any card, an owner their own cards, and a client the cards
 * transferred to them until the customer activates them. Part of every query here, never a separate check.
 */
export function canEditCard(user: Pick<SessionUser, "id" | "role">): SQL {
  if (user.role === "admin") return sql`true`;
  const own = eq(c.ownerUserId, user.id);
  if (user.role !== "client") return own;
  return or(own, and(eq(c.clientUserId, user.id), eq(c.state, "with_client"), isNull(c.ownerUserId)))!;
}

/** Built-in platforms with the admin's changes, then the platforms the admin added. */
export async function loadPlatforms(): Promise<Platform[]> {
  const rows = await db.select().from(schema.linkPlatforms).orderBy(asc(schema.linkPlatforms.createdAt));
  const byId = new Map(rows.map((r) => [r.id, r]));
  const builtIn: Platform[] = BUILT_IN.map((b) => ({ ...b, hidden: byId.get(b.id)?.hidden ?? false, iconImage: byId.get(b.id)?.iconImageId ?? null }));
  const added: Platform[] = rows
    .filter((r) => r.name && r.urlFormat)
    .map((r) => ({ id: r.id, name: r.name!, label: r.name!, field: `${r.name} username or ID`, placeholder: "", hidden: r.hidden, iconImage: r.iconImageId, urlFormat: r.urlFormat! }));
  return [...builtIn, ...added];
}

const newLink = (platform: string, value = "", label?: string): PageLink => ({ id: newId(), platform, value, label: label ?? BUILT_IN.find((b) => b.id === platform)?.label ?? "", on: true });

const linkFromUrl = (url: string): PageLink => {
  const r = recognise(url);
  return r ? { ...newLink(r.platform, r.value), ...(r.name ? { name: r.name } : {}) } : newLink("website", url);
};

/** What the editor shows before anything was saved: the card's present link and the links most businesses want. */
export function starterPage(card: Pick<CardRow, "destination" | "type">): PageDoc {
  if (card.type === "menu") return { ...EMPTY_PAGE, tagline: "Menu", links: [newLink("call"), newLink("whatsapp"), newLink("location")], menu: { pages: [], off: false } };
  if (card.type === "business") return { ...EMPTY_PAGE, links: [newLink("contact"), newLink("call"), newLink("whatsapp"), newLink("location")] };
  const links = card.destination ? [linkFromUrl(card.destination)] : [];
  for (const id of ["google_review", "whatsapp", "instagram", "location"]) if (!links.some((l) => l.platform === id)) links.push(newLink(id));
  return { ...EMPTY_PAGE, links };
}

/** The page as its editor needs it, for one card this person may edit. `where` picks the card. */
export async function loadPageForEdit(user: SessionUser, where: SQL) {
  const [row] = await db
    .select({ card: c, page: p, editor: schema.users.email })
    .from(c)
    .leftJoin(p, eq(p.cardId, c.id))
    .leftJoin(schema.users, eq(schema.users.id, p.updatedBy))
    .where(and(where, canEditCard(user)))
    .limit(1);
  if (!row || !hasLinkPage(row.card.type)) return null;
  return {
    card: row.card,
    draft: row.page?.draft ?? starterPage(row.card),
    published: row.page?.published ?? null,
    publishedAt: row.page?.publishedAt ?? null,
    poweredBy: row.page?.poweredBy ?? true,
    version: row.page?.version ?? 0,
    updatedAt: row.page?.updatedAt ?? null,
    updatedBy: row.editor,
    platforms: await loadPlatforms(),
  };
}

const imageIds = (...docs: (PageDoc | null | undefined)[]) =>
  [...new Set(docs.flatMap((d) => (d ? [d.logo, d.cover, ...d.links.map((l) => l.icon ?? null), ...(d.menu?.pages ?? []), ...(d.menu?.items ?? []).map((x) => x.image ?? null)] : [])).filter((x): x is string => !!x))];

/** The published copy: switched-on, filled-in links only, each one checked. Or the first problem, in words. */
export function preparePublish(doc: PageDoc, platforms: Platform[]): { ok: true; doc: PageDoc } | { ok: false; error: string; linkId?: string } {
  if (!doc.name) return { ok: false, error: doc.menu ? "Add the name of your restaurant or shop." : "Add your business name before you publish." };
  if (doc.menu && !doc.menu.pages.length && !(doc.menu.smart && doc.menu.items?.length)) return { ok: false, error: "Add a photo of your menu before you save." };
  const byId = new Map(platforms.map((x) => [x.id, x]));
  const links: PageLink[] = [];
  for (const l of doc.links) {
    if (!l.on) continue;
    const platform = byId.get(l.platform);
    const r = checkLink(l, platform);
    if (r.state === "empty") continue;
    const title = l.label || platform?.name || "Link";
    if (r.state === "bad") return { ok: false, error: `${title}: ${r.error}`, linkId: l.id };
    const href = linkHref(r.link, platform?.urlFormat);
    if (href?.startsWith("https:")) {
      try {
        assertDestinationAllowed(href);
      } catch (e) {
        return { ok: false, error: `${title}: ${e instanceof Error ? e.message : "that link is not allowed."}`, linkId: l.id };
      }
    }
    links.push(r.link);
  }
  // A menu is its photos; its buttons (call, WhatsApp, map) are optional.
  if (!links.length && !doc.menu) return { ok: false, error: "Add at least one link before you publish." };
  return { ok: true, doc: { ...doc, links, highlight: links.some((l) => l.id === doc.highlight) ? doc.highlight : null } };
}

export type SaveResult =
  | { ok: true; version: number; updatedAt: number; publishedAt: number | null; published: PageDoc | null; live: boolean }
  | { ok: false; reason: "not_found" | "conflict" }
  | { ok: false; reason: "invalid"; error: string; linkId?: string };

/**
 * Saves the draft and, with `publish`, puts it live and makes the card open it. The card row is locked with the
 * permission in the same query, so a client whose customer activates the card at this moment can no longer save.
 */
export async function savePage(input: { user: SessionUser; cardId: string; doc: PageDoc; publish: boolean; version: number; poweredBy?: boolean }): Promise<SaveResult> {
  const { user, doc } = input;
  const ready = input.publish ? preparePublish(doc, await loadPlatforms()) : null;
  if (ready && !ready.ok) return { ok: false, reason: "invalid", error: ready.error, linkId: ready.linkId };
  return db.transaction(async (tx) => {
    const [card] = await tx.select().from(c).where(and(eq(c.id, input.cardId), canEditCard(user))).limit(1).for("update");
    if (!card || !hasLinkPage(card.type)) return { ok: false as const, reason: "not_found" as const };
    const [page] = await tx.select().from(p).where(eq(p.cardId, card.id)).limit(1);
    if ((page?.version ?? 0) !== input.version) return { ok: false as const, reason: "conflict" as const };

    // A page may only show pictures uploaded for its own card.
    const used = imageIds(doc);
    if (used.length) {
      const [{ n }] = await tx.select({ n: count() }).from(img).where(and(inArray(img.id, used), eq(img.cardId, card.id)));
      if (n !== used.length) return { ok: false as const, reason: "invalid" as const, error: "A picture is missing. Upload it again." };
    }

    const at = Date.now();
    const published = ready ? ready.doc : (page?.published ?? null);
    const publishedAt = ready ? at : (page?.publishedAt ?? null);
    const version = input.version + 1;
    const poweredBy = user.role === "admin" && input.poweredBy !== undefined ? input.poweredBy : (page?.poweredBy ?? true);
    const row = { draft: doc, published, publishedAt, poweredBy, version, updatedBy: user.id, updatedAt: at };
    await tx.insert(p).values({ cardId: card.id, ...row }).onConflictDoUpdate({ target: p.cardId, set: row });
    if (ready) {
      await tx.update(c).set({ opens: "page", updatedAt: at }).where(eq(c.id, card.id));
      await tx.insert(schema.cardEvents).values({ cardId: card.id, action: "page_published", detail: { links: String(ready.doc.links.length) }, byUserId: user.id, at });
    }
    // Pictures no version uses any more. The day's grace keeps one that another tab has just uploaded.
    const keep = imageIds(doc, published);
    await tx.delete(img).where(and(eq(img.cardId, card.id), lt(img.createdAt, at - 24 * 60 * 60 * 1000), keep.length ? notInArray(img.id, keep) : undefined));
    return { ok: true as const, version, updatedAt: at, publishedAt, published, live: ready !== null && card.state === "active" && !card.stoppedAt };
  });
}

/** Makes the card open its published page again after it was set to one link. False if there is no such page. */
export async function openPageAgain(cardId: string, user: SessionUser): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [card] = await tx.select().from(c).where(and(eq(c.id, cardId), canEditCard(user))).limit(1).for("update");
    if (!card || !hasLinkPage(card.type)) return false;
    if (card.opens === "page") return true;
    const [page] = await tx.select({ id: p.cardId }).from(p).where(and(eq(p.cardId, card.id), isNotNull(p.published))).limit(1);
    if (!page) return false;
    await tx.update(c).set({ opens: "page", updatedAt: Date.now() }).where(eq(c.id, card.id));
    await tx.insert(schema.cardEvents).values({ cardId: card.id, action: "opens_page", detail: {}, byUserId: user.id });
    return true;
  });
}

/** Most pictures kept for one card, so nobody can fill the database. */
const MAX_IMAGES = 60;
/** A menu also has a photo for each dish. */
const MAX_MENU_IMAGES = 200;

export async function addPageImage(user: SessionUser, cardId: string, kind: ImageKind, file: Buffer): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const [card] = await db.select({ id: c.id, type: c.type }).from(c).where(and(eq(c.id, cardId), canEditCard(user))).limit(1);
  if (!card || !hasLinkPage(card.type)) return { ok: false, error: "Card not found." };
  const [{ n }] = await db.select({ n: count() }).from(img).where(eq(img.cardId, card.id));
  if (n >= (card.type === "menu" ? MAX_MENU_IMAGES : MAX_IMAGES)) return { ok: false, error: "This card has as many pictures as it can hold. Remove some, save, and try again tomorrow." };
  if (kind === "dish" && card.type !== "menu") return { ok: false, error: "Dish photos are for menus." };
  const bytes = await processPageImage(file, kind);
  if (!bytes) return { ok: false, error: "That picture could not be read. Use a PNG, JPG or SVG file." };
  const id = newId();
  await db.insert(img).values({ id, cardId: card.id, mime: "image/webp", bytes });
  return { ok: true, id };
}

/**
 * Cards made from a paid order arrive with their page ready (guide page 10: TapFX "creates the card and its
 * multi-link page"): the name, logo, colours and links from checkout, published, for the customer to change later.
 */
export async function createPagesForOrder(tx: Tx, cards: Pick<CardRow, "id" | "type">[], order: Pick<OrderRow, "details" | "product">, byUserId: string) {
  const d = order.details;
  // A menu page needs the menu photos, which the customer adds; it is published when they save it.
  if (order.product === "menu") return;
  const links: PageLink[] = [];
  for (const key of ["link1", "link2", "link3", "link4", "website"]) {
    if (!d[key]) continue;
    const l = linkFromUrl(d[key]);
    // Two plain websites would look the same, so show the site's name instead.
    if (l.platform === "website" && links.some((x) => x.platform === "website")) l.label = new URL(l.value).hostname.replace(/^www\./, "").slice(0, PAGE_LIMITS.label);
    links.push(l);
  }
  const base: PageDoc =
    order.product === "business"
      ? // The business profile (guide page 19): Save contact, Call and Email from the card's details, then the website.
        (() => {
          const doc = businessDoc(null, { photo: null, name: d.name ?? "", business: d.jobTitle ?? "", about: "", phone: d.phone ?? "", email: d.cardEmail ?? "", whatsapp: false }, newId);
          return { ...doc, links: [...doc.links, ...links.filter((l) => l.platform !== "email")] };
        })()
      : {
          ...EMPTY_PAGE,
          name: (d.name ?? "").replace(/\s+/g, " ").trim().slice(0, PAGE_LIMITS.name),
          ...(d.colour1 ? { theme: "custom" as const, colours: coloursFromBrand(d.colour1) } : {}),
          links,
        };
  const ready = preparePublish(base, BUILT_IN);
  if (!ready.ok) return;
  const logo = d.logo ? await processPageImage(dataUriBytes(d.logo), "logo") : null;
  const at = Date.now();
  for (const card of cards) {
    if (!hasLinkPage(card.type)) continue;
    let logoId: string | null = null;
    if (logo) {
      logoId = newId();
      await tx.insert(img).values({ id: logoId, cardId: card.id, mime: "image/webp", bytes: logo });
    }
    const doc = { ...ready.doc, logo: logoId };
    await tx.insert(p).values({ cardId: card.id, draft: doc, published: doc, publishedAt: at, updatedBy: byUserId, updatedAt: at });
    await tx.update(c).set({ opens: "page", updatedAt: at }).where(eq(c.id, card.id));
    await tx.insert(schema.cardEvents).values({ cardId: card.id, action: "page_published", detail: { links: String(links.length) }, byUserId, at });
  }
}

/** A card's published page, for visitors. Drafts are never read here. */
export async function loadPublicPage(shortCode: string) {
  const [row] = await db
    .select({ cardId: c.id, type: c.type, state: c.state, stoppedAt: c.stoppedAt, ownerUserId: c.ownerUserId, activatedAt: c.activatedAt, doc: p.published, poweredBy: p.poweredBy })
    .from(c)
    .leftJoin(p, eq(p.cardId, c.id))
    .where(eq(c.shortCode, shortCode))
    .limit(1);
  return row ?? null;
}

/** Taps per link over the last 30 days, most tapped first, named as the page names them now. */
export async function topLinks(cardId: string, since: number) {
  const t = schema.pageTaps;
  const [rows, [page], platforms] = await Promise.all([
    db.select({ linkId: t.linkId, platform: sql<string>`max(${t.platform})`, n: count() }).from(t).where(and(eq(t.cardId, cardId), ne(t.platform, DISH_TAP), sql`${t.ts} >= ${since}`)).groupBy(t.linkId).orderBy(desc(count())).limit(10),
    db.select({ doc: p.published }).from(p).where(eq(p.cardId, cardId)).limit(1),
    loadPlatforms(),
  ]);
  const label = (r: (typeof rows)[number]) => page?.doc?.links.find((l) => l.id === r.linkId)?.label ?? `${platforms.find((x) => x.id === r.platform)?.name ?? "Link"} (removed)`;
  return rows.map((r) => ({ id: r.linkId, label: label(r), n: r.n }));
}

/** The dishes guests opened most since then, by their names on the menu now. */
export async function topDishes(cardId: string, since: number) {
  const t = schema.pageTaps;
  const [rows, [page]] = await Promise.all([
    db.select({ id: t.linkId, n: count() }).from(t).where(and(eq(t.cardId, cardId), eq(t.platform, DISH_TAP), sql`${t.ts} >= ${since}`)).groupBy(t.linkId).orderBy(desc(count())).limit(10),
    db.select({ doc: p.published }).from(p).where(eq(p.cardId, cardId)).limit(1),
  ]);
  const names = new Map(page?.doc?.menu?.items?.map((x) => [x.id, x.name]));
  return rows.map((r) => ({ ...r, label: names.get(r.id) ?? "Removed dish" }));
}

/** Whether the card has a published page to go back to. */
export async function hasPublishedPage(cardId: string): Promise<boolean> {
  const [row] = await db.select({ id: p.cardId }).from(p).where(and(eq(p.cardId, cardId), isNotNull(p.published))).limit(1);
  return !!row;
}

// --- The admin's platform list (guide page 29: "add or hide a platform (name, icon file, link format)") ---

const lp = schema.linkPlatforms;

export async function setPlatformHidden(id: string, hidden: boolean) {
  await db.insert(lp).values({ id, hidden }).onConflictDoUpdate({ target: lp.id, set: { hidden } });
}

/** A new icon file for a platform, or null to go back to the built-in icon. */
export async function setPlatformIcon(id: string, file: Buffer | null): Promise<{ ok: true } | { ok: false; error: string }> {
  let iconImageId: string | null = null;
  if (file) {
    const bytes = await processPageImage(file, "icon");
    if (!bytes) return { ok: false, error: "That icon could not be read. Use a PNG, JPG or SVG file." };
    iconImageId = newId();
    await db.insert(img).values({ id: iconImageId, cardId: null, mime: "image/webp", bytes });
  }
  const [old] = await db.select({ icon: lp.iconImageId }).from(lp).where(eq(lp.id, id)).limit(1);
  await db.insert(lp).values({ id, iconImageId }).onConflictDoUpdate({ target: lp.id, set: { iconImageId } });
  // Pages that showed the old icon load the new id, so the old file is no longer needed.
  if (old?.icon) await db.delete(img).where(and(eq(img.id, old.icon), isNull(img.cardId)));
  return { ok: true };
}

export async function addPlatform(input: { id: string; name: string; urlFormat: string; icon: Buffer | null }): Promise<{ ok: true } | { ok: false; error: string }> {
  const [taken] = await db.select({ id: lp.id }).from(lp).where(eq(lp.id, input.id)).limit(1);
  if (taken || BUILT_IN.some((b) => b.id === input.id)) return { ok: false, error: "There is already a platform with this name." };
  let iconImageId: string | null = null;
  if (input.icon) {
    const bytes = await processPageImage(input.icon, "icon");
    if (!bytes) return { ok: false, error: "That icon could not be read. Use a PNG, JPG or SVG file." };
    iconImageId = newId();
    await db.insert(img).values({ id: iconImageId, cardId: null, mime: "image/webp", bytes });
  }
  await db.insert(lp).values({ id: input.id, name: input.name, urlFormat: input.urlFormat, iconImageId });
  return { ok: true };
}

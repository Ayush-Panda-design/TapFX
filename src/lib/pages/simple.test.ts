import { beforeAll, describe, expect, it, vi } from "vitest";
import { businessDoc, businessForm, menuDoc, menuForm } from "./simple";

beforeAll(() => {
  vi.stubEnv("DATABASE_URL", "postgres://test:test@localhost:5432/test");
  vi.stubEnv("APP_URL", "https://tapfx.in");
  vi.stubEnv("IP_HASH_SALT", "test-salt-test-salt-test-salt-1234");
});

let n = 0;
const id = () => `link-${++n}-test`;
const PAGE = "11111111-1111-4111-8111-111111111111";
const PAGE2 = "22222222-2222-4222-8222-222222222222";

describe("free business card (guide page 19)", () => {
  const form = { photo: null, name: " Asha  Rao ", business: "Asha's Cafe", about: "Fresh coffee.", phone: "+91 98765 43210", email: "", whatsapp: true };

  it("puts Save contact first, then Call and WhatsApp from one number", () => {
    const doc = businessDoc(null, form, id);
    expect(doc.name).toBe("Asha Rao");
    expect(doc.tagline).toBe("Asha's Cafe");
    expect(doc.links.filter((l) => l.on).map((l) => l.platform)).toEqual(["contact", "call", "whatsapp"]);
    const contact = doc.links[0];
    expect(contact).toMatchObject({ value: "+91 98765 43210", name: "Asha Rao" });
    expect(doc.highlight).toBe(contact.id);
  });

  it("reads back what it wrote, and keeps buttons added in the full editor", () => {
    const doc = businessDoc(null, form, id);
    const extra = { id: "insta-123456", platform: "instagram", value: "ashacafe", label: "Instagram", on: true };
    const edited = businessDoc({ ...doc, links: [...doc.links, extra] }, { ...businessForm(doc), whatsapp: false, email: "asha@example.com" }, id);
    expect(edited.links.find((l) => l.platform === "whatsapp")?.on).toBe(false);
    expect(edited.links.find((l) => l.platform === "email")).toMatchObject({ on: true, value: "asha@example.com" });
    expect(edited.links).toContainEqual(extra);
    expect(businessForm(edited)).toMatchObject({ name: "Asha Rao", phone: "+91 98765 43210", email: "asha@example.com", whatsapp: false });
  });

  it("publishes as a page", async () => {
    const { preparePublish } = await import("./service");
    const { BUILT_IN } = await import("./platforms");
    const r = preparePublish(businessDoc(null, form, id), BUILT_IN);
    expect(r.ok).toBe(true);
  });
});

describe("free photo menu (guide page 14)", () => {
  const form = { name: "Sample Cafe", phone: "", whatsapp: true, map: "", logo: null, pages: [PAGE, PAGE2], off: false };

  it("is its pages in order, with optional contact buttons", async () => {
    const doc = menuDoc(null, form, id);
    expect(doc.menu).toEqual({ pages: [PAGE, PAGE2], off: false });
    expect(doc.links.every((l) => !l.on)).toBe(true);
    const { preparePublish } = await import("./service");
    const { BUILT_IN } = await import("./platforms");
    // A menu needs no buttons, but it needs its photos.
    expect(preparePublish(doc, BUILT_IN).ok).toBe(true);
    const empty = preparePublish({ ...doc, menu: { pages: [], off: false } }, BUILT_IN);
    expect(empty.ok).toBe(false);
  });

  it("switches off without losing its pages", () => {
    const doc = menuDoc(null, { ...form, phone: "+91 98765 43210" }, id);
    const off = menuDoc(doc, { ...menuForm(doc), off: true }, id);
    expect(off.menu).toEqual({ pages: [PAGE, PAGE2], off: true });
    expect(off.links.find((l) => l.platform === "call")).toMatchObject({ on: true, value: "+91 98765 43210" });
  });

  it("the page check allows at most 12 pages, each once", async () => {
    const { pageDocSchema } = await import("./doc-schema");
    const doc = menuDoc(null, form, id);
    expect(pageDocSchema.safeParse(doc).success).toBe(true);
    expect(pageDocSchema.safeParse({ ...doc, menu: { pages: [PAGE, PAGE], off: false } }).success).toBe(false);
    expect(pageDocSchema.safeParse({ ...doc, menu: { pages: Array.from({ length: 13 }, () => crypto.randomUUID()), off: false } }).success).toBe(false);
    expect(pageDocSchema.safeParse({ ...doc, menu: { pages: ["../etc/passwd"], off: false } }).success).toBe(false);
  });
});

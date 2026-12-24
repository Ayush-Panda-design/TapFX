import { beforeAll, describe, expect, it, vi } from "vitest";
import { coloursFromBrand, EMPTY_PAGE, mainColour, READY_COLOURS, readingProblems, THEME_COLOURS, visibleOrder, type PageDoc, type PageLink } from "./doc";
import { pageDocSchema } from "./doc-schema";
import { BUILT_IN, checkLink, checkValue, linkHref, recognise, validUrlFormat } from "./platforms";

beforeAll(() => {
  vi.stubEnv("DATABASE_URL", "postgres://test:test@localhost:5432/test");
  vi.stubEnv("APP_URL", "https://tapfx.example.com");
  vi.stubEnv("IP_HASH_SALT", "test-salt-test-salt-test-salt-1234");
  vi.stubEnv("NODE_ENV", "production");
});

const value = (platform: string, raw: string) => {
  const r = checkValue(platform, raw);
  return r.ok ? r.value : `ERROR: ${r.error}`;
};
const link = (platform: string, v: string, extra: Partial<PageLink> = {}): PageLink => ({ id: `id-${platform}-1`, platform, value: v, label: "", on: true, ...extra });

describe("what owners type for each platform (guide page 29)", () => {
  it("tidies numbers, usernames and pasted profile links", () => {
    expect(value("whatsapp", "98765 43210")).toBe("+919876543210");
    expect(value("whatsapp", "https://wa.me/919876543210")).toBe("+919876543210");
    expect(value("instagram", "https://www.instagram.com/sample.salon/")).toBe("sample.salon");
    expect(value("instagram", "@sample.salon")).toBe("sample.salon");
    expect(value("youtube", "youtube.com/@MyChannel")).toBe("@MyChannel");
    expect(value("youtube", "MyChannel")).toBe("@MyChannel");
    expect(value("x", "https://twitter.com/tapfx")).toBe("tapfx");
    expect(value("telegram", "t.me/tapfx_india")).toBe("tapfx_india");
    expect(value("snapchat", "https://www.snapchat.com/add/tapfx.in")).toBe("tapfx.in");
    expect(value("facebook", "samplesalon")).toBe("https://www.facebook.com/samplesalon");
    expect(value("linkedin", "company/tapfx")).toBe("https://www.linkedin.com/company/tapfx");
    expect(value("email", "Hello@Example.COM")).toBe("hello@example.com");
    expect(value("upi", "shop@okicici")).toBe("shop@okicici");
    expect(value("website", "http://example.com/menu")).toBe("https://example.com/menu");
  });

  it("takes shop landlines and toll-free numbers for Call", () => {
    expect(value("call", "+91 98765 43210")).toBe("+919876543210");
    expect(value("call", "022 1234 5678")).toBe("+912212345678");
    expect(value("call", "1800 123 4567")).toBe("18001234567");
    expect(value("call", "12345")).toMatch(/^ERROR/);
  });

  it("refuses what is not that platform, and anything but web links", () => {
    expect(value("instagram", "https://evil.example.com/sample")).toMatch(/^ERROR/);
    expect(value("instagram", "two words")).toMatch(/^ERROR/);
    expect(value("google_review", "https://evil.example.com/review")).toMatch(/^ERROR/);
    expect(value("location", "https://example.com/map")).toMatch(/^ERROR/);
    expect(value("website", "javascript:alert(1)")).toMatch(/^ERROR/);
    expect(value("website", "data:text/html,hi")).toMatch(/^ERROR/);
    expect(value("custom", "https://user:pass@example.com")).toMatch(/^ERROR/);
    expect(value("upi", "shop@")).toMatch(/^ERROR/);
    expect(value("email", "not an email")).toMatch(/^ERROR/);
    expect(value("whatsapp", "")).toMatch(/^ERROR/);
    expect(value("unknown-platform", "abc")).toMatch(/^ERROR/);
  });

  it("takes a Google review link or a Place ID", () => {
    expect(value("google_review", "https://g.page/r/CabcDEF123/review")).toBe("https://g.page/r/CabcDEF123/review");
    expect(value("google_review", "ChIJN1t_tDeuEmsRUsoyG83frY4")).toBe("ChIJN1t_tDeuEmsRUsoyG83frY4");
    expect(value("location", "https://maps.app.goo.gl/AbCd123")).toBe("https://maps.app.goo.gl/AbCd123");
  });
});

describe("the links buttons open", () => {
  it("builds each platform's address", () => {
    expect(linkHref(link("whatsapp", "+919876543210"))).toBe("https://wa.me/919876543210");
    expect(linkHref(link("instagram", "sample.salon"))).toBe("https://www.instagram.com/sample.salon");
    expect(linkHref(link("youtube", "@MyChannel"))).toBe("https://www.youtube.com/@MyChannel");
    expect(linkHref(link("x", "tapfx"))).toBe("https://x.com/tapfx");
    expect(linkHref(link("telegram", "tapfx_india"))).toBe("https://t.me/tapfx_india");
    expect(linkHref(link("snapchat", "tapfx.in"))).toBe("https://www.snapchat.com/add/tapfx.in");
    expect(linkHref(link("google_review", "ChIJN1t_tDeuEmsRUsoyG83frY4"))).toBe("https://search.google.com/local/writereview?placeid=ChIJN1t_tDeuEmsRUsoyG83frY4");
    expect(linkHref(link("call", "+919876543210"))).toBe("tel:+919876543210");
    expect(linkHref(link("email", "hello@example.com"))).toBe("mailto:hello@example.com");
    expect(linkHref(link("upi", "shop@okicici", { name: "Sample & Co" }))).toBe("upi://pay?pa=shop@okicici&pn=Sample%20%26%20Co");
    expect(linkHref(link("contact", "+919876543210"))).toBeNull();
  });

  it("only ever makes web, call, email and UPI links", () => {
    const samples: Record<string, string> = {
      google_review: "https://g.page/r/x", whatsapp: "+919876543210", instagram: "a", facebook: "https://facebook.com/a", youtube: "@abc", x: "a", linkedin: "https://linkedin.com/in/a",
      telegram: "abcde", snapchat: "abc", call: "+919876543210", email: "a@b.co", website: "https://a.co", location: "https://maps.app.goo.gl/a", upi: "a@ok", contact: "+919876543210", menu: "https://a.co/menu", custom: "https://a.co",
    };
    for (const p of BUILT_IN) {
      const href = linkHref(link(p.id, samples[p.id], { name: "N" }));
      if (href !== null) expect(href, p.id).toMatch(/^(https:\/\/|tel:|mailto:|upi:\/\/pay\?)/);
    }
    // A value that did not pass its check never becomes a link to somewhere else.
    expect(linkHref(link("website", "javascript:alert(1)"))).toBeNull();
    expect(linkHref(link("facebook", "evil"))).toBeNull();
  });

  it("fills in an admin's own platform, and only after the site's name", () => {
    expect(validUrlFormat("https://www.pinterest.com/{value}")).toBe(true);
    expect(validUrlFormat("https://{value}.example.com/")).toBe(false);
    expect(validUrlFormat("http://example.com/{value}")).toBe(false);
    expect(validUrlFormat("https://example.com/")).toBe(false);
    const f = "https://www.pinterest.com/{value}";
    expect(checkValue("pinterest", "https://www.pinterest.com/samplesalon", f)).toEqual({ ok: true, value: "samplesalon" });
    expect(checkValue("pinterest", "../../evil", f).ok).toBe(false);
    expect(checkValue("pinterest", "https://evil.example.com/x", f).ok).toBe(false);
    expect(linkHref(link("pinterest", "samplesalon"), f)).toBe("https://www.pinterest.com/samplesalon");
  });
});

describe("recognising a pasted link (guide page 28)", () => {
  const r = (s: string) => {
    const x = recognise(s);
    return x && `${x.platform}:${x.value}${x.name ? `:${x.name}` : ""}`;
  };
  it("gives each link its platform and icon", () => {
    expect(r("https://www.instagram.com/sample.salon/")).toBe("instagram:sample.salon");
    expect(r("https://wa.me/919876543210")).toBe("whatsapp:+919876543210");
    expect(r("https://maps.app.goo.gl/AbCd123")).toBe("location:https://maps.app.goo.gl/AbCd123");
    expect(r("https://g.page/r/CabcDEF123/review")).toBe("google_review:https://g.page/r/CabcDEF123/review");
    expect(r("youtube.com/@MyChannel")).toBe("youtube:@MyChannel");
    expect(r("+91 98765 43210")).toBe("call:+919876543210");
    expect(r("hello@example.com")).toBe("email:hello@example.com");
    expect(r("shop@okicici")).toBe("upi:shop@okicici");
    expect(r("upi://pay?pa=shop@okicici&pn=Sample%20Shop")).toBe("upi:shop@okicici:Sample Shop");
    expect(r("https://example.com/menu")).toBe("website:https://example.com/menu");
  });
  it("keeps posts as ordinary links and ignores what is not a link", () => {
    expect(r("https://www.instagram.com/p/Cxyz123/")).toBe("website:https://www.instagram.com/p/Cxyz123/");
    expect(r("https://x.com/tapfx/status/123")).toBe("website:https://x.com/tapfx/status/123");
    expect(r("hello world")).toBeNull();
    expect(r("javascript:alert(1)")).toBeNull();
  });
});

describe("links on a page", () => {
  it("uses the platform's label, and asks for the payee or contact name", () => {
    const wa = checkLink(link("whatsapp", "98765 43210"), BUILT_IN.find((p) => p.id === "whatsapp"));
    expect(wa).toEqual({ state: "ok", link: { id: "id-whatsapp-1", platform: "whatsapp", value: "+919876543210", label: "WhatsApp", on: true } });
    expect(checkLink(link("upi", "shop@okicici"), BUILT_IN.find((p) => p.id === "upi")).state).toBe("bad");
    expect(checkLink(link("contact", "+919876543210", { name: "Asha", email: "nope" }), BUILT_IN.find((p) => p.id === "contact")).state).toBe("bad");
    expect(checkLink(link("call", ""), undefined).state).toBe("empty");
  });

  it("shows the highlighted link first", () => {
    const links = [link("call", "1"), { ...link("email", "2"), id: "top-link" }];
    expect(visibleOrder({ links, highlight: "top-link" }).map((l) => l.id)).toEqual(["top-link", "id-call-1"]);
    expect(visibleOrder({ links, highlight: null })).toEqual(links);
  });

  it("accepts only clean page data from the editor", () => {
    const doc: PageDoc = { ...EMPTY_PAGE, name: "  Sample   Salon ", links: [link("call", "+919876543210")], highlight: "gone" };
    const ok = pageDocSchema.safeParse(doc);
    expect(ok.success && ok.data.name).toBe("Sample Salon");
    expect(ok.success && ok.data.highlight).toBeNull();
    expect(pageDocSchema.safeParse({ ...doc, colours: { ...doc.colours, bg: "red" } }).success).toBe(false);
    expect(pageDocSchema.safeParse({ ...doc, colours: { ...doc.colours, text: "#fff;background:url(x)" } }).success).toBe(false);
    expect(pageDocSchema.safeParse({ ...doc, links: [link("call", "1"), link("call", "2")] }).success).toBe(false);
    expect(pageDocSchema.safeParse({ ...doc, links: Array.from({ length: 31 }, (_, i) => ({ ...link("call", "1"), id: `link-${i}-x` })) }).success).toBe(false);
    expect(pageDocSchema.safeParse({ ...doc, logo: "../../etc/passwd" }).success).toBe(false);
    expect(pageDocSchema.safeParse({ ...doc, font: "comic-sans" }).success).toBe(false);
  });
});

describe("colours that are easy to read (guide page 28)", () => {
  it("passes every ready theme and colour set", () => {
    for (const c of [...Object.values(THEME_COLOURS), ...READY_COLOURS.map((r) => r.colours)]) expect(readingProblems({ colours: c, fill: "filled" }), JSON.stringify(c)).toEqual([]);
  });
  it("warns about text, buttons and outlines that are hard to see", () => {
    const pale = { bg: "#ffffff", bg2: null, text: "#eeeeee", button: "#ffff00", buttonText: "#ffffff" };
    expect(readingProblems({ colours: pale, fill: "filled" })).toHaveLength(2);
    expect(readingProblems({ colours: pale, fill: "outline" })).toHaveLength(2);
    expect(readingProblems({ colours: { ...THEME_COLOURS.light, bg2: "#000000" }, fill: "filled" })).toHaveLength(1);
  });
  it("makes a readable page from any logo colour", () => {
    for (const brand of ["#ffd400", "#a0e0ff", "#10204a", "#e11d48", "#00a86b", "#ffffff", "#000000"]) {
      const c = coloursFromBrand(brand);
      expect(readingProblems({ colours: c, fill: "filled" }), brand).toEqual([]);
    }
  });
  it("finds a logo's main colour", () => {
    const px = (rgba: number[], n: number) => Array.from({ length: n }, () => rgba).flat();
    expect(mainColour([...px([230, 20, 40, 255], 30), ...px([255, 255, 255, 255], 60), ...px([10, 120, 200, 255], 10)])).toBe("#e61428");
    expect(mainColour(px([0, 0, 0, 0], 20))).toBeNull();
    expect(mainColour(px([60, 60, 60, 255], 5))).toBe("#3c3c3c");
  });
});

describe("publishing", () => {
  it("publishes only finished, switched-on links, and needs a name", async () => {
    const { preparePublish } = await import("./service");
    const doc: PageDoc = { ...EMPTY_PAGE, name: "Sample Salon", links: [link("call", "+919876543210"), { ...link("email", ""), id: "empty-one" }, { ...link("x", "tapfx"), id: "off-one", on: false }] };
    const r = preparePublish(doc, BUILT_IN);
    expect(r.ok && r.doc.links.map((l) => l.platform)).toEqual(["call"]);
    expect(preparePublish({ ...doc, name: "" }, BUILT_IN).ok).toBe(false);
    expect(preparePublish({ ...doc, links: [doc.links[1]] }, BUILT_IN).ok).toBe(false);
    const bad = preparePublish({ ...doc, links: [link("instagram", "two words")] }, BUILT_IN);
    expect(!bad.ok && bad.linkId).toBe("id-instagram-1");
  });

  it("starts a new page from the card's link and the links most businesses want", async () => {
    const { starterPage } = await import("./service");
    const p = starterPage({ type: "master", destination: "https://g.page/r/CabcDEF123/review" });
    expect(p.links.map((l) => l.platform)).toEqual(["google_review", "whatsapp", "instagram", "location"]);
    expect(p.links[0].value).toBe("https://g.page/r/CabcDEF123/review");
  });
});

import { createHmac } from "node:crypto";
import { beforeAll, describe, expect, it, vi } from "vitest";

beforeAll(() => {
  vi.stubEnv("DATABASE_URL", "postgres://test:test@localhost:5432/test");
  vi.stubEnv("APP_URL", "https://shop.example.com");
  vi.stubEnv("IP_HASH_SALT", "test-salt-test-salt-test-salt-1234");
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("RAZORPAY_WEBHOOK_SECRET", "whsec_test_123");
});

const form = (o: Record<string, string | File>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.append(k, v);
  return f;
};

describe("order fields", () => {
  it("cleans links: https only, no credentials", async () => {
    const { cleanUrl } = await import("@/lib/clean-url");
    expect(cleanUrl("g.page/r/abc/review")).toBe("https://g.page/r/abc/review");
    expect(cleanUrl("http://example.com/x")).toBe("https://example.com/x");
    for (const bad of ["javascript:alert(1)", "data:text/html,hi", "https://user:pw@example.com", "localhost", "ftp://example.com"]) expect(cleanUrl(bad), bad).toBeNull();
  });

  it("validates each product's fields on the server", async () => {
    const { validateFields } = await import("./validate");
    const { ORDER_FIELDS } = await import("./fields");
    expect(await validateFields(ORDER_FIELDS.common, form({ name: "Cafe", link1: "" }))).toMatchObject({ ok: false });
    expect(await validateFields(ORDER_FIELDS.common, form({ name: "Cafe", link1: "maps.app.goo.gl/x" }))).toEqual({
      ok: true,
      values: { name: "Cafe", link1: "https://maps.app.goo.gl/x" },
    });
    expect(await validateFields(ORDER_FIELDS.master, form({ name: "A", design: "not-a-design", link1: "a.com" }))).toMatchObject({ ok: false });
    expect(await validateFields(ORDER_FIELDS.magic, form({ name: "A", colour1: "red", link1: "a.com" }))).toMatchObject({ ok: false });
  });

  it("refuses a name the card can't be printed with, only where the name is printed", async () => {
    const { validateFields } = await import("./validate");
    const { ORDER_FIELDS } = await import("./fields");
    const hindi = "शर्मा ढाबा";
    const r = await validateFields(ORDER_FIELDS.menu, form({ name: hindi }));
    expect(r).toEqual({ ok: false, error: expect.stringContaining("English letters") });
    expect(await validateFields(ORDER_FIELDS.business, form({ name: "Asha", jobTitle: "डॉक्टर", phone: "9876543210" }))).toMatchObject({ ok: false });
    expect(await validateFields(ORDER_FIELDS.menu, form({ name: "Café Sharma & Sons", notes: hindi }))).toMatchObject({ ok: true });
    expect(await validateFields(ORDER_FIELDS.common, form({ name: hindi, link1: "g.page/x" }))).toMatchObject({ ok: true, values: { name: hindi } });
  });

  it("accepts only real PNG/JPG/WebP logos up to 300 KB", async () => {
    const { validateFields } = await import("./validate");
    const spec = [{ key: "logo", label: "Logo", type: "logo" as const, required: true }];
    const png = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3])], "l.png", { type: "image/png" });
    const r = await validateFields(spec, form({ logo: png }));
    expect(r.ok && r.values.logo.startsWith("data:image/png;base64,")).toBe(true);
    const fake = new File(["<svg onload=alert(1)>"], "l.png", { type: "image/png" });
    expect(await validateFields(spec, form({ logo: fake }))).toMatchObject({ ok: false });
    const svg = new File(["<svg/>"], "l.svg", { type: "image/svg+xml" });
    expect(await validateFields(spec, form({ logo: svg }))).toMatchObject({ ok: false });
    const big = new File([new Uint8Array(300_001).fill(0x89)], "b.png", { type: "image/png" });
    expect(await validateFields(spec, form({ logo: big }))).toMatchObject({ ok: false });
  });

  it("checks delivery details and quantity", async () => {
    const { validateDelivery, parseQuantity } = await import("./validate");
    const ok = { fullName: "A B", contactNumber: "9876543210", line1: "1 Road", city: "Bhubaneswar", state: "Odisha", pincode: "751001" };
    expect(await validateDelivery(form(ok))).toMatchObject({ ok: true, values: { contactNumber: "+919876543210" } });
    expect(await validateDelivery(form({ ...ok, pincode: "012345" }))).toMatchObject({ ok: false });
    expect(await validateDelivery(form({ ...ok, state: "Atlantis" }))).toMatchObject({ ok: false });
    expect([parseQuantity("1"), parseQuantity("50"), parseQuantity("0"), parseQuantity("51"), parseQuantity("2.5"), parseQuantity(null)]).toEqual([1, 50, null, null, null, null]);
  });

  it("prices come from the catalogue", async () => {
    const { quote } = await import("./pricing");
    const { productBySlug, DELIVERY_CHARGE } = await import("@/lib/catalog");
    const p = productBySlug("vehicle")!;
    expect(quote(p, 3)).toEqual({ unitPrice: 200, mrp: 251, quantity: 3, subtotal: 600, deliveryCharge: DELIVERY_CHARGE, total: 600 + DELIVERY_CHARGE });
  });
});

describe("payments", () => {
  it("verifies Razorpay webhook signatures over the raw body", async () => {
    const { verifyWebhook } = await import("@/lib/payments");
    const body = JSON.stringify({ event: "payment_link.paid" });
    const sig = createHmac("sha256", "whsec_test_123").update(body).digest("hex");
    expect(verifyWebhook(body, sig)).toBe(true);
    expect(verifyWebhook(body + " ", sig)).toBe(false);
    expect(verifyWebhook(body, "00")).toBe(false);
    expect(verifyWebhook(body, null)).toBe(false);
  });

  it("never offers the test gateway on the live site", async () => {
    const { paymentMode } = await import("@/lib/payments");
    expect(paymentMode()).toBeNull(); // NODE_ENV=production, no keys, not a preview
  });

  it("only returns to safe pages after login", async () => {
    const { safeNext } = await import("@/lib/safe-next");
    expect(safeNext("/checkout?product=master")).toBe("/checkout?product=master");
    expect(safeNext("/orders/abc")).toBe("/orders/abc");
    for (const bad of ["https://evil.com", "//evil.com", "/admin", "/checkout//evil.com", "/\\evil.com", 42]) expect(safeNext(bad), String(bad)).toBeNull();
  });
});

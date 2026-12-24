import { normalizePhone } from "@/lib/phone";
import { DELIVERY_FIELDS, MAX_QUANTITY, type FieldSpec } from "./fields";

export const MAX_LOGO_BYTES = 300_000;
const LOGO_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const HEX = /^#[0-9a-fA-F]{6}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Result = { ok: true; values: Record<string, string> } | { ok: false; error: string };

/** A web link: https only (http is upgraded), no credentials, a real host. */
export function cleanUrl(raw: string): string | null {
  const s = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`;
  try {
    const u = new URL(s);
    if (u.protocol === "http:") u.protocol = "https:";
    if (u.protocol !== "https:" || u.username || u.password || !u.hostname.includes(".")) return null;
    return u.toString();
  } catch {
    return null;
  }
}

async function logoDataUri(file: File): Promise<string | null> {
  if (!LOGO_TYPES.has(file.type) || file.size > MAX_LOGO_BYTES) return null;
  const buf = Buffer.from(await file.arrayBuffer());
  // Check the file really is the image type it claims to be.
  const png = buf.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
  const jpg = buf[0] === 0xff && buf[1] === 0xd8;
  const webp = buf.subarray(0, 4).toString() === "RIFF" && buf.subarray(8, 12).toString() === "WEBP";
  if (!(file.type === "image/png" ? png : file.type === "image/jpeg" ? jpg : webp)) return null;
  return `data:${file.type};base64,${buf.toString("base64")}`;
}

/** Validates one set of fields from a form. Returns the cleaned values or the first problem, in words. */
export async function validateFields(specs: FieldSpec[], form: FormData): Promise<Result> {
  const values: Record<string, string> = {};
  for (const f of specs) {
    if (f.type === "logo") {
      const file = form.get(f.key);
      if (file instanceof File && file.size > 0) {
        const uri = await logoDataUri(file);
        if (!uri) return { ok: false, error: `${f.label}: use a PNG, JPG or WebP image of up to 300 KB.` };
        values[f.key] = uri;
      } else if (f.required) return { ok: false, error: `Add your ${f.label.toLowerCase()}.` };
      continue;
    }
    const raw = String(form.get(f.key) ?? "").trim();
    if (!raw) {
      if (f.required) return { ok: false, error: `Fill in "${f.label}".` };
      continue;
    }
    if (raw.length > (f.max ?? 200)) return { ok: false, error: `"${f.label}" is too long.` };
    let v: string | null = raw;
    switch (f.type) {
      case "url":
        v = cleanUrl(raw);
        if (!v) return { ok: false, error: `"${f.label}" must be a web link, for example https://example.com.` };
        break;
      case "tel":
        v = normalizePhone(raw);
        if (!v) return { ok: false, error: `"${f.label}": enter a valid mobile number, for example 98765 43210.` };
        break;
      case "email":
        if (!EMAIL.test(raw)) return { ok: false, error: `"${f.label}" must be an email address.` };
        v = raw.toLowerCase();
        break;
      case "color":
        if (!HEX.test(raw)) return { ok: false, error: `"${f.label}" must be a colour like #1a2b3c.` };
        v = raw.toLowerCase();
        break;
      case "select":
        if (!f.options?.some((o) => o.value === raw)) return { ok: false, error: `Choose a value for "${f.label}".` };
        break;
    }
    values[f.key] = v;
  }
  return { ok: true, values };
}

export async function validateDelivery(form: FormData): Promise<Result> {
  const r = await validateFields(DELIVERY_FIELDS, form);
  if (r.ok && !/^[1-9]\d{5}$/.test(r.values.pincode)) return { ok: false, error: "Enter a 6-digit PIN code." };
  return r;
}

export function parseQuantity(raw: FormDataEntryValue | null): number | null {
  const n = Number(raw);
  return Number.isInteger(n) && n >= 1 && n <= MAX_QUANTITY ? n : null;
}

import { cleanUrl } from "@/lib/clean-url";
import { normalizePhone } from "@/lib/phone";
import type { PageLink } from "./doc";

/**
 * Social platforms and link formats (guide page 29). The owner types a number, username or link; the website
 * checks it and makes the link. Only web (https), call, email and UPI links can ever come out of here.
 */

export type BuiltInId =
  | "google_review" | "whatsapp" | "instagram" | "facebook" | "youtube" | "x" | "linkedin" | "telegram" | "snapchat"
  | "call" | "email" | "website" | "location" | "upi" | "contact" | "menu" | "custom";

export type Platform = {
  id: string;
  name: string;
  /** Text the button starts with. */
  label: string;
  /** What the owner enters. */
  field: string;
  placeholder: string;
  inputMode?: "tel" | "email" | "url" | "text";
  /** The admin has hidden it: not offered for new links. Buttons that already use it keep working. */
  hidden?: boolean;
  /** An icon file the admin uploaded (page_images id), used instead of the built-in icon. */
  iconImage?: string | null;
  /** Platforms the admin added: https://example.com/{value} */
  urlFormat?: string;
};

export const BUILT_IN: (Platform & { id: BuiltInId })[] = [
  { id: "google_review", name: "Google review", label: "Write a Google review", field: "Google review link or Place ID", placeholder: "https://g.page/r/…", inputMode: "url" },
  { id: "whatsapp", name: "WhatsApp", label: "WhatsApp", field: "WhatsApp number", placeholder: "+91 98765 43210", inputMode: "tel" },
  { id: "instagram", name: "Instagram", label: "Instagram", field: "Instagram username", placeholder: "yourbusiness" },
  { id: "facebook", name: "Facebook", label: "Facebook", field: "Facebook page link", placeholder: "https://facebook.com/yourpage", inputMode: "url" },
  { id: "youtube", name: "YouTube", label: "YouTube", field: "YouTube channel handle", placeholder: "@yourchannel" },
  { id: "x", name: "X", label: "X", field: "X username", placeholder: "yourbusiness" },
  { id: "linkedin", name: "LinkedIn", label: "LinkedIn", field: "LinkedIn profile or company link", placeholder: "https://linkedin.com/company/…", inputMode: "url" },
  { id: "telegram", name: "Telegram", label: "Telegram", field: "Telegram username", placeholder: "yourbusiness" },
  { id: "snapchat", name: "Snapchat", label: "Snapchat", field: "Snapchat username", placeholder: "yourbusiness" },
  { id: "call", name: "Call", label: "Call us", field: "Phone number", placeholder: "+91 98765 43210", inputMode: "tel" },
  { id: "email", name: "Email", label: "Email us", field: "Email address", placeholder: "name@example.com", inputMode: "email" },
  { id: "website", name: "Website", label: "Website", field: "Web address", placeholder: "https://example.com", inputMode: "url" },
  { id: "location", name: "Location", label: "Find us", field: "Google Maps share link", placeholder: "https://maps.app.goo.gl/…", inputMode: "url" },
  { id: "upi", name: "Pay by UPI", label: "Pay by UPI", field: "UPI ID", placeholder: "yourname@bank" },
  { id: "contact", name: "Save contact", label: "Save contact", field: "Phone number", placeholder: "+91 98765 43210", inputMode: "tel" },
  { id: "menu", name: "Menu", label: "See our menu", field: "Link to your menu", placeholder: "https://…", inputMode: "url" },
  { id: "custom", name: "Custom link", label: "", field: "Web address", placeholder: "https://…", inputMode: "url" },
];
const BUILT_IN_BY_ID = new Map<string, Platform>(BUILT_IN.map((p) => [p.id, p]));
export const isBuiltIn = (id: string): id is BuiltInId => BUILT_IN_BY_ID.has(id);

const EMAIL = /^[^\s@<>"',;:]+@[^\s@<>"',;:]+\.[^\s@<>"',;:.]{2,}$/;
const UPI_ID = /^[A-Za-z0-9._-]{2,100}@[A-Za-z][A-Za-z0-9]{1,63}$/;
const PLACE_ID = /^[A-Za-z0-9_-]{20,300}$/;

const parse = (raw: string) => {
  const url = cleanUrl(raw);
  return url ? new URL(url) : null;
};
const hostIs = (u: URL, ...hosts: string[]) => hosts.some((h) => u.hostname === h || u.hostname.endsWith(`.${h}`));
const isGoogle = (u: URL) => /(^|\.)google\.(com|[a-z]{2}|co\.[a-z]{2}|com\.[a-z]{2})$/.test(u.hostname);
/** Looks like a link rather than a username: "instagram.com/name", "https://…". */
const linkLike = (s: string) => /^https?:/i.test(s) || /^[\w-]+(\.[\w-]+)+\//.test(s) || /^www\./i.test(s);
const firstPart = (u: URL) => decodeURIComponent(u.pathname.split("/").filter(Boolean)[0] ?? "");

/** Shop landlines and toll-free numbers can be called too, unlike the mobile numbers accounts need. */
function callNumber(raw: string): string | null {
  const mobile = normalizePhone(raw);
  if (mobile) return mobile;
  const s = raw.replace(/[\s().-]/g, "").replace(/^00/, "+");
  if (/^1[89]00\d{6,7}$/.test(s)) return s;
  const landline = /^(?:\+?91|0)([1-9]\d{9})$/.exec(s);
  return landline ? `+91${landline[1]}` : null;
}

type Checked = { ok: true; value: string } | { ok: false; error: string };
const ok = (value: string): Checked => ({ ok: true, value });
const no = (error: string): Checked => ({ ok: false, error });

function username(raw: string, re: RegExp, hosts: string[], error: string): Checked {
  let name = raw;
  if (linkLike(raw)) {
    const u = parse(raw);
    if (!u || !hostIs(u, ...hosts)) return no(error);
    name = firstPart(u);
  }
  name = name.replace(/^@/, "");
  return re.test(name) ? ok(name) : no(error);
}

/** Checks what the owner typed and returns it in its tidy form (a pasted profile link becomes the username). */
export function checkValue(platform: string, input: string, urlFormat?: string): Checked {
  const raw = input.trim();
  if (!raw) return no("Fill this in.");
  if (raw.length > 500) return no("That is too long.");
  switch (platform as BuiltInId) {
    case "google_review": {
      if (!linkLike(raw) && PLACE_ID.test(raw)) return ok(raw);
      const u = parse(raw);
      return u && (isGoogle(u) || hostIs(u, "g.page", "goo.gl", "share.google")) ? ok(u.toString()) : no("Paste the review link from your Google Business Profile, or its Place ID.");
    }
    case "whatsapp": {
      if (linkLike(raw)) {
        const u = parse(raw);
        const phone = u && (hostIs(u, "wa.me") ? /^\/(\d{8,15})$/.exec(u.pathname)?.[1] : hostIs(u, "whatsapp.com") ? u.searchParams.get("phone")?.replace(/\D/g, "") : null);
        if (phone) return checkValue("whatsapp", `+${phone}`);
        // Business short links, groups and channels have no number in them.
        return u && hostIs(u, "wa.me", "whatsapp.com") ? ok(u.toString()) : no("Enter a WhatsApp number with its country code.");
      }
      const n = normalizePhone(raw);
      return n ? ok(n) : no("Enter a WhatsApp number with its country code, for example +91 98765 43210.");
    }
    case "instagram":
      return username(raw, /^[A-Za-z0-9._]{1,30}$/, ["instagram.com"], "Enter your Instagram username, for example yourbusiness.");
    case "facebook": {
      if (!linkLike(raw) && /^@?[A-Za-z0-9.]{3,50}$/.test(raw) && !raw.includes("facebook.com")) return ok(`https://www.facebook.com/${raw.replace(/^@/, "")}`);
      const u = parse(raw);
      return u && hostIs(u, "facebook.com", "fb.com", "fb.me") && u.pathname.length > 1 ? ok(u.toString()) : no("Paste the link to your Facebook page.");
    }
    case "youtube": {
      if (linkLike(raw)) {
        const u = parse(raw);
        if (!u || !hostIs(u, "youtube.com", "youtu.be") || u.pathname.length < 2) return no("Enter your YouTube handle, for example @yourchannel.");
        const first = firstPart(u);
        return ok(first.startsWith("@") ? first : u.toString());
      }
      return /^@?[\p{L}\p{N}._-]{3,30}$/u.test(raw) ? ok(`@${raw.replace(/^@/, "")}`) : no("Enter your YouTube handle, for example @yourchannel.");
    }
    case "x":
      return username(raw, /^[A-Za-z0-9_]{1,15}$/, ["x.com", "twitter.com"], "Enter your X username, for example yourbusiness.");
    case "linkedin": {
      const u = parse(/^(in|company|school)\//.test(raw) ? `https://www.linkedin.com/${raw}` : raw);
      return u && hostIs(u, "linkedin.com", "lnkd.in") && u.pathname.length > 1 ? ok(u.toString()) : no("Paste your LinkedIn profile or company link.");
    }
    case "telegram": {
      if (linkLike(raw)) {
        const u = parse(raw);
        if (u && hostIs(u, "t.me") && /^\/(\+|joinchat\/)/.test(u.pathname)) return ok(u.toString());
      }
      return username(raw, /^[A-Za-z][A-Za-z0-9_]{3,31}$/, ["t.me", "telegram.me"], "Enter your Telegram username.");
    }
    case "snapchat": {
      const u = linkLike(raw) ? parse(raw) : null;
      const name = u && hostIs(u, "snapchat.com") ? (/^\/(?:add\/|@)([^/]+)/.exec(u.pathname)?.[1] ?? "") : raw.replace(/^@/, "");
      return /^[A-Za-z][A-Za-z0-9._-]{2,14}$/.test(name) ? ok(name) : no("Enter your Snapchat username.");
    }
    case "call":
    case "contact": {
      const n = callNumber(raw.replace(/^tel:/i, ""));
      return n ? ok(n) : no("Enter a phone number with its country or area code, for example +91 98765 43210.");
    }
    case "email": {
      const e = raw.replace(/^mailto:/i, "").toLowerCase();
      return EMAIL.test(e) && e.length <= 254 ? ok(e) : no("Enter an email address, for example name@example.com.");
    }
    case "location": {
      const u = parse(raw);
      return u && (isGoogle(u) || hostIs(u, "goo.gl", "g.page", "share.google", "g.co", "maps.apple.com")) ? ok(u.toString()) : no("Paste the share link from Google Maps.");
    }
    case "upi":
      return UPI_ID.test(raw) ? ok(raw) : no("Enter your UPI ID, for example yourname@bank.");
    case "website":
    case "menu":
    case "custom": {
      const u = cleanUrl(raw);
      return u ? ok(u) : no("Enter a web address, for example https://example.com.");
    }
  }
  // A platform the admin added.
  if (!urlFormat) return no("This platform is no longer available. Delete the link or choose another platform.");
  const [before, after] = urlFormat.split("{value}");
  let v = raw;
  if (linkLike(raw)) {
    const url = cleanUrl(raw) ?? "";
    if (!url.startsWith(before)) return no("That link is not from this platform.");
    v = url.slice(before.length);
    if (after && v.endsWith(after)) v = v.slice(0, -after.length);
  }
  return /^[A-Za-z0-9@._~+/-]{1,200}$/.test(v) && !v.includes("..") ? ok(v) : no("Enter the username or ID only, without spaces.");
}

/** https://example.com/{value}: one {value}, after the site's name, so it can never change where the link goes. */
export const validUrlFormat = (f: string) => /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+\/[^\s{}<>"']*\{value\}[^\s{}<>"']*$/i.test(f) && f.length <= 300;

/** The finished link for a checked value. Save contact has none: its file comes from the page itself. */
export function linkHref(link: Pick<PageLink, "platform" | "value" | "name">, urlFormat?: string): string | null {
  const v = link.value;
  const asUrl = /^https:\/\//.test(v);
  switch (link.platform as BuiltInId) {
    case "google_review":
      return asUrl ? v : `https://search.google.com/local/writereview?placeid=${encodeURIComponent(v)}`;
    case "whatsapp":
      return asUrl ? v : `https://wa.me/${v.replace(/\D/g, "")}`;
    case "instagram":
      return `https://www.instagram.com/${encodeURIComponent(v)}`;
    case "youtube":
      return asUrl ? v : `https://www.youtube.com/${v.startsWith("@") ? "@" : ""}${encodeURIComponent(v.replace(/^@/, ""))}`;
    case "x":
      return `https://x.com/${encodeURIComponent(v)}`;
    case "telegram":
      return asUrl ? v : `https://t.me/${encodeURIComponent(v)}`;
    case "snapchat":
      return `https://www.snapchat.com/add/${encodeURIComponent(v)}`;
    case "call":
      return `tel:${v}`;
    case "email":
      return `mailto:${v}`;
    case "upi":
      return `upi://pay?pa=${v}&pn=${encodeURIComponent(link.name ?? "")}`;
    case "contact":
      return null;
    case "facebook":
    case "linkedin":
    case "location":
    case "website":
    case "menu":
    case "custom":
      return asUrl ? v : null;
  }
  return urlFormat ? urlFormat.replace("{value}", () => encodeURI(v)) : null;
}

/** "A pasted link is recognised and gets the right icon" (guide page 28). Null if it is not a link at all. */
export function recognise(input: string): { platform: BuiltInId; value: string; name?: string } | null {
  const raw = input.trim();
  if (!raw) return null;
  const as = (platform: BuiltInId, value = raw) => {
    const c = checkValue(platform, value);
    return c.ok ? { platform, value: c.value } : null;
  };
  if (/^upi:/i.test(raw)) {
    const q = new URLSearchParams(raw.slice(raw.indexOf("?") + 1));
    const r = as("upi", q.get("pa") ?? "");
    return r && { ...r, name: (q.get("pn") ?? "").slice(0, 60) };
  }
  if (/^tel:/i.test(raw)) return as("call");
  if (/^mailto:/i.test(raw) || EMAIL.test(raw)) return as("email");
  if (UPI_ID.test(raw)) return as("upi");
  if (/^[+\d][\d\s().-]{7,}$/.test(raw)) return as("call");
  const u = parse(raw);
  if (!u || /\s/.test(raw)) return null;
  const site = (): BuiltInId => {
    if (hostIs(u, "g.page") || (isGoogle(u) && u.pathname.startsWith("/local/writereview"))) return "google_review";
    if (hostIs(u, "maps.app.goo.gl", "maps.apple.com") || (isGoogle(u) && (u.hostname.startsWith("maps.") || u.pathname.startsWith("/maps"))) || (hostIs(u, "goo.gl") && u.pathname.startsWith("/maps"))) return "location";
    if (hostIs(u, "wa.me", "whatsapp.com")) return "whatsapp";
    if (hostIs(u, "instagram.com")) return "instagram";
    if (hostIs(u, "facebook.com", "fb.com", "fb.me")) return "facebook";
    if (hostIs(u, "youtube.com", "youtu.be")) return "youtube";
    if (hostIs(u, "x.com", "twitter.com")) return "x";
    if (hostIs(u, "linkedin.com", "lnkd.in")) return "linkedin";
    if (hostIs(u, "t.me", "telegram.me")) return "telegram";
    if (hostIs(u, "snapchat.com")) return "snapchat";
    return "website";
  };
  // A post or reel on a platform is not a profile, so it stays an ordinary web link.
  const post = /^\/(p|reel|reels|stories|explore|i|share|watch|status)\//.test(u.pathname) || /\/status\//.test(u.pathname);
  return (post ? null : as(site())) ?? as("website");
}

export type LinkCheck = { state: "ok"; link: PageLink } | { state: "empty" } | { state: "bad"; error: string };

/** One link, ready to publish; "empty" if the owner has not filled it in yet. */
export function checkLink(link: PageLink, platform: Platform | undefined): LinkCheck {
  if (!link.value.trim()) return { state: "empty" };
  const c = checkValue(link.platform, link.value, platform?.urlFormat);
  if (!c.ok) return { state: "bad", error: c.error };
  const label = link.label.trim() || platform?.label || "";
  if (!label) return { state: "bad", error: "Give this button a label." };
  const name = link.name?.trim() ?? "";
  const out: PageLink = { id: link.id, platform: link.platform, value: c.value, label, on: link.on };
  if (link.platform === "upi" || link.platform === "contact") {
    if (!name) return { state: "bad", error: link.platform === "upi" ? "Enter the payee name for this UPI ID." : "Enter the name to save." };
    out.name = name;
  }
  if (link.platform === "contact" && link.email?.trim()) {
    const e = checkValue("email", link.email);
    if (!e.ok) return { state: "bad", error: e.error };
    out.email = e.value;
  }
  if (link.platform === "custom" && link.icon) out.icon = link.icon;
  return { state: "ok", link: out };
}

/** What a card's single link opens, in words: "Google review", "Instagram" or the website's name. */
export function linkName(url: string): string {
  const r = recognise(url);
  if (r && r.platform !== "website") return BUILT_IN_BY_ID.get(r.platform)!.name;
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

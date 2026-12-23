/**
 * Single source of truth for branding, from the TapFX Web Development Guide (page 3).
 * Use these strings exactly: the brand name is always "TapFX" (capital T, F and X).
 */
export const BRAND = {
  name: "TapFX",
  /** The logo tagline. */
  tagline: "One Tap. Endless Possibilities.",
  /** The home page headline. */
  headline: "Create yourself digitally unique with us",
  description: "NFC tap + QR cards for you and your business.",
  domain: "www.tapfx.in",
  /** Printed on custom (Magic) cards and shown on multi-link pages. */
  poweredBy: "Powered by TapFX",
} as const;

/**
 * Contact details shown on the Contact page, the footer and the policy pages. Leave a value empty to hide
 * it. TODO before launch: fill these in. Payment gateways (Razorpay) require a contact email, phone and
 * address on the website.
 */
export const CONTACT: { legalName: string; email: string; phone: string; whatsapp: string; address: string } = {
  /** Registered business or owner name, used in the policy pages. */
  legalName: "TapFX",
  email: "",
  phone: "",
  /** WhatsApp number with country code and no spaces, e.g. "919876543210". */
  whatsapp: "",
  address: "",
} as const;

/**
 * Logo files, prepared from the supplied artwork. Never retype, stretch, recolour or add effects.
 * "on-light" files are for light backgrounds, "on-dark" files for dark backgrounds.
 * Replace these with the original vector (SVG) files when they are available.
 */
export const LOGO = {
  full: { onLight: "/brand/logo-on-light.png", onDark: "/brand/logo-on-dark.png", width: 1200, height: 330 },
  icon: { onLight: "/brand/icon-on-light.png", onDark: "/brand/icon-on-dark.png", width: 500, height: 462 },
} as const;

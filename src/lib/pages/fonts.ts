import { Baloo_2, Nunito, Oswald, Playfair_Display } from "next/font/google";
import type { PageFont } from "./doc";

// Fonts an owner can choose for their page. Not preloaded: a phone only downloads the one its page uses.
const nunito = Nunito({ variable: "--font-page-nunito", subsets: ["latin"], preload: false });
const playfair = Playfair_Display({ variable: "--font-page-playfair", subsets: ["latin"], preload: false });
const oswald = Oswald({ variable: "--font-page-oswald", subsets: ["latin"], preload: false });
const baloo = Baloo_2({ variable: "--font-page-baloo", subsets: ["latin"], preload: false });

/** Put this class around a page (or its preview) so FONT_FAMILY works inside it. */
export const pageFontVars = [nunito, playfair, oswald, baloo].map((f) => f.variable).join(" ");

const FALLBACK = "ui-sans-serif, system-ui, sans-serif";
export const FONT_FAMILY: Record<PageFont, string> = {
  poppins: `var(--font-poppins), ${FALLBACK}`,
  nunito: `var(--font-page-nunito), ${FALLBACK}`,
  playfair: "var(--font-page-playfair), Georgia, serif",
  oswald: `var(--font-page-oswald), ${FALLBACK}`,
  baloo: `var(--font-page-baloo), ${FALLBACK}`,
};

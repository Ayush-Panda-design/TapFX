import type { BatchDesign } from "@/db/schema";
import type { QrStyle } from "@/lib/qr/style";

/** The QR designs offered by the generator (guide page 24). All of them pass the decode tests. */
export const QR_SHAPES = [
  { value: "square", label: "Square" },
  { value: "rounded", label: "Rounded" },
  { value: "dots", label: "Dots" },
] as const;
export const QR_COLOURS = [
  { value: "#000000", label: "Black" },
  { value: "#0b1f5c", label: "Navy" },
  { value: "#0047ff", label: "TapFX blue" },
] as const;

/** WCAG relative luminance of a #rrggbb colour. */
function luminance(hex: string): number {
  const ch = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}
export const contrastRatio = (a: string, b: string) => {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
};

/** "QR design check: warn if colours are too light to scan" (guide page 24). Codes are always printed on white. */
export const MIN_QR_CONTRAST = 4.5;
export const qrColourOk = (hex: string) => /^#[0-9a-f]{6}$/i.test(hex) && contrastRatio(hex, "#ffffff") >= MIN_QR_CONTRAST;

/** White or near-black, whichever reads better on a background colour. */
export const textOn = (bg: string) => (contrastRatio(bg, "#ffffff") >= contrastRatio(bg, "#111111") ? "#ffffff" : "#111111");

/** Turns the generator's choice into the QR renderer's style. `logo` is a data: URI or null. */
export function qrStyleFor(qr: BatchDesign["qr"], logo: string | null): Partial<QrStyle> {
  const shape =
    qr.shape === "square"
      ? { dotShape: "square", eyeFrame: "square", eyeBall: "square" }
      : qr.shape === "rounded"
        ? { dotShape: "rounded", eyeFrame: "rounded", eyeBall: "rounded" }
        : { dotShape: "circle", eyeFrame: "rounded", eyeBall: "circle" };
  return {
    ...(shape as Pick<QrStyle, "dotShape" | "eyeFrame" | "eyeBall">),
    fg: qr.color,
    eyeColor: qr.color,
    bg: "#ffffff",
    // The white "Scan here" box around the code is part of its quiet zone.
    margin: 1,
    ecc: "M",
    ...(qr.logo !== "none" && logo ? { logo: { href: logo, size: 0.22 } } : {}),
  };
}

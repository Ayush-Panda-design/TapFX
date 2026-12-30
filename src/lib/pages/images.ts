/** Server only: uses sharp. */
import sharp from "sharp";

export const IMAGE_KINDS = ["logo", "cover", "icon", "menu", "dish"] as const;
export type ImageKind = (typeof IMAGE_KINDS)[number];
export const MAX_UPLOAD_BYTES = 900_000;
/** A menu page keeps enough detail to read the small print when the guest zooms in. */
const SIZE: Record<ImageKind, { width: number; height: number }> = { logo: { width: 512, height: 512 }, cover: { width: 1200, height: 480 }, icon: { width: 192, height: 192 }, menu: { width: 1600, height: 2400 }, dish: { width: 1200, height: 1200 } };

/**
 * Re-encodes an uploaded picture as WebP at the size the page needs ("Resize large logos", guide page 28). Whatever
 * was in the file, only pixels come out. The browser turns SVG files into pictures before sending them, so only
 * PNG, JPEG and WebP are read here.
 */
export async function processPageImage(input: Buffer, kind: ImageKind): Promise<Buffer | null> {
  const png = input.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
  const jpg = input[0] === 0xff && input[1] === 0xd8;
  const webp = input.subarray(0, 4).toString("latin1") === "RIFF" && input.subarray(8, 12).toString("latin1") === "WEBP";
  if (!png && !jpg && !webp) return null;
  try {
    return await sharp(input, { limitInputPixels: 25_000_000 })
      .rotate()
      .resize({ ...SIZE[kind], fit: kind === "cover" ? "cover" : "inside", withoutEnlargement: kind !== "cover" })
      .webp({ quality: kind === "logo" || kind === "icon" ? 90 : kind === "dish" ? 78 : 80 })
      .toBuffer();
  } catch {
    return null;
  }
}

/** A small square of a stored picture, so a long menu opens fast on a phone. */
export const thumbnail = (bytes: Buffer, size: number) => sharp(bytes).resize({ width: size, height: size, fit: "cover" }).webp({ quality: 74 }).toBuffer();

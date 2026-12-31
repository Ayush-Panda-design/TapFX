/** Server only: reads files and uses sharp. */
import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { MAX_LOGO_BYTES } from "@/lib/qr/style";

/** Card artwork and logos for printing. Files come from public/ (included in the server bundle via next.config). */
const cache = new Map<string, Promise<Buffer>>();

const cached = (key: string, make: () => Promise<Buffer>) => {
  let p = cache.get(key);
  if (!p) {
    p = make();
    cache.set(key, p);
    p.catch(() => cache.delete(key));
  }
  return p;
};
const readArt = (src: string) => {
  if (!/^\/products\/[a-z0-9-]+\.webp$/.test(src)) throw new Error("Unknown artwork");
  return readFile(path.join(process.cwd(), "public", src));
};
const JPEG = { quality: 94, chromaSubsampling: "4:4:4" } as const;

/** The artwork as a JPEG data: URI, for rasterising a card in the scan check. */
export const artworkDataUri = async (src: string) =>
  `data:image/jpeg;base64,${(await cached(`uri:${src}`, async () => sharp(await readArt(src)).flatten({ background: "#ffffff" }).jpeg(JPEG).toBuffer())).toString("base64")}`;

/**
 * The artwork for print: the part shown on the card, with the bleed made from its mirrored edges.
 * `ext` is the bleed added on each side, in pixels. PDFs embed JPEG and PNG only.
 */
export async function printArtwork(src: string, crop: { left: number; top: number; width: number; height: number }, bleedMm: number, trimW: number) {
  const c = { left: Math.round(crop.left), top: Math.round(crop.top), width: Math.round(crop.width), height: Math.round(crop.height) };
  const ext = Math.round((bleedMm * c.width) / trimW);
  const bytes = await cached(`print:${src}:${c.left},${c.top},${c.width},${c.height},${ext}`, async () =>
    sharp(await readArt(src)).flatten({ background: "#ffffff" }).extract(c).extend({ top: ext, bottom: ext, left: ext, right: ext, extendWith: "mirror" }).jpeg(JPEG).toBuffer(),
  );
  return { bytes, ext, width: c.width, height: c.height };
}

let tapfx: Promise<string> | null = null;
/** The TapFX icon, for "logo in centre" QR codes. */
export function tapfxLogoDataUri(): Promise<string> {
  tapfx ??= readFile(path.join(process.cwd(), "public/brand/icon-on-light.png"))
    .then((b) => sharp(b).resize({ width: 240, height: 240, fit: "inside" }).png().toBuffer())
    .then((b) => `data:image/png;base64,${b.toString("base64")}`);
  return tapfx;
}

let marks: Promise<{ light: string; dark: string }> | null = null;
/** The TapFX logo with its name, for light and dark backgrounds, for the TapFX card designs. */
export function tapfxWordmarks(): Promise<{ light: string; dark: string }> {
  const load = (name: string) =>
    readFile(path.join(process.cwd(), `public/brand/${name}.png`))
      .then((b) => sharp(b).resize({ width: 900, fit: "inside" }).png().toBuffer())
      .then((b) => `data:image/png;base64,${b.toString("base64")}`);
  marks ??= Promise.all([load("logo-on-light"), load("logo-on-dark")]).then(([light, dark]) => ({ light, dark }));
  marks.catch(() => (marks = null));
  return marks;
}

/**
 * A customer logo (PNG, JPEG or WebP data: URI) as a small PNG data: URI that every renderer can use. A photo makes a
 * large PNG, and the QR refuses a centre logo over MAX_LOGO_BYTES: such a picture gets fewer pixels until it fits.
 */
export async function normaliseLogo(dataUri: string): Promise<string | null> {
  const m = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUri);
  if (!m) return null;
  try {
    const picture = sharp(Buffer.from(m[2], "base64"), { limitInputPixels: 25_000_000 });
    for (const side of [600, 480, 360, 270, 200, 150]) {
      const out = await picture.clone().resize({ width: side, height: side, fit: "inside", withoutEnlargement: true }).png().toBuffer();
      if (out.length <= MAX_LOGO_BYTES) return `data:image/png;base64,${out.toString("base64")}`;
    }
    return null;
  } catch {
    return null;
  }
}

export const dataUriBytes = (uri: string) => Buffer.from(uri.slice(uri.indexOf(",") + 1), "base64");

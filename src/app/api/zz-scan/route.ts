import { BinaryBitmap, DecodeHintType, HybridBinarizer, QRCodeReader, RGBLuminanceSource } from "@zxing/library";
import { connection } from "next/server";
import sharp from "sharp";
import { artworkDataUri, tapfxLogoDataUri } from "@/lib/cards/assets";
import { cardLayout } from "@/lib/cards/layout";
import { cardScans, qrScans } from "@/lib/cards/pdf";
import { layoutToSvg } from "@/lib/cards/preview";
import { templateById } from "@/lib/cards/templates";
import { pdfDownload } from "@/lib/download";
import { env } from "@/lib/env";
import { newShortCode } from "@/lib/ids";

/** TEMPORARY, previews only: why does the scan check fail on Vercel? Removed before this goes live. */
export async function GET(req: Request) {
  await connection();
  if (process.env.VERCEL_ENV === "production") return new Response("Not found", { status: 404 });
  const q = new URL(req.url).searchParams;
  const big = Number(q.get("big") ?? 0);
  if (big) return q.get("whole") ? new Response(Buffer.alloc(big * 1_000_000, 37)) : pdfDownload(new Uint8Array(big * 1_000_000).fill(37), "big.pdf");
  const tapfx = await tapfxLogoDataUri();
  const make = (shape: "square" | "rounded" | "dots", logo: "none" | "tapfx", link: string) =>
    cardLayout(templateById(q.get("t") ?? "common-review")!, { link, serial: "TFX-C-000001", design: { template: "x", qr: { shape, color: "#000000", logo } }, logo: null, tapfxLogo: tapfx });

  const link = `${env.APP_URL}/c/Ab12Cd34`;
  const l = make((q.get("shape") as "square") ?? "rounded", (q.get("logo") as "none") ?? "tapfx", link);
  const hrefs = new Map<string, string>();
  for (const it of l.items) if (it.t === "art") hrefs.set(it.src, await artworkDataUri(it.src));
  const svg = Buffer.from(layoutToSvg(l, { showTrim: false, artHref: (s) => hrefs.get(s) ?? s }));
  const full = sharp(svg, { density: 720 }).flatten({ background: "#ffffff" });
  if (q.get("img")) return new Response(new Uint8Array(await full.png().toBuffer()), { headers: { "Content-Type": "image/png" } });

  const { width = 0, height = 0 } = await full.clone().metadata();
  const b = l.qrBox;
  const { data, info } = await full
    .extract({ left: Math.floor((b.x - 2) * 10), top: Math.floor((b.y - 2) * 10), width: Math.ceil((b.w + 4) * 10), height: Math.ceil((b.h + 4) * 10) })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const lum = new Uint8ClampedArray(info.width * info.height);
  for (let i = 0; i < lum.length; i++) lum[i] = (data[i * 4] * 299 + data[i * 4 + 1] * 587 + data[i * 4 + 2] * 114) / 1000;
  let direct: unknown;
  try {
    direct = new QRCodeReader().decode(new BinaryBitmap(new HybridBinarizer(new RGBLuminanceSource(lum, info.width, info.height))), new Map([[DecodeHintType.TRY_HARDER, true]])).getText();
  } catch (e) {
    direct = { name: e instanceof Error ? e.name : typeof e, message: String(e), stack: e instanceof Error ? e.stack?.split("\n").slice(0, 8) : null };
  }
  const results: Record<string, string> = {};
  for (const shape of ["square", "rounded", "dots"] as const)
    for (const logo of ["none", "tapfx"] as const) {
      let card = 0;
      let code = 0;
      for (let i = 0; i < 5; i++) {
        const x = `${env.APP_URL}/c/${newShortCode(8)}`;
        if (await cardScans(make(shape, logo, x), x)) card++;
        if (await qrScans(x, { shape, color: "#000000", logo }, logo === "tapfx" ? tapfx : null)) code++;
      }
      results[`${shape} ${logo}`] = `card ${card}/5, code ${code}/5`;
    }
  return Response.json({ link, node: process.version, arch: process.arch, sharp: sharp.versions, width, height, dark: lum.reduce((n, v) => n + (v < 128 ? 1 : 0), 0), of: lum.length, direct, results });
}

import { connection } from "next/server";
import sharp from "sharp";
import { tapfxLogoDataUri } from "@/lib/cards/assets";
import { cardLayout } from "@/lib/cards/layout";
import { buildPrintPdf, cardCheckSvg, cardScans, qrScans } from "@/lib/cards/pdf";
import { CARD_TEMPLATES, templateById } from "@/lib/cards/templates";
import { pdfDownload, pdfProblem } from "@/lib/download";
import { env } from "@/lib/env";
import { newShortCode } from "@/lib/ids";

/** TEMPORARY, previews only: does the scan check work on Vercel? Removed before this goes live. */
export async function GET(req: Request) {
  await connection();
  if (process.env.VERCEL_ENV === "production") return new Response("Not found", { status: 404 });
  const q = new URL(req.url).searchParams;
  const tapfx = await tapfxLogoDataUri();
  const design = (template: string, shape: "square" | "rounded" | "dots", logo: "none" | "tapfx") => ({ template, qr: { shape, color: "#000000", logo }, magic: { name: "Sunrise Cafe", colour1: "#ffb703", colour2: "#023047" } });
  const tpl = templateById(q.get("t") ?? "common-review")!;
  const link = () => `${env.APP_URL}/c/${newShortCode(8)}`;

  const n = Number(q.get("pdf") ?? 0);
  if (n) {
    const cards = Array.from({ length: n }, (_, i) => ({ serial: `TFX-C-${String(i + 1).padStart(6, "0")}`, link: link() }));
    const t0 = Date.now();
    const r = await buildPrintPdf(tpl, cards, { design: design(tpl.id, "rounded", "tapfx"), logo: null, tapfxLogo: tapfx }, "test");
    if (!r.ok) return pdfProblem(r.error);
    const res = pdfDownload(r.pdf, "test.pdf");
    res.headers.set("x-made-in-ms", String(Date.now() - t0));
    return res;
  }
  if (q.get("img")) {
    const l = cardLayout(tpl, { link: link(), serial: "TFX-C-000001", design: design(tpl.id, "rounded", "tapfx"), logo: null, tapfxLogo: tapfx });
    return new Response(new Uint8Array(await sharp(Buffer.from(await cardCheckSvg(l)), { density: 720 }).flatten({ background: "#ffffff" }).png().toBuffer()), { headers: { "Content-Type": "image/png" } });
  }
  const t0 = Date.now();
  const failed: string[] = [];
  let checks = 0;
  for (const t of CARD_TEMPLATES)
    for (const shape of ["square", "rounded", "dots"] as const)
      for (const logo of ["none", "tapfx"] as const)
        for (let i = 0; i < 2; i++) {
          const x = link();
          const d = design(t.id, shape, logo);
          checks++;
          if (!(await cardScans(cardLayout(t, { link: x, serial: "TFX-C-000001", design: d, logo: tapfx, tapfxLogo: tapfx }), x))) failed.push(`${t.id} ${shape} ${logo} card`);
          if (!(await qrScans(x, d.qr, logo === "tapfx" ? tapfx : null))) failed.push(`${t.id} ${shape} ${logo} code`);
        }
  return Response.json({ node: process.version, platform: process.platform, checks, failed, seconds: (Date.now() - t0) / 1000 });
}

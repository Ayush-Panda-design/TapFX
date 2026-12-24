import sharp from "sharp";
import { cardLink } from "@/lib/cards/meta";
import { loadOwnCard } from "@/lib/cards/queries";
import { renderSvg } from "@/lib/qr/render";
import { requireUser } from "@/lib/session";

/** "Download QR" (guide pages 14 and 19): the card's own QR as PNG (for sharing) or SVG (for printing). Owner only. */
export async function GET(req: Request, ctx: RouteContext<"/my-cards/[serial]/qr">) {
  const user = await requireUser();
  const card = await loadOwnCard(user.id, (await ctx.params).serial.slice(0, 20));
  if (!card) return new Response("Not found", { status: 404 });
  // The QR only ever holds our own short link, never user text.
  const svg = renderSvg(cardLink(card), { ecc: "M", margin: 4 });
  const headers = (type: string, ext: string) => ({ "Content-Type": type, "Content-Disposition": `attachment; filename="${card.serial}-QR.${ext}"`, "Cache-Control": "private, no-store" });
  if (new URL(req.url).searchParams.get("format") === "svg") return new Response(svg, { headers: headers("image/svg+xml", "svg") });
  const png = await sharp(Buffer.from(svg)).resize(1200, 1200, { kernel: "nearest" }).flatten({ background: "#ffffff" }).png().toBuffer();
  return new Response(new Uint8Array(png), { headers: headers("image/png", "png") });
}

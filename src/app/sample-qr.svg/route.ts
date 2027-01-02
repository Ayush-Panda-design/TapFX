import { env } from "@/lib/env";
import { renderSvg } from "@/lib/qr/render";

/** The QR code on the product pictures: a real one that opens the cards page. Made once, with the site. */
export function GET() {
  const svg = renderSvg(`${env.APP_URL.replace(/\/$/, "")}/cards`, { fg: "#010c88", bg: "#ffffff", ecc: "M", margin: 1 });
  return new Response(svg, { headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=3600" } });
}

import { eq } from "drizzle-orm";
import { type NextRequest } from "next/server";
import { db, schema } from "@/db";
import { thumbnail } from "@/lib/pages/images";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Pictures on multi-link pages and menus. An id always means the same picture, so phones may keep it for good.
 * `?s=320` is the one small size there is: a square for lists of dishes.
 */
export async function GET(req: NextRequest, { params }: RouteContext<"/p/img/[id]">) {
  const { id } = await params;
  const [row] = UUID.test(id) ? await db.select({ mime: schema.pageImages.mime, bytes: schema.pageImages.bytes }).from(schema.pageImages).where(eq(schema.pageImages.id, id)).limit(1) : [];
  if (!row) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  const small = req.nextUrl.searchParams.get("s") === "320";
  return new Response(new Uint8Array(small ? await thumbnail(row.bytes, 320) : row.bytes), { headers: { "Content-Type": small ? "image/webp" : row.mime, "Cache-Control": `public, max-age=31536000, immutable${small ? ", s-maxage=86400" : ""}`, "X-Robots-Tag": "noindex" } });
}

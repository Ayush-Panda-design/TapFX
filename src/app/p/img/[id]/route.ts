import { eq } from "drizzle-orm";
import { type NextRequest } from "next/server";
import { db, schema } from "@/db";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Pictures on multi-link pages. An id always means the same picture, so phones may keep it for good. */
export async function GET(_req: NextRequest, { params }: RouteContext<"/p/img/[id]">) {
  const { id } = await params;
  const [row] = UUID.test(id) ? await db.select({ mime: schema.pageImages.mime, bytes: schema.pageImages.bytes }).from(schema.pageImages).where(eq(schema.pageImages.id, id)).limit(1) : [];
  if (!row) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  return new Response(new Uint8Array(row.bytes), { headers: { "Content-Type": row.mime, "Cache-Control": "public, max-age=31536000, immutable", "X-Robots-Tag": "noindex" } });
}

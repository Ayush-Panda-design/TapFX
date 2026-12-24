import { after, NextResponse, type NextRequest } from "next/server";
import { db, schema } from "@/db";
import { SHORT_CODE_RE } from "@/lib/ids";
import { loadPublicPage } from "@/lib/pages/service";
import { rateLimit } from "@/lib/ratelimit";
import { isSameOrigin } from "@/lib/request";
import { visitorHash } from "@/lib/scans";
import { parseUserAgent } from "@/lib/ua";

const done = () => new NextResponse(null, { status: 204, headers: { "Cache-Control": "no-store" } });

/** A visitor tapped a button (see TapCounter). Always answers the same, and only counts real links of a live page. */
export async function POST(req: NextRequest, { params }: RouteContext<"/p/[code]/tap">) {
  const { code } = await params;
  const ua = req.headers.get("user-agent");
  if (!isSameOrigin(req) || !SHORT_CODE_RE.test(code) || parseUserAgent(ua).isBot) return done();
  if (Number(req.headers.get("content-length") ?? 0) > 100) return done();
  const linkId = (await req.text()).slice(0, 100);
  const ip = req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const at = Date.now();
  after(async () => {
    try {
      const page = await loadPublicPage(code);
      const link = page?.state === "active" && !page.stoppedAt ? page.doc?.links.find((l) => l.id === linkId) : undefined;
      if (!page || !link) return;
      // One phone can't run up the numbers.
      if (!(await rateLimit(`tap:${page.cardId}:${visitorHash(ip, ua)}`, 60, 60 * 60 * 1000)).ok) return;
      await db.insert(schema.pageTaps).values({ cardId: page.cardId, linkId: link.id, platform: link.platform, ts: at });
    } catch (err) {
      console.error("page tap record failed", err);
    }
  });
  return done();
}

import { eq } from "drizzle-orm";
import { after, NextResponse, type NextRequest } from "next/server";
import { db, schema } from "@/db";
import { env } from "@/lib/env";
import { SHORT_CODE_RE } from "@/lib/ids";
import { recordCardScan } from "@/lib/scans";
import { cardStatus } from "./meta";

/**
 * The dynamic QR service (guide page 23). The printed QR and the NFC chip hold /c/{code} (or /v/{code});
 * this finds the card, checks it is active, counts the scan and sends the phone straight to the saved link.
 */
const NO_STORE = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer" };
const PAGE = { stopped: "stopped", not_activated: "not-activated", no_link: "no-link" } as const;

const site = (path: string) => new URL(path, env.APP_URL);

async function findCard(code: string) {
  if (!SHORT_CODE_RE.test(code)) return null;
  const [card] = await db
    .select({ id: schema.cards.id, state: schema.cards.state, stoppedAt: schema.cards.stoppedAt, destination: schema.cards.destination, opens: schema.cards.opens })
    .from(schema.cards)
    .where(eq(schema.cards.shortCode, code))
    .limit(1);
  return card ?? null;
}

export async function handleCardScan(req: NextRequest, code: string) {
  const card = await findCard(code);
  if (!card) return NextResponse.redirect(site("/qr-unavailable?reason=notfound"), { status: 302, headers: NO_STORE });
  const status = cardStatus(card);

  const h = req.headers;
  after(() =>
    recordCardScan({
      cardId: card.id,
      outcome: status === "active" ? "opened" : status,
      ip: h.get("x-real-ip") || h.get("cf-connecting-ip") || h.get("x-forwarded-for")?.split(",")[0]?.trim() || "local",
      userAgent: h.get("user-agent"),
      referrer: h.get("referer"),
      country: h.get("x-vercel-ip-country") || h.get("cf-ipcountry"),
    }),
  );

  // Temporary redirect (302, never cached), so a changed link works on the very next tap.
  if (status === "active") return NextResponse.redirect(card.opens === "page" ? site(`/p/${code}`) : card.destination!, { status: 302, headers: NO_STORE });
  // Not activated yet: "Log in to activate" for this very card (guide page 25, steps 5 to 7).
  if (status === "not_activated") return NextResponse.redirect(site(`/activate/${code}`), { status: 302, headers: NO_STORE });
  return NextResponse.redirect(site(`/card-status/${PAGE[status]}`), { status: 302, headers: NO_STORE });
}

/** Link previews and uptime checks: same answer, never counted as a scan. */
export async function handleCardHead(code: string) {
  const card = await findCard(code);
  return new NextResponse(null, { status: card ? 302 : 404, headers: NO_STORE });
}

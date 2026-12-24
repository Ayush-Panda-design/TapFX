import { createHash, timingSafeEqual } from "node:crypto";
import { sendAiReminders } from "@/lib/ai/reminders";
import { env } from "@/lib/env";

/**
 * Daily reminder emails before the free AI months end (guide page 20). Called by Vercel Cron (vercel.json), which
 * sends "Authorization: Bearer <CRON_SECRET>". Without a secret of 16 characters or more it stays switched off.
 */
const digest = (s: string) => createHash("sha256").update(s).digest();

export async function GET(req: Request) {
  const secret = env.CRON_SECRET ?? "";
  if (secret.length < 16) return Response.json({ error: "Reminders are not set up." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  const given = req.headers.get("authorization") ?? "";
  if (!timingSafeEqual(digest(given), digest(`Bearer ${secret}`))) return Response.json({ error: "Not allowed." }, { status: 401, headers: { "Cache-Control": "no-store" } });
  const result = await sendAiReminders(Date.now());
  return Response.json(result, { headers: { "Cache-Control": "no-store" } });
}

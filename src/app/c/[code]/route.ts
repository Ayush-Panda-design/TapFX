import type { NextRequest } from "next/server";
import { handleCardHead, handleCardScan } from "@/lib/cards/scan-route";

export async function GET(req: NextRequest, ctx: RouteContext<"/c/[code]">) {
  return handleCardScan(req, (await ctx.params).code);
}

export async function HEAD(_req: NextRequest, ctx: RouteContext<"/c/[code]">) {
  return handleCardHead((await ctx.params).code);
}

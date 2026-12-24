import { NextResponse, type NextRequest } from "next/server";

/**
 * Cheap, optimistic gate: visitors with no session cookie are sent to /login before any private
 * page runs. This is NOT the security boundary: every page and action re-validates the session
 * against the database (requireUser / requireRole).
 */
export function proxy(req: NextRequest) {
  if (!req.cookies.has("sid")) {
    const url = new URL("/login", req.url);
    // Come back here after logging in (e.g. a visitor who pressed "Order now").
    if (/^\/(checkout|orders|my-cards)/.test(req.nextUrl.pathname)) url.searchParams.set("next", req.nextUrl.pathname + req.nextUrl.search);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ["/dashboard/:path*", "/client/:path*", "/admin/:path*", "/account/:path*", "/checkout", "/orders/:path*", "/pay/:path*", "/my-cards/:path*"] };

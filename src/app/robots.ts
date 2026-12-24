import type { MetadataRoute } from "next";
import { env } from "@/lib/env";

/**
 * /admin and /client are not listed here on purpose: robots.txt is public. They need a login and are noindex.
 * Public pages are open to search engines. Private areas stay out of Google (guide page 2): accounts,
 * short links and anything that is not a public product page. Preview deployments are never indexed.
 */
export default function robots(): MetadataRoute.Robots {
  const base = env.APP_URL.replace(/\/$/, "");
  if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production") {
    return { rules: { userAgent: "*", disallow: "/" } };
  }
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/dashboard", "/r/", "/c/", "/v/", "/card-status", "/activate/", "/my-cards", "/qr-unavailable", "/login", "/account", "/checkout", "/orders", "/pay", "/api/"],
    },
    sitemap: `${base}/sitemap.xml`,
  };
}

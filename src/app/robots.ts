import type { MetadataRoute } from "next";
import { env } from "@/lib/env";

/**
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
      disallow: ["/dashboard", "/r/", "/qr-unavailable", "/login", "/signup", "/forgot-password", "/reset-password", "/verify-email"],
    },
    sitemap: `${base}/sitemap.xml`,
  };
}

import type { MetadataRoute } from "next";
import { env } from "@/lib/env";

/** Every public page, for search engines (guide page 7: "sitemap"). Private areas are never listed. */
const PAGES: { path: string; priority: number; changeFrequency: "weekly" | "monthly" | "yearly" }[] = [
  { path: "/", priority: 1, changeFrequency: "weekly" },
  { path: "/cards", priority: 0.9, changeFrequency: "weekly" },
  { path: "/booklet", priority: 0.7, changeFrequency: "monthly" },
  { path: "/digital-menu", priority: 0.8, changeFrequency: "monthly" },
  { path: "/business-card", priority: 0.8, changeFrequency: "monthly" },
  { path: "/vehicle-card", priority: 0.8, changeFrequency: "monthly" },
  { path: "/order", priority: 0.8, changeFrequency: "weekly" },
  { path: "/contact", priority: 0.5, changeFrequency: "yearly" },
  { path: "/qr-code-generator", priority: 0.5, changeFrequency: "monthly" },
  { path: "/privacy", priority: 0.2, changeFrequency: "yearly" },
  { path: "/terms", priority: 0.2, changeFrequency: "yearly" },
  { path: "/refund-policy", priority: 0.2, changeFrequency: "yearly" },
  { path: "/shipping-policy", priority: 0.2, changeFrequency: "yearly" },
];

export default function sitemap(): MetadataRoute.Sitemap {
  const base = env.APP_URL.replace(/\/$/, "");
  return PAGES.map((p) => ({ url: `${base}${p.path === "/" ? "" : p.path}`, changeFrequency: p.changeFrequency, priority: p.priority }));
}

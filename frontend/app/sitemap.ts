import type { MetadataRoute } from "next";

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || "https://procuredesk-lyart.vercel.app").replace(/\/$/, "");
const PAGES = ["", "/about", "/services", "/blog", "/careers", "/contact", "/clients", "/testimonials", "/faqs", "/privacy", "/terms", "/login", "/register"];

// The fixed public pages. Search engines find individual blog posts and jobs by following links from these pages.
export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.map((p) => ({ url: `${SITE}${p}`, changeFrequency: p === "/blog" ? "weekly" : "monthly", priority: p === "" ? 1 : 0.6 }));
}

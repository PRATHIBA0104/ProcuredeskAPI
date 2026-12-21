import type { MetadataRoute } from "next";

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || "https://procuredesk-lyart.vercel.app").replace(/\/$/, "");

// Public pages may be crawled. The signed-in app has nothing for a search engine to read.
export default function robots(): MetadataRoute.Robots {
  const app = ["/dashboard", "/vendors", "/contracts", "/negotiations", "/procurement", "/spend", "/optimization", "/reports", "/notifications", "/team", "/profile", "/website"];
  return { rules: [{ userAgent: "*", allow: "/", disallow: app }], sitemap: `${SITE}/sitemap.xml` };
}

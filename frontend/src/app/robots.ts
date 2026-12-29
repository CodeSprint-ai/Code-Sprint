import type { MetadataRoute } from "next";
import { siteOrigin } from "@/features/marketing/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/dashboard", "/admin", "/api/", "/usage", "/profile",
        "/submission", "/roadmap", "/problems", "/contest",
        "/sprint$", "/sprint/", "/sprint?",
        "/auth/reset-password", "/auth/verify-email",
      ],
    },
    sitemap: `${siteOrigin}/sitemap.xml`,
  };
}

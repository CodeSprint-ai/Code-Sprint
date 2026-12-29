import type { MetadataRoute } from "next";
import { features } from "@/features/marketing/config";
import { siteOrigin } from "@/features/marketing/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [
    "/", "/about", "/contact", "/pricing", "/calendar", "/badges",
    "/sprints", "/guides/dsa-practice-for-beginners", "/legal", "/privacy", "/terms", "/cookies", "/legal/billing",
    ...Object.keys(features).map((slug) => `/platform/${slug}`),
  ];
  return paths.map((path) => ({ url: new URL(path, siteOrigin).href }));
}

import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://rakshamap.vercel.app";
  const routes = [
    "",
    "/statistics",
    "/routes",
    "/emergency",
    "/report",
    "/advisories",
    "/sources",
    "/coverage",
    "/methodology",
    "/about",
    "/creator",
    "/settings",
    "/privacy",
    "/terms",
  ];
  const now = new Date();
  return routes.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: now,
    changeFrequency: route === "" ? "daily" : "weekly",
    priority: route === "" ? 1.0 : 0.7,
  }));
}


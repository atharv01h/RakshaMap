/**
 * @file Live public-safety news adapter using Google News India RSS (no API key or credit card).
 * Preserves source publisher, publication date, and direct article URL without fabricating data.
 * @author Atharv Hatwar <https://github.com/atharv01h>
 */

import { checkRateLimit } from "@/lib/quota/guard";

export interface SafetyNewsItem {
  title: string;
  link: string;
  publishedAt: string;
  publisher: string;
}

export interface LocalSafetyNewsResult {
  available: boolean;
  queryLabel: string;
  items: SafetyNewsItem[];
  sourceNote: string;
}

const newsCache = new Map<string, { expiresAt: number; data: LocalSafetyNewsResult }>();

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .trim();
}

function extractTag(block: string, tag: string): string {
  const match = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i"));
  return match?.[1] ? decodeXmlEntities(match[1]) : "";
}

export async function queryLocalSafetyNews(
  locationQuery: string
): Promise<LocalSafetyNewsResult> {
  const cleanQuery = locationQuery.trim();
  if (!cleanQuery) {
    return {
      available: false,
      queryLabel: "",
      items: [],
      sourceNote: "No location label available for news lookup.",
    };
  }

  const cacheKey = cleanQuery.toLowerCase();
  const cached = newsCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  if (!checkRateLimit("news_rss", 25, 60_000).allowed) {
    return {
      available: false,
      queryLabel: cleanQuery,
      items: [],
      sourceNote: "News lookup rate guard active.",
    };
  }

  const searchTerms = `${cleanQuery} safety OR police OR crime OR streetlight India`;
  const rssUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(
    searchTerms
  )}&hl=en-IN&gl=IN&ceid=IN:en`;

  try {
    const res = await fetch(rssUrl, {
      headers: {
        "User-Agent": "RakshaMap-India/1.0 (+https://github.com/atharv01h/RakshaMap)",
      },
      signal: AbortSignal.timeout(4500),
    });

    if (!res.ok) {
      return {
        available: false,
        queryLabel: cleanQuery,
        items: [],
        sourceNote: `Public news RSS returned HTTP ${res.status}.`,
      };
    }

    const xml = await res.text();
    const itemMatches = xml.match(/<item>[\s\S]*?<\/item>/gi) ?? [];
    const items: SafetyNewsItem[] = [];

    for (const block of itemMatches.slice(0, 5)) {
      const titleRaw = extractTag(block, "title");
      const link = extractTag(block, "link");
      const pubDate = extractTag(block, "pubDate");
      const source = extractTag(block, "source") || "Indian News Source";
      if (!titleRaw || !link) continue;

      items.push({
        title: titleRaw,
        link,
        publishedAt: pubDate ? new Date(pubDate).toISOString().slice(0, 10) : "Recent",
        publisher: source,
      });
    }

    const result: LocalSafetyNewsResult = {
      available: items.length > 0,
      queryLabel: cleanQuery,
      items,
      sourceNote:
        items.length > 0
          ? "Live public news headlines via Google News India RSS (separate from official NCRB statistics)."
          : "No recent public safety news headlines returned for this exact search.",
    };

    newsCache.set(cacheKey, { expiresAt: Date.now() + 1000 * 60 * 30, data: result });
    return result;
  } catch {
    return {
      available: false,
      queryLabel: cleanQuery,
      items: [],
      sourceNote: "Public news RSS feed unreachable right now.",
    };
  }
}


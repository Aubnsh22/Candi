import { logger } from "@/lib/logger";

const UA =
  process.env.SCRAPER_USER_AGENT || "CandiBot/1.0 (+https://candi.app)";

/** Fetch a URL with a timeout and the configured user-agent. Returns null on failure. */
export async function fetchText(
  url: string,
  timeoutMs = 12000,
): Promise<string | null> {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": UA,
        Accept: "text/html,application/xhtml+xml,application/xml,application/rss+xml",
        "Accept-Language": "fr,en;q=0.8",
      },
      signal: controller.signal,
    });
    if (!res.ok) {
      logger.warn("Collector fetch non-OK", { url, status: res.status });
      return null;
    }
    return await res.text();
  } catch (err) {
    logger.warn("Collector fetch failed", { url, err: String(err) });
    return null;
  } finally {
    clearTimeout(t);
  }
}

/** Extract the first email address found in a block of text/HTML. */
export function findEmail(text: string): string | null {
  const match = text.match(
    /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/,
  );
  return match ? match[0] : null;
}

export function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

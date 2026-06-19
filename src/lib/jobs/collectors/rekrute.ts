/**
 * Rekrute.com collector (Morocco).
 * Best-effort: fetches the public internship search results and extracts
 * postings heuristically. Any network/parse failure returns [] so the
 * orchestrator can continue with other sources.
 *
 * Live scraping is disabled unless ENABLE_LIVE_SCRAPING="true" (sites may
 * block automated traffic; respect their terms of service).
 */
import type { Collector, CollectedJob, CollectorQuery } from "../types";
import { fetchText, stripHtml, findEmail } from "../http";
import { liveScrapingEnabled } from "./shared";

export class RekruteCollector implements Collector {
  name = "Rekrute";

  isEnabled(): boolean {
    return liveScrapingEnabled();
  }

  async collect(query: CollectorQuery): Promise<CollectedJob[]> {
    const term = encodeURIComponent(query.keywords[0] ?? "stage");
    const url = `https://www.rekrute.com/offres.html?s=3&p=1&o=1&keyword=${term}`;
    const html = await fetchText(url);
    if (!html) return [];

    const jobs: CollectedJob[] = [];
    // Rekrute renders offers inside <li class="post-id ...">. Extract title links.
    const blocks = html.split(/<li[^>]*class="[^"]*post-id[^"]*"/i).slice(1);
    let i = 0;
    for (const block of blocks.slice(0, 25)) {
      const linkMatch = block.match(/href="([^"]+)"[^>]*class="titreJob"[^>]*>([^<]+)/i) ||
        block.match(/<a[^>]+href="([^"]+)"[^>]*>([^<]{8,})<\/a>/i);
      if (!linkMatch) continue;
      const applicationUrl = linkMatch[1].startsWith("http")
        ? linkMatch[1]
        : `https://www.rekrute.com${linkMatch[1]}`;
      const title = stripHtml(linkMatch[2]);
      const company =
        (block.match(/recruteur[^>]*>([^<]+)/i)?.[1] ?? "").trim() ||
        "Rekrute Employer";
      const description = stripHtml(block).slice(0, 800);

      jobs.push({
        externalId: `rekrute-${hash(applicationUrl)}`,
        source: this.name,
        company,
        title,
        description,
        location: query.cities[0] ?? "Morocco",
        country: "Morocco",
        recruiterEmail: findEmail(block),
        applicationUrl,
        internshipType: query.internshipTypes[0] ?? "Internship",
        publishedAt: new Date(),
      });
      i++;
    }
    return jobs;
  }
}

function hash(s: string): string {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return Math.abs(h).toString(36);
}

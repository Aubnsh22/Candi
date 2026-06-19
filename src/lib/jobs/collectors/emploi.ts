/**
 * Emploi.ma collector (Morocco). Best-effort, gated behind ENABLE_LIVE_SCRAPING.
 */
import type { Collector, CollectedJob, CollectorQuery } from "../types";
import { fetchText, stripHtml, findEmail } from "../http";
import { liveScrapingEnabled, stableHash } from "./shared";

export class EmploiCollector implements Collector {
  name = "Emploi.ma";

  isEnabled(): boolean {
    return liveScrapingEnabled();
  }

  async collect(query: CollectorQuery): Promise<CollectedJob[]> {
    const term = encodeURIComponent(query.keywords[0] ?? "stage");
    const url = `https://www.emploi.ma/recherche-jobs-maroc/${term}`;
    const html = await fetchText(url);
    if (!html) return [];

    const jobs: CollectedJob[] = [];
    const blocks = html.split(/<div[^>]*class="[^"]*card-job[^"]*"/i).slice(1);
    for (const block of blocks.slice(0, 25)) {
      const linkMatch =
        block.match(/<a[^>]+href="([^"]+)"[^>]*title="([^"]+)"/i) ||
        block.match(/<a[^>]+href="([^"]+)"[^>]*>([^<]{8,})<\/a>/i);
      if (!linkMatch) continue;
      const applicationUrl = linkMatch[1].startsWith("http")
        ? linkMatch[1]
        : `https://www.emploi.ma${linkMatch[1]}`;
      const title = stripHtml(linkMatch[2]);
      const company =
        (block.match(/recruiter[^>]*>([^<]+)/i)?.[1] ?? "").trim() ||
        "Emploi.ma Employer";

      jobs.push({
        externalId: `emploi-${stableHash(applicationUrl)}`,
        source: this.name,
        company,
        title,
        description: stripHtml(block).slice(0, 800),
        location: query.cities[0] ?? "Morocco",
        country: "Morocco",
        recruiterEmail: findEmail(block),
        applicationUrl,
        internshipType: query.internshipTypes[0] ?? "Internship",
        publishedAt: new Date(),
      });
    }
    return jobs;
  }
}

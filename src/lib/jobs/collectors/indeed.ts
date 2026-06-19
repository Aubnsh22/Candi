/**
 * Indeed collector. Best-effort, gated behind ENABLE_LIVE_SCRAPING.
 * Indeed serves region-specific domains; we target the Morocco domain by default.
 */
import type { Collector, CollectedJob, CollectorQuery } from "../types";
import { fetchText, stripHtml } from "../http";
import { liveScrapingEnabled, stableHash } from "./shared";

const DOMAIN_BY_COUNTRY: Record<string, string> = {
  Morocco: "ma.indeed.com",
  France: "fr.indeed.com",
  Belgium: "be.indeed.com",
  Canada: "ca.indeed.com",
};

export class IndeedCollector implements Collector {
  name = "Indeed";

  isEnabled(): boolean {
    return liveScrapingEnabled();
  }

  async collect(query: CollectorQuery): Promise<CollectedJob[]> {
    const country = query.countries[0] ?? "Morocco";
    const domain = DOMAIN_BY_COUNTRY[country] ?? "ma.indeed.com";
    const q = encodeURIComponent(`${query.keywords[0] ?? "stage"} ${query.internshipTypes[0] ?? ""}`.trim());
    const l = encodeURIComponent(query.cities[0] ?? country);
    const url = `https://${domain}/jobs?q=${q}&l=${l}&fromage=1`;
    const html = await fetchText(url);
    if (!html) return [];

    const jobs: CollectedJob[] = [];
    const cards = html.split(/<a[^>]+class="[^"]*jcs-JobTitle[^"]*"/i).slice(1);
    for (const card of cards.slice(0, 25)) {
      const idMatch = card.match(/data-jk="([^"]+)"/i) || card.match(/jk=([a-z0-9]+)/i);
      const title = stripHtml(card.match(/<span[^>]*>([\s\S]*?)<\/span>/i)?.[1] ?? "");
      const company = stripHtml(
        card.match(/companyName[^>]*>([\s\S]*?)<\//i)?.[1] ?? "",
      );
      if (!title || !idMatch) continue;
      const jk = idMatch[1];

      jobs.push({
        externalId: `indeed-${stableHash(jk)}`,
        source: this.name,
        company: company || "Indeed Employer",
        title,
        description: `${title} at ${company || "a company"}.`,
        location: query.cities[0] ?? country,
        country,
        recruiterEmail: null,
        applicationUrl: `https://${domain}/viewjob?jk=${jk}`,
        internshipType: query.internshipTypes[0] ?? "Internship",
        publishedAt: new Date(),
      });
    }
    return jobs;
  }
}

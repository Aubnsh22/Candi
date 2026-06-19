/**
 * LinkedIn collector. Uses the public guest job-search endpoint that returns
 * lightweight HTML cards. Best-effort and gated behind ENABLE_LIVE_SCRAPING;
 * LinkedIn aggressively rate-limits, so failures fall back to [].
 */
import type { Collector, CollectedJob, CollectorQuery } from "../types";
import { fetchText, stripHtml } from "../http";
import { liveScrapingEnabled, stableHash } from "./shared";

export class LinkedInCollector implements Collector {
  name = "LinkedIn";

  isEnabled(): boolean {
    return liveScrapingEnabled();
  }

  async collect(query: CollectorQuery): Promise<CollectedJob[]> {
    const keywords = encodeURIComponent(
      `${query.keywords[0] ?? "intern"} internship`,
    );
    const location = encodeURIComponent(query.countries[0] ?? "Morocco");
    const url = `https://www.linkedin.com/jobs-guest/jobs/api/seeMoreJobPostings/search?keywords=${keywords}&location=${location}&f_TPR=r86400&start=0`;
    const html = await fetchText(url);
    if (!html) return [];

    const jobs: CollectedJob[] = [];
    const cards = html.split(/<li[^>]*>/i).slice(1);
    for (const card of cards.slice(0, 25)) {
      const title = stripHtml(card.match(/job-search-card__title[^>]*>([\s\S]*?)<\//i)?.[1] ?? "");
      const company = stripHtml(
        card.match(/job-search-card__subtitle[\s\S]*?>([\s\S]*?)<\//i)?.[1] ?? "",
      );
      const link = card.match(/href="(https:\/\/[^"]*\/jobs\/view\/[^"]+)"/i)?.[1];
      if (!title || !link) continue;

      jobs.push({
        externalId: `linkedin-${stableHash(link)}`,
        source: this.name,
        company: company || "LinkedIn Employer",
        title,
        description: `${title} at ${company || "a company"}. See full posting on LinkedIn.`,
        location: query.cities[0] ?? query.countries[0] ?? "Morocco",
        country: query.countries[0] ?? "Morocco",
        recruiterEmail: null,
        applicationUrl: link.split("?")[0],
        internshipType: query.internshipTypes[0] ?? "Internship",
        publishedAt: new Date(),
      });
    }
    return jobs;
  }
}

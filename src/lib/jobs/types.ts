/**
 * Job collection types and the Collector interface.
 * Every source (LinkedIn, Indeed, Rekrute, Emploi.ma, company pages)
 * implements a Collector. Collectors are intentionally side-effect free:
 * they return normalized CollectedJob[] and the orchestrator persists them.
 */

export interface CollectedJob {
  externalId: string;
  source: string;
  company: string;
  title: string;
  description: string;
  skills?: string[];
  location?: string;
  country?: string;
  recruiterEmail?: string | null;
  applicationUrl?: string | null;
  internshipType?: string | null;
  language?: string | null;
  publishedAt?: Date | null;
}

export interface CollectorQuery {
  keywords: string[];
  cities: string[];
  countries: string[];
  internshipTypes: string[];
  /** Only keep jobs newer than this date when the source exposes a date. */
  since?: Date;
}

export interface Collector {
  name: string;
  /** Whether this collector should run (e.g. requires network / config). */
  isEnabled(): boolean;
  collect(query: CollectorQuery): Promise<CollectedJob[]>;
}

/** Deterministic content hash used for cross-source de-duplication. */
export function contentHash(job: Pick<CollectedJob, "company" | "title" | "location">): string {
  return `${job.company}|${job.title}|${job.location ?? ""}`
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}
